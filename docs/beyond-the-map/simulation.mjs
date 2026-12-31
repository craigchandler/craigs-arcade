import { combat, elements, elementalImpact, roundHealth, biomes, hazards, monsters, monsterStats, counterOpen, upgrades, blessings, loot } from './data.mjs';
import { generate, W, H, camp, dangerTier, region, clear, open, index, distance, randomSource, DANGER, gates, SECRET, BACKTRACK, FLOOD, BRIDGE, SKY_GATE, gateHint } from './world.mjs';

import { startingTime, pickupReach, packValue, skill, maxHealth, trained, perk, capacity } from './progress.mjs';
export { MAX_HP, journalKeys, profile, purchase, capacity, value, settle } from './progress.mjs';

import { attackElement, buildings, technique, contractFor, completeAtlas, patterns } from './atlas.mjs';
import { aimVolley, fireVolley, advanceShot } from './projectiles.mjs';
import { updateGuardians } from './guardians.mjs';

export const STEP = 1 / 60;

export function createRun(seed, save) {
  const levels = { ...save.levels }, loadout = { ...save.loadout };
  const supplies = startingTime(levels.flask);
  const skills = Object.fromEntries(Object.values(loadout).map(id => [id,skill(id,save.practice[id])]));
  const base = new Set(buildings.filter(b=>b.ready(save)).map(b=>b.building));
  const path=save.path,rank=save.branches[path] || 0;
  levels.returnGate=path==='engineer' && rank>=2;
  levels.summit=completeAtlas(save);
  const guard=skills[loadout.guard];
  const run = {
    ward:guard?.element ? {element:guard.element,ready:true,left:guard.recharges,resistance:guard.resistance} : null,
    base,path,rank,medals:[...save.medals],contract:contractFor(seed,save),visits:new Set(),studied:new Set(),defeated:[],
    pressed:0,fused:0,hits:0,tags:0,berries:0,offer:null,lure:null,lureReady:0,emergency:false,lastStand:false,
    passages:new Set(),
    ...generate(seed,!save.trips,levels.summit,save.harvest), seed, levels, loadout, skills, fields: [], seen: new Uint8Array(W * H), shots: [], events: [],
    player: { ...camp, dx: 0, dy: 1, health: Math.min(save.health,maxHealth({loadout})), condition:null, dash: 0, cooldown: 0, immune: 0,
      blocks: (skills[loadout.guard]?.blocks || 0)+Number(base.has('Totem')),
      charges: (loadout.travel === 'reserve' ? 2 : 1)+Number(base.has('Orrery')), rush: 0 },
    tracks: new Uint8Array(W * H), cleared: new Set(), gems: new Set(), counters: 0, bounty: 0,
    traps: 0, kit: 'empty', foraged: 0, returning: false, crossed: new Set(), refunds: 0,
    supplies, start: supplies, time: 0, tangled: 0, active: false, outcome: '', zone: 0,
    bag: [], sources: [], pressedSources: [], finds: [], perks: [], choice: null, lastTile: -1, hint: '', hintTime: 0,
    first: !save.trips, known: new Set(save.known), gate: '', full: false
  };
  run.seals = run.items.filter(item=>loot[item.kind].seal);
  if (base.has('Watchtower') || technique(run,'explorer')) {
    for (const it of run.items) {
      if (it.kind==='shrine' && (distance(it,camp)<=17 || technique(run,'explorer'))) run.seen[index(it.x,it.y)]=1;
    }
  }
  if (technique(run,'explorer')) {
    for (const v of run.vaults) {
      if (v.tile===SECRET || rank>=3) {
        for (let k=rank>=3?0:v.gate;k<=(rank>=3?v.depth:v.gate);k++) run.seen[index(v.x-v.dx*k,v.y-v.dy*k)]=1;
      }
    }
  }
  survey(run);
  return run;
}

export const dashLimit = r => Math.max(r.player.charges,trained(r,'reserve') ? 2 : 1);
export const cooldown = r => 2.35 * (trained(r,'reserve') ? r.skills.reserve.delay : 1) *
  (perk(r,'wind','cooldown') || 1);
export function speed(r) {
  const bonus = r.player.rush > 0 ? r.skills.rush.boost : r.returning ? r.skills.retrace.boost : 0;
  return 3.15 * (1 + r.levels.boots * upgrades.boots.speed + perk(r,'wings','speed') + bonus);
}

