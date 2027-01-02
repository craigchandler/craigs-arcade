// Keep the home screen and all local games and covers ready for offline use.
// Check the network first so an edit to games.json needs no cache version bump.
const VERSION = 'craigs-arcade-v1';
const root = self.registration.scope;
const url = path => new URL(path, root).href;
const shell = ['./', 'arcade.css', 'arcade.js', 'catalogue.mjs', 'manifest.webmanifest',
  'assets/arcade.svg', 'assets/title.svg', 'assets/hills.webp', 'assets/dm-400.woff',
  'assets/dm-700.woff', 'assets/icon-192.png', 'assets/icon-512.png'];

async function warmGames(cache, response) {
  const catalogue = await response.json();
  const files = catalogue.flatMap(game => {
    if (!/^[a-z0-9-]+$/.test(game?.id || '')) return [];
    const folder = game.id + '/';
    // External sites manage their own deployment. Only their artwork lives here.
    if (game.url !== undefined) return game.cover ? [folder + game.cover] : [];
    return [folder, ...[game.cover, ...(game.assets || [])].filter(Boolean).map(name => folder + name)];
  });
  await Promise.allSettled(files.map(async file => {
    const target = url(file);
    if (!target.startsWith(root)) return;
    const fresh = await fetch(target, {cache:'no-cache', redirect:'error'});
    if (fresh.ok && !fresh.redirected) await cache.put(target, fresh);
  }));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const catalogue = await fetch(url('games.json'), {cache:'no-cache'});
    if (!catalogue.ok || catalogue.redirected) throw Error('Could not load games');
    await Promise.all([cache.addAll(shell.map(url)), cache.put(url('games.json'), catalogue.clone()), warmGames(cache, catalogue)]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('craigs-arcade-') && name !== VERSION) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(root) || req.headers.has('range')) return;
  const target = new URL(req.url);
  // Versioned multiplayer requests and the offline catalogue share one cache entry.
  if (/^\?v=\d+$/.test(target.search) &&
      [url('pool/rooms.js'),url('pool/relay.mjs'),url('pocket-golf/rooms.mjs')].includes(target.origin + target.pathname)) target.search = '';
  if (target.search || target.pathname.includes('/cdn-cgi/')) return;
  const key = target.href.replace(/\/index\.html$/, '/');
  const isCatalogue = key === url('games.json');
  const cache = caches.open(VERSION);
  const network = fetch(req);
  event.respondWith(network.catch(async () => (await (await cache).match(key)) || Response.error()));
  event.waitUntil((async () => {
    try {
      const fresh = await network;
      if (!fresh.ok || fresh.redirected || fresh.type !== 'basic' || /no-store/.test(fresh.headers.get('Cache-Control') || '')) return;
      const copy = fresh.clone();
      const gameList = isCatalogue ? fresh.clone() : null;
      const store = await cache;
      const previous = gameList && await store.match(key);
      if (gameList && (!previous || await previous.text() !== await gameList.clone().text())) {
        await warmGames(store, gameList);
      }
      await store.put(key, copy);
    } catch { /* A failed refresh leaves the previous copy available. */ }
  })());
});
