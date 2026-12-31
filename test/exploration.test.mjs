import { test } from 'node:test';
import assert from 'node:assert/strict';
import { biomes, dangerBands, sealQuests, monsterStats, monsters } from '../docs/beyond-the-map/data.mjs';
import { camp, generate, dangerTier, distance, index, open, region, W, H, PATH, DANGER } from '../docs/beyond-the-map/world.mjs';
import { createRun, step, STEP, speed, hazardAt } from '../docs/beyond-the-map/simulation.mjs';
import { profile, readSave, purchase, settle, maxHealth } from '../docs/beyond-the-map/progress.mjs';

const directions = [[0,-1],[1,0],[0,1],[-1,0]];
const point = ([x,y],n) => ({x:camp.x+x*n,y:camp.y+y*n});
const reload = s => readSave(JSON.parse(JSON.stringify(s)));

test('a centred square with four trails, shifting climates, native species and roaming objectives',()=>{
  assert.equal(W,H);
  assert.equal(camp.x,(W-1)/2);
  assert.equal(camp.y,(H-1)/2);
  const exits = directions.map(()=>new Set());
  const sealBiomes = sealQuests.map(()=>new Set());
  const peakSides = new Set();
  const native = new Set(biomes.map(b=>b.native));
  assert.equal(native.size,biomes.length);
  for (let seed=0;seed<48;seed++) {
    const world=generate(seed);
    assert.equal(new Set(world.rooms.map(r=>r.zone)).size,biomes.length);
    const nearby = directions.map((dir,i)=>{
      for (let n=0;n<=10;n++) {
        const {x,y}=point(dir,n);
        assert.ok(open(world.ground[index(x,y)],{}));
      }
      const {x,y}=point(dir,16);
      const zone=region(world,x,y);
      exits[i].add(zone);
      return zone;
    });
    assert.equal(new Set(nearby).size,4);
    const bearings = [];
    sealQuests.forEach((q,i)=>{
      const seal = world.items.find(it=>it.kind===q.seal);
      const metres = distance(seal,camp);
      assert.ok(metres>=q.min && metres<q.max);
      const bearing = Math.atan2(seal.y-camp.y,seal.x-camp.x);
      for (const other of bearings) {
        const delta=Math.abs(other-bearing);
        assert.ok(Math.min(delta,2*Math.PI-delta)>=Math.PI/2-1e-10,'seal spacing on seed '+seed);
      }
      bearings.push(bearing);
      assert.ok(open(world.ground[index(seal.x,seal.y)],{}));
      sealBiomes[i].add(region(world,seal.x,seal.y));
      assert.ok(world.bosses.some(b=>b.kind===q.guardian && distance(b,seal)<2));
    });
    peakSides.add([world.summit.dx,world.summit.dy].join(','));
    for (const m of world.enemies) {
      assert.equal(m.tier,dangerTier(m.home));
      const biome=biomes[region(world,m.home.x,m.home.y)];
      if (native.has(m.kind)) assert.equal(m.kind,biome.native);
      else assert.ok(biome.monsters.includes(m.kind));
      if (m.tier===0) assert.ok(!m.elite);
    }
  }
  for (const variants of [...exits,...sealBiomes]) assert.equal(variants.size,biomes.length);
  assert.equal(peakSides.size,4);
});

test('the three seals retain their original radii on previously aligned worlds',()=>{
  // Offsets from camp in the previous square generator.
  for (const [seed,offsets] of [
    [42,[[64,-17],[128,-65],[193,-111]]],
    [11,[[-64,0],[31,-145],[-177,145]]]
  ]) {
    const world=generate(seed);
    sealQuests.forEach(({seal},i)=>{
      const item=world.items.find(it=>it.kind===seal);
      assert.ok(Math.abs(distance(item,camp)-Math.hypot(...offsets[i]))<1e-8,seal);
    });
  }
});

test('a fresh character can leave and bank a find in each direction',()=>{
  for (const [x,y] of directions) {
    const s=profile(), r=createRun(42,s);
    for (let i=0;i<160;i++) step(r,{x,y});
    assert.ok(r.active && r.bag.length);
    for (let i=0;i<160;i++) step(r,{x:-x,y:-y});
    assert.equal(r.outcome,'home');
    assert.ok(settle(r,s).amount>0);
    assert.equal(s.health,maxHealth(r));
  }
});

