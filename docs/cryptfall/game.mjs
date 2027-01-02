import {card, pack, suits, shuffle, play, replay, start, effect, cardsNeeded, canFlee, canStrike, outcome, MAX_HP} from './dungeon.mjs';

const $ = id => document.getElementById(id);
const key = 'cryptfall.v1';
const symbols = {S:'♠', D:'♦', C:'♣', H:'♥'};
let run, state, selected, muted = false, backDesign = 'back';
try {
  const saved = JSON.parse(localStorage.getItem(key));
  state = replay(saved);
  run = {deck:saved.deck, moves:saved.moves, rules:state.rules};
  muted = saved.muted === true;
  if (['raven','dragon'].includes(saved.backDesign)) backDesign = saved.backDesign;
} catch {
  run = {deck:shuffle(true), moves:[], rules:'custom'};
  state = start(run.deck, run.rules);
}

function save() {
  try { localStorage.setItem(key, JSON.stringify({...run, muted, backDesign})); }
  catch { /* The run remains playable in memory. */ }
}

// Short, gesture-triggered sound effects. No network or audio files needed.
let audio;
function sound(type) {
  if (muted || !window.AudioContext) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const [from, to, duration] = ({
      select:[320, 150, .07], monster:[132, 36, .27], potion:[440, 1150, .26],
      weapon:[1420, 720, .32], flee:[240, 60, .3], undo:[130, 380, .15]
    })[type];
    const osc = audio.createOscillator(), volume = audio.createGain(), now = audio.currentTime;
    osc.type = type === 'monster' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(to, now+duration);
    volume.gain.setValueAtTime(.001, now);
    volume.gain.exponentialRampToValueAtTime(type === 'monster' ? .23 : .08, now+.008);
    volume.gain.exponentialRampToValueAtTime(.001, now+duration);
    osc.connect(volume).connect(audio.destination);
    osc.start(now);
    osc.stop(now+duration);
  } catch { /* Audio is optional. */ }
}

function soundLabel() {
  $('sound').title = muted ? 'Enable sound' : 'Mute sound';
  $('sound').setAttribute('aria-label', $('sound').title);
  $('sound').querySelector('use').setAttribute('href', muted ? '#mute' : '#volume');
}
$('sound').onclick = () => {
  muted = !muted;
  soundLabel();
  sound('select');
  save();
};

function description(id) {
  const {kind, value} = card(id);
  if (kind === 'weapon') return (state.rules === 'custom' ? '+' : '')+value+' power';
  return kind === 'monster' ? value+' damage' : '+'+value+' health';
}

function cardLabel(id) {
  const {name, rank, suit} = card(id);
  return rank+' of '+suits[suit]+', '+name+', '+description(id);
}

function artwork(id) {
  const {suit, rank, name, column, row, art, kind} = card(id);
  const icon = {monster:'skull', potion:'heart', weapon:'blade'}[kind];
  const corner = position => `<svg class="corner ${position}" viewBox="0 0 40 40" stroke-width="1.25">
    <path d="M1 1h32q6 0 6 6v32M10 1q6 3 6 9 8-1 14 10-1-5 6-7M25 2q10 2 13 13M39 31q-6-2-8-8"/>
    <path fill="currentColor" d="m22 6 7 2 4 8-7-3zM12 4l-9 1 6 1z"/>
  </svg>`;
  return `<span class="art" style="--art:url(${art}.webp);--x:${[.4,50,99.6][column]}%;--y:${row ? 99.4 : .6}%"></span>
    <span class="rank">${rank}<span>${symbols[suit]}</span></span>
    ${corner('')}${corner('low')}${corner('low last')}
    <span class="divider"><i></i></span>
    <span class="title">${name}</span>
    <span class="detail"><svg><use href="#${icon}"/></svg>${description(id)}</span>`;
}

function deal() {
  state.slots.forEach((id, i) => {
    const slot = $('cards').children[i];
    if (!id) return slot.replaceChildren();
    if (slot.firstChild?.dataset.id === id) return;
    const button = document.createElement('button');
    button.dataset.id = id;
    button.className = 'card deal '+id[0];
    button.style.animationDelay = i*45+'ms';
    button.setAttribute('aria-label', cardLabel(id));
    button.innerHTML = artwork(id);
    button.onclick = () => {
      selected = selected === id ? null : id;
      feedback('');
      sound('select');
      decisions();
    };
    slot.replaceChildren(button);
  });
}

