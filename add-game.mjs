// Optional importer for a self-contained HTML file. No npm packages needed.
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync, renameSync,
         rmSync, statSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), 'docs');
const file = join(site, 'games.json');
const games = JSON.parse(readFileSync(file, 'utf8'));
const [source, title, category, count, artwork] = process.argv.slice(2);

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function validate() {
  check(Array.isArray(games) && games.length, 'The catalogue must be a non-empty array.');
  const used = new Set();
  for (const game of games) {
    check(typeof game?.id === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(game.id || ''), 'Invalid game id ' + game?.id);
    check(!used.has(game.id), 'Duplicate game id ' + game.id);
    used.add(game.id);
    check(typeof game.title === 'string' && game.title.trim(), 'Missing title for ' + game.id);
    check(typeof game.category === 'string' && game.category.trim(), 'Missing category for ' + game.id);
    check(Number.isInteger(game.players) && game.players > 0, 'Bad player count for ' + game.id);
    if (game.minPlayers !== undefined) {
      check(Number.isInteger(game.minPlayers) && game.minPlayers > 0 && game.minPlayers < game.players,
        'Bad player range for ' + game.id);
    }
    check(game.assets === undefined || Array.isArray(game.assets), 'Invalid asset list for ' + game.id);
    const files = ['index.html', ...(game.assets || [])];
    if (game.cover !== undefined) files.push(game.cover);
    for (const name of files) {
      check(typeof name === 'string' && !/[\\:?#]/.test(name) &&
        name.split('/').every(part => part && part !== '.' && part !== '..'),
        'Expected a relative file path for ' + game.id + ', got ' + name);
      const path = join(site, game.id, name);
      check(existsSync(path) && statSync(path).isFile(), 'Missing ' + game.id + '/' + name);
    }
  }
  console.log('Checked ' + games.length + ' games and all listed files.');
}

// Mirror the early redirect on the launcher. Keep the source file untouched.
function withHttps(html) {
  const redirect = `<script id="arcade-https">if (location.origin === 'http://play.craigchandler.xyz') location.replace(location.href.replace(/^http:/, 'https:'));</script>`;
  if (html.includes(redirect)) return html;
  const start = /<head\b[^>]*>/i.exec(html) || /<html\b[^>]*>/i.exec(html) || /<!doctype html[^>]*>/i.exec(html);
  check(start, 'Expected a game with an HTML document start.');
  const at = start.index + start[0].length;
  return html.slice(0, at) + redirect + html.slice(at);
}

function add() {
  check(source && /\.html?$/i.test(source) && title?.trim() && category?.trim() &&
    /^[1-9][0-9]*$/.test(count) && process.argv.length <= 7,
    'Usage: node add-game.mjs file.html "Game title" "Category" 1 [cover.webp]');
  const id = title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  check(id, 'Use at least one English letter or digit in the title.');
  const folder = join(site, id);
  check(!existsSync(folder) && !games.some(game => game.id === id), 'Already in use: ' + id);
  const html = readFileSync(source, 'utf8');
  check(/<html[\s>]|<!doctype html/i.test(html), 'Choose a self-contained HTML game.');
  const game = {id, title:title.trim(), category:category.trim(), players:Number(count)};
  if (artwork) {
    const ext = extname(artwork).toLowerCase();
    check(['.webp','.png','.jpg','.jpeg','.avif'].includes(ext) && statSync(artwork).isFile(), 'Invalid cover image');
    game.cover = 'cover' + ext;
  }
  const temporary = file + '.' + process.pid + '.tmp';
  mkdirSync(folder);
  try {
    writeFileSync(join(folder, 'index.html'), withHttps(html), {flag:'wx'});
    if (artwork) copyFileSync(artwork, join(folder, game.cover));
    games.push(game);
    validate();
    writeFileSync(temporary, JSON.stringify(games, null, 2) + '\n', {flag:'wx'});
    renameSync(temporary, file);
  } catch (error) {
    rmSync(temporary, {force:true});
    rmSync(folder, {recursive:true, force:true});
    throw error;
  }
  console.log('Added ' + game.title + ' at /' + id + '/. Check the return link, test locally and publish docs on main.');
}

try {
  validate();
  if (source !== '--check') add();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
