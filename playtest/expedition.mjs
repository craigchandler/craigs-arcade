import assert from 'node:assert/strict';
import { nearby, decideRelic, capacity, createRun, profile, step as simulate, STEP, settle, choose } from '../docs/beyond-the-map/simulation.mjs';
import { maxHealth } from '../docs/beyond-the-map/progress.mjs';
import { guardians, cargo } from '../docs/beyond-the-map/atlas.mjs';
import { loot, campLoot } from '../docs/beyond-the-map/data.mjs';
import { W, H, camp, index, distance, open, DANGER } from '../docs/beyond-the-map/world.mjs';

const at = p => index(p.x, p.y);
const neighbours = i => [i+1, i-1, i-W, i+W];

// Count actual movement from the tent, including the free steps before the
// supplies clock starts. Ignore modal pauses and inputs after settlement.
function step(r,input) {
  if (r.outcome || r.choice || r.offer) return;
  simulate(r,input);
  r.elapsed += STEP;
  r.furthest = Math.max(r.furthest,distance(r.player,camp));
}

function walk(r, steps, x, y) {
  for (let i = 0; i < steps; i++) step(r,{x,y});
}

// A scripted player knows the terrain, but only uses normal directional
// movement and dash. The baseline walks the shortest route, even over thorns.
function path(r,dest,careful) {
  const start = at(r.player);
  const gathering = Array.isArray(dest);
  const cost = new Float32Array(W*H).fill(Infinity), from = new Int32Array(W*H);
  const queue = [start];
  // No route beyond the best known target can lower its cost. Avoid
  // flooding the whole square on every step of a short collection run.
  const avoidCamp = gathering || (r.touring && dest!==camp);
  const clearance = r.touring ? 2 : 1;
  const targets = new Set(gathering ? dest.map(at) : [at(dest)]);
  let best = Infinity;
  cost[start] = 0;
  for (let i=0; i<queue.length; i++) {
    const a = queue[i];
    if (targets.has(a)) best = Math.min(best,cost[a]);
    if (cost[a]>=best) continue;
    for (const n of neighbours(a)) {
      if (!open(r.ground[n],r.levels)) continue;
      const nearTent = avoidCamp && r.active && Math.abs(n%W-camp.x)<=clearance && Math.abs(Math.floor(n/W)-camp.y)<=clearance;
      const penalty = nearTent ? 250 : careful && r.ground[n] === DANGER ? 8 : 0;
      if (cost[a]+1+penalty < cost[n]) {
        cost[n] = cost[a]+1+penalty;
        from[n] = a;
        queue.push(n);
      }
    }
  }
  // Greedy collector knows item positions but cannot see through locked gates.
  const target = gathering ? dest.reduce((a,b) => cost[at(a)] < cost[at(b)] ? a : b) : dest;
  const end = at(target);
  assert.ok(Number.isFinite(cost[end]));
  const points = [];
  for (let i=end; i!==start; i=from[i]) points.push({x:i%W,y:Math.floor(i/W)});
  return {route:points.reverse(),target};
}

// On multi-objective routes dash on open stretches. Save the charge
// when it would run out directly in front of another guard.
function dashOpening(r,p,x,y,forage) {
  const enemies=nearby(r).enemies;
  // Snare users need the dash ready when they reach an enemy.
  if (!r.touring || r.skills.snare) return enemies.some(m=>Math.abs(m.y-p.y)<6 && distance(m,p)<(forage ? 3.25 : 5.8));
  return !enemies.some(m=>{
    const d=distance(m,p), dx=m.x-p.x, dy=m.y-p.y;
    return d>3.25 && d<7 && Math.abs(dx*y-dy*x)<2 && dx*x+dy*y>0;
  });
}