function decisions() {
  for (const button of $('cards').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.dataset.id === selected);
  }
  $('flee').hidden = !!selected;
  $('use').hidden = !selected;
  $('bare').hidden = true;
  if (!selected) {
    const needed = cardsNeeded(state);
    $('hint').textContent = !state.deck.length ? 'Clear the last '+(needed === 1 ? 'card' : 'two cards')+' to escape.' :
      'Choose '+needed+(needed === 1 ? ' card' : ' cards')+' to clear the room.';
    $('flee').disabled = !canFlee(state);
    $('flee').title = state.taken ? 'You have already played a card' :
      state.fled ? 'You cannot flee twice in a row' : state.deck.length < 4 ? 'Too few cards left' : 'Return all four cards to the bottom of the deck';
    return;
  }

  const {kind, value, name} = card(selected);
  if (kind === 'monster') {
    const loss = n => n >= state.hp ? 'Lethal' : n ? '−'+n+' HP' : 'No damage';
    const armed = canStrike(state, selected);
    $('use').hidden = state.power > 0 && !armed;
    $('bare').hidden = !state.power;
    $('bare').textContent = 'Bare · '+loss(value);
    if ($('use').hidden) {
      $('hint').textContent = 'Rank '+value+' > '+state.limit+' · Bare hands only';
      return;
    }
    const {health, power} = effect(state, selected);
    if (!armed) $('hint').textContent = name+' · Bare-handed attack';
    else if (state.rules === 'original') $('hint').textContent = name+' · Next hit ≤ '+value;
    else $('hint').textContent = name+' · '+(state.power+power ? (state.power+power)+' power after strike' : 'Weapon will break');
    $('use').textContent = 'Fight · '+loss(-health);
    return;
  }
  const {health, power} = effect(state, selected);
  if (kind === 'weapon') {
    $('hint').textContent = name+' · '+state.power+' → '+(state.power+power)+' power';
    $('use').textContent = !state.power ? 'Equip' : state.rules === 'original' ? 'Replace' : 'Reforge';
  } else {
    $('hint').textContent = state.drank ? 'Potion already used this room.' :
      !health ? 'Already at full health.' : name+' · '+state.hp+' → '+(state.hp+health)+' health';
    $('use').textContent = health ? 'Drink · +'+health+' HP' : 'Discard potion';
  }
}

function render() {
  selected = null;
  const original = state.rules === 'original';
  const mode = original ? 'Original' : 'Custom';
  $('mode').textContent = mode;
  $('restart').setAttribute('aria-label', mode+' weapon rules. New game and rules');
  $('customHelp').hidden = original;
  $('originalHelp').hidden = !original;
  $('room').textContent = 'Room '+state.room;
  $('hp').textContent = state.hp;
  $('fill').style.width = (100*state.hp/MAX_HP)+'%';
  $('weapon').textContent = state.power ? card(state.weapon).name+' ' : 'Bare hands';
  $('weaponLabel').textContent = !original || !state.power ? 'Weapon' :
    state.limit === null ? 'Any rank' : 'Rank ≤ '+state.limit;
  if (state.power) {
    const strength = document.createElement('b');
    strength.textContent = state.power;
    $('weapon').append(strength);
  }
  $('count').textContent = state.deck.length;
  $('deck').setAttribute('aria-label', 'View deck, '+state.deck.length+' cards left');
  $('undo').disabled = !run.moves.length;
  document.querySelector('.pips').innerHTML = '<i class="lit"></i>'.repeat(state.taken) + '<i></i>'.repeat(cardsNeeded(state));
  deal();
  decisions();
  const result = outcome(state);
  if (result) {
    $('result').textContent = result;
    const cleared = pack.length - state.deck.length - state.slots.filter(Boolean).length;
    $('summary').textContent = state.hp ? 'You escaped the crypt with '+state.hp+' health.' :
      'You fell in room '+state.room+' after playing '+cleared+' of 44 cards.';
    $('end').showModal();
  }
  save();
}

let feedbackTimer;
function feedback(message) {
  clearTimeout(feedbackTimer);
  $('feedback').textContent = message;
  if (message) feedbackTimer = setTimeout(() => $('feedback').textContent = '', 1900);
}

function commit(action) {
  const old = state;
  state = play(old, action);
  run.moves.push(action);
  sound(action === 'flee' ? 'flee' : card(action.id).kind);
  const delta = state.hp - old.hp;
  feedback(action === 'flee' ? 'Room avoided' : delta ? (delta > 0 ? '+' : '−')+Math.abs(delta)+' health' :
    card(action.id).kind === 'weapon' ? card(action.id).name+' equipped' :
    card(action.id).kind === 'potion' ? 'Potion discarded' : 'Hit blocked');
  render();
  if (!outcome(state) && document.activeElement === document.body) {
    $('cards').querySelector('button')?.focus({preventScroll:true});
  }
}

