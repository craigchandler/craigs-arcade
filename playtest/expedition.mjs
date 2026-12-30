import assert from 'node:assert/strict';
import { createRun, profile, step, settle, choose } from '../docs/beyond-the-map/simulation.mjs';
import { W, H, camp, index, distance, open, DANGER } from '../docs/beyond-the-map/world.mjs';

const at = p => index(p.x, p.y);
const neighbours = i => [i+1, i-1, i-W, i+W];
function walk(r, steps, x, y) {
  for (let i = 0; i < steps; i++) step(r,{x,y});
}

// A scripted player knows the terrain, but only uses normal directional
// movement and dash. The baseline walks the shortest route, even over thorns.
function path(r,dest,careful) {
  const start = at(r.player), end = at(dest);
  const cost = new Float32Array(W*H).fill(Infinity), from = new Int32Array(W*H);
  const queue = [start];
  cost[start] = 0;
  for (let i=0; i<queue.length; i++) {
    const a = queue[i];
    for (const n of neighbours(a)) {
      if (!open(r.ground[n],r.levels)) continue;
      const penalty = careful && r.ground[n] === DANGER ? 8 : 0;
      if (cost[a]+1+penalty < cost[n]) {
        cost[n] = cost[a]+1+penalty;
        from[n] = a;
        queue.push(n);
      }
    }
  }
  assert.ok(Number.isFinite(cost[end]));
  const points = [];
  for (let i=end; i!==start; i=from[i]) points.push({x:i%W,y:Math.floor(i/W)});
  return points.reverse();
}

function follow(r,dest,careful) {
  const route = path(r,dest,careful), p = r.player;
  let ticks = 0;
  for (let i=0; i<route.length && !r.outcome;) {
    assert.ok(++ticks < 30000, 'No progress on seed ' + r.seed);
    if (r.choice) choose(r,r.choice.includes('ward') ? 'ward' : r.choice[0]);
    const d = distance(p,route[i]);
    if (d < 0.18) { i++; continue; }
    const x = (route[i].x-p.x)/d, y = (route[i].y-p.y)/d;
    const ahead = route[i+2];
    const straight = ahead && Math.hypot(ahead.x-p.x-2.8*x,ahead.y-p.y-2.8*y)<0.55;
    const dash = careful && straight && p.charges && !p.dash && r.enemies.some(m => distance(m,p)<5.8);
    step(r,{x,y,dash});
    if (dash) {
      walk(r,13,x,y);
      i += 2;
    }
    r.events.length = 0;
  }
}

export function expedition(seed,levels,careful,goals,loadout = {}) {
  const save = profile({levels,loadout,owned:Object.values(loadout),trips:Object.keys(levels).length ? 1 : 0});
  return playTrip(save,seed,goals,careful);
}

export function playTrip(save,seed,goals,careful = true) {
  const r = createRun(seed,save);
  for (const goal of goals) {
    if (r.outcome) break;
    follow(r,typeof goal === 'number' ? r.rooms[goal] : r.items.find(it => it.kind === goal),careful);
  }
  if (!r.outcome) follow(r,camp,careful);
  const result = settle(r,save);
  return { r, save, result };
}
