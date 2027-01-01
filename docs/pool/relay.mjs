// A fresh secret comes from the PeerJS offer, never the short room code.
// The public broker sees a random topic and non-retained ciphertext only.
const brokers = ['wss://test.mosquitto.org:8081/mqtt', 'wss://broker.emqx.io:8084/mqtt'];

// Only secure contexts expose SubtleCrypto. Keep the same SHA-256 key
// derivation and AES-GCM wire format when a device lacks the native API.
async function packetCipher(secret, seat, subtle) {
  const utf8 = new TextEncoder();
  const noble = subtle ? null : await import('./noble.mjs');
  function digest(label) {
    const bytes = utf8.encode(label + ':' + secret);
    return subtle ? subtle.digest('SHA-256',bytes) : noble.sha256(bytes);
  }
  async function key(player, usage) {
    const raw = await digest('p'+player);
    return subtle ? subtle.importKey('raw',raw,'AES-GCM',false,[usage]) : raw;
  }
  const [topicHash, outgoing, incoming] = await Promise.all([
    digest('pool'), key(seat,'encrypt'), key(3-seat,'decrypt')
  ]);
  return {
    topic: 'craigs-pool/' + Array.from(new Uint8Array(topicHash), b => b.toString(16).padStart(2,'0')).join('') + '/',
    encrypt: (iv,data) => subtle ? subtle.encrypt({name:'AES-GCM',iv},outgoing,data)
      : noble.gcm(outgoing,iv).encrypt(data),
    decrypt: (iv,data) => subtle ? subtle.decrypt({name:'AES-GCM',iv},incoming,data)
      : noble.gcm(incoming,iv).decrypt(data)
  };
}

export async function openRelay(secret, seat, {opened, received, lost, broker, waiting}, connect, subtle=crypto.subtle) {
  connect ??= (await import('./mqtt.esm.js')).connect;
  const utf8 = new TextEncoder();
  const {topic, encrypt, decrypt} = await packetCipher(secret, seat, subtle);
  const client = connect(brokers[broker === 1 ? 1 : 0], {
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
  function fail(reason) {
    if (closed) return;
    close();
    lost(reason);
  }
  function send(data) {
    // Serialise asynchronous crypto as well as delivery. Never reorder a shot
    // and its final table, even if the second operation finishes faster.
    lastSent = Date.now();
    const bytes = utf8.encode(JSON.stringify([++sent, data]));
    writes = writes.then(async () => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await encrypt(iv,bytes);
      const packet = new Uint8Array(12+encrypted.byteLength);
      packet.set(iv);
      packet.set(new Uint8Array(encrypted),12);
      if (!closed) client.publish(topic+seat, packet, {qos:1,retain:false});
    }).catch(() => fail('Couldn’t send the encrypted shot.'));
  }
  async function read(packet) {
    if (closed || packet.length < 29 || packet.length > 16384) return;
    let plain;
    try {
      plain = await decrypt(packet.subarray(0,12),packet.subarray(12));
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
    reads = reads.then(() => read(payload)).catch(() => fail('Couldn’t read the relay message.'));
  });
  client.on('error', () => fail('Couldn’t reach the relay.'));
  client.on('close', () => fail('The relay closed the connection.'));
  client.on('connect', () => {
    client.subscribe(topic+(3-seat),{qos:1},(error, grants) => {
      if (closed) return;
      if (error || !grants?.length || grants[0].qos > 1) return fail('The relay refused the room.');
      if (!linked) waiting?.();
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
