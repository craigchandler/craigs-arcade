import { cardState, launchLink, localFile } from './catalogue.mjs';

const byId = id => document.getElementById(id);
const games = byId('games');
const random = byId('random');
const search = byId('search');
const favouriteKey = 'craigs-arcade.favourites.v1';
const favourites = new Set();
const entries = new Map();
let onlyFavourites = location.hash === '#favourites';
let installPrompt;

function syncFavourites() {
  try {
    const data = JSON.parse(localStorage.getItem(favouriteKey) || '[]');
    if (!Array.isArray(data)) return;
    favourites.clear();
    for (const id of data) favourites.add(id);
  } catch {
    byId('notice').hidden = false;
  }
}

function updateList() {
  byId('all').setAttribute('aria-pressed', !onlyFavourites);
  byId('favourites').setAttribute('aria-pressed', onlyFavourites);
  const query = search.value.trim();
  const filters = {favourites, onlyFavourites, query, online:navigator.onLine};
  let count = 0;
  for (const {game, card, launch, link} of entries.values()) {
    const {saved, visible, offline} = cardState(game, filters);
    card.querySelector('.save').setAttribute('aria-pressed', saved);
    card.hidden = !visible;
    if (offline) {
      launch.removeAttribute('href');
      launch.setAttribute('aria-disabled', 'true');
    } else if (!launch.hasAttribute('href')) {
      launch.href = link.href;
      launch.removeAttribute('aria-disabled');
    }
    if (!card.hidden) count++;
  }
  byId('empty').hidden = !onlyFavourites || !!query || count > 0 || !entries.size;
  byId('no-results').hidden = !query || count > 0 || !entries.size;
  random.disabled = !availableGames().length;
  random.title = onlyFavourites ? 'Play a random favourite' : 'Play a random game';
}

function availableGames() {
  return games.querySelectorAll('.card:not([hidden]) .launch[href]');
}

function changeFilter(value) {
  onlyFavourites = value;
  history.replaceState(null, '', location.pathname + location.search + (value ? '#favourites' : ''));
  updateList();
}

function addCard(game) {
  const card = byId('card').content.firstElementChild.cloneNode(true);
  const {id, title, minPlayers, players, category, cover} = game;
  let link;
  try { link = launchLink(game); }
  catch (error) { console.warn(error.message); return; }
  const launch = card.querySelector('.launch');
  Object.assign(launch, link);
  if (link.target) {
    const badge = card.querySelector('.external');
    badge.hidden = false;
    badge.title = link.target === '_blank' ? 'External game, opens in a new tab' : 'External game';
    badge.querySelector('.sr').textContent = badge.title;
  }
  card.querySelector('h2').textContent = title;
  card.querySelector('.category').textContent = category;
  const count = minPlayers ? minPlayers + '–' + players : players;
  card.querySelector('.players').textContent = count + (players === 1 ? ' player' : ' players');
  card.querySelector('.meta use').setAttribute('href', players === 1 ? '#solo' : '#group');
  const art = card.querySelector('img');
  function placeholder() {
    art.parentElement.classList.add('placeholder');
    art.src = 'assets/arcade.svg';
  }
  if (localFile(cover)) {
    art.addEventListener('error', placeholder, {once:true});
    art.src = './' + id + '/' + cover;
  } else placeholder();
  const save = card.querySelector('.save');
  save.setAttribute('aria-label', 'Favourite ' + title);
  save.addEventListener('click', () => {
    const added = !favourites.has(id);
    if (added) favourites.add(id);
    else favourites.delete(id);
    try {
      localStorage.setItem(favouriteKey, JSON.stringify([...favourites]));
      byId('notice').hidden = true;
    } catch {
      byId('notice').hidden = false;
    }
    byId('announcement').textContent = title + (added ? ' added to favourites.' : ' removed from favourites.');
    updateList();
    if (card.hidden) {
      const next = games.querySelector('.card:not([hidden]) .save');
      (next || (search.value.trim() ? search : byId('browse'))).focus({preventScroll:true});
    }
  });
  entries.set(id, {game, card, launch, link});
  games.append(card);
}

search.addEventListener('input', updateList);
window.addEventListener('online', updateList);
window.addEventListener('offline', updateList);
byId('all').onclick = () => changeFilter(false);
byId('favourites').onclick = () => changeFilter(true);
byId('browse').onclick = () => {
  changeFilter(false);
  byId('all').focus();
};
random.onclick = () => {
  const available = availableGames();
  if (available.length) available[Math.floor(Math.random() * available.length)].click();
};
byId('about').onclick = () => byId('about-info').showModal();
byId('install').onclick = async () => {
  if (!installPrompt) return byId('install-info').showModal();
  const ready = installPrompt;
  installPrompt = null;
  try { await ready.prompt(); }
  catch { byId('install-info').showModal(); }
};
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
  });
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installPrompt = e;
});
window.addEventListener('appinstalled', () => { byId('install').hidden = true; });
if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) byId('install').hidden = true;
window.addEventListener('storage', e => {
  if (e.key === favouriteKey || e.key === null) { syncFavourites(); updateList(); }
});
window.addEventListener('pageshow', e => {
  if (e.persisted) { syncFavourites(); updateList(); }
});

async function loadGames() {
  try {
    const response = await fetch('./games.json', {cache:'no-cache'});
    if (!response.ok) throw Error('Game catalogue unavailable');
    for (const game of await response.json()) {
      if (typeof game?.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(game.id) || entries.has(game.id) || !game.title) continue;
      addCard(game);
    }
    if (!entries.size) throw Error('No valid entries');
    syncFavourites();
    updateList();
  } catch (error) {
    console.error(error);
    byId('error').hidden = false;
  }
}
loadGames();

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline mode unavailable', error));
}
