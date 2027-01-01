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
  const elements = {}, timers = new Map(), peers = [];
  const el = id => elements[id] ??= {classList:{add(){},remove(){}},blur(){}};
  class Peer extends EventEmitter {
    constructor(id) { super(); this.id = id; peers.push(this); }
    online() { this.open = true; this.emit('open'); }
    connect(id,options) {
      this.target = id;
      this.link = channel(options.metadata.ticket);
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
    start(){}, refresh(){},
    ready(){ if (rooms.seat === 1) rooms.send({type:'table'}); },
    receive(data){ if (data.type === 'table') rooms.synced(); }
  });
  function tick(ms) {
    for (const [fn,delay] of [...timers]) if (delay === ms && timers.delete(fn)) fn();
  }
  return {rooms, el, peers, tick};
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
  const {rooms,el,peers,tick} = client();
  const field = el('code');
  field.value = 'abc';
  field.oninput();
  tick(400);
  assert.equal(peers.length,0);
  field.value = 'abcd-ef23';
  field.oninput();
  tick(400);
  assert.equal(peers.length,1);
  peers[0].online();
  assert.ok(peers[0].target.endsWith('ABCDEF23'));
  const link = peers[0].link;
  link.emit('open');
  assert.equal(rooms.allowed(2),false);
  link.emit('data',{type:'table'});
  assert.deepEqual(link.sent,['joined']);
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
