import test from 'node:test';
import assert from 'node:assert/strict';
import {bloomRoom} from '../docs/block-bloom/online.mjs';
import {EventEmitter} from 'node:events';
import {webcrypto} from 'node:crypto';
import {createRoom,normalise,validCode} from '../docs/pocket-golf/rooms.mjs';

globalThis.crypto ??= webcrypto;
function channel(metadata) {
  return Object.assign(new EventEmitter(), {
    metadata, sent:[],
    send(data) { this.sent.push(structuredClone(data)); },
    close() { this.emit('close'); }
  });
}

function client(t,options={}) {
  let peer;
  class Peer extends EventEmitter {
    constructor(id) { super(); this.id=id; peer=this; }
    register() { this.open=true; this.emit('open'); }
    connect(id,{metadata}) {
      this.target=id;
      this.direct=channel(metadata);
      return this.direct;
    }
    destroy() { this.destroyed=true; }
  }
  const messages=[],syncs=[];
  const room=createRoom({
    ...options, change(){}, receive:(data,from)=>messages.push({data,from}), sync:seat=>syncs.push(seat)
  },Peer);
  t.after(()=>room.leave());
  function guest(letter) {
    const link=channel({ticket:letter.repeat(24),relayKey:'X'.repeat(32)});
    peer.emit('connection',link);
    link.emit('open');
    assert.deepEqual(link.sent,[{type:'welcome'}]);
    return link;
  }
  return {room,messages,syncs,guest,get peer(){return peer;}};
}

for (const count of [2,3,4]) {
  test('host can start with '+count+' connected golfers and reserves those seats until the end',t=>{
    const host=client(t), {room}=host;
    room.host();
    assert.equal(room.start(),false);
    host.peer.register();
    assert.ok(validCode(room.code));
    assert.equal(host.peer.id,'craigs-golf-v1-'+room.code);
    assert.equal(room.start(),false);
    const links=[];
    for (const letter of 'ABC'.slice(0,count-1)) {
      const link=host.guest(letter);
      assert.equal(room.roster.length,links.length+1);
      link.emit('data',{type:'join'});
      links.push(link);
      assert.equal(room.ready,true);
      assert.equal(link.sent.at(-1).seat,links.length+1);
    }
    if (count===4) {
      const extra=host.guest('D');
      extra.emit('data',{type:'join'});
      assert.deepEqual(extra.sent.at(-1),{type:'closed',started:false});
    }
    assert.equal(room.start(),true);
    assert.equal(room.start(),false);
    for (const link of links) assert.ok(link.sent.at(-1).playing);
    const shot={type:'putt',seat:1,angle:0,power:.5};
    links.at(-1).emit('data',shot);
    assert.deepEqual(host.messages,[{data:shot,from:count}]);
    links[0].close();
    assert.equal(room.ready,false);
    assert.equal(room.roster.length,count);
    assert.equal(room.roster[1],null);
    const late=host.guest('E');
    late.emit('data',{type:'join'});
    assert.deepEqual(late.sent.at(-1),{type:'closed',started:true});
    const back=host.guest('A');
    back.emit('data',{type:'join'});
    assert.equal(room.ready,true);
    assert.equal(back.sent.at(-1).seat,2);
    assert.deepEqual(host.syncs,[2]);
    links[0].emit('data',shot);
    assert.equal(host.messages.length,1);
    room.send({type:'round'});
    for (const link of [back,...links.slice(1)]) assert.equal(link.sent.at(-1).type,'round');
  });
}

test('lobby departures free a slot and renumber the remaining players before tee-off',t=>{
  const host=client(t);
  host.room.host();
  host.peer.register();
  const a=host.guest('A'),b=host.guest('B');
  for (const c of [a,b]) c.emit('data',{type:'join'});
  a.close();
  assert.equal(b.sent.at(-1).seat,2);
  assert.equal(host.room.roster.length,2);
  assert.ok(host.room.start());
});

test('invites use golf IDs, the host assigns the guest seat, and closed rooms explain why',t=>{
  const guest=client(t);
  const code=normalise('https://play.craigchandler.xyz/pocket-golf/#room=abCd-ef23');
  assert.equal(code,'ABCDEF23');
  guest.room.join('ABC0EF23');
  assert.equal(guest.room.active,false);
  guest.room.join(code);
  guest.peer.register();
  assert.equal(guest.peer.target,'craigs-golf-v1-ABCDEF23');
  const link=guest.peer.direct;
  link.emit('open');
  link.emit('data',{type:'welcome'});
  assert.deepEqual(link.sent,[{type:'join'}]);
  link.emit('data',{type:'roster',seat:4,roster:['host','relay','direct','direct'],playing:true});
  assert.ok(guest.room.ready);
  assert.equal(guest.room.start(),false);
  assert.equal(guest.room.seat,4);
  link.emit('data',{type:'round'});
  assert.deepEqual(guest.messages,[{data:{type:'round'},from:1}]);
  guest.room.leave();
  assert.ok(guest.peer.destroyed);
  guest.room.join(code);
  guest.peer.register();
  guest.peer.direct.emit('open');
  guest.peer.direct.emit('data',{type:'closed',started:true});
  assert.match(guest.room.notice,/already started/);
  assert.equal(guest.room.active,false);
});

test('Block Bloom uses its own two-seat rooms and distinguishes reconnects from leaving',t=>{
  let left=0;
  const host=client(t,{game:bloomRoom,departed:()=>left++});
  host.room.host();
  host.peer.register();
  assert.equal(host.peer.id,'craigs-bloom-v1-'+host.room.code);
  const first=host.guest('A');
  first.emit('data',{type:'join'});
  const extra=host.guest('B');
  extra.emit('data',{type:'join'});
  assert.deepEqual(extra.sent.at(-1),{type:'closed',started:false});
  assert.ok(host.room.start());
  first.close();
  assert.equal(left,0);
  assert.equal(host.room.ready,false);
  const rejoin=host.guest('A');
  rejoin.emit('data',{type:'join'});
  assert.deepEqual(host.syncs,[2]);
  assert.equal(host.room.ready,true);
  rejoin.emit('data',{type:'leave'});
  assert.equal(left,1);
});
