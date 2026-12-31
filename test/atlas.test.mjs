import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step, decideRelic, homeRoute } from '../docs/beyond-the-map/simulation.mjs';
import { settle, profile, readSave, appraisal, capacity } from '../docs/beyond-the-map/progress.mjs';
import { skies, skyFor, contractFor, suggestedSeed, guardians, learn, specialise, buildings, paths, fees, cargo, completeAtlas } from '../docs/beyond-the-map/atlas.mjs';
import { generate, open, index, camp, W, PATH, FLOOD, BACKTRACK, BRIDGE } from '../docs/beyond-the-map/world.mjs';
import { playTrip } from '../playtest/expedition.mjs';

const idle={x:0,y:0};
function tick(r,n=1,input=idle) {
  for(let i=0;i<n;i++) step(r,input);
}
function practice(path='',rank=3,seed=42) {
  const save=profile({trips:5,path,branches:{[path]:rank}});
  const r=createRun(seed,save);
  r.ground.fill(PATH);
  r.enemies=[];
  r.bosses=[];
  r.items=[];
  Object.assign(r.player,{x:45,y:200});
  tick(r);
  return {r,save};
}
function pickup(r,kind) {
  r.items.push({x:r.player.x,y:r.player.y,kind});
  tick(r);
}

test('event seeds repeat, keep an open trail and lock the observatory until all seals are banked',()=>{
  const modes=new Set();
  for (let seed=0;seed<48;seed++) {
    const world=generate(seed);
    modes.add(world.weather);
    assert.deepEqual(world,generate(seed));
    assert.ok(world.shortcuts.length);
    for (const unlocked of [false,true]) {
      const queue=[index(camp.x,camp.y)], seen=new Set(queue);
      for(const pos of queue) for(const d of [1,-1,W,-W]) {
        const k=pos+d;
        if (!seen.has(k) && open(world.ground[k],{summit:unlocked})) {
          seen.add(k);
          queue.push(k);
        }
      }
      assert.equal(seen.has(index(world.summit.x,world.summit.y)),unlocked);
      assert.ok(world.rooms.every(v=>seen.has(index(v.x,v.y))));
    }
    if(world.weather==='flood') assert.ok(world.flooded.length);
    if(world.weather==='gold') assert.ok(world.items.some(i=>i.kind==='gold'));
    if(world.weather==='fog') assert.ok(world.items.some(i=>i.kind==='light'));
    if(world.weather==='moon') assert.ok(world.enemies.some(m=>m.elite));
  }
  assert.deepEqual(modes,new Set(Object.keys(skies)));
});

test('suggestions vary the weather and contract even when a new seal expands the job pool', () => {
  const save=profile();
  for (const seal of ['leaf','tide','sun']) {
    const previous=profile(save);
    save.known.push(seal);
    for (const seed of [0,5,42,811,999999]) {
      const last={weather:skyFor(seed),contract:contractFor(seed,previous)};
      const next=suggestedSeed(seed,save,last);
      assert.ok(next>=0 && next<1000000);
      assert.notEqual(skyFor(next),last.weather);
      assert.notEqual(contractFor(next,save).name,last.contract.name);
      assert.equal(suggestedSeed(next,save,last),next);
    }
  }
});

test('contracts and Blood moon pay on safe return only, including after migration from v2',()=>{
  for (const safe of [true,false]) {
    const save=readSave({version:2,known:['shade','tide'],levels:{boots:5},trips:4,bank:14});
    assert.equal(save.levels.boots,5);
    const r=createRun(5,save);
    r.bag=Array(6).fill('amber');
    const bill=appraisal(r);
    assert.equal(bill.moon,6);
    assert.equal(bill.contract,24);
    r.outcome=safe?'home':'supplies';
    assert.equal(settle(r,save).amount,safe?54:8);
    assert.equal(settle(r,save),undefined);
    assert.equal(save.contracts,Number(safe));
    assert.deepEqual(readSave(JSON.parse(JSON.stringify(save))),save);
  }
});

test('cursed finds pause, leave safely or summon a hunter that crosses walls',()=>{
  for(const accept of [false,true]) {
    const {r}=practice();
    pickup(r,'bell');
    const time=r.time;
    tick(r,150);
    assert.equal(r.time,time);
    decideRelic(r,accept);
    assert.equal(r.bag.includes('bell'),accept);
    assert.equal(r.enemies.length,Number(accept));
    r.ground[index(45,197)]=0;
    tick(r,35);
    assert.equal(r.offer,null);
    if (accept) assert.ok(r.enemies[0].y>197);
    assert.equal(r.player.health,4);
  }
});

test('research counts each species once a trip and permanent buildings follow collections',()=>{
  const s=profile();
  for(let i=0;i<3;i++) {
    const {r}=practice();
    const m={kind:'slime',x:45.6,y:200,state:'aim',time:0.3};
    r.enemies=[m];
    tick(r,1,{x:1,y:0,dash:true});
    assert.equal(m.state,'stunned');
    r.bag=['crown','moon','pearl','antler','conch','plume','bell','lyre','horn','star'];
    r.outcome=i===2?'home':'supplies';
    settle(r,s);
    assert.equal(s.research.slime,i+1);
    assert.equal(s.known.includes('star'),i===2);
  }
  const next=createRun(7,s);
  assert.equal(next.base.size,4);
  assert.equal(next.player.blocks,1);
  assert.equal(next.player.charges,2);
  assert.equal(buildings.length,6);
});

