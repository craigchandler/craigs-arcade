import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../docs/pool/rooms.js',import.meta.url),'utf8');

function channel(ticket) {
  return Object.assign(new EventEmitter(), {
    metadata:{ticket, relayKey:'B'.repeat(32)},
    sent:[], send(data) { this.sent.push(data.type); },
    close() { this.emit('close'); }
  });
}

function client(hash='') {
  const elements = {}, timers = new Map(), peers = [], reports = [];
  const el = id => elements[id] ??= {classList:{add(){},remove(){}},blur(){}};
  class Peer extends EventEmitter {
    constructor(id) { super(); this.id = id; peers.push(this); }
    online() { this.open = true; this.emit('open'); }
    connect(id,options) {
      this.target = id;
      this.link = channel(options.metadata.ticket);
      this.link.metadata = options.metadata;
      return this.link;
    }
    destroy() { this.open = false; }
  }
  const create = runInNewContext(source+'\npoolRooms', {
    document:{getElementById:el}, Peer, window:{Peer}, crypto:webcrypto,
    location:{hash}, URLSearchParams,
    setTimeout(fn,ms) { timers.set(fn,ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); }
  });
  const rooms = create({
    start(){}, refresh(){}, report(info){ reports.push(info); },
    ready(){ if (rooms.seat === 1) rooms.send({type:'table'}); },
    receive(data){ if (data.type === 'table') rooms.synced(); }
  });
  function tick(ms) {
    for (const [fn,delay] of [...timers]) if (delay === ms && timers.delete(fn)) fn();
  }
  return {rooms, el, peers, tick, reports};
}

test('a room advertises only after registration and admits a fresh guest after an unsuccessful attempt', () => {
  const {rooms,el,peers,tick} = client();
  el('host').onclick();
  assert.equal(el('roomCode').textContent,'');
  assert.ok(el('invite').hidden);
  peers[0].online();
  assert.equal(el('roomCode').textContent.length,8);
  assert.equal(rooms.allowed(1),false);
  const stale = channel('A'.repeat(24));
  peers[0].emit('connection',stale);
  stale.emit('open');
  assert.deepEqual(stale.sent,['table']);
  assert.equal(rooms.connected,false);
  tick(27000);
  const guest = channel('B'.repeat(24));
  peers[0].emit('connection',guest);
  guest.emit('open');
  stale.emit('data',{type:'joined'});
  assert.equal(rooms.allowed(1),false);
  guest.emit('data',{type:'joined'});
  assert.ok(rooms.allowed(1));
  assert.match(rooms.message,/Connected/);
  const stranger = channel('C'.repeat(24));
  peers[0].emit('connection',stranger);
  stranger.emit('open');
  assert.deepEqual(stranger.sent,['full']);
  assert.ok(rooms.allowed(1));
  guest.emit('close');
  assert.equal(rooms.allowed(1),false);
  el('leave').onclick();
  assert.ok(rooms.allowed(1) && rooms.allowed(2));
});

test('typing or pasting an entire code joins once and waits for the first table', () => {
  const {rooms,el,peers,tick,reports} = client();
  const field = el('code');
  field.value = 'abc';
  field.oninput();
  tick(400);
  assert.equal(peers.length,0);
  field.value = 'abcd-ef23';
  field.oninput();
  tick(400);
  assert.equal(peers.length,1);
  assert.equal(reports.at(-1).phase,'connecting');
  assert.equal(reports.at(-1).code,'ABCDEF23');
  peers[0].online();
  assert.ok(peers[0].target.endsWith('ABCDEF23'));
  const link = peers[0].link;
  link.emit('open');
  assert.equal(rooms.allowed(2),false);
  link.emit('data',{type:'table'});
  assert.deepEqual(link.sent,['joined']);
  assert.equal(reports.at(-1).phase,'connected');
  assert.equal(reports.at(-1).seat,2);
  assert.ok(rooms.connected && rooms.allowed(2));
  assert.equal(rooms.allowed(1),false);
  rooms.send({type:'shot'});
  assert.equal(rooms.allowed(2),false);
  link.emit('data',{type:'table'});
  assert.ok(rooms.allowed(2));
});

test('a link needs a tap, and leaving cancels retries for a missing room', () => {
  const {el,peers,tick} = client('#room=ABCDEF23');
  assert.equal(peers.length,0);
  el('join').onclick();
  const peer = peers[0];
  peer.online();
  peer.emit('error',{type:'peer-unavailable'});
  assert.match(el('roomStatus').textContent,/Room not found/);
  el('leave').onclick();
  tick(3000);
  assert.equal(peers.length,1);
  assert.equal(el('lobby').hidden,false);
});

test('joining reports each attempt and keeps a failure visible until a new action', () => {
  const {rooms,el,peers,tick,reports} = client('#room=ABCDEF23');
  el('join').onclick();
  assert.equal(reports.at(-1).phase,'connecting');
  peers[0].online();
  for (let attempt=1; attempt<=3; attempt++) {
    assert.equal(reports.at(-1).attempt,attempt);
    peers[0].emit('error',{type:'peer-unavailable'});
    if (attempt<3) assert.equal(reports.at(-1).phase,'retrying');
    tick(3000);
  }
  const failure = reports.at(-1);
  assert.equal(failure.phase,'failed');
  assert.equal(failure.seat,2);
  assert.equal(failure.code,'ABCDEF23');
  assert.match(failure.text,/Room not found/);
  assert.equal(rooms.seat,0);
  tick(18000);
  tick(27000);
  assert.equal(reports.at(-1),failure);
  el('join').onclick();
  assert.equal(reports.at(-1).phase,'connecting');
  assert.equal(reports.at(-1).attempt,1);
});

test('host gets feedback for registration timeouts and failed table sync', () => {
  const {el,peers,tick,reports} = client();
  el('host').onclick();
  tick(18000);
  assert.equal(reports.at(-1).phase,'failed');
  assert.match(reports.at(-1).text,/did not respond/);
  el('host').onclick();
  peers[1].online();
  assert.equal(reports.at(-1).phase,'ready');
  const other = channel('D'.repeat(24));
  peers[1].emit('connection',other);
  other.emit('open');
  assert.equal(reports.at(-1).phase,'connecting');
  tick(27000);
  assert.equal(reports.at(-1).phase,'waiting');
  assert.match(reports.at(-1).text,/sync/);
});

test('a failed relay switches both peers to the backup on the next offer', async () => {
  const {el,peers,tick,reports} = client('#room=ABCDEF23');
  el('join').onclick();
  const peer = peers[0];
  peer.online();
  const first = peer.link.metadata;
  assert.equal(first.broker,0);
  tick(7000);
  assert.equal(reports.at(-1).phase,'relay');
  // No module loader in the VM. The attempt fails before opening a socket.
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(reports.at(-1).phase,'retrying');
  tick(3000);
  assert.equal(peer.link.metadata.broker,1);
  assert.notEqual(peer.link.metadata.relayKey,first.relayKey);
  assert.equal(peer.link.metadata.ticket,first.ticket);
});
