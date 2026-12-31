import { expedition, playTrip } from '../playtest/expedition.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, profile, purchase, step, settle, choose, homeRoute, capacity, speed,
  MAX_HP, STEP, value } from '../docs/beyond-the-map/simulation.mjs';
import { generate, PATH, WOOD, W, H, camp, index, distance, open, SECRET, GAP, VINES } from '../docs/beyond-the-map/world.mjs';
import { monsters, upgrades, training, loot } from '../docs/beyond-the-map/data.mjs';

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

test('high-value gems become more common with distance, including on event seeds', () => {
  const bands = [24,40,56,72].map(until => ({until, total:0, valuable:0}));
  for (let seed=0;seed<120;seed++) {
    const {items}=generate(seed,seed%2===0);
    for (const item of items) {
      const info=loot[item.kind];
      if (info.relic || info.effect || info.refresh) continue;
      const metres=distance(item,camp);
      const band=bands.find(b=>metres<b.until);
      if (!band) continue;
      if (info.mineral) assert.ok(metres>=40);
      band.total++;
      if (info.value>=loot.jade.value) band.valuable++;
    }
  }
  const [near,middle,outer,deep]=bands.map(b=>b.valuable/b.total);
  assert.equal(near,0);
  assert.ok(middle>0 && middle<0.1);
  assert.ok(outer>middle && outer<deep);
  assert.ok(deep>0.3);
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
  assert.equal(r.weather,'moon');
  assert.equal(save.bank,5);
  assert.equal(save.trips,1);
});

test('purchases affect subsequent expeditions and failure cannot erase banked progress', () => {
  const gear = ['boots','flask','pack','glove','blade'];
  const budget = gear.reduce((sum,id) => sum+upgrades[id].costs[0],0) + 10;
  const save = profile({ bank:budget, known:['sun','fake'], levels:{ boots:-1, pack:99, flask:'2' } });
  assert.deepEqual(save.known,['sun']);
  assert.equal(save.levels.pack,0);
  assert.equal(save.levels.boots,0);
  assert.equal(save.levels.flask,0);
  for (const id of gear) assert.ok(purchase(save,id));
  assert.ok(!purchase(save,'blade'));
  assert.ok(!purchase(save,'rope'));
  const bank = save.bank;
  const r = createRun(0,profile(JSON.parse(JSON.stringify(save))));
  assert.equal(capacity(r),13);
  assert.equal(r.start,50);
  assert.ok(speed(r)>speed(fresh(0)));
  walk(r,62,1);
  assert.ok(r.bag.includes('amber'));
  r.bag.push('leaf');
  r.supplies = STEP / 2;
  step(r,idle);
  assert.equal(r.outcome,'supplies');
  const {amount} = settle(r,save);
  assert.equal(value(r),loot.amber.value+loot.leaf.value+15);
  assert.equal(amount,Math.floor((loot.amber.value+loot.leaf.value)*0.35));
  assert.equal(save.bank,bank+amount);
  assert.ok(!save.known.includes('leaf'));
  assert.ok(save.known.includes('sun'));
  assert.equal(save.levels.blade,1);
});