function follow(r,dest,careful,forage = false) {
  const {route,target} = path(r,dest,careful), p = r.player;
  let ticks = 0;
  for (let i=0; i<route.length && !r.outcome && !target.taken;) {
    assert.ok(++ticks < 30000, 'No progress on seed ' + r.seed);
    // Keep bag targets stable when comparing capacity upgrades.
    if (r.offer) decideRelic(r,r.offer===target);
    if (r.choice) {
      const prefer = r.touring ? ['wind','wings','orchard','focus','crossing','mend','ward','honey'] : ['ward'];
      choose(r,prefer.find(k=>r.choice.includes(k)) || r.choice.find(k=>k!=='satchel'));
    }
    // Visit visible berries for healing or to extend a long trip.
    if (target.taken) return;
    if (forage && (p.health < maxHealth(r) || (r.touring && r.start-r.supplies>5)) && ticks % 20 === 1) {
      const berry = nearby(r).items.find(it => it.kind === 'fruit' && !it.taken && distance(it,p) < 3.5);
      if (berry && path(r,berry,true).route.length <= 5) {
        follow(r,berry,true);
        if (!r.outcome && !target.taken) follow(r,target,true,true);
        return;
      }
    }
    const d = distance(p,route[i]);
    if (d < 0.18) { i++; continue; }
    const x = (route[i].x-p.x)/d, y = (route[i].y-p.y)/d;
    const ahead = route[i+2];
    const straight = ahead && Math.hypot(ahead.x-p.x-2.8*x,ahead.y-p.y-2.8*y)<0.55;
    const dash = careful && straight && p.charges && !p.dash &&
      dashOpening(r,p,x,y,forage);
    step(r,{x,y,dash});
    if (dash) {
      walk(r,13,x,y);
      i += 2;
    }
    r.events.length = 0;
  }
}

// Approach a guardian, wait for the counter window, then turn around
// after the dash. The pilot cannot attack through a wall or bypass the clock.
function battle(r,b) {
  follow(r,b.home,true,true);
  const p=r.player;
  for (let i=0;b.hp && !r.outcome && i<60*30;i++) {
    if (r.offer) decideRelic(r,false);
    if (r.choice) choose(r,r.choice[0]);
    const d=distance(p,b), dash=d<2.35 && b.exposed;
    if (b.armoured && b.state==='aim' && b.time<0.78 && d<2.9 && b.attack!=='twin') {
      step(r,{x:Math.sin(b.angle),y:-Math.cos(b.angle)});
      continue;
    }
    const approach=d>1.25 || dash;
    step(r,{x:approach?(b.x-p.x)/(d||1):0,y:approach?(b.y-p.y)/(d||1):0,dash});
    r.events.length=0;
  }
}

function gems(r) {
  return r.items.filter(it => {
    const def = loot[it.kind];
    return !it.taken && def.value && !def.refresh && !def.relic;
  });
}

// Count actual treasures, so the pilot never turns back just because it
// picked up the four one-coin trail sparks. Incidental pickups still pay.
export function gather(count, push=false) {
  return (r,go) => {
    if (push) {
      const outer = gems(r).filter(it => distance(it,camp)>=32);
      assert.ok(outer.length, 'No outer gems on seed ' + r.seed);
      go(outer);
    }
    while (!r.outcome && cargo(r)<count) {
      const items = gems(r).filter(it => push || distance(it,camp)<campLoot.bands[0].until);
      if (!items.length) break;
      go(items);
      assert.ok(r.outcome || items.some(it => it.taken), 'No pickup on seed ' + r.seed);
    }
  };
}

export function expedition(seed,levels,careful,goals,loadout = {}) {
  const owned = Object.values(loadout);
  const save = profile({levels,loadout,owned,practice:Object.fromEntries(owned.map(id => [id,5])),trips:Object.keys(levels).length ? 1 : 0});
  return playTrip(save,seed,goals,careful);
}

export function playTrip(save,seed,goals,careful = true) {
  const r = createRun(seed,save);
  r.elapsed = r.furthest = 0;
  r.touring = Array.isArray(goals) && goals.length>1;
  // Custom routes and fixed destinations share the same movement, foraging
  // and return logic. A number tells the pilot when to stop filling its pack.
  const target = goals === 'full' ? capacity(r) : goals === 'short' ? 6 : goals;
  if (typeof goals === 'function') {
    goals(r,items => follow(r,items,careful,careful));
  } else if (Number.isInteger(target)) {
    assert.ok(target > 0 && target <= capacity(r));
    while (!r.outcome && r.bag.length < target) {
      const items = r.items.filter(it => !it.taken && !loot[it.kind].curse && loot[it.kind].value);
      follow(r,items,careful);
      assert.ok(r.outcome || items.some(it => it.taken), 'No item on seed ' + seed);
    }
  } else for (const goal of goals) {
    if (r.outcome) break;
    const boss=r.bosses.find(b=>guardians[b.kind].prize===goal);
    if (boss) battle(r,boss);
    if (r.outcome) break;
    const target=typeof goal==='number' ? r.rooms[goal] : r.items.find(it=>it.kind===goal);
    if (target && !target.taken) follow(r,target,careful,careful);
    if (r.offer) decideRelic(r,r.offer===target);
  }
  if (!r.outcome) follow(r,camp,careful,careful && !Number.isInteger(target));
  const result = settle(r,save);
  return { r, save, result };
}
