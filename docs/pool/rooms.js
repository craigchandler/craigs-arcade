// PeerJS 1.5.5 handles signalling and WebRTC. Only the host resolves turns.
function poolRooms({start, receive, refresh, ready}) {
  const el = id => document.getElementById(id);
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),
    b => alphabet[b % 32]).join('');
  const prefix = 'craigs-pool-v1-';
  let seat = 0, peer, link, code, ticket, timer, pending = false;
  const connected = () => Boolean(link?.open);
  const status = text => { el('roomStatus').textContent = text; };
  function controls() {
    el('lobby').hidden = !!seat;
    el('room').hidden = !seat;
    el('invite').hidden = seat !== 1;
    el('roomCode').textContent = code || '';
    for (const id of ['tableSelect','ruleSelect','first8Toggle','newRackBtn'])
      el(id).disabled = !!seat;
    el('playAgainBtn').textContent = seat === 2 ? 'Leave game' : 'Play Again';
    refresh();
  }
  function leave(message = 'Pass & play on this device') {
    clearTimeout(timer);
    const old = peer;
    peer = link = null;
    seat = 0;
    pending = false;
    old?.destroy();
    status(message);
    controls();
    start();
  }
  function retry() {
    clearTimeout(timer);
    link = null;
    pending = false;
    status('No connection · check the code and network. Retrying…');
    refresh();
    if (seat === 2) timer = setTimeout(dial, 3000);
  }
  function attach(channel) {
    if (seat === 1) {
      const key = channel.metadata?.ticket;
      if (typeof key !== 'string' || key.length !== 24 || (ticket && ticket !== key)) {
        channel.on('open', () => channel.close());
        return;
      }
      ticket = key;
    }
    const previous = link;
    link = channel;
    previous?.close();
    const lost = () => { if (channel === link) retry(); };
    channel.on('close', lost);
    channel.on('error', lost);
    channel.on('open', () => {
      if (channel !== link) return channel.close();
      clearTimeout(timer);
      pending = seat === 2;
      status('Connected · You are P' + seat);
      el('drawer').classList.remove('open');
      refresh();
      ready();
    });
    channel.on('data', data => {
      if (channel === link && data && typeof data === 'object') receive(data);
    });
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (channel === link) {
        retry();
        channel.close();
      }
    }, 15000);
  }
  function dial() {
    if (!peer?.open) return retry();
    attach(peer.connect(prefix + code, {reliable:true, serialization:'json', metadata:{ticket}}));
  }
  function begin(player, room) {
    if (!window.Peer) return status('Reload online to enable multiplayer.');
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(room)) return status('Enter the eight-character room code.');
    seat = player;
    code = room;
    ticket = seat === 2 ? random(24) : null;
    status('Connecting…');
    controls();
    start();
    const instance = peer = new Peer(seat === 1 ? prefix + code : undefined);
    timer = setTimeout(() => status('Still connecting · check your network or leave and try again.'), 15000);
    instance.on('open', () => {
      if (peer !== instance || connected()) return;
      clearTimeout(timer);
      if (seat === 1) status('Waiting for P2 · share your code');
      else dial();
    });
    instance.on('connection', channel => {
      if (instance === peer && seat === 1) attach(channel);
      else channel.close();
    });
    instance.on('disconnected', () => {
      if (peer === instance) setTimeout(() => {
        if (instance === peer && instance.disconnected && !instance.destroyed) instance.reconnect();
      }, 2500);
    });
    instance.on('error', error => {
      if (instance !== peer || connected()) return;
      if (error.type === 'peer-unavailable' || error.type === 'network') retry();
      else if (error.type !== 'webrtc') leave('Unable to connect. Check your network and try again.');
    });
  }
  el('host').onclick = () => begin(1, random(8));
  el('join').onclick = () => begin(2, el('code').value.trim().toUpperCase());
  el('leave').onclick = () => leave();
  el('invite').onclick = async () => {
    const url = location.href.split('#')[0] + '#room=' + code;
    try {
      if (navigator.share) await navigator.share({title:'Join Pool',url});
      else { await navigator.clipboard.writeText(url); status('Invite link copied'); }
    } catch { status('Share the room code with your opponent.'); }
  };
  const invitation = new URLSearchParams(location.hash.slice(1)).get('room');
  if (invitation) {
    el('code').value = invitation.slice(0,8);
    el('drawer').classList.add('open');
  }
  return {
    get seat() { return seat; },
    allowed: player => !seat || (seat === player && connected() && !pending),
    send(data) {
      if (!connected()) return;
      if (seat === 2) pending = true;
      link.send(data);
    },
    synced() { pending = false; },
    leave
  };
}