test('techniques must be earned in order, swaps keep ranks and spending survives reloads',()=>{
  const save=profile({bank:5000});
  assert.ok(!learn(save,'engineer'));
  assert.ok(!specialise(save,'acrobat'));
  assert.equal(save.bank,5000);
  save.contracts=8;
  save.known=['tide','shrine','crown','fruit'];
  save.trips=5;
  save.best=100;
  save.stats.counters=15;
  save.stats.hauls=8;
  for(const id of Object.keys(save.research)) save.research[id]=3;
  for(const id of Object.keys(paths)) {
    for(const price of fees) {
      const before=save.bank;
      assert.ok(learn(save,id));
      assert.equal(save.bank,before-price);
      assert.equal(save.path,id);
    }
    assert.ok(!learn(save,id));
  }
  assert.ok(specialise(save,'survivor'));
  const r=createRun(42,readSave(JSON.parse(JSON.stringify(save))));
  assert.equal(r.path,'survivor');
  assert.equal(r.rank,3);
  assert.ok(!r.levels.returnGate);
});

test('a seal opens the return gates, while an engineer can open them outbound and build bridges',()=>{
  const {r}=practice();
  assert.ok(!open(BACKTRACK,r.levels));
  pickup(r,'leaf');
  assert.ok(open(BACKTRACK,r.levels));
  const s=profile({path:'engineer',branches:{engineer:3}});
  const eng=createRun(4,s);
  assert.ok(open(BACKTRACK,eng.levels));
  const i=eng.flooded[0];
  Object.assign(eng.player,{x:i%W,y:Math.floor(i/W)});
  tick(eng);
  assert.equal(eng.ground[i],BRIDGE);
  const b=eng.player.blocks;
  pickup(eng,'leaf');
  assert.equal(eng.player.blocks,b+1);
  assert.deepEqual(homeRoute(eng),[]);
});

test('survival, gem pressing, decoys and chain counters have real effects',()=>{
  const {r}=practice('survivor');
  r.supplies=0.01;
  tick(r);
  assert.ok(r.supplies>3.9);
  r.player.health=1;
  r.shots.push({x:45,y:200,kind:'idol',dx:1,dy:0,time:1});
  tick(r);
  assert.ok(r.lastStand && !r.outcome);
  r.supplies=0.01;
  tick(r);
  assert.equal(r.outcome,'supplies');
  const h=practice('hunter').r;
  for (const kind of ['jade','jade','ore','amber','jade']) pickup(h,kind);
  assert.equal(h.bag.length,2);
  assert.equal(h.pressed,32);
  assert.equal(cargo(h),5);
  assert.equal(capacity(h),14);
  const t=practice('trapper').r;
  tick(t,1,{x:1,y:0,dash:true});
  assert.equal(t.lure.x,45);
  tick(t,182);
  assert.equal(t.lure,null);
  const a=practice('acrobat').r;
  a.enemies=[{kind:'bud',x:45.6,y:200,state:'aim',time:0.2,elite:true}];
  tick(a,1,{x:1,y:0,dash:true});
  assert.equal(a.player.charges,2);
  assert.ok(a.bag.includes('gold'));
});

test('silver armour survives a dash and only yields after the attack',()=>{
  const {r}=practice();
  const b={kind:'stag',x:46,y:200,home:{x:46,y:200},hp:1,state:'idle',time:0,phase:1};
  r.bosses=[b];
  tick(r);
  assert.ok(b.armoured);
  tick(r,44);
  tick(r,1,{x:1,y:0,dash:true});
  assert.equal(b.hp,1);
  tick(r,24);
  assert.equal(b.state,'rest');
  assert.ok(r.fields.length);
});

test('late builds can win all four trophies with real movement and bank the North Star',()=>{
  const save=profile({trips:12,levels:{flask:20,glove:10,pack:10,boots:10,blade:1,rope:1},known:['leaf','sun','tide']});
  assert.ok(completeAtlas(save));
  for(const def of Object.values(guardians)) {
    const {r,result}=playTrip(save,4,[def.prize]);
    assert.equal(r.outcome,'home',def.name);
    assert.ok(result.safe && save.known.includes(def.prize));
  }
  assert.ok(createRun(77,save).base.has('Orrery'));
});

test('all postgame medals are attainable by playing from camp, and none award twice',()=>{
  const s=profile({
    levels:{boots:10,glove:10,flask:20,pack:10,blade:1,rope:1},
    known:['leaf','tide','sun','star','antler','conch','plume','moon','pearl','crown','bell','lyre','horn'],
    contracts:6,research:{bud:3,boar:3,mantis:3,cap:3,slime:3},trips:32,
    loadout:{guard:'parry',travel:'rush'},practice:{parry:5,rush:5,snare:5},
    owned:['parry','rush','snare'],branches:{acrobat:3},path:'acrobat'
  });
  for(const [seed,goal,medal] of [
    [2,['antler','conch','plume'],'crown'],[5,['bell','lyre'],'choir'],
    [5,['star'],'eclipse'],[24,['leaf','tide'],'courier']
  ]) {
    if (medal==='courier') s.loadout.guard='snare';
    const {result}=playTrip(s,seed,goal);
    assert.ok(result.medals.includes(medal),medal);
  }
  assert.deepEqual(readSave(JSON.parse(JSON.stringify(s))).medals,s.medals);
  assert.deepEqual(playTrip(s,24,['leaf','tide']).result.medals,[]);
});
