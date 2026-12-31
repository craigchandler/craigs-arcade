import { biomes, sealQuests, monsters, upgrades, training, loot, blessings, sealBonus, campLoot, gemGrade, gemSectors, roundHealth } from './data.mjs';

import {guardians,paths,technique,buildings,cargo,feats} from './atlas.mjs';

export const MAX_HP = 4;
export const journalKeys = [...biomes.map(b => b.name), ...Object.keys(monsters), ...Object.keys(guardians), ...Object.keys(loot)];
export const slots = [...new Set(Object.values(training).map(t => t.slot))];
const validInt = (n, max = 1e9) => Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;

// Keep the original v2 rank conversion independent of current shop prices.
export function readSave(data) {
  if (!data || data.version >= 2) return profile(data);
  const levels = { ...data.levels };
  for (const id of Object.keys(upgrades)) {
    if (!upgrades[id].gate) levels[id] = [0,2,5][validInt(levels[id],2)];
  }
  return profile({ ...data,levels });
}

export const startingTime = level => 45 + level*upgrades.flask.seconds;
export const packSize = level => 12 + level*upgrades.pack.slots;
export const pickupReach = level => 1.04 + level*upgrades.glove.reach;
export const masteryGoals = [0,2,5];
export const practiceItems = 4;
export function skill(id,practice = 0) {
  const def = { ...training[id] };
  def.rank = masteryGoals.filter(n => practice >= n).length;
  for (const [key,values] of Object.entries(def.ranks)) def[key] = values[def.rank-1];
  def.effect = def.describe(def);
  return def;
}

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
  const practice = {};
  for (const id of owned) practice[id] = validInt(data?.practice?.[id],masteryGoals.at(-1));
  const records = (obj,keys,limit) => Object.fromEntries(keys.map(k=>[k,validInt(obj?.[k],limit)]));
  const research = records(data?.research,Object.keys(monsters),3);
  const branches = records(data?.branches,Object.keys(paths),3);
  const path=Object.hasOwn(paths,data?.path) && branches[data.path] ? data.path : '';
  const harvest = gemSectors.map((_,i) => validInt(data?.harvest?.[i],campLoot.grades.at(-1).after));
  const paidSeeds = Array.isArray(data?.paidSeeds) ?
    [...new Set(data.paidSeeds.filter(n => Number.isInteger(n) && n >= 0 && n < 1000000))] : [];
  const stats=records(data?.stats,['hauls','counters','bosses']);
  // Ward reductions use finer steps than older whole and quarter hearts.
  const hp=data?.health;
  const health=Number.isFinite(hp) && hp>0 && hp<=MAX_HP && roundHealth(hp)===hp ? hp : MAX_HP;
  return { version:3, health, harvest, paidSeeds, medals:validList(data?.medals,Object.keys(feats)), branches,path,research,stats,contracts:validInt(data?.contracts), levels, known, owned, loadout, practice, bank: validInt(data?.bank), trips: validInt(data?.trips),
    best: validInt(data?.best), muted: data?.muted === true };
}

export function requirement(save,id) {
  if (Object.hasOwn(upgrades,id)) {
    const n = save.levels[id], max = upgrades[id].costs.length;
    if (n >= max || max === 1) return '';
    const count = sealQuests.filter(q => save.known.includes(q.seal)).length;
    if (id==='infirmary' && n>count) return n===1 ? 'Bank your first seal' : 'Bank 2 different seals';
    if (n >= max*0.8 && count < 2) return 'Bank 2 different seals';
    if (n >= max*0.5 && !count) return 'Bank your first seal';
    return '';
  }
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
  if ((!isTraining && !Object.hasOwn(upgrades,id)) || save.owned.includes(id) || requirement(save,id)) return false;
  const price = isTraining ? training[id].price : upgrades[id]?.costs?.[save.levels[id]];
  if (!price || price > save.bank) return false;
  save.bank -= price;
  if (isTraining) {
    save.owned.push(id);
    save.practice[id] = 0;
    equip(save,id);
  } else save.levels[id]++;
  return true;
}

export const trained = (r,id) => r.loadout[training[id].slot] === id;
export const maxHealth = r => MAX_HP + (training[r.loadout.trade]?.hearts || 0);
export const campHealing = rank => 1 + rank;
export const recovery = r => r.skills[r.loadout.trade]?.recovery ?? (r.base.has('Vault') ? 0.45 : 0.35);
export const perk = (r,id,field) => r.perks.includes(id) ? blessings[id][field] : 0;
export const capacity = r => (technique(r,'hunter',2) && r.gems.size>=3 ? 2 : 0) + packSize(r.levels.pack) + perk(r,'satchel','slots') +
  (r.skills[r.loadout.guard]?.slots || 0) + (r.skills[r.loadout.trade]?.slots || 0);

