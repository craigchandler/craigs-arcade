import { biomes, monsters, upgrades, training, loot, blessings } from './data.mjs';

export const MAX_HP = 4;
export const journalKeys = [...biomes.map(b => b.name), ...Object.keys(monsters), ...Object.keys(loot)];
export const slots = [...new Set(Object.values(training).map(t => t.slot))];
const validInt = (n, max = 1e9) => Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;

export function profile(data) {
  const levels = {};
  for (const [id, item] of Object.entries(upgrades)) levels[id] = validInt(data?.levels?.[id], item.costs.length);
  const validList = (items,keys) => Array.isArray(items) ? [...new Set(items.filter(k => keys.includes(k)))] : [];
  const known = validList(data?.known,journalKeys);
  const owned = validList(data?.owned,Object.keys(training));
  const loadout = {};
  for (const slot of slots) {
    const id = data?.loadout?.[slot];
    if (owned.includes(id) && training[id].slot === slot) loadout[slot] = id;
  }
  return { levels, known, owned, loadout, bank: validInt(data?.bank), trips: validInt(data?.trips),
    best: validInt(data?.best), muted: data?.muted === true };
}

export function requirement(save,id) {
  const key = training[id].requires;
  if (!key || save.known.includes(key) || save.owned.includes(id)) return '';
  if (monsters[key]) return 'Encounter ' + monsters[key].name;
  if (loot[key]) return (loot[key].relic ? 'Bank ' : 'Collect ') + loot[key].name;
  return 'Explore ' + key;
}

export function equip(save,id) {
  if (!save.owned.includes(id)) return false;
  const slot = training[id].slot;
  if (save.loadout[slot] === id) delete save.loadout[slot];
  else save.loadout[slot] = id;
  return true;
}

export function purchase(save,id) {
  const isTraining = Object.hasOwn(training,id);
  if (isTraining && (save.owned.includes(id) || requirement(save,id))) return false;
  const price = isTraining ? training[id].price : upgrades[id]?.costs?.[save.levels[id]];
  if (!price || price > save.bank) return false;
  save.bank -= price;
  if (isTraining) {
    save.owned.push(id);
    equip(save,id);
  } else save.levels[id]++;
  return true;
}

export const trained = (r,id) => r.loadout[training[id].slot] === id;
export const maxHealth = r => MAX_HP + (training[r.loadout.trade]?.hearts || 0);
export const recovery = r => training[r.loadout.trade]?.recovery ?? 0.35;
export const perk = (r,id,field) => r.perks.includes(id) ? blessings[id][field] : 0;
export const capacity = r => 12 + r.levels.pack * upgrades.pack.slots + perk(r,'satchel','slots') +
  (training[r.loadout.guard]?.slots || 0) + (training[r.loadout.trade]?.slots || 0);

export function tradeProgress(r) {
  switch (r.loadout.trade) {
    case 'mapping': return Math.min(r.cleared.size,training.mapping.limit) + '/18 clearings';
    case 'bounty': return r.bounty + '/54 bounty coins';
    case 'set': return r.gems.size + '/5 gem types';
    default: return '';
  }
}

// Bonuses use the unmodified haul independently. Trade contracts pay only
// on a safe return and are never multiplied by a waystone or rescue rate.
function premium(r,base) {
  const def = training[r.loadout.trade];
  switch (r.loadout.trade) {
    case 'mapping': return Math.min(r.cleared.size,def.limit)*def.coins;
    case 'bounty': return r.bounty;
    case 'set': return Math.max(0,r.gems.size-3)*def.coins;
    case 'curator': return Math.floor(def.bonus * r.bag.reduce((sum,k) => sum + (loot[k].relic ? loot[k].value : 0),0));
    case 'gamble': return Math.min(def.cap,Math.floor(base*def.bonus));
    default: return 0;
  }
}

export function appraisal(r) {
  const base = r.bag.reduce((sum,id) => sum + loot[id].value,0);
  const gold = Math.min(blessings.luck.cap,Math.floor(base*perk(r,'luck','bonus')));
  const bonus = premium(r,base);
  return { base, gold, bonus, total:base+gold+bonus, rescued:Math.floor((base+gold)*recovery(r)) };
}
export const value = r => appraisal(r).total;

export function settle(r, save) {
  if (!r.outcome || r.settled) return;
  r.settled = true;
  const safe = r.outcome === 'home';
  const {total,rescued,bonus,gold} = appraisal(r);
  const amount = safe ? total : rescued;
  const entries = new Set(r.finds);
  if (safe) for (const id of r.bag) if (loot[id].relic) entries.add(id);
  const fresh = [...entries].filter(k => !save.known.includes(k));
  const unlocked = Object.keys(training).filter(id => fresh.includes(training[id].requires));
  save.known.push(...fresh);
  save.bank += amount;
  if (safe) save.best = Math.max(save.best,amount);
  save.trips++;
  return { safe, amount, fresh, unlocked, bonus:safe ? bonus : 0, gold:safe ? gold : 0 };
}
