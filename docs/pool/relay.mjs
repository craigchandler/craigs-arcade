// A fresh secret comes from the PeerJS offer, never the short room code.
// The public broker sees a random topic and non-retained ciphertext only.
export async function openRelay(secret, seat, {opened, received, lost}, connect) {
  connect ??= (await import('./mqtt.esm.js')).connect;
  const utf8 = new TextEncoder();
  const digest = label => crypto.subtle.digest('SHA-256', utf8.encode(label + ':' + secret));
  const key = async player => crypto.subtle.importKey('raw', await digest('p'+player),
    'AES-GCM', false, ['encrypt','decrypt']);
  const [topicHash, outgoing, incoming] = await Promise.all([digest('pool'),key(seat),key(3-seat)]);
  const topic = 'craigs-pool/' + Array.from(new Uint8Array(topicHash), b => b.toString(16).padStart(2,'0')).join('') + '/';
  const client = connect('wss://test.mosquitto.org:8081/mqtt', {
    clean:true, reconnectPeriod:0, connectTimeout:8000, keepalive:20
  });
  let closed = false, linked = false, heartbeat, lastSent = 0, lastSeen = Date.now();
  let sent = 0, seen = 0, writes = Promise.resolve(), reads = Promise.resolve();
  function close() {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    client.end(true);
  }
  function fail() {
    if (closed) return;
    close();
    lost();
  }
  function send(data) {
    // Serialise asynchronous crypto as well as delivery. Never reorder a shot
    // and its final table, even if the second operation finishes faster.
    lastSent = Date.now();
    const bytes = utf8.encode(JSON.stringify([++sent, data]));
    writes = writes.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt({name:'AES-GCM',iv},outgoing,bytes);
      const packet = new Uint8Array(12+encrypted.byteLength);
      packet.set(iv);
      packet.set(new Uint8Array(encrypted),12);
      if (!closed) client.publish(topic+seat, packet, {qos:1,retain:false});
    }).catch(fail);
  }
  async function read(packet) {
    if (closed || packet.length < 29 || packet.length > 16384) return;
    let plain;
    try {
      plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12)},incoming,packet.slice(12));
    } catch { return; } // Ignore unrelated or tampered public messages.
    const [seq,data] = JSON.parse(new TextDecoder().decode(plain));
    if (closed || seq <= seen) return;
    if (linked && seq !== seen + 1) return fail(); // Rejoin for a fresh snapshot.
    seen = seq;
    lastSeen = Date.now();
    if (!linked) {
      linked = true;
      send(null);
      opened();
    }
    if (data) received(data);
  }
  client.on('message', (name, payload, packet) => {
    if (name !== topic+(3-seat) || packet.retain) return;
    reads = reads.then(() => read(payload)).catch(fail);
  });
  client.on('error',fail);
  client.on('close',fail);
  client.on('connect', () => {
    client.subscribe(topic+(3-seat),{qos:1},(error, grants) => {
      if (closed) return;
      if (error || !grants?.length || grants[0].qos > 1) return fail();
      // A broker subscription alone doesn't mean the other device is here.
      send(null);
      heartbeat = setInterval(() => {
        if (Date.now()-lastSeen > 35000) return fail();
        if (!linked || Date.now()-lastSent >= 10000) send(null);
      }, 2000);
    });
  });
  return {send,close};
}