export function tradeProgress(r) {
  switch (r.loadout.trade) {
    case 'mapping': return Math.min(r.cleared.size,r.skills.mapping.limit) + '/' + r.skills.mapping.limit + ' clearings';
    case 'bounty': return r.bounty + '/' + r.skills.bounty.cap + ' bounty coins';
    case 'set': return r.gems.size + '/5 gem types';
    default: return '';
  }
}

// Bonuses use the unmodified haul independently. Trade contracts pay only
// on a safe return and are never multiplied by a waystone or rescue rate.
function premium(r,base) {
  const def = r.skills[r.loadout.trade];
  switch (r.loadout.trade) {
    case 'mapping': return Math.min(r.cleared.size,def.limit)*def.coins;
    case 'bounty': return r.bounty;
    case 'set': return Math.max(0,r.gems.size-3)*def.coins;
    case 'curator': return Math.floor(def.bonus * r.bag.reduce((sum,k) => sum + (loot[k].relic ? loot[k].value : 0),0));
    case 'gamble': return Math.min(def.cap,Math.floor(base*def.bonus));
    default: return 0;
  }
}

export function packValue(r,index) {
  return r.sources[index]?.worth ?? loot[r.bag[index]].value;
}

export function appraisal(r) {
  const base = r.bag.reduce((sum,id,i) => sum + packValue(r,i),r.pressed);
  const moon = r.weather==='moon' ? Math.floor(base*0.25) : 0;
  const delivery = r.bag.some(id => loot[id].seal) ? sealBonus : 0;
  const contract = r.contract.done(r) ? r.contract.coins : 0;
  const gold = Math.min(blessings.luck.cap,Math.floor(base*perk(r,'luck','bonus')));
  const bonus = premium(r,base);
  return { base, gold, bonus, moon, contract, delivery, total:base+gold+bonus+moon+contract+delivery,
    rescued:Math.floor((base+gold)*recovery(r)) };
}
export const value = r => appraisal(r).total;

export function settle(r, save) {
  if (!r.outcome || r.settled) return;
  r.settled = true;
  const safe = r.outcome === 'home';
  const {total,rescued,bonus,gold,moon,contract,delivery} = appraisal(r);
  const amount = safe ? total : rescued;
  const entries = new Set(r.finds);
  if (safe) for (const id of r.bag) if (loot[id].relic) entries.add(id);
  const fresh = [...entries].filter(k => !save.known.includes(k));
  const unlocked = Object.keys(training).filter(id => fresh.includes(training[id].requires));
  save.known.push(...fresh);
  save.bank += amount;
  const thinning = [];
  if (safe) {
    save.best = Math.max(save.best,amount);
    const before = save.harvest.map(n => gemGrade(n));
    for (const item of [...r.sources,...r.pressedSources]) {
      if (item.sector === undefined) continue;
      save.harvest[item.sector] = Math.min(campLoot.grades.at(-1).after,save.harvest[item.sector]+1);
    }
    save.harvest.forEach((n,i) => {
      if (gemGrade(n) !== before[i]) thinning.push(i);
    });
  }
  const promoted = [];
  if (safe && cargo(r) >= practiceItems) {
    for (const id of Object.values(r.loadout)) {
      if (!save.owned.includes(id) || save.practice[id] >= masteryGoals.at(-1)) continue;
      if (masteryGoals.includes(++save.practice[id])) promoted.push(id);
    }
  }
  save.stats.counters+=r.counters;
  save.stats.bosses+=r.defeated.length;
  for (const id of r.studied) save.research[id]=Math.min(3,save.research[id]+1);
  if (safe && contract) {
    save.contracts++;
    if (!save.paidSeeds.includes(r.seed)) save.paidSeeds.push(r.seed);
  }
  if (safe && cargo(r)>=6) save.stats.hauls++;
  const built=buildings.filter(b=>b.ready(save) && !r.base.has(b.building)).map(b=>b.building);
  const medals = safe && r.known.has('star') ?
    Object.keys(feats).filter(k=>!save.medals.includes(k) && feats[k].done(r)) : [];
  save.medals.push(...medals);
  // One stay per completed expedition, including rescues. Changing gear,
  // replaying a seed or opening the page again never grants another rest.
  save.health = Math.min(maxHealth(r),roundHealth(r.player.health + campHealing(r.levels.infirmary)));
  const healed = roundHealth(save.health - r.player.health);
  save.trips++;
  return { safe, healed, thinning, promoted, built, medals, moon:safe ? moon : 0, contract:safe ? contract : 0,
    delivery:safe ? delivery : 0, amount, fresh, unlocked, bonus:safe ? bonus : 0, gold:safe ? gold : 0 };
}
