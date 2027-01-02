// P1 hosts a star. Each guest gets a separate reliable channel and, if
// needed, a separate encrypted relay using Pool's two-endpoint protocol.
const golf = {prefix:'craigs-golf-v1-', storage:'pocket-golf.v1', title:'Pocket Golf', players:4};
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>alphabet[b%32]).join('');
export const normalise = value => value.trim().split('#room=').pop().replace(/[\s-]/g,'').toUpperCase();
export const validCode = code => /^[A-HJ-NP-Z2-9]{8}$/.test(code);

function ticketFor(code,game) {
  const name = game.storage+'.guest.'+code;
  const ticket = random(24);
  try {
    const saved = sessionStorage.getItem(name);
    if (/^[A-HJ-NP-Z2-9]{24}$/.test(saved)) return saved;
    sessionStorage.setItem(name,ticket);
  } catch { /* The seat can still reconnect while this tab stays open. */ }
  return ticket;
}

function connectLink(direct, hosting, {open, receive, lost, progress}) {
  const {relayKey,broker} = direct.metadata;
  let transport, relay, tryingRelay=false, closed=false;
  const fallbackTimer=setTimeout(fallback,7000);
  const deadline=setTimeout(()=>fail('Connection timed out.'),27000);
  function close(finalMessage) {
    if (closed) return;
    closed=true;
    clearTimeout(fallbackTimer);
    clearTimeout(deadline);
    // Let the relay finish encrypting a voluntary departure. Otherwise the
    // other device has to wait for the heartbeat to expire.
    if (transport && finalMessage) {
      try { transport.send(finalMessage); } catch { /* Already gone. */ }
      setTimeout(()=>{ relay?.close(); direct.close(); },500);
      return;
    }
    relay?.close();
    direct.close();
  }
  function fail(reason) {
    if (closed) return;
    close();
    lost(reason,tryingRelay && transport!==direct);
  }
  function use(channel) {
    if (closed || transport) return;
    clearTimeout(fallbackTimer);
    transport=channel;
    if (channel===direct) relay?.close();
    else direct.close();
    open();
  }
  function read(channel,data) {
    if (!closed && channel===transport && data && typeof data==='object') receive(data);
  }
  async function fallback() {
    if (closed || transport || tryingRelay) return;
    tryingRelay=true;
    progress('Trying encrypted relay via '+(broker===1?'EMQX':'Mosquitto')+'…');
    try {
      const {openRelay}=await import('../pool/relay.mjs?v=4');
      if (closed || transport) return;
      // Relay roles are per link, independent of the golfer's seat number.
      relay=await openRelay(relayKey,hosting?1:2,{
        broker, opened:()=>use(relay), received:data=>read(relay,data),
        lost:reason=>{ if (transport!==direct) fail(reason); }
      });
      if (closed || transport===direct) relay.close();
    } catch { if (!transport) fail('Couldn’t start the encrypted relay.'); }
  }
  function disconnected() {
    if (transport===direct) fail('Connection lost.');
    else if (!transport) fallback();
  }
  direct.on('open',()=>use(direct));
  direct.on('data',data=>read(direct,data));
  direct.on('error',disconnected);
  direct.on('close',disconnected);
  return {
    close, fail,
    confirm() { clearTimeout(deadline); },
    get mode() { return transport===direct?'direct':'relay'; },
    send(data) {
      if (!closed && transport) {
        try { transport.send(data); } catch { fail('Couldn’t send a message.'); }
      }
    }
  };
}

