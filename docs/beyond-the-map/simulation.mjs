import { biomes, hazards, monsters, upgrades, blessings, loot } from './data.mjs';
import { generate, W, H, camp, region, open, index, distance, randomSource, DANGER, gates, SECRET, gateHint } from './world.mjs';

export const STEP = 1 / 60;
export const MAX_HP = 4;
export const journalKeys = [...biomes.map(b => b.name), ...Object.keys(monsters), ...Object.keys(loot)];
const validInt = (n, max = 1e9) => Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0;

export function profile(data) {
  const levels = {};
  for (const [id, item] of Object.entries(upgrades)) levels[id] = validInt(data?.levels?.[id], item.costs.length);
  const known = journalKeys.filter(k => Array.isArray(data?.known) && data.known.includes(k));
  return { levels, known, bank: validInt(data?.bank), trips: validInt(data?.trips),
    best: validInt(data?.best), muted: data?.muted === true };
}

export function purchase(save, id) {
  const price = upgrades[id]?.costs?.[save.levels[id]];
  if (!price || price > save.bank) return false;
  save.bank -= price;
  save.levels[id]++;
  return true;
}

export function createRun(seed, save) {
  const levels = { ...save.levels };
  const supplies = 240 + levels.flask * upgrades.flask.seconds;
  const run = {
    ...generate(seed), seed, levels, seen: new Uint8Array(W * H), shots: [], events: [],
    player: { ...camp, dx: 0, dy: 1, health: MAX_HP, dash: 0, cooldown: 0, immune: 0, blocks: 0 },
    supplies, start: supplies, time: 0, tangled: 0, active: false, outcome: '', zone: 0,
    bag: [], finds: [], perks: [], choice: null, lastTile: -1, hint: '', hintTime: 0,
    first: !save.trips, gate: '', full: false
  };
  survey(run);
  return run;
}

export const capacity = r => 12 + r.levels.pack * upgrades.pack.slots + perk(r, 'satchel', 'slots');
export const speed = r => 3.15 * (1 + r.levels.boots * upgrades.boots.speed + perk(r, 'wings', 'speed'));
export const value = r => Math.floor(r.bag.reduce((sum, id) => sum + loot[id].value, 0) *
  (1 + perk(r, 'luck', 'bonus')));
export const cooldown = r => 2.35 * (perk(r, 'wind', 'cooldown') || 1);
function perk(r, id, field) {
  return r.perks.includes(id) ? blessings[id][field] : 0;
}

function tell(r, text, seconds = 3.4) {
  r.hint = text;
  r.hintTime = seconds;
}
function discover(r, key) {
  if (!r.finds.includes(key)) r.finds.push(key);
}

function survey(r) {
  const { x, y } = r.player, i = index(x, y);
  if (i === r.lastTile) return;
  r.lastTile = i;
  r.zone = region(y);
  const biome = biomes[r.zone];
  if (!r.finds.includes(biome.name) && r.active) {
    if (r.zone) tell(r, biome.note, 5);
    discover(r, biome.name);
  }
  r.gate = '';
  for (let j = Math.round(y) - 7; j <= Math.round(y) + 7; j++) {
    for (let k = Math.round(x) - 7; k <= Math.round(x) + 7; k++) {
      const d = (k - x) ** 2 + (j - y) ** 2;
      if (d > 43) continue;
      const idx = index(k, j), tile = r.ground[idx];
      r.seen[idx] = 1;
      if (d < 7 && (tile === SECRET || (gates[tile] && !r.levels[gates[tile]]))) r.gate = gateHint(tile);
      if (tile === DANGER && d < 18 && !r.warned && !r.zone) {
        tell(r, biome.note, 5);
        r.warned = true;
      }
    }
  }
}

// Breadth-first return path on explored tiles only. Never point through a wall.
export function homeRoute(r) {
  const start = index(r.player.x, r.player.y), goal = index(camp.x, camp.y);
  const via = new Int32Array(W * H), queue = [start];
  via[start] = -1;
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (current === goal) {
      const steps = [];
      for (let k = goal; k !== -1; k = via[k]) steps.push({ x: k % W, y: Math.floor(k / W) });
      return steps.reverse();
    }
    for (const next of [current - W, current + W, current - 1, current + 1]) {
      if (!via[next] && r.seen[next] && open(r.ground[next], r.levels)) {
        via[next] = current;
        queue.push(next);
      }
    }
  }
  return [];
}

function clear(r, x, y, radius) {
  for (const dx of [-radius, radius]) for (const dy of [-radius, radius]) {
    if (!open(r.ground[index(x + dx, y + dy)], r.levels)) return false;
  }
  return true;
}

function visible(r, a, b) {
  const count = Math.ceil(distance(a, b) * 3);
  for (let i = 1; i < count; i++) {
    const t = i / count;
    if (!clear(r, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 0)) return false;
  }
  return true;
}

