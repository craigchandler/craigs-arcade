export const MAX_HP = 20;
export const MAX_POWER = 12;
export const WEAR = 2;
export const suits = {S:'Spades', D:'Diamonds', C:'Clubs', H:'Hearts'};
const names = {
  S:['Hollow', 'Dire Wolf', 'Frost Wyrm', 'Death Knight', 'Ice Queen', 'Lich King'],
  C:['Night Bat', 'Wraith', 'Deep Horror', 'Dark Jester', 'Dusk Queen', 'Demon King'],
  D:['Dagger', 'Sunblade', 'War Axe'],
  H:['Tonic', 'Elixir', 'Ambrosia']
};

export function card(id) {
  const suit = id[0];
  const value = Number(id.slice(1));
  const rank = [null, 'J', 'Q', 'K', 'A'][value - 10] || String(value);
  const court = value >= 11 && value <= 13;
  const kind = suit === 'H' ? 'potion' : suit === 'D' ? 'weapon' : 'monster';
  const column = court ? value - 11 : value <= 4 ? 0 : value <= 7 ? 1 : 2;
  const row = suit === 'C' || suit === 'H' ? 1 : 0;
  const art = court ? 'court' : kind === 'monster' ? 'beasts' : 'relics';
  return {id, suit, value, rank, kind, column, row, art, name:names[suit][column + (court ? 3 : 0)]};
}

export const pack = Object.keys(suits).flatMap(suit =>
  Array.from({length:'SC'.includes(suit) ? 13 : 9}, (_, i) => suit + (i + 2)));

export function shuffle(firstRun = false) {
  const deck = [...pack];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  // Teach the four suits together, with a safe weapon → monster → potion opening.
  const opening = firstRun ? ['S11', 'D7', 'C6', 'H5'] :
    Object.keys(suits).map(suit => deck.find(id => id[0] === suit));
  return [...opening, ...deck.filter(id => !opening.includes(id))];
}

export function start(deck, rules = 'custom') {
  if (rules !== 'custom' && rules !== 'original') throw Error('Unknown weapon rules');
  return {deck:deck.slice(4), slots:deck.slice(0, 4), room:1, taken:0, drank:false,
    hp:MAX_HP, power:0, weapon:null, limit:null, rules, fled:false};
}

export function cardsNeeded(state) {
  return state.deck.length ? 3 - state.taken : state.slots.filter(Boolean).length;
}

export function canFlee(state) {
  return state.hp > 0 && !state.fled && !state.taken && state.deck.length >= 4;
}

export function outcome(state) {
  return !state.hp ? 'Defeat' : !cardsNeeded(state) ? 'Victory' : null;
}

// A monster may be too strong for the current weapon even if it would block
// all the damage. Only the rank of the last armed strike sets the limit.
export function canStrike(state, id) {
  const {kind, value} = card(id);
  return kind === 'monster' && state.power > 0 && (state.limit === null || value <= state.limit);
}

export function effect(state, id, bare = false) {
  const {kind, value} = card(id);
  if (typeof bare !== 'boolean' || (bare && (!state.power || kind !== 'monster'))) throw Error('Invalid attack');
  if (kind === 'potion') return {health:state.drank ? 0 : Math.min(value, MAX_HP-state.hp), power:0};
  if (kind === 'weapon') {
    const power = state.rules === 'original' ? value : Math.min(MAX_POWER, state.power+value);
    return {health:0, power:power-state.power};
  }
  if (bare || !state.power) return {health:-value, power:0};
  if (!canStrike(state, id)) throw Error('Monster exceeds weapon limit');
  const wear = state.rules === 'custom' ? Math.min(state.power, WEAR) : 0;
  return {health:Math.min(0, state.power-value), power:-wear};
}

// Each action returns a new snapshot. Empty spaces stay put until the next deal.
export function play(state, action) {
  if (outcome(state)) throw Error('Run finished');
  if (action === 'flee') {
    if (!canFlee(state)) throw Error('Cannot flee');
    return {...state, fled:true, slots:state.deck.slice(0, 4), deck:state.deck.slice(4).concat(state.slots)};
  }
  const {id, bare} = action;
  const slot = state.slots.indexOf(id);
  if (!id || slot < 0) throw Error('Invalid move');
  const {health, power} = effect(state, id, bare);
  const next = {...state, slots:state.slots.slice(), taken:state.taken+1,
    hp:Math.max(0, state.hp+health), power:state.power+power};
  next.slots[slot] = null;
  const {kind, value} = card(id);
  if (kind === 'potion') next.drank = true;
  if (kind === 'weapon') {
    next.weapon = id;
    next.limit = null;
  }
  if (state.rules === 'original' && kind === 'monster' && state.power && !bare) next.limit = value;
  if (!next.power) next.weapon = null;
  if (next.taken === 3 && next.deck.length && next.hp) {
    next.deck = next.deck.slice();
    next.slots = next.slots.map(id => id || next.deck.shift() || null);
    next.room++;
    next.taken = 0;
    next.drank = false;
    next.fled = false;
  }
  return next;
}

// Persist the shuffled order and moves only. Replaying also restores undo history.
export function replay({deck, moves, rules}) {
  if (!Array.isArray(deck) || deck.length !== pack.length || !pack.every(id => deck.includes(id)) ||
      !Array.isArray(moves) || moves.length > pack.length * 2) throw Error('Invalid run');
  // Runs from the first release have no rules field and use Custom.
  return moves.reduce(play, start(deck, rules));
}
