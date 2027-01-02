import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { cardState, launchLink } from '../docs/catalogue.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(join(root, 'docs', file));
const games = JSON.parse(read('games.json'));
const localGames = games.filter(game => !game.url);
const externalGames = games.filter(game => game.url);
const run = (cwd, ...args) => spawnSync(process.execPath, ['add-game.mjs', ...args], {cwd, encoding:'utf8'});

test('Pages source, application manifest and catalogue are intact', () => {
  assert.equal(read('CNAME').toString().trim(), 'play.craigchandler.xyz');
  assert.equal(read('.nojekyll').length, 0);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  for (const icon of manifest.icons) assert.ok(read(icon.src).length);
  const result = run(root, '--check');
  assert.equal(result.status, 0, result.stderr);
  for (const game of localGames) {
    const html = read(game.id + '/index.html').toString();
    assert.match(html, /<meta\s+[^>]*name=["']viewport["']/i, game.id);
    assert.match(html, /href=["']\.\.\/["']/i, game.id + ' needs a relative return link');
  }
});

const httpsScript = /<script id="arcade-https">([\s\S]*?)<\/script>/;

test('HTTP upgrades on every public page preserve direct links without redirecting local development', () => {
  const host = read('CNAME').toString().trim();
  for (const folder of ['', ...localGames.map(game => game.id + '/')]) {
    const page = read(folder+'index.html').toString();
    const redirect = page.match(httpsScript);
    assert.ok(redirect && page.indexOf('<script') === redirect.index, folder);
    function navigate(href) {
      const location = new URL(href);
      const navigations = [];
      location.replace = url => navigations.push(url);
      runInNewContext(redirect[1], {location});
      return navigations;
    }
    for (const suffix of ['', 'index.html?v=4#room=ABCD2345', '#favourites']) {
      const path = '/' + folder + suffix;
      assert.deepEqual(navigate('http://'+host+path), ['https://'+host+path]);
      assert.deepEqual(navigate('https://'+host+path), []);
      assert.deepEqual(navigate('http://127.0.0.1:8080'+path), []);
      assert.deepEqual(navigate('http://localhost:8080/craigs-arcade'+path), []);
    }
  }
});

function importerFixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'arcade-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  cpSync(join(root,'add-game.mjs'), join(dir,'add-game.mjs'));
  const docs = join(dir, 'docs');
  mkdirSync(join(docs, 'demo'), {recursive:true});
  const demo = '<!doctype html><title>Demo</title><a href="../">Back to arcade</a>';
  writeFileSync(join(docs,'demo','index.html'), demo);
  const list = join(docs, 'games.json');
  writeFileSync(list, JSON.stringify([{id:'demo',title:'Demo',players:1,category:'Puzzle'}]));
  writeFileSync(join(dir,'input.html'), demo);
  writeFileSync(join(dir,'image.png'), read('assets/icon-192.png'));
  cpSync(join(root,'docs','catalogue.mjs'), join(docs,'catalogue.mjs'));
  return {dir, docs, list, demo};
}

test('importer copies a game and cover, rejects duplicates and detects missing assets', t => {
  const {dir, docs, list, demo} = importerFixture(t);
  const args = ['input.html', 'Orbit Run', 'Arcade', '1', 'image.png'];
  const imported = run(dir, ...args);
  assert.equal(imported.status, 0, imported.stderr);
  const snapshot = readFileSync(list, 'utf8');
  const data = JSON.parse(snapshot);
  assert.equal(data.length, 2);
  assert.equal(data[1].id, 'orbit-run');
  const published = readFileSync(join(docs, 'orbit-run', 'index.html'), 'utf8');
  assert.ok(published.includes(read('index.html').toString().match(httpsScript)[0]));
  assert.equal(published.replace(httpsScript,''),demo);
  assert.equal(readFileSync(join(dir,'input.html'),'utf8'),demo);
  assert.deepEqual(readFileSync(join(docs, 'orbit-run', 'cover.png')), read('assets/icon-192.png'));
  assert.notEqual(run(dir, ...args).status, 0);
  assert.equal(readFileSync(list, 'utf8'), snapshot);
  data[1].players = 4;
  data[1].minPlayers = 1;
  writeFileSync(list, JSON.stringify(data));
  assert.equal(run(dir, '--check').status, 0);
  data[1].minPlayers = 5;
  writeFileSync(list, JSON.stringify(data));
  assert.notEqual(run(dir, '--check').status, 0);
  delete data[1].minPlayers;
  for (const asset of ['missing.wav', '../demo/index.html']) {
    data[1].assets = [asset];
    writeFileSync(list, JSON.stringify(data));
    assert.notEqual(run(dir, '--check').status, 0, asset);
  }
});

test('local and external launch links use the configured tab and safe defaults', () => {
  assert.deepEqual(launchLink({id:'demo'}), {href:'./demo/'});
  const url = 'https://games.example/play?level=2#start';
  const expected = {href:url, target:'_blank', rel:'noopener noreferrer'};
  assert.deepEqual(launchLink({url}), expected);
  assert.deepEqual(launchLink({url, openInNewTab:true}), expected);
  assert.deepEqual(launchLink({url, openInNewTab:false}), {...expected, target:'_self'});
  for (const bad of [null, '', 1, [url], 'http://example.org', 'javascript:alert(1)', 'data:text/html,hi',
    '//example.org', './game', 'https:example.org', 'https:///example.org', 'https://', 'https://bad host',
    'https://user:pass@example.org/', 'https://example.org:99999/', 'https://example.org/\n']) {
    assert.throws(() => launchLink({url:bad}), /HTTPS/, String(bad));
  }
});

test('search and favourites keep offline external cards visible but out of random play', () => {
  const external = {id:'away', title:'Orbit Run', category:'Arcade', url:'https://example.org/'};
  const local = {id:'home', title:'Dash', category:'Arcade'};
  const filters = {favourites:new Set(['away']), onlyFavourites:true, query:' ORBIT ', online:true};
  assert.deepEqual(cardState(external, filters), {saved:true, visible:true, offline:false});
  filters.query = 'arcade';
  assert.equal(cardState(local, filters).visible, false);
  filters.online = false;
  assert.deepEqual(cardState(external, filters), {saved:true, visible:true, offline:true});
  filters.onlyFavourites = false;
  assert.deepEqual(cardState(local, filters), {saved:false, visible:true, offline:false});
  filters.query = 'dash';
  assert.equal(cardState(external, filters).visible, false);
});

test('external importer copies only the local cover and validates manual entries', t => {
  const {dir, docs, list} = importerFixture(t);
  const url = 'https://example.org/game/';
  const args = ['Remote', 'Puzzle', '1', 'image.png'];
  const snapshot = readFileSync(list,'utf8');
  assert.notEqual(run(dir, '--external', 'http://example.org', ...args).status, 0);
  assert.equal(readFileSync(list,'utf8'), snapshot);
  const result = run(dir, '--external', url, ...args);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(readdirSync(join(docs,'remote')), ['cover.png']);
  assert.deepEqual(readFileSync(join(docs,'remote','cover.png')), read('assets/icon-192.png'));
  assert.notEqual(run(dir, '--external', url, ...args).status, 0);
  assert.equal(run(dir, '--external', url, 'Same tab', 'Puzzle', '1', '--same-tab').status, 0);
  const [demo, remote, same] = JSON.parse(readFileSync(list));
  assert.equal(remote.url,url);
  assert.equal(remote.openInNewTab,true);
  assert.equal(same.openInNewTab,false);
  delete remote.openInNewTab;
  writeFileSync(list, JSON.stringify([demo, remote]));
  assert.equal(run(dir, '--check').status, 0);
  for (const changes of [{url:null}, {url:'http://example.org'}, {openInNewTab:'false'}, {assets:[]},
    {cover:'https://example.org/art.png'}, {cover:'../demo/index.html'}, {cover:'missing.webp'}]) {
    writeFileSync(list, JSON.stringify([demo, {...remote, ...changes}]));
    assert.notEqual(run(dir, '--check').status, 0, JSON.stringify(changes));
  }
  writeFileSync(list, JSON.stringify([{...demo, openInNewTab:true}]));
  assert.notEqual(run(dir, '--check').status, 0);
});

test('NetHack Lantern has a local cover and launches the separate site', () => {
  const game = externalGames.find(game => game.id === 'nethack-lantern');
  assert.equal(game.url, 'https://nethack.craigchandler.xyz/');
  assert.equal(launchLink(game).target, '_blank');
  assert.deepEqual(readdirSync(join(root, 'docs', game.id)), ['cover.webp']);
  assert.equal(game.cover, 'cover.webp');
});

// Use the real service worker with an in-memory network and cache. Simulate
// both the custom domain and the repository subdirectory before DNS goes live.
for (const base of ['https://play.craigchandler.xyz/', 'https://craigchandler.github.io/craigs-arcade/']) {
  test('offline homepage, game links and all listed assets at ' + base, async () => {
    const handlers = new Map();
    const entries = new Map();
    const self = {
      registration:{scope:base}, clients:{async claim() {}}, async skipWaiting() {},
      addEventListener(event, handler) { handlers.set(event, handler); }
    };
    const requests = [];
    let offline = false;
    const fileFor = url => {
      assert.ok(url.startsWith(base), url);
      const path = decodeURIComponent(url.slice(base.length));
      return read(url.endsWith('/') ? path+'index.html' : path);
    };
    async function fetch(req) {
      requests.push(req.url || req);
      if (offline) throw new TypeError('Network unavailable');
      return new Response(fileFor(req.url || req));
    }
    const cache = {
      async addAll(urls) {
        for (const url of urls) await this.put(url, await fetch(url));
      },
      async put(url, response) { entries.set(url.url || url, await response.arrayBuffer()); },
      async match(url) { return entries.has(url) ? new Response(entries.get(url)) : undefined; }
    };
    const caches = {async open() { return cache; }, async keys() { return []; }};
    runInNewContext(read('sw.js').toString(), {self, caches, fetch, URL, Response});
    async function dispatch(name, path='') {
      const tasks = [];
      let response;
      handlers.get(name)({
        request:new Request(new URL(path,base)),
        waitUntil(job) { tasks.push(job); },
        respondWith(job) { response = job; }
      });
      await Promise.all(tasks);
      return response;
    }
    await dispatch('install');
    await dispatch('activate');
    for (const game of externalGames) {
      assert.equal(await dispatch('fetch', game.url), undefined);
      const folder = base + game.id + '/';
      assert.deepEqual(requests.filter(path => path.startsWith(folder)), game.cover ? [folder + game.cover] : []);
    }
    assert.ok(requests.every(path => path.startsWith(base)), 'No off-site requests, even failed ones');
    offline = true;
    const paths = ['./', 'index.html', 'games.json', 'arcade.js', 'catalogue.mjs', 'arcade.css', 'manifest.webmanifest'];
    for (const game of games) {
      const folder = game.id + '/';
      if (!game.url) paths.push(folder, folder+'index.html');
      for (const file of [game.cover, ...(game.assets || [])].filter(Boolean)) paths.push(folder + file);
    }
    const bloomRooms = read('block-bloom/online.mjs').toString().match(/(pocket-golf\/rooms\.mjs\?v=\d+)/)[1];
    const sharedRooms = await dispatch('fetch',bloomRooms);
    assert.deepEqual(Buffer.from(await sharedRooms.arrayBuffer()),read('pocket-golf/rooms.mjs'));
    const script = read('pool/index.html').toString().match(/src="(rooms\.js\?v=\d+)"/)[1];
    const roomResponse = await dispatch('fetch','pool/'+script);
    assert.deepEqual(Buffer.from(await roomResponse.arrayBuffer()),read('pool/rooms.js'));
    const relay = read('pool/rooms.js').toString().match(/import\('\.\/(relay\.mjs\?v=\d+)'\)/)[1];
    const relayResponse = await dispatch('fetch','pool/'+relay);
    assert.deepEqual(Buffer.from(await relayResponse.arrayBuffer()),read('pool/relay.mjs'));
    for (const path of paths) {
      const response = await dispatch('fetch', path);
      assert.ok(response?.ok, path);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), fileFor(new URL(path, base).href), path);
    }
  });
}
