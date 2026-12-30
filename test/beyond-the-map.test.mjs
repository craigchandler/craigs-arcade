import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, profile, purchase, step, settle, choose, homeRoute, capacity, speed,
  MAX_HP, STEP, value } from '../docs/beyond-the-map/simulation.mjs';
import { generate, W, H, camp, index, distance, open, DANGER, SECRET, GAP, VINES } from '../docs/beyond-the-map/world.mjs';
import { monsters } from '../docs/beyond-the-map/data.mjs';

const at = p => index(p.x, p.y);
const neighbours = i => [i+1, i-1, i-W, i+W];
const idle = { x: 0, y: 0 };
const fresh = seed => createRun(seed,profile());
function walk(r, steps, x = 0, y = 0) {
  for (let i = 0; i < steps; i++) step(r,{x,y});
}

function flood(world, levels) {
  const queue = [at(camp)], seen = new Uint8Array(W * H);
  seen[queue[0]] = 1;
  for (let i = 0; i < queue.length; i++) {
    for (const n of neighbours(queue[i])) {
      if (!seen[n] && open(world.ground[n],levels)) {
        queue.push(n);
        seen[n] = 1;
      }
    }
  }
  return p => !!seen[at(p)];
}

test('repeatable seeds, connected trails, optional equipment and hidden entrances', () => {
  assert.deepEqual(generate(42),generate(42));
  assert.notDeepEqual(generate(42).ground,generate(43).ground);
  for (let seed = 0; seed < 64; seed++) {
    const w = generate(seed);
    const plain = flood(w,{}), blade = flood(w,{blade:1}), rope = flood(w,{rope:1});
    assert.ok(w.rooms.every(plain), 'seed ' + seed);
    assert.ok(w.items.every(it => blade(it) || rope(it)));
    for (const v of w.vaults) {
      assert.equal(plain(v),v.tile === SECRET);
      assert.equal(blade(v),v.tile !== GAP);
      assert.equal(rope(v),v.tile !== VINES);
    }
  }
});

test('movement is normalised, camp is safe and the return path stays on explored ground', () => {
  const r = fresh(77);
  walk(r,600);
  assert.equal(r.supplies,r.start);
  step(r,{x:1,y:1});
  assert.ok(Math.abs(distance(r.player,camp)-speed(r)*STEP) < 1e-9);
  walk(r,120,1);
  const route = homeRoute(r);
  assert.ok(route.length > 4);
  assert.equal(at(route.at(-1)),at(camp));
  assert.ok(route.every(p => r.seen[at(p)] && open(r.ground[at(p)],r.levels)));
  assert.deepEqual(r.bag,['amber']);
  walk(r,120,-1);
  assert.equal(r.outcome,'home');
  const save = profile();
  settle(r,save);
  settle(r,save);
  assert.equal(save.bank,4);
  assert.equal(save.trips,1);
});

test('purchases affect subsequent expeditions and failure cannot erase banked progress', () => {
  const save = profile({ bank:200, known:['sun','fake'], levels:{ boots:-1, pack:99, flask:'2' } });
  assert.deepEqual(save.known,['sun']);
  assert.equal(save.levels.pack,0);
  assert.equal(save.levels.boots,0);
  assert.equal(save.levels.flask,0);
  for (const id of ['boots','flask','pack','glove','blade']) assert.ok(purchase(save,id));
  assert.ok(!purchase(save,'blade'));
  assert.ok(!purchase(save,'rope'));
  const bank = save.bank;
  const r = createRun(0,profile(JSON.parse(JSON.stringify(save))));
  assert.equal(capacity(r),17);
  assert.equal(r.start,280);
  assert.ok(speed(r)>speed(fresh(0)));
  walk(r,62,1);
  assert.ok(r.bag.includes('amber'));
  r.bag.push('leaf');
  r.supplies = STEP / 2;
  step(r,idle);
  assert.equal(r.outcome,'supplies');
  const {amount} = settle(r,save);
  assert.equal(amount,Math.floor(value(r)*0.35));
  assert.equal(save.bank,bank+amount);
  assert.ok(!save.known.includes('leaf'));
  assert.ok(save.known.includes('sun'));
  assert.equal(save.levels.blade,1);
});

test('four distinct enemies signal attacks before damage and can be countered', () => {
  for (const kind of Object.keys(monsters)) {
    const r = fresh(42);
    const m = r.enemies.find(m => m.kind === kind);
    r.enemies = [m];
    Object.assign(r.player,{x:m.x-1,y:m.y});
    step(r,idle);
    assert.equal(m.state,'aim');
    walk(r,Math.floor((monsters[kind].windup-0.25)/STEP));
    assert.equal(r.player.health,MAX_HP);
    step(r,{x:1,y:0,dash:true});
    assert.equal(m.state,'stunned');
    assert.equal(r.player.cooldown,0);
    walk(r,60);
    assert.equal(r.player.health,MAX_HP);
    assert.deepEqual(r.shots,[]);
  }
});

test('waystones pause simulation and their seed-specific choice lasts a single trip', () => {
  const r = fresh(42);
  walk(r,330,0,-1);
  assert.equal(r.choice.length,2);
  const {time} = r;
  walk(r,120);
  assert.equal(r.time,time);
  const other = fresh(42);
  walk(other,330,0,-1);
  assert.deepEqual(other.choice,r.choice);
  choose(r,r.choice[0]);
  assert.equal(r.perks.length,1);
  assert.deepEqual(other.perks,[]);
});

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
  for (let i=0; i<route.length && !r.outcome;) {
    if (r.choice) choose(r,r.choice.includes('ward') ? 'ward' : r.choice[0]);
    const d = distance(p,route[i]);
    if (d < 0.18) { i++; continue; }
    const x = (route[i].x-p.x)/d, y = (route[i].y-p.y)/d;
    const ahead = route[i+2];
    const straight = ahead && Math.hypot(ahead.x-p.x-2.8*x,ahead.y-p.y-2.8*y)<0.55;
    const dash = careful && straight && !p.cooldown && r.enemies.some(m => distance(m,p)<5.8);
    step(r,{x,y,dash});
    if (dash) {
      walk(r,13,x,y);
      i += 2;
    }
    r.events.length = 0;
  }
}

function expedition(seed,levels,careful,goals) {
  const save = profile({levels}), r = createRun(seed,save);
  for (const goal of goals) {
    if (r.outcome) break;
    follow(r,typeof goal === 'number' ? r.rooms[goal] : r.items.find(it => it.kind === goal),careful);
  }
  if (!r.outcome) follow(r,camp,careful);
  settle(r,save);
  return { r, save };
}

test('fresh players can outperform upgraded players by routing and timing dashes', () => {
  for (const seed of [42,811]) {
    const skilled = expedition(seed,{},true,['leaf']);
    const direct = expedition(seed,{boots:2,flask:2,pack:2,glove:2,blade:1,rope:1},false,['leaf']);
    assert.equal(skilled.r.outcome,'home');
    assert.ok(skilled.save.known.includes('leaf'));
    assert.ok(skilled.save.bank > direct.save.bank);
  }
});

test('a longer route can bring all three seals back on a fresh save', () => {
  const {r,save} = expedition(303,{},true,[12,17,18,19,24,23,22,'leaf','tide','sun']);
  assert.equal(r.outcome,'home');
  assert.ok(r.time >= 180 && r.time < 480);
  assert.ok(['leaf','tide','sun'].every(id => save.known.includes(id)));
});