function restore(r,seconds) {
  r.supplies = Math.min(r.start,r.supplies + seconds);
}
function refreshDash(r) {
  const p = r.player;
  p.charges = Math.min(dashLimit(r),p.charges+1);
  if (p.charges === dashLimit(r)) p.cooldown = 0;
}

function tell(r, text, seconds = 3.4) {
  r.hint = text;
  r.hintTime = seconds;
}
function discover(r, key) {
  if (!r.finds.includes(key)) r.finds.push(key);
}

// The camera, pick-up radius and monster activation range all fit inside
// this margin. Refresh after eight tiles of travel or a new drop/spawn.
// Hunters keep tracking the player even outside the local neighbourhood.
export function nearby(r) {
  const {x,y} = r.player, old = r.nearby;
  if (old && Math.abs(old.x-x)<8 && Math.abs(old.y-y)<8 &&
      old.allItems===r.items && old.itemCount===r.items.length &&
      old.allEnemies===r.enemies && old.enemyCount===r.enemies.length) return old;
  const close = p => Math.abs(p.x-x)<32 && Math.abs(p.y-y)<32;
  return r.nearby = {x,y, allItems:r.items, itemCount:r.items.length, items:r.items.filter(close),
    allEnemies:r.enemies, enemyCount:r.enemies.length, enemies:r.enemies.filter(m=>m.hunter || close(m)),
    rooms:r.rooms.filter(close)};
}

