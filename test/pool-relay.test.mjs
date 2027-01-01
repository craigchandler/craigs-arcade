import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { webcrypto } from 'node:crypto';
import { openRelay } from '../docs/pool/relay.mjs';

globalThis.crypto ??= webcrypto;

for (const mode of ['native', 'mixed', 'portable']) {
  test('relay waits for both players and delivers encrypted shots once in order — ' + mode, async t => {
    const native = seat => mode === 'native' || (mode === 'mixed' && seat === 2);
    const broker = mode === 'mixed' ? 1 : 0;
    const clients = [], packets = [];
    const secret = 'C'.repeat(32);
    function connect(url) {
      assert.equal(new URL(url).hostname, broker ? 'broker.emqx.io' : 'test.mosquitto.org');
      const client = new EventEmitter();
      clients.push(client);
      client.subscribe = (name,options,done) => { client.topic=name; done(null,[{qos:1}]); };
      client.publish = (topic,body,options) => {
        packets.push({topic,body,options});
        const receiver = clients.find(c=>c.topic===topic);
        if (!receiver) return;
        receiver.emit('message',topic,new Uint8Array(48),{retain:false});
        receiver.emit('message',topic,body,{retain:false});
        receiver.emit('message',topic,body,{retain:false});
      };
      client.end = () => client.emit('close');
      return client;
    }
    const opened = [], received = [];
    const delivered = new Promise((resolve,reject) => {
      const timeout = setTimeout(()=>reject(new Error('No table received')),3000);
      t.after(()=>clearTimeout(timeout));
      clients.done = resolve;
    });
    let failures=0;
    for (const seat of [1,2]) {
      const link = await openRelay(secret,seat,{
        broker,
        opened() {
          opened.push(seat);
          if (seat===1) {
            link.send({type:'shot'});
            link.send({type:'table'});
          }
        },
        received(data) {
          received.push([seat,data.type]);
          if (data.type==='table') clients.done();
        },
        lost(){ failures++; }
      },connect,native(seat) ? webcrypto.subtle : null);
      t.after(link.close);
    }
    clients[0].emit('connect');
    assert.deepEqual(opened,[]);
    clients[1].emit('connect');
    await delivered;
    assert.deepEqual(opened.sort(),[1,2]);
    assert.deepEqual(received,[[2,'shot'],[2,'table']]);
    for (const {topic,body,options} of packets) {
      assert.ok(!topic.includes(secret));
      assert.doesNotMatch(new TextDecoder().decode(body),/shot|table/);
      assert.equal(options.retain,false);
    }
    assert.equal(failures,0);
    clients[0].emit('close');
    assert.equal(failures,1);
  });
}