test('distance sets the same risk in every direction and preserves dodge windows',()=>{
  dangerBands.forEach((band,tier)=>{
    for (const dir of directions) {
      assert.equal(dangerTier(point(dir,band.from)),tier);
      if (tier) assert.equal(dangerTier(point(dir,band.from-0.01)),tier-1);
    }
    for (const kind of Object.keys(monsters)) {
      const current = monsterStats({kind,tier});
      assert.ok(current.windup>=0.5);
      if (!tier) continue;
      const prior = monsterStats({kind,tier:tier-1});
      assert.ok(current.windup<prior.windup && current.rest<prior.rest);
      if (current.speed) assert.ok(current.speed>prior.speed);
      assert.equal(current.range,prior.range);
    }
  });
  // Same attack and same arena. Only the monster's home ring changes.
  const aim = tier=>{
    const r=createRun(42,profile());
    r.ground.fill(PATH);
    r.items=[];
    Object.assign(r.player,point([1,0],30));
    const m={kind:'boar',tier,x:r.player.x+3,y:r.player.y,state:'idle',time:0};
    r.enemies=[m];
    step(r,{x:0,y:0});
    assert.equal(m.state,'aim');
    assert.equal(r.player.health,maxHealth(r));
    return m.time;
  };
  assert.ok(aim(4)<aim(0));
});

test('snow, hot sand and spores apply the local hazard on the same latitude',()=>{
  for (const [hazard,pace,drain] of [['snow',0.26,1],['sand',1,3],['spores',1,1]]) {
    const r=createRun(42,profile());
    r.ground.fill(PATH);
    r.items=[];
    r.enemies=[];
    const {x,y}=point([1,0],30);
    Object.assign(r.player,{x,y});
    r.ground[index(x,y)]=DANGER;
    r.zones[index(x,y)]=biomes.findIndex(b=>b.hazard===hazard);
    step(r,{x:1,y:0});
    assert.ok(Math.abs(r.player.x-x-speed(r)*STEP*pace)<1e-8);
    assert.ok(Math.abs(r.start-r.supplies-STEP*drain)<1e-8);
    if (hazard==='spores') {
      r.time=1.8;
      assert.equal(hazardAt(r,x,y).state,'warn');
      r.time=2.31;
      step(r,{x:0,y:0});
      assert.equal(r.player.health,maxHealth(r)-0.25);
      assert.equal(r.player.condition.element,'venom');
      for(let i=0;i<180;i++) step(r,{x:1,y:0});
      assert.equal(r.player.health,maxHealth(r)-1);
    }
  }
});

test('each return heals once and the next seed, reloading and buying gear preserve wounds',()=>{
  const s=readSave({version:3,bank:600,trips:2});
  const r=createRun(42,s);
  assert.equal(r.player.health,maxHealth(r));
  r.player.health=1;
  for (let i=0;i<100;i++) step(r,{x:0,y:-1});
  for (let i=0;i<100;i++) step(r,{x:0,y:1});
  assert.equal(r.outcome,'home');
  assert.equal(settle(r,s).healed,1);
  assert.equal(settle(r,s),undefined);
  assert.equal(s.health,2);
  assert.ok(purchase(s,'boots'));
  assert.ok(purchase(s,'infirmary'));
  assert.ok(!purchase(s,'infirmary'));
  for (const seed of [42,918,42]) assert.equal(createRun(seed,reload(s)).player.health,2);
  const next=createRun(918,s);
  next.outcome='home';
  assert.equal(settle(next,s).healed,2);
  assert.equal(s.health,4);
  assert.equal(profile().health,4);
});

test('rescues restore a playable character, infirmary ranks scale and health respects High stakes',()=>{
  const s=profile({bank:500});
  for (let rank=0;rank<=3;rank++) {
    if (rank>0) {
      if (rank>=2) s.known.push(rank===2 ? 'leaf' : 'tide');
      assert.ok(purchase(s,'infirmary'));
    }
    const r=createRun(10,s);
    r.player.health=0;
    r.outcome='boar';
    assert.equal(settle(r,s).healed,rank+1);
    assert.equal(createRun(10,reload(s)).player.health,rank+1);
  }
  const risky=profile({...s,owned:['gamble'],loadout:{trade:'gamble'}});
  const r=createRun(10,risky);
  assert.equal(r.player.health,3);
  r.player.health=1;
  r.outcome='supplies';
  assert.equal(settle(r,risky).healed,2);
  assert.equal(risky.health,3);
});