function survey(r) {
  const { x, y } = r.player, i = index(x, y);
  if (i === r.lastTile) return;
  r.lastTile = i;
  r.returning = !!r.tracks[i] && trained(r,'retrace') && r.bag.some(id => loot[id].seal);
  r.tracks[i] = 1;
  if (r.active) {
    const room = nearby(r).rooms.find(room => Math.abs(room.x-x) < 4 && Math.abs(room.y-y) < 4 &&
      room.metres > 1 && !r.visits.has(room.id) && distance(room,r.player) < 3.5);
    if (room) r.visits.add(room.id);
    if (room && trained(r,'mapping') && r.cleared.size < r.skills.mapping.limit) {
      r.cleared.add(room.id);
      r.events.push({type:'bonus', x, y, text:'Mapped +' + r.skills.mapping.coins});
    }
  }
  r.zone = region(r,x,y);
  const biome = biomes[r.zone];
  if (r.active && distance(r.player,camp)>=8 && !r.finds.includes(biome.name)) {
    restore(r,perk(r,'crossing','seconds'));
    tell(r, biome.note, 5);
    discover(r, biome.name);
  }
  r.gate = '';
  const radius = (trained(r,'scope') ? r.skills.scope.radius : Math.sqrt(43)) +
    (technique(r,'explorer',2) ? 3 : 0) - (r.weather==='fog' ? 2 : 0);
  if (technique(r,'explorer',3) && r.ground[i]===SECRET) {
    const v=r.vaults.find(v=>v.tile===SECRET && distance(v,r.player)<6);
    if (v && !r.passages.has(v)) {
      r.passages.add(v);
      restore(r,5);
      tell(r,'Hidden trail · +5s');
    }
  }
  for (let j = Math.max(0,Math.ceil(y-radius)); j <= Math.min(H-1,y+radius); j++) {
    for (let k = Math.max(0,Math.ceil(x-radius)); k <= Math.min(W-1,x+radius); k++) {
      const d = (k - x) ** 2 + (j - y) ** 2;
      if (d > radius*radius) continue;
      const idx = index(k, j), tile = r.ground[idx];
      r.seen[idx] = 1;
      if (tile===FLOOD && d<8 && technique(r,'engineer')) {
        r.ground[idx]=BRIDGE;
        r.revision=(r.revision||0)+1;
        continue;
      }
      if (d<7 && (tile===FLOOD || (tile===BACKTRACK && !r.levels.returnGate) ||
          (tile===SKY_GATE && !r.levels.summit))) r.gate=gateHint(tile);
      if (d < 7 && (tile === SECRET || (gates[tile] && !r.levels[gates[tile]]))) r.gate = gateHint(tile);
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
  const def = hazards[biomes[region(r,x,y)].hazard];
  if (def.snare) {
    const state = Math.hypot(r.player.x-x,r.player.y-y)>def.radius ? 'safe' :
      r.tangled >= def.snare ? 'live' : r.tangled > 0 ? 'warn' : 'safe';
    return { ...def, state };
  }
  if (!def.period) return { ...def, state: 'slow' };
  const phase = (r.time + r.seed % 5) % def.period;
  return { ...def, state: phase < def.live ? 'live' : phase > def.period - def.warn ? 'warn' : 'safe' };
}

const hazardReach=Math.ceil(Math.max(...Object.values(hazards).map(h=>h.radius || 0)));

function checkGround(r) {
  const p=r.player;
  let briar=false;
  // Use the same position and phase as this frame's warning. A cluster
  // counts as one patch, even where several blast circles overlap.
  for(let y=Math.ceil(p.y-hazardReach);y<=p.y+hazardReach;y++) {
    for(let x=Math.ceil(p.x-hazardReach);x<=p.x+hazardReach;x++) {
      if(r.ground[index(x,y)]!==DANGER) continue;
      const id=biomes[region(r,x,y)].hazard, def=hazards[id];
      if(!def.radius || Math.hypot(p.x-x,p.y-y)>def.radius) continue;
      if(def.snare) briar=true;
      else if(hazardAt(r,x,y).state==='live') hit(r,id,def.damage);
    }
  }
  r.tangled=briar && !p.dash ? r.tangled+STEP : 0;
  if(r.tangled>=hazards.briar.snare) hit(r,'briar',hazards.briar.damage);
}

function loseHealth(r,source,amount) {
  const p=r.player;
  p.health=Math.max(0,roundHealth(p.health-amount));
  if(p.health) return;
  p.condition=null;
  if (technique(r,'survivor',3) && !r.lastStand) {
    r.lastStand=true;
    p.health=1;
    refreshDash(r);
    tell(r,'Last stand · dash ready');
  }
  if (!p.health) r.outcome = source;
}

// A hit costs at most one heart, split into parts for fire and venom.
// An ongoing effect never counts as another hit or consumes another shield.
function tickCondition(r) {
  const p=r.player, effect=p.condition;
  if(!effect) return;
  const {duration}=effect;
  const {parts}=elements[effect.element].status;
  const age=r.time-effect.start+1e-9;
  if(parts && age>=duration*effect.paid/(parts-1)) {
    effect.paid++;
    loseHealth(r,effect.source,effect.damage);
    r.events.push({type:'tick',element:effect.element,x:p.x,y:p.y});
  }
  if(age>=duration) p.condition=null;
}

function hit(r, source, damage = 1, attack) {
  const p = r.player;
  if (p.immune > 0 || p.dash > 0) return;
  r.hits++;
  const element=attackElement(source,attack);
  // A block is still a hit for no-hit contracts. Spend the specialised
  // ward before a general shield, never on a dodge or while immune.
  if (r.ward?.ready && r.ward.element===element) {
    r.ward.ready=false;
    p.immune=1.75;
    p.wardUntil=r.time+0.55;
    r.events.push({type:'ward',element:r.ward.element,x:p.x,y:p.y});
    return;
  }
  if (p.blocks) p.blocks--;
  else if (r.kit === 'packed') {
    r.kit = 'used';
    tell(r,'First aid · stored berry used');
  } else {
    const {impact,duration,tick}=elementalImpact(element,r.ward,damage);
    // Keep just one condition. A fresh elemental hit replaces the old one.
    if(duration) p.condition={element,source,start:r.time,paid:1,duration,damage:tick};
    loseHealth(r,source,impact);
  }
  if (r.perks.includes('smoke')) {
    refreshDash(r);
    for (const s of r.shots) if (distance(s,p) <= blessings.smoke.radius) s.cleared = true;
  }
  p.immune = 1.75;
  r.events.push({ type: 'hit', source });
}

function transition(m, state, time) {
  m.state = state;
  m.time = time;
}

function updateMonster(r, m) {
  const p = r.player;
  if ((!m.hunter && (Math.abs(m.x-p.x)>13 || Math.abs(m.y-p.y)>13)) || m.state==='trapped') return;
  const d = distance(m,p);
  const def = monsterStats(m), ai = def.behaviour;
  const target = r.lure && (!m.hunter || technique(r,'trapper',3)) && distance(m,r.lure)<def.sight ? r.lure : p;
  const range = distance(target,m);
  if (d < 5 && !r.finds.includes(m.kind)) {
    discover(r, m.kind);
    if (def.tip && !r.known.has(m.kind)) tell(r,def.name + ' · ' + def.tip,4);
    else if (r.first) tell(r, 'Dodge the marks · dash through to stun', 4);
  }
  if (p.dash > 0 && d < 1.05 && m.state !== 'stunned') {
    let message = '';
    let reward = m.tagged ? 0 : (r.skills.bounty?.coins || 0);
    if (!m.tagged) r.tags++;
    r.studied.add(m.kind);
    m.tagged = true;
    m.followUp = false;
    // A precise counter lets the player chain dashes on a crowded trail.
    if (counterOpen(m)) {
      refreshDash(r);
      if (technique(r,'acrobat',3)) p.charges=Math.max(p.charges,2);
      message = 'Perfect! Dash ready';
      // Each enemy can pay out once, even if the player circles back.
      if (!m.countered) {
        m.countered = true;
        r.counters++;
        if (r.ward?.left && !r.ward.ready) {
          r.ward.ready=true;
          r.ward.left--;
          message='Perfect! Ward restored';
        }
        if (m.elite) r.items.push({kind:'gold',x:m.x,y:m.y});
        if (technique(r,'acrobat',2) && r.counters<=6) restore(r,1);
        if (trained(r,'parry') && r.counters <= r.skills.parry.uses) {
          p.blocks++;
          message = 'Perfect! +1 shield';
        }
        reward += r.skills.bounty?.extra || 0;
        if (r.counters <= blessings.focus.limit) restore(r,perk(r,'focus','seconds'));
      }
    }
    if (trained(r,'bounty') && reward && r.bounty < r.skills.bounty.cap) {
      const earned = Math.min(reward,r.skills.bounty.cap-r.bounty);
      r.bounty += earned;
      message = (message || 'Bounty') + ' +' + earned;
    }
    if (message) r.events.push({ type:'bonus', x:m.x, y:m.y, text:message });
    if (!m.hunter && trained(r,'snare') && r.traps < r.skills.snare.uses) {
      transition(m,'trapped',0);
      r.traps++;
      tell(r,'Snare set · ' + (r.skills.snare.uses-r.traps) + ' left',2);
    } else transition(m, 'stunned', 1.55+(technique(r,'trapper',2)?1:0));
    r.events.push({ type: 'stun', x: m.x, y: m.y });
    if (m.state === 'trapped') return;
  }
  m.time -= STEP;
  if (m.state === 'stunned' || m.state === 'rest') {
    if (m.time <= 0) transition(m, 'idle', 0);
    return;
  }
  if (m.state === 'aim') {
    if (m.time > 0) return;
    m.firedAt=r.time;
    // Gold crests and jackals always signal the second attack again.
    m.followUp=(m.elite || def.double) && !m.followUp;
    const rest=m.followUp ? 0.24 : def.rest;
    if (ai === 'guard') {
      fireVolley(r,m,def);
      transition(m, 'rest', rest);
    } else if (ai === 'lob' || ai === 'wave') {
      const wave = ai === 'wave';
      const {x,y} = wave ? m : m.target;
      r.fields.push({x,y,kind:m.kind,age:0,radius:wave ? 0 : def.range});
      if (def.scatter) r.fields.push({...m.second,kind:m.kind,age:0,radius:def.range});
      transition(m,'rest',rest);
    } else if (ai === 'ambush' || ai === 'cleave') {
      const angle = Math.atan2(p.y-m.y,p.x-m.x);
      const within = !def.arc || Math.cos(angle-m.angle) >= Math.cos(def.arc);
      if (within && d < def.range && visible(r, p, m)) hit(r, m.kind);
      transition(m, 'rest', rest);
      r.events.push({ type: 'snap', kind:m.kind, x: m.x, y: m.y, range: def.range, angle:m.angle, arc:def.arc });
    } else transition(m, 'charge', def.range / def.charge);
    return;
  }
  if (m.state === 'charge') {
    const x = m.x + Math.cos(m.angle) * def.charge * STEP, y = m.y + Math.sin(m.angle) * def.charge * STEP;
    if ((!m.hunter && !clear(r, x, y, 0.22)) || m.time <= 0) transition(m,'rest',m.followUp ? 0.24 : def.rest);
    else {
      m.x = x;
      m.y = y;
      if (distance(m, p) < combat.chargeRadius) hit(r, m.kind);
    }
    return;
  }
  const quiet = trained(r,'cloak') && (ai === 'pursue' || ai === 'patrol');
  const sees = range < def.sight * (quiet ? r.skills.cloak.sight : 1) && visible(r,m,target);
  if (sees && (ai !== 'pursue' || range < def.reach)) {
    m.angle = Math.atan2(target.y-m.y,target.x-m.x);
    if (ai === 'lob') {
      // Commit the target on the warning frame. Never follow a dodge.
      const lead = p.moving && target===p ? def.lead : 0;
      m.target = { x:target.x+p.dx*lead, y:target.y+p.dy*lead };
      if (!visible(r,p,m.target) || !clear(r,m.target.x,m.target.y,0)) m.target = { x:target.x,y:target.y };
      if (def.scatter) m.second={x:target.x-2*p.dx,y:target.y-2*p.dy};
    }
    if (def.rays) aimVolley(r,m,def);
    transition(m, 'aim', def.windup);
    r.events.push({ type: 'warn' });
  } else if (def.speed) {
    if (m.hunter) {
      const stride=Math.min(range,def.speed*STEP);
      if (range>0) {
        m.x+=(target.x-m.x)*stride/range;
        m.y+=(target.y-m.y)*stride/range;
      }
      return;
    }
    const goal = sees && ai!=='patrol' && distance(m, m.home) < 7 ? target : { ...m.home };
    if (ai === 'patrol') {
      goal[m.vertical ? 'y' : 'x'] += m.dir * 3;
      if (distance(m, goal) < 0.15) m.dir *= -1;
    }
    if (distance(m, goal) > 0.05) {
      const angle = Math.atan2(goal.y - m.y, goal.x - m.x);
      const {x,y} = m;
      move(r, m, Math.cos(angle) * def.speed * STEP, Math.sin(angle) * def.speed * STEP);
      if (ai === 'patrol' && x === m.x && y === m.y) m.dir *= -1;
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

// The first stone teaches core blessings. Later stones mix the two pools.
function offers(r,item) {
  const rand = randomSource(r.seed + index(item.x,item.y));
  const all = Object.keys(blessings).filter(id => !r.perks.includes(id));
  const core = all.filter(id => !blessings[id].advanced);
  const extra = all.filter(id => blessings[id].advanced && (id !== 'crossing' ||
    biomes.some(b => !r.finds.includes(b.name))));
  const draw = list => list.splice(Math.floor(rand()*list.length),1)[0];
  const options = [];
  if (core.length) options.push(draw(core));
  if (r.perks.length && extra.length) options.push(draw(extra));
  while (options.length < 2 && (core.length || extra.length)) options.push(draw(core.length ? core : extra));
  return options;
}

export function decideRelic(r,accept) {
  const item=r.offer;
  if (!item) return;
  r.offer=null;
  if (!accept) {
    item.declined=true;
    tell(r,'Left the relic undisturbed');
    return;
  }
  item.accepted=true;
  take(r,item);
  if (!item.taken) {
    item.declined=true;
    tell(r,'Your pack holds more valuable finds');
    return;
  }
  const p=r.player;
  const shade={kind:'shade',tier:dangerTier(p),hunter:true,x:p.x-4*p.dx,y:p.y-4*p.dy,state:'idle',angle:0,dir:1,time:0};
  r.enemies.push(shade);
  if (r.base.has('Beacon')) restore(r,6);
  tell(r,'A wraith is tracking you · dash through it');
}

// Preserve each pickup's sector and price alongside the type used by skills,
// contracts and the journal. Replaced gems never deplete a sector.
function removePickup(r,index) {
  r.bag.splice(index,1);
  return r.sources.splice(index,1)[0];
}

function take(r, item) {
  const {kind} = item, info = loot[kind];
  if (info.curse && !item.accepted) {
    r.offer=item;
    return;
  }
  if (info.effect === 'restore') {
    const full = r.player.health === maxHealth(r);
    if (full && trained(r,'kit') && r.kit === 'empty') {
      r.kit = 'packed';
      tell(r,'First aid · berry saved for the next hit');
    }
    const health = Math.min(roundHealth(maxHealth(r)-r.player.health), info.health + perk(r,'orchard','health') + Number(!r.berries && technique(r,'survivor',2)));
    const seconds = Math.min(r.start-r.supplies,info.seconds + (!r.berries && r.base.has('Supply cart') ? 4 : 0) + (r.skills.kit?.seconds || 0) + perk(r,'orchard','seconds'));
    const cured=r.player.condition?.element==='venom';
    if(cured) r.player.condition=null;
    r.berries++;
    r.player.health = roundHealth(r.player.health+health);
    restore(r,seconds);
    item.text = (cured ? 'Venom cured · ' : '') + (health ? '+' + health + ' HP · ' : '') + '+' + Math.round(seconds) + 's';
  } else if (info.effect === 'blessing') {
    const options = offers(r,item);
    if (options.length) r.choice = options;
    else restore(r,20);
  } else {
    if (!info.refresh && !info.relic && !info.mineral) {
      const previous = r.gems.size;
      r.gems.add(kind);
      if (trained(r,'set') && previous !== r.gems.size && r.gems.size >= 4) {
        tell(r,'Gem dealer · ' + r.gems.size + ' types found');
      }
    }
    if (r.bag.length >= capacity(r)) {
      const score = (id,price) => loot[id].seal || loot[id].trophy ? Infinity : loot[id].refresh ? 0 : price;
      const rank = i => score(r.bag[i],packValue(r,i));
      const worst = r.bag.reduce((low,id,i) => rank(i)<rank(low) ? i : low,0);
      if (rank(worst) >= score(kind,item.worth ?? info.value)) return;
      removePickup(r,worst);
    }
    r.bag.push(kind);
    r.sources.push(item);
    if (technique(r,'hunter',3) && !info.refresh && !info.relic && r.bag.filter(k=>k===kind).length>=3) {
      let pressed=5;
      for (let i=0;i<3;i++) {
        const slot = r.bag.indexOf(kind);
        pressed += packValue(r,slot);
        r.pressedSources.push(removePickup(r,slot));
      }
      r.fused+=3;
      r.pressed+=pressed;
      item.text='Gem press · +'+pressed;
    }
    if (kind==='star') {
      restore(r,info.seconds);
      tell(r,'North Star · +20s · bring it home!',5);
    }
    if (info.refresh) {
      refreshDash(r);
      item.text = 'Trail spark · dash ready';
    }
    if (info.seal) r.player.health = Math.min(maxHealth(r),roundHealth(r.player.health+perk(r,'mend','health')));
    if (!info.refresh && !info.relic && r.perks.includes('honey') && r.foraged < blessings.honey.limit) {
      r.foraged++;
      restore(r,blessings.honey.seconds);
    }
    if (r.first && r.bag.length === 1) tell(r, 'Return to the tent to bank loot, or push on', 5);
    if (r.bag.length === capacity(r) && !r.full) {
      tell(r, 'Pack full · better finds replace cheaper gems', 5);
      r.full = true;
    }
    if (info.seal) {
      restore(r,info.seconds);
      r.levels.returnGate=true;
      r.revision=(r.revision||0)+1;
      if (technique(r,'engineer',3)) r.player.blocks++;
      tell(r, info.name + ' · +' + info.seconds + 's · blue gates open!', 5);
    }
  }
  if (!info.relic) discover(r, kind);
  item.taken = true;
  r.events.push({ type: 'loot', ...item });
}

function crossPatch(r) {
  const {x,y} = r.player, tile = index(x,y);
  if (r.refunds >= r.skills.gaiters.uses || r.ground[tile] !== DANGER || r.crossed.has(tile)) return;
  const def = hazards[biomes[region(r,x,y)].hazard];
  if (!def.snare && !def.slow) return;
  // Flood the entire connected patch to prevent repeated dash refunds.
  const queue = [tile];
  r.crossed.add(tile);
  for (const pos of queue) {
    for (const n of [pos-1,pos+1,pos-W,pos+W]) {
      if (r.ground[n] !== DANGER || r.crossed.has(n)) continue;
      r.crossed.add(n);
      queue.push(n);
    }
  }
  refreshDash(r);
  r.refunds++;
  tell(r,'Trail breaker · dash ready',1.5);
}

// The only simulation entry point during play. Inputs are a normalised
// direction and a single dash press. Neither rendering nor a clock is required.
export function step(r, input) {
  if (r.choice || r.offer || r.outcome) return;
  const p = r.player, mag = Math.hypot(input.x, input.y);
  if (p.cooldown > 0) {
    p.cooldown = Math.max(0,p.cooldown-STEP);
    if (!p.cooldown) {
      refreshDash(r);
      if (p.charges < dashLimit(r)) p.cooldown = cooldown(r);
    }
  }
  if (!p.dash) p.rush = Math.max(0,p.rush-STEP);
  p.immune = Math.max(0, p.immune - STEP);
  r.hintTime -= STEP;
  if (!p.dash && mag) {
    p.dx = input.x / mag;
    p.dy = input.y / mag;
  }
  if (input.dash && p.charges && !p.dash) {
    p.dash = 0.23;
    if(p.condition?.element==='fire') {
      p.condition=null;
      r.events.push({type:'bonus',x:p.x,y:p.y,text:'Fire out'});
    }
    if (technique(r,'acrobat')) p.immune=Math.max(p.immune,0.41);
    if (technique(r,'trapper') && r.time>=r.lureReady && r.active) {
      r.lure={x:p.x,y:p.y,until:r.time+(r.rank===3 ? 3 : 1.4)};
      r.lureReady=r.time+10;
    }
    p.charges--;
    if (!p.cooldown) p.cooldown = cooldown(r);
    if (trained(r,'rush')) p.rush = r.skills.rush.duration;
    r.events.push({ type: 'dash' });
  }
  const hazard = r.ground[index(p.x, p.y)] === DANGER && hazardAt(r, p.x, p.y);
  const muddy = !r.perks.includes('wings') && hazard?.slow && !p.dash;
  const slow = muddy && (trained(r,'waders') ? Math.max(hazard.slow,r.skills.waders.pace) : hazard.slow);
  // Chill never compounds a terrain penalty or reduces dash distance.
  const chill=elements[p.condition?.element]?.status?.pace ?? 1;
  const amount = STEP * (p.dash ? 11.7 : Math.min(1, mag) * speed(r) * Math.min(slow || 1,chill));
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
    p.condition=null;
    r.outcome = 'home';
    return;
  }
  r.time += STEP;
  r.supplies -= STEP * (muddy && !trained(r,'waders') ? hazard.drain : 1);
  if (r.lure && r.time>=r.lure.until) r.lure=null;
  if (r.supplies<=0 && technique(r,'survivor') && !r.emergency) {
    r.emergency=true;
    restore(r,4);
    tell(r,'Emergency rations · +4s');
  }
  if (r.supplies <= 0) {
    r.outcome = 'supplies';
    return;
  }
  tickCondition(r);
  if(r.outcome) return;
  if (r.first && r.time > 10 && !r.guided) {
    tell(r, 'Open the map to find seals and a trail home', 5);
    r.guided = true;
  }
  if (p.dash && trained(r,'gaiters')) crossPatch(r);
  checkGround(r);
  for (const enemy of nearby(r).enemies) updateMonster(r, enemy);
  updateGuardians(r,STEP,hit,refreshDash,tell);
  r.fields = r.fields.filter(f => {
    const def = f.attack ? patterns[f.attack] : monsters[f.kind];
    f.age += STEP;
    if (f.age<0) return true;
    if (def.waveSpeed) {
      f.radius = f.age * def.waveSpeed;
      if (f.radius > def.range) return false;
      if (Math.abs(distance(f,p)-f.radius) < combat.waveHalfWidth && visible(r,f,p)) hit(r,f.kind,1,f.attack);
    } else {
      if (f.age >= def.duration) return false;
      if (distance(f,p) < f.radius && visible(r,f,p)) hit(r,f.kind,1,f.attack);
    }
    return true;
  });
  r.shots = r.shots.filter(s => advanceShot(r,s,STEP,hit));
  if (r.outcome) return;
  for (const item of nearby(r).items) {
    if (item.taken || item.declined || Math.abs(item.x - p.x) > 3 || Math.abs(item.y - p.y) > 3) continue;
    const reach = loot[item.kind].curse ? 0.81 : loot[item.kind].effect ? 0.94 :
      Math.max(pickupReach(r.levels.glove), p.dash ? perk(r,'vortex','reach') : 0);
    if (distance(p, item) <= reach && visible(r, p, item)) take(r, item);
    if (r.choice || r.offer) break;
  }
}