function move(r, body, dx, dy, radius = 0.24) {
  if (clear(r, body.x + dx, body.y, radius)) body.x += dx;
  if (clear(r, body.x, body.y + dy, radius)) body.y += dy;
}

export function hazardAt(r, x, y) {
  const def = hazards[biomes[region(Math.round(y))].hazard];
  if (def.snare) {
    const state = r.tangled >= def.snare ? 'live' : r.tangled > 0 ? 'warn' : 'safe';
    return { ...def, state };
  }
  if (!def.period) return { ...def, state: 'slow' };
  const phase = (r.time + r.seed % 5) % def.period;
  return { ...def, state: phase < def.live ? 'live' : phase > def.period - def.warn ? 'warn' : 'safe' };
}

function hit(r, source, damage = 1) {
  const p = r.player;
  if (p.immune > 0 || p.dash > 0) return;
  if (p.blocks) p.blocks--;
  else p.health = Math.max(0,p.health-damage);
  p.immune = 1.75;
  r.events.push({ type: 'hit', source });
  if (!p.health) r.outcome = source;
}

function transition(m, state, time) {
  m.state = state;
  m.time = time;
}

function updateMonster(r, m) {
  const p = r.player, d = distance(m, p);
  if (d > 13) return;
  const def = monsters[m.kind], ai = def.behaviour;
  if (d < 5 && !r.finds.includes(m.kind)) {
    discover(r, m.kind);
    if (r.first) tell(r, 'Dodge red attacks · dash through to stun', 4);
  }
  if (p.dash > 0 && d < 1.05 && m.state !== 'stunned') {
    // A precise counter lets the player chain dashes on a crowded trail.
    if ((m.state === 'aim' && m.time <= 0.45) || m.state === 'charge') {
      p.cooldown = 0;
      r.events.push({ type: 'counter', x: m.x, y: m.y });
    }
    transition(m, 'stunned', 2.65);
    r.events.push({ type: 'stun', x: m.x, y: m.y });
  }
  m.time -= STEP;
  if (m.state === 'stunned' || m.state === 'rest') {
    if (m.time <= 0) transition(m, 'idle', 0);
    return;
  }
  if (m.state === 'aim') {
    if (m.time > 0) return;
    if (ai === 'guard') {
      for (const angle of [m.angle, m.angle - 0.48, m.angle + 0.48]) {
        r.shots.push({ x: m.x, y: m.y, dx: Math.cos(angle), dy: Math.sin(angle), time: 1.9, kind: m.kind });
      }
      transition(m, 'rest', def.rest);
    } else if (ai === 'ambush') {
      if (d < def.range && visible(r, p, m)) hit(r, m.kind);
      transition(m, 'rest', def.rest);
      r.events.push({ type: 'snap', x: m.x, y: m.y, range: def.range });
    } else transition(m, 'charge', def.range / 8);
    return;
  }
  if (m.state === 'charge') {
    const x = m.x + Math.cos(m.angle) * 8 * STEP, y = m.y + Math.sin(m.angle) * 8 * STEP;
    if (!clear(r, x, y, 0.22) || m.time <= 0) transition(m, 'rest', def.rest);
    else {
      m.x = x;
      m.y = y;
      if (distance(m, p) < 0.76) hit(r, m.kind);
    }
    return;
  }
  const sees = d < def.sight && visible(r, m, p);
  if (sees && (ai !== 'pursue' || d < def.reach)) {
    m.angle = Math.atan2(p.y - m.y, p.x - m.x);
    transition(m, 'aim', def.windup);
    r.events.push({ type: 'warn' });
  } else if (def.speed) {
    const target = sees && distance(m, m.home) < 7 ? p : { ...m.home };
    if (ai === 'patrol') {
      target.x += m.dir * 3;
      if (distance(m, target) < 0.15) m.dir *= -1;
    }
    if (distance(m, target) > 0.05) {
      const angle = Math.atan2(target.y - m.y, target.x - m.x);
      move(r, m, Math.cos(angle) * def.speed * STEP, Math.sin(angle) * def.speed * STEP);
    }
  }
}

export function choose(r, id) {
  if (!r.choice?.includes(id)) return;
  r.perks.push(id);
  r.player.blocks += blessings[id].blocks || 0;
  r.choice = null;
  tell(r, blessings[id].name + ' · ' + blessings[id].effect);
}