export function createRoom({change, receive, sync, game=golf, departed}, Peer=globalThis.Peer) {
  const {prefix,players} = game;
  let peer, remote, ticket, retryTimer, serviceTimer, retries=0, broker=0;
  // The host keeps tickets private. The public list only contains transport
  // status. Seats can compact before tee-off, then stay fixed for the round.
  const seats=[];
  const links=new Map();
  const pending=new Set();
  const room={
    code:'', seat:0, roster:[], playing:false, registered:false, notice:'',
    get active() { return !!peer; },
    get ready() { return this.roster.length>=2 && this.roster.every(Boolean) && (this.seat===1 || !!remote); },
    host:()=>begin(true,random(8)), join:code=>begin(false,normalise(code)),
    leave, send,
    start() {
      if (room.seat!==1 || !room.ready || room.playing) return false;
      room.playing=true;
      announce();
      return true;
    }
  };

  function status(text='') {
    room.notice=text;
    change();
  }
  function send(data,to=0) {
    if (room.seat!==1) return remote?.send(data);
    seats.forEach((key,i)=>{
      if (!to || to===i+2) links.get(key)?.send(data);
    });
  }
  function announce() {
    room.roster=['host',...seats.map(key=>links.get(key)?.mode || null)];
    seats.forEach((key,i)=>links.get(key)?.send({
      type:'roster',seat:i+2,roster:room.roster,playing:room.playing
    }));
    status();
  }
  function leave(reason='') {
    clearTimeout(retryTimer);
    clearTimeout(serviceTimer);
    const old=peer;
    peer=null;
    remote?.close(!reason && {type:'leave'});
    remote=null;
    for (const link of pending) link.close();
    for (const link of links.values()) link.close({type:'ended'});
    if (links.size || (room.seat>1 && !reason && departed)) setTimeout(()=>old?.destroy(),600);
    else old?.destroy();
    pending.clear();
    links.clear();
    seats.length=0;
    Object.assign(room,{code:'',seat:0,roster:[],playing:false,registered:false});
    status(reason);
  }

  function accept(direct) {
    const {ticket:key,relayKey}=direct.metadata || {};
    if (!/^[A-HJ-NP-Z2-9]{24}$/.test(key) || !/^[A-HJ-NP-Z2-9]{32}$/.test(relayKey) ||
        pending.size>=8) return direct.close();
    const link=connectLink(direct,true,{
      open() { link.send({type:'welcome'}); },
      progress:text=>{ if (!room.playing) status(text); },
      receive(data) {
        if (pending.has(link)) {
          if (data.type!=='join') return;
          link.confirm();
          if (!seats.includes(key) && (room.playing || seats.length>=players-1)) {
            link.send({type:'closed',started:room.playing});
            setTimeout(()=>{ pending.delete(link); link.close(); },800);
            return;
          }
          pending.delete(link);
          if (!seats.includes(key)) seats.push(key);
          links.get(key)?.close();
          links.set(key,link);
          announce();
          if (room.playing) sync(seats.indexOf(key)+2);
        } else if (links.get(key)===link) {
          if (data.type==='leave') {
            link.fail('Guest left.');
            departed?.();
          }
          else if (room.playing) receive(data,seats.indexOf(key)+2);
        }
      },
      lost() {
        pending.delete(link);
        if (links.get(key)!==link) return;
        links.delete(key);
        if (!room.playing) seats.splice(seats.indexOf(key),1);
        announce();
      }
    });
    pending.add(link);
  }

  function retry(reason,relayFailed=false) {
    if (relayFailed) broker=1-broker;
    remote?.close();
    remote=null;
    room.roster=[];
    if (++retries>=3 && !room.playing) return leave(reason+' Check the code or ask for a new game.');
    status(reason+' Retrying in 3 seconds…');
    clearTimeout(retryTimer);
    retryTimer=setTimeout(dial,3000);
  }
  function dial() {
    if (remote || !peer) return;
    if (!peer.open) return retry('Waiting for room service.');
    status(room.playing?'Reconnecting to host…':'Connecting to host · Attempt '+(retries+1)+' of 3');
    let direct;
    try {
      direct=peer.connect(prefix+room.code,{
        reliable:true, serialization:'json', metadata:{ticket,relayKey:random(32),broker}
      });
    } catch { return retry('Couldn’t connect to host.'); }
    if (!direct) return retry('Room service unavailable.');
    remote=connectLink(direct,false,{
      open:()=>status('Joining the room…'), progress:status, lost:retry,
      receive(data) {
        if (data.type==='welcome') return remote.send({type:'join'});
        if (data.type==='ended') return leave('The host ended the game.');
        if (data.type==='closed') return leave(data.started?'This round has already started.':'This room is full.');
        if (data.type==='roster') {
          const {roster,seat,playing}=data;
          if (!Array.isArray(roster) || roster.length<2 || roster.length>players || roster[0]!=='host' ||
              !roster.slice(1).every(mode=>[null,'direct','relay'].includes(mode)) ||
              !Number.isInteger(seat) || seat<2 || !roster[seat-1] || typeof playing!=='boolean') return;
          remote.confirm();
          retries=0;
          Object.assign(room,{roster,seat,playing});
          status();
        } else if (room.playing && room.seat) receive(data,1);
      }
    });
  }
  function begin(host,code) {
    if (peer) return;
    if (!validCode(code)) return status('Enter the eight-character room code.');
    if (!Peer) return status('Reload '+game.title+' online to connect.');
    if (globalThis.navigator?.onLine===false) return status('You’re offline. Connect to the internet and try again.');
    ticket=host?null:ticketFor(code,game);
    retries=broker=0;
    try {
      peer=new Peer(prefix+(host?code:random(24)),{
        config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}
      });
    } catch { return leave('Couldn’t start multiplayer. Check your connection.'); }
    const instance=peer;
    room.seat=host?1:0;
    room.code=code;
    status(host?'Creating room…':'Looking for the room…');
    serviceTimer=setTimeout(()=>leave('Room service timed out. Please try again.'),18000);
    peer.on('open',()=>{
      if (instance!==peer) return;
      clearTimeout(serviceTimer);
      room.registered=true;
      if (host) announce();
      else if (!remote) dial();
    });
    peer.on('connection',direct=>{
      if (instance===peer && host) accept(direct);
      else direct.close();
    });
    peer.on('disconnected',()=>{
      if (instance!==peer) return;
      room.registered=false;
      if (!room.playing) status('Reconnecting to room service…');
      clearTimeout(serviceTimer);
      serviceTimer=setTimeout(()=>{
        if (instance===peer && instance.disconnected && !instance.destroyed) instance.reconnect();
      },2500);
    });
    peer.on('error',error=>{
      if (instance!==peer) return;
      if (error.type==='peer-unavailable') {
        if (!host && remote) retry('Room not found.');
      } else if (error.type!=='webrtc' && error.type!=='network' && !room.ready) {
        leave('Can’t reach the room service. Please try again.');
      }
    });
  }
  return room;
}
