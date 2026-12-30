'use strict';

const byId = id => document.getElementById(id);
const games = byId('games');
const random = byId('random');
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
  let count = 0;
  for (const [id, card] of entries) {
    const saved = favourites.has(id);
    card.querySelector('.save').setAttribute('aria-pressed', saved);
    card.hidden = onlyFavourites && !saved;
    if (!card.hidden) count++;
  }
  byId('empty').hidden = !onlyFavourites || count > 0 || !entries.size;
  random.disabled = count === 0;
  random.title = onlyFavourites ? 'Play a random favourite' : 'Play a random game';
}

function changeFilter(value) {
  onlyFavourites = value;
  history.replaceState(null, '', location.pathname + location.search + (value ? '#favourites' : ''));
  updateList();
}

function addCard(game) {
  const card = byId('card').content.firstElementChild.cloneNode(true);
  const {id, title, minPlayers, players, category, cover} = game;
  const url = './' + id + '/';
  const launch = card.querySelector('.launch');
  launch.href = url;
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
  if (cover) {
    art.addEventListener('error', placeholder, {once:true});
    art.src = url + cover;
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
      (next || byId('browse')).focus({preventScroll:true});
    }
  });
  entries.set(id, card);
  games.append(card);
}

byId('all').onclick = () => changeFilter(false);
byId('favourites').onclick = () => changeFilter(true);
byId('browse').onclick = () => {
  changeFilter(false);
  byId('all').focus();
};
random.onclick = () => {
  const available = [...entries.values()].filter(card => !card.hidden);
  if (available.length) available[Math.floor(Math.random() * available.length)].querySelector('.launch').click();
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
      if (!/^[a-z0-9-]+$/.test(game?.id || '') || entries.has(game.id) || !game.title) continue;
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