function take(r, item) {
  const {kind} = item, info = loot[kind];
  if (info.effect === 'restore') {
    r.supplies = Math.min(r.start, r.supplies + info.seconds);
    r.player.health = Math.min(MAX_HP, r.player.health + info.health);
  } else if (info.effect === 'blessing') {
    const candidates = Object.keys(blessings).filter(k => !r.perks.includes(k));
    if (candidates.length) {
      const rand = randomSource(r.seed + index(item.x, item.y));
      const remove = () => candidates.splice(Math.floor(rand() * candidates.length), 1)[0];
      r.choice = candidates.length === 1 ? [remove()] : [remove(), remove()];
    } else r.supplies = Math.min(r.start, r.supplies + 20);
  } else {
    if (r.bag.length >= capacity(r)) {
      const score = id => loot[id].seal ? Infinity : loot[id].value;
      const worst = r.bag.reduce((a, b) => score(a) <= score(b) ? a : b);
      if (score(worst) >= score(kind)) return;
      r.bag.splice(r.bag.indexOf(worst), 1);
    }
    r.bag.push(kind);
    r.supplies = Math.min(r.start, r.supplies + perk(r, 'honey', 'seconds'));
    if (r.first && r.bag.length === 1) tell(r, 'Return to the tent to bank loot, or push on', 5);
    if (r.bag.length === capacity(r) && !r.full) {
      tell(r, 'Pack full · better finds replace cheaper gems', 5);
      r.full = true;
    }
    if (info.seal) tell(r, info.name + ' found · bring it back to camp!', 5);
  }
  if (!info.relic) discover(r, kind);
  item.taken = true;
  r.events.push({ type: 'loot', ...item });
}

// The only simulation entry point during play. Inputs are a normalised
// direction and a single dash press. Neither rendering nor a clock is required.
export function step(r, input) {
  if (r.choice || r.outcome) return;
  const p = r.player, mag = Math.hypot(input.x, input.y);
  p.cooldown = Math.max(0, p.cooldown - STEP);
  p.immune = Math.max(0, p.immune - STEP);
  r.hintTime -= STEP;
  if (!p.dash && mag) {
    p.dx = input.x / mag;
    p.dy = input.y / mag;
  }
  if (input.dash && !p.cooldown && !p.dash) {
    p.dash = 0.23;
    p.cooldown = cooldown(r);
    r.events.push({ type: 'dash' });
  }
  const hazard = r.ground[index(p.x, p.y)] === DANGER && hazardAt(r, p.x, p.y);
  const slow = !r.perks.includes('wings') && hazard?.slow && !p.dash;
  const amount = STEP * (p.dash ? 11.7 : Math.min(1, mag) * speed(r) * (slow || 1));
  if (amount) move(r, p, p.dx * amount, p.dy * amount);
  p.moving = amount > 0;
  p.dash = Math.max(0, p.dash - STEP);
  const home = distance(p, camp);
  if (!r.active && home > 3.05) {
    r.active = true;
    r.lastTile = -1;
    if (r.first) tell(r, 'Walk over a gem to collect it');
  }
  survey(r);
  if (!r.active) return;
  if (home < 1.95) {
    r.outcome = 'home';
    return;
  }
  r.time += STEP;
  r.supplies -= STEP * (slow ? hazard.drain : 1);
  if (r.supplies <= 0) {
    r.outcome = 'supplies';
    return;
  }
  if (r.first && r.time > 10 && !r.guided) {
    tell(r, 'Open the map to find seals and a trail home', 5);
    r.guided = true;
  }
  r.tangled = hazard?.snare && !p.dash ? r.tangled + STEP : 0;
  if (hazard?.state === 'live') hit(r, biomes[r.zone].hazard, hazard.damage);
  for (const enemy of r.enemies) updateMonster(r, enemy);
  r.shots = r.shots.filter(s => {
    s.x += s.dx * 4 * STEP;
    s.y += s.dy * 4 * STEP;
    s.time -= STEP;
    if (!clear(r, s.x, s.y, 0.1) || s.time < 0) return false;
    if (distance(s, p) > 0.47) return true;
    hit(r, s.kind);
    return false;
  });
  if (r.outcome) return;
  for (const item of r.items) {
    if (item.taken || Math.abs(item.x - p.x) > 3 || Math.abs(item.y - p.y) > 3) continue;
    const reach = loot[item.kind].effect ? 0.94 : 1.04 + r.levels.glove * upgrades.glove.reach;
    if (distance(p, item) <= reach && visible(r, p, item)) take(r, item);
    if (r.choice) break;
  }
}

export function settle(r, save) {
  if (!r.outcome || r.settled) return;
  r.settled = true;
  const safe = r.outcome === 'home';
  const amount = safe ? value(r) : Math.floor(value(r) * 0.35);
  const entries = new Set(r.finds);
  if (safe) for (const id of r.bag) if (loot[id].relic) entries.add(id);
  const fresh = [...entries].filter(k => !save.known.includes(k));
  save.known.push(...fresh);
  save.bank += amount;
  if (safe) save.best = Math.max(save.best, amount);
  save.trips++;
  return { safe, amount, fresh };
}
