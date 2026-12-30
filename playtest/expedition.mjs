import assert from 'node:assert/strict';
import { capacity, createRun, profile, step, settle, choose } from '../docs/beyond-the-map/simulation.mjs';
import { maxHealth } from '../docs/beyond-the-map/progress.mjs';
import { loot } from '../docs/beyond-the-map/data.mjs';
import { W, H, camp, index, distance, open, DANGER } from '../docs/beyond-the-map/world.mjs';

const at = p => index(p.x, p.y);
const neighbours = i => [i+1, i-1, i-W, i+W];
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
  cost[start] = 0;
  for (let i=0; i<queue.length; i++) {
    const a = queue[i];
    for (const n of neighbours(a)) {
      if (!open(r.ground[n],r.levels)) continue;
      const nearTent = gathering && r.active && Math.abs(n%W-camp.x)<2 && Math.abs(Math.floor(n/W)-camp.y)<2;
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

function follow(r,dest,careful,forage = false) {
  const {route,target} = path(r,dest,careful), p = r.player;
  let ticks = 0;
  for (let i=0; i<route.length && !r.outcome && !target.taken;) {
    assert.ok(++ticks < 30000, 'No progress on seed ' + r.seed);
    // Keep bag targets stable when comparing capacity upgrades.
    if (r.choice) choose(r,r.choice.includes('ward') ? 'ward' : r.choice.find(id => id !== 'satchel'));
    // On long trips take a short detour for visible berries when hurt.
    if (forage && p.health < maxHealth(r) && ticks % 20 === 1) {
      const berry = r.items.find(it => it.kind === 'fruit' && !it.taken && distance(it,p) < 3.5);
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
      r.enemies.some(m => Math.abs(m.y-p.y)<6 && distance(m,p)<(forage ? 3.25 : 5.8));
    step(r,{x,y,dash});
    if (dash) {
      walk(r,13,x,y);
      i += 2;
    }
    r.events.length = 0;
  }
}

export function expedition(seed,levels,careful,goals,loadout = {}) {
  const owned = Object.values(loadout);
  const save = profile({levels,loadout,owned,practice:Object.fromEntries(owned.map(id => [id,5])),trips:Object.keys(levels).length ? 1 : 0});
  return playTrip(save,seed,goals,careful);
}

export function playTrip(save,seed,goals,careful = true) {
  const r = createRun(seed,save);
  if (goals === 'full' || goals === 'short') {
    const target = goals === 'full' ? capacity(r) : 6;
    while (!r.outcome && r.bag.length < target) {
      const items = r.items.filter(it => !it.taken && loot[it.kind].value);
      follow(r,items,careful);
      assert.ok(r.outcome || items.some(it => it.taken), 'No item on seed ' + seed);
    }
  } else for (const goal of goals) {
    if (r.outcome) break;
    follow(r,typeof goal === 'number' ? r.rooms[goal] : r.items.find(it => it.kind === goal),careful,careful);
  }
  if (!r.outcome) follow(r,camp,careful,careful && Array.isArray(goals));
  const result = settle(r,save);
  return { r, save, result };
}