test('ordinary enemies signal attacks before damage and can be countered', () => {
  for (const kind of Object.keys(monsters)) {
    const r = fresh(42);
    // Isolate combat from the surrounding terrain and other guards.
    const m = {kind,x:55,y:202,state:'idle',time:0,dir:1,home:{x:55,y:202}};
    r.ground.fill(PATH);
    r.items = [];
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

test('fresh players can outperform upgraded players by routing and timing dashes', () => {
  for (const seed of [13,1,10]) {
    const skilled = expedition(seed,{},true,['leaf']);
    const direct = expedition(seed,{boots:4,flask:5,pack:2,glove:4,blade:1,rope:1},false,['leaf']);
    assert.equal(skilled.r.outcome,'home');
    assert.ok(skilled.save.known.includes('leaf'));
    assert.ok(skilled.save.bank > direct.save.bank);
  }
});

test('a late expedition can still bring all three seals back together', () => {
  const gear = Object.fromEntries(Object.entries(upgrades).map(([id,def]) => [id,def.costs.length]));
  const {r,save} = expedition(35,gear,true,['leaf','tide','sun'],{travel:'rush',guard:'kit'});
  assert.equal(r.outcome,'home');
  assert.ok(r.time > 120 && r.supplies > 0);
  assert.ok(['leaf','tide','sun'].every(id => save.known.includes(id)));
});

test('a 66-coin amber run gives a choice of upgrades and cannot buy two', () => {
  const {r,save,result} = expedition(93,{},true,'full');
  assert.ok(result.safe);
  assert.equal(r.bag.filter(id => id === 'amber').length,10);
  assert.equal(result.amount,66);
  const options = [...Object.keys(upgrades), ...Object.keys(training)];
  for (const first of options) {
    const wallet = profile(save);
    if (!purchase(wallet,first)) continue;
    for (const second of options) assert.ok(!purchase(wallet,second),first + ' then ' + second);
  }
  for (const id of ['boots','flask','pack','glove','blade','rush','vest','insurance']) {
    assert.ok(purchase(profile(save),id),id);
  }
  assert.ok(!purchase(save,'rope'));
  assert.equal(save.bank,66);
});

test('two short retreats or one bag of amber can fund starter gear', () => {
  const save = profile();
  const first = playTrip(save,42,'short');
  assert.ok(first.result.safe);
  assert.ok(!purchase(save,'glove'));
  const second = playTrip(save,811,'short');
  assert.ok(second.result.safe);
  assert.ok(purchase(save,'flask'));
  for (const id of ['boots','flask','pack','glove']) {
    assert.ok(purchase(profile({bank:capacity(first.r)*loot.amber.value}),id));
  }
});

test('a campaign funds new equipment and training from earned coins across reloads', () => {
  let save = profile();
  const trips = [
    [42,'short',[]],
    [3321,['leaf'],['rush']],
    [24,['leaf'],['boots','blade']],
    [17,['leaf'],['flask','boots','glove']],
    [11,['leaf'],['flask']],
    [11,['leaf'],['flask']],
    [1482,['antler'],['flask']],
    [29,['antler'],['flask']],
    [11,['antler'],['flask']],
    [41,['leaf'],['flask']],
    [10,['leaf','tide'],[]]
  ];
  for (const [seed,goals,plan] of trips) {
    const {r,result} = playTrip(save,seed,goals);
    assert.ok(result.safe);
    if (Array.isArray(goals)) assert.ok(goals.every(id=>r.bag.includes(id)));
    for (const id of plan) assert.ok(purchase(save,id));
    save = profile(JSON.parse(JSON.stringify(save)));
  }
  assert.equal(save.trips,trips.length);
  assert.equal(save.practice.rush,5);
  assert.equal(save.levels.flask,7);
  assert.equal(save.loadout.travel,'rush');
  assert.equal(save.levels.boots,2);
  assert.ok(save.known.includes('antler'));
  assert.ok(save.known.includes('tide'));
});

test('a full bag is a stretch on the starter clock and a shorter retreat is viable', () => {
  const full = expedition(811,{},true,'full');
  assert.equal(full.r.start,45);
  assert.equal(full.r.bag.length,12);
  assert.ok(full.result.safe);
  for (const seed of [0,8055,10]) {
    assert.ok(expedition(seed,{},true,'short').result.safe);
    assert.ok(!expedition(seed,{},true,'full').result.safe);
  }
});

test('the opening offers three different threats and one changing safe waystone', () => {
  const shrines = new Set(), threats = new Set(), shapes = new Set();
  for (let seed=0; seed<32; seed++) {
    const r = generate(seed);
    const exits = r.rooms.filter(room => distance(room,camp)===16);
    const guards = r.enemies.filter(m => exits.some(room => distance(room,m)<4));
    assert.equal(new Set(guards.map(m => m.kind)).size,3);
    guards.forEach(m => threats.add(m.kind));
    shrines.add(exits.find(room => room.stone).id);
    r.rooms.forEach(room => { if (room.layout) shapes.add(room.layout); });
    for (const room of r.rooms.filter(v => v.seal)) {
      const pair = [...r.enemies,...r.bosses].filter(m => distance(room,m)<4);
      assert.equal(new Set(pair.map(m => m.kind)).size,2);
    }
  }
  assert.equal(shrines.size,4);
  assert.ok(threats.size >= 5);
  assert.ok(shapes.size >= 6);
});

function encounter(kind) {
  const r = fresh(7);
  r.ground.fill(PATH);
  r.items = [];
  r.enemies = [{kind,x:40,y:200,state:'idle',time:0,dir:1,home:{x:40,y:200}}];
  Object.assign(r.player,{x:43,y:200});
  step(r,idle);
  assert.equal(r.enemies[0].state,'aim');
  return r;
}

test('Blightcap commits to a target and the pool outlasts the dodge', () => {
  const r = encounter('cap');
  const spot = {...r.enemies[0].target};
  walk(r,70,0,1);
  assert.equal(r.player.health,MAX_HP);
  assert.equal(r.fields.length,1);
  assert.equal(distance(spot,r.fields[0]),0);
  walk(r,45,0,-1);
  assert.equal(r.player.health,MAX_HP-0.25);
  assert.equal(r.player.condition.element,'venom');
  r.enemies = [];
  walk(r,190,0,1);
  assert.equal(r.player.health,MAX_HP-1);
  assert.equal(r.fields.length,0);
});

test('Hookwing cleaves in front and leaves an escape behind it', () => {
  const front = encounter('mantis'), behind = encounter('mantis');
  behind.player.x = 39;
  walk(behind,60);
  walk(front,60);
  assert.equal(front.player.health,MAX_HP-0.5);
  assert.equal(front.player.condition.element,'fire');
  walk(front,72);
  assert.equal(front.player.health,MAX_HP-1);
  assert.equal(behind.player.health,MAX_HP);
});

test('Drumtoad waves travel outwards and can be dodged or blocked by cover', () => {
  for (const defence of ['none','cover','dash']) {
    const r = encounter('toad');
    if (defence === 'cover') r.ground[index(42,200)] = WOOD;
    walk(r,89);
    assert.equal(r.player.health,MAX_HP);
    assert.ok(r.fields[0].radius > 1);
    if (defence === 'dash') step(r,{x:-1,y:0,dash:true});
    walk(r,40);
    assert.equal(r.player.health,MAX_HP-(defence==='none'?1:0));
  }
});
