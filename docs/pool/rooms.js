// PeerJS introduces the devices. Use WebRTC when possible, with an
// encrypted WebSocket fallback for networks that block peer traffic.
function poolRooms({start, receive, refresh, ready, report = () => {}}) {
  const el = id => document.getElementById(id);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),
    b => alphabet[b % 32]).join('');
  const prefix = 'craigs-pool-v1-';
  const valid = value => /^[A-HJ-NP-Z2-9]{8}$/.test(value);
  const field = el('code');
  let seat = 0, peer, attempt, code, ticket, timer, autoJoin, pending = false;
  let nextBroker = 0;
  let message = '', retries = 0, joinedBefore = false;
  const connected = () => Boolean(attempt?.confirmed);
  function status(text, phase = seat ? 'connecting' : 'idle') {
    message = text;
    el('roomStatus').textContent = text;
    const share = seat === 1 && peer?.open && !ticket;
    el('invite').hidden = !share;
    el('roomCode').textContent = share || seat === 2 || connected() ? code : '';
    if (seat) refresh();
    report({phase, text, seat, code, attempt: joinedBefore ? null : retries + 1});
  }
  function controls() {
    el('lobby').hidden = !!seat;
    el('room').hidden = !seat;
    for (const id of ['tableSelect','ruleSelect','first8Toggle','newRackBtn'])
      el(id).disabled = !!seat;
    el('playAgainBtn').textContent = seat === 2 ? 'Leave game' : 'Play Again';
  }
  function drop() {
    const old = attempt;
    attempt = null;
    pending = false;
    clearTimeout(timer);
    if (!old) return;
    clearTimeout(old.fallback);
    clearTimeout(old.timeout);
    old.relay?.close();
    old.direct.close();
  }
  function leave(error) {
    const player = seat;
    const old = peer;
    peer = null;
    seat = 0;
    drop();
    old?.destroy();
    controls();
    status(error || 'Pass & play on this device');
    start();
    if (error) report({phase:'failed', text:error, seat:player, code});
  }
  function retry(reason) {
    // The guest chooses the broker in the next offer, so both sides agree
    // even when only one side could reach the previous broker.
    const relayFailed = attempt?.tryingRelay && attempt.transport !== attempt.direct;
    if (seat === 2 && relayFailed) nextBroker = 1 - nextBroker;
    drop();
    if (seat === 1) {
      status((ticket ? '' : 'P2 was found. ') + reason + ' Keep this room open while P2 retries.', 'waiting');
    } else if (seat === 2) {
      if (!joinedBefore && ++retries >= 3) {
        leave(reason + (relayFailed ? ' Try a different network on one device.' : ' Check the code or ask P1 for a new game.'));
        return;
      }
      status(reason + ' Trying again in 3 seconds…', 'retrying');
      timer = setTimeout(dial, 3000);
    }
  }
  function confirm() {
    if (connected()) return;
    attempt.confirmed = true;
    clearTimeout(attempt.timeout);
    retries = 0;
    joinedBefore = true;
    if (seat === 1) ticket = attempt.direct.metadata.ticket;
    else attempt.transport.send({type:'joined'});
    el('drawer').classList.remove('open');
    status('Connected' + (attempt.transport === attempt.relay ? ' via relay' : '') + ' · You are P' + seat, 'connected');
  }
  function attach(direct) {
    const {ticket:key, relayKey} = direct.metadata || {};
    if (seat === 1 && (typeof key !== 'string' || key.length !== 24 ||
        (ticket && ticket !== key))) {
      direct.on('open', () => {
        direct.send({type:'full'});
        setTimeout(() => direct.close(),500);
      });
      return;
    }
    drop();
    const broker = direct.metadata?.broker === 1 ? 1 : 0;
    const relayName = broker === 1 ? 'EMQX' : 'Mosquitto';
    const current = attempt = {direct};
    const failed = (detail) => {
      if (current !== attempt) return;
      const reason = connected() ? 'Connection lost.'
        : current.transport ? 'The table didn’t sync in time.'
        : detail || (current.tryingRelay ? relayName + ' timed out waiting for the other device.' : 'The other device didn’t respond.');
      retry(reason);
    };
    function opened(transport) {
      if (current !== attempt || current.transport) return;
      clearTimeout(current.fallback);
      current.transport = transport;
      if (transport === direct) current.relay?.close();
      else direct.close();
      pending = seat === 2;
      status('Syncing the table…');
      ready();
      // Older guests do not acknowledge their initial snapshot.
      if (seat === 1 && !relayKey) confirm();
    }
    function handle(data) {
      if (current !== attempt || !data || typeof data !== 'object') return;
      if (data.type === 'full' && seat === 2) return leave('That room already has two players.');
      if (!connected()) {
        if (seat === 1 && data.type === 'joined') confirm();
        else if (seat === 2 && data.type === 'table') receive(data);
        return;
      }
      receive(data);
    }
    async function fallback() {
      if (current !== attempt || current.transport || current.tryingRelay) return;
      if (!/^[A-HJ-NP-Z2-9]{32}$/.test(relayKey)) {
        status('Still trying direct play. Reload both devices for relay support.');
        return;
      }
      current.tryingRelay = true;
      status('Direct play didn’t connect. Trying ' + relayName + '…', 'relay');
      try {
        const {openRelay} = await import('./relay.mjs?v=4');
        if (current !== attempt || current.transport) return;
        const relay = await openRelay(relayKey,seat,{
          broker,
          waiting:() => {
            if (current === attempt && !current.transport)
              status(relayName + ' is ready. Waiting for P' + (3-seat) + '…', 'relay');
          },
          opened:() => opened(relay),
          received:data => { if (current.transport === relay) handle(data); },
          lost:reason => { if (current.transport !== direct) failed(reason); }
        });
        current.relay = relay;
        if (current !== attempt || current.transport) relay.close();
      } catch {
        if (current.transport !== direct) failed('Couldn’t start the encrypted relay. Reload Pool on both devices.');
      }
    }
    const lost = () => {
      if (current.transport === direct) failed();
      else if (!current.transport) fallback();
    };
    direct.on('error', lost);
    direct.on('close', lost);
    direct.on('open', () => opened(direct));
    direct.on('data', data => { if (current.transport === direct) handle(data); });
    status(seat === 1 ? 'P2 found · Connecting devices…' : 'Looking for P1…');
    current.fallback = setTimeout(fallback,7000);
    current.timeout = setTimeout(failed,27000);
  }
  function dial() {
    if (attempt) return;
    if (!peer?.open) return retry('Room service unavailable.');
    let direct;
    try {
      direct = peer.connect(prefix + code, {
        reliable:true, serialization:'json', metadata:{ticket,relayKey:random(32),broker:nextBroker}
      });
    } catch {
      return retry('Couldn’t start a connection to P1.');
    }
    if (!direct) return retry('Room service unavailable.');
    attach(direct);
  }
  // A reload in the same tab can still reclaim the guest seat.
  function guestTicket(room) {
    const name = 'pool.v1.guest.' + room;
    const fresh = random(24);
    try {
      const saved = sessionStorage.getItem(name);
      if (/^[A-HJ-NP-Z2-9]{24}$/.test(saved)) return saved;
      sessionStorage.setItem(name,fresh);
    } catch { /* Storage can be disabled. */ }
    return fresh;
  }
  function begin(player, room) {
    clearTimeout(autoJoin);
    if (seat) return;
    field.blur();
    const problem = !valid(room) ? 'Enter the eight-character room code.'
      : !window.Peer ? 'Multiplayer could not load. Reload Pool while online.'
      : window.navigator?.onLine === false ? 'You’re offline. Connect to the internet and try again.' : '';
    if (problem) {
      status(problem);
      report({phase:'failed', text:problem, seat:player, code:valid(room) ? room : ''});
      return;
    }
    seat = player;
    code = room;
    retries = 0;
    joinedBefore = false;
    nextBroker = 0;
    ticket = seat === 2 ? guestTicket(room) : null;
    controls();
    start();
    status(seat === 1 ? 'Creating room…' : 'Joining room…');
    // Avoid a separate cross-origin request to allocate a guest ID.
    try {
      peer = new Peer(seat === 1 ? prefix + code : prefix + random(24), {
        config:{iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]}
      });
    } catch {
      return leave('Couldn’t start multiplayer. Check your browser and internet connection.');
    }
    const instance = peer;
    timer = setTimeout(() => leave('Room service did not respond. Check your internet connection.'), 18000);
    instance.on('open', () => {
      if (peer !== instance || attempt) return;
      clearTimeout(timer);
      if (seat === 1) status(ticket ? 'Waiting for P2 to reconnect…' : 'Room ready · Share this code with P2', 'ready');
      else dial();
    });
    instance.on('connection', channel => {
      if (instance === peer && seat === 1) attach(channel);
      else channel.close();
    });
    instance.on('disconnected', () => {
      if (peer !== instance) return;
      if (!attempt) {
        status('Reconnecting to the room service…', 'retrying');
        clearTimeout(timer);
        timer = setTimeout(() => leave('The room service did not reconnect. Please try again.'), 18000);
      }
      setTimeout(() => {
        if (instance === peer && instance.disconnected && !instance.destroyed) instance.reconnect();
      }, 2500);
    });
    instance.on('error', error => {
      if (instance !== peer || connected()) return;
      if (error.type === 'peer-unavailable') {
        if (seat === 2 && attempt) retry('Room not found.');
        return;
      }
      if (error.type === 'webrtc' || (error.type === 'network' && instance.open)) return;
      if (error.type === 'browser-incompatible') return leave('Open Pool in Safari, Chrome or Firefox to play online.');
      leave('Can’t reach the room service. Check your internet connection and try again.');
    });
  }
  function normalise(value) {
    return value.trim().split('#room=').pop().replace(/[\s-]/g,'').toUpperCase();
  }
  const join = () => begin(2,normalise(field.value));
  field.oninput = () => {
    clearTimeout(autoJoin);
    const value = field.value = normalise(field.value);
    if (!value) return status('Pass & play on this device');
    if (/[^A-HJ-NP-Z2-9]/.test(value) || value.length > 8) return status('Check the code. It never contains I, O, 0 or 1.');
    if (!valid(value)) return status('Enter the code · ' + value.length + ' of 8');
    status('Joining room…');
    autoJoin = setTimeout(join,400);
  };
  field.onkeydown = e => { if (e.key === 'Enter') join(); };
  el('host').onclick = () => begin(1, random(8));
  el('join').onclick = join;
  el('leave').onclick = () => leave();
  el('invite').onclick = async () => {
    const url = location.href.split('#')[0] + '#room=' + code;
    try {
      if (navigator.share) await navigator.share({title:'Join Pool',url});
      else { await navigator.clipboard.writeText(url); if (!attempt && seat === 1) status('Invite link copied', 'ready'); }
    } catch { if (!attempt && seat === 1) status('Share the room code with your opponent.', 'ready'); }
  };
  const invitation = new URLSearchParams(location.hash.slice(1)).get('room');
  if (invitation && valid(normalise(invitation))) {
    field.value = normalise(invitation);
    status('Tap Join to play in this room.');
    el('drawer').classList.add('open');
  }
  return {
    get seat() { return seat; },
    get connected() { return connected(); },
    get message() { return message; },
    allowed: player => !seat || (seat === player && connected() && !pending),
    send(data) {
      if (!attempt?.transport) return;
      if (seat === 2) pending = true;
      attempt.transport.send(data);
    },
    synced() { pending = false; confirm(); },
    leave
  };
}