function undo() {
  if (!run.moves.length) return;
  run.moves.pop();
  state = replay(run);
  sound('undo');
  feedback('Move undone');
  render();
}

$('use').onclick = () => commit({id:selected});
$('bare').onclick = () => commit({id:selected, bare:true});
$('flee').onclick = () => commit('flee');
$('undo').onclick = undo;
$('takeBack').onclick = () => { $('end').close(); undo(); };
$('end').oncancel = event => event.preventDefault();
$('help').onclick = () => $('rules').showModal();
function chooseRules() {
  document.querySelector('input[value="'+state.rules+'"]').checked = true;
  $('warning').hidden = !run.moves.length || !!outcome(state);
  $('confirm').showModal();
}
$('restart').onclick = chooseRules;
for (const button of document.querySelectorAll('.choose')) button.onclick = chooseRules;
for (const button of document.querySelectorAll('.close')) button.onclick = () => button.closest('dialog').close();
$('confirm').querySelector('.new').onclick = () => {
  const rules = $('confirm').querySelector('input:checked').value;
  $('confirm').close();
  $('rules').close();
  $('end').close();
  run = {deck:shuffle(), moves:[], rules};
  state = start(run.deck, rules);
  // The same diamond can be dealt back to its previous slot with a different label.
  for (const slot of $('cards').children) slot.replaceChildren();
  for (const [i, button] of [...$('ranks').children].entries()) {
    button.setAttribute('aria-label', cardLabel(pack[i]));
  }
  sound('select');
  feedback('');
  render();
};

// Browse by suit and rank without revealing the draw order.
let index = 0;
function applyBack() {
  document.documentElement.style.setProperty('--back', 'url('+backDesign+'.webp)');
  for (const button of $('backs').children) {
    button.setAttribute('aria-pressed', button.dataset.back === backDesign);
  }
}
for (const button of $('backs').children) {
  button.onclick = () => {
    backDesign = button.dataset.back;
    applyBack();
    inspect(index, true);
    save();
  };
}
function inspect(i, back = false) {
  index = (i + pack.length) % pack.length;
  const id = pack[index];
  const location = state.deck.includes(id) ? 'In deck' : state.slots.includes(id) ? 'In room' :
    id === state.weapon ? 'Equipped' : 'Played';
  $('inspect').innerHTML = back ? '<span class="back"></span>' : '<span class="card '+id[0]+'">'+artwork(id)+'</span>';
  $('location').textContent = back ? 'Choose a card back' : cardLabel(id)+' · '+location;
  for (const button of $('suits').children) {
    button.setAttribute('aria-pressed', button.dataset.suit === id[0]);
  }
  for (const [j, button] of [...$('ranks').children].entries()) {
    button.dataset.suit = pack[j][0] === id[0] ? 'active' : 'other';
    button.setAttribute('aria-pressed', !back && j === index);
  }
}
for (const [suit, name] of Object.entries(suits)) {
  const button = document.createElement('button');
  button.dataset.suit = suit;
  button.setAttribute('aria-label', name);
  button.textContent = symbols[suit];
  if ('DH'.includes(suit)) button.className = 'red';
  button.onclick = () => {
    const id = suit + card(pack[index]).value;
    inspect(pack.indexOf(pack.includes(id) ? id : suit+'10'));
  };
  $('suits').append(button);
}
pack.forEach((id, i) => {
  const {rank, suit} = card(id);
  const button = document.createElement('button');
  button.innerHTML = rank+'<span>'+symbols[suit]+'</span>';
  button.setAttribute('aria-label', cardLabel(id));
  if ('DH'.includes(suit)) button.className = 'red';
  if (rank === '2') button.style.gridColumnStart = 1;
  button.onclick = () => inspect(i);
  $('ranks').append(button);
});
$('deck').onclick = () => {
  inspect(index, true);
  $('gallery').showModal();
};
$('prev').onclick = () => inspect(index-1);
$('next').onclick = () => inspect(index+1);
$('inspect').onclick = () => inspect(index, !$('inspect').querySelector('.back'));
document.addEventListener('keydown', event => {
  if ($('gallery').open) {
    if (event.key === 'ArrowLeft') inspect(index-1);
    if (event.key === 'ArrowRight') inspect(index+1);
  } else if (!document.querySelector('dialog[open]') && event.key === 'Escape') {
    selected = null;
    decisions();
  }
});

for (let i = 0; i < 4; i++) {
  const slot = document.createElement('div');
  slot.className = 'slot';
  $('cards').append(slot);
}
soundLabel();
applyBack();
render();
