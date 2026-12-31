import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elements, monsters, training } from '../docs/beyond-the-map/data.mjs';
import { profile, readSave, purchase, equip, settle } from '../docs/beyond-the-map/progress.mjs';
import { attackElement } from '../docs/beyond-the-map/atlas.mjs';
import { createRun, step, STEP } from '../docs/beyond-the-map/simulation.mjs';
import { DANGER, PATH, WOOD, index } from '../docs/beyond-the-map/world.mjs';

const idle={x:0,y:0};
function arena(guard,practice=0) {
  const save=profile({trips:1,owned:[guard],loadout:{guard},practice:{[guard]:practice}});
  const r=createRun(120,save);
  r.items=[]; r.enemies=[]; r.bosses=[];
  r.ground.fill(PATH); r.zones.fill(0);
  Object.assign(r.player,{x:40,y:210});
  step(r,idle);
  return r;
}

function cast(r,kind,range,angle=0) {
  const m={kind,x:40-range,y:210,state:'aim',time:STEP,angle,target:{x:40,y:210}};
  if(monsters[kind].scatter) m.second={x:42,y:210};
  r.enemies=[m];
  step(r,idle);
  return m;
}

test('biome discoveries unlock permanent Guard choices with one active at a time',()=>{
  const save=profile({bank:500,trips:1});
  for(const [element,def] of Object.entries(elements)) {
    const id=element+'Ward';
    assert.ok(!purchase(save,id));
    const r=createRun(468,save);
    r.finds.push(def.requires);
    r.outcome='home';
    assert.ok(settle(r,save).unlocked.includes(id));
    const before=save.bank;
    assert.ok(purchase(save,id));
    assert.equal(save.bank,before-training[id].price);
    assert.ok(!purchase(save,id));
    assert.equal(save.loadout.guard,id);
    const loaded=readSave(JSON.parse(JSON.stringify(save)));
    assert.deepEqual(createRun(468,loaded).ward,{element,ready:true,left:0});
  }
  assert.ok(!equip(save,'vest'));
  assert.ok(equip(save,'fireWard'));
  assert.ok(equip(save,'fireWard'));
  assert.equal(createRun(120,save).ward,null);
});

test('the fire cone respects facing, invulnerability and shield priority',()=>{
  const r=arena('fireWard');
  const p=r.player, hp=p.health;
  p.blocks=1;
  cast(r,'mantis',3,Math.PI);
  assert.equal(r.hits,0);
  p.immune=0.4;
  cast(r,'mantis',3);
  assert.ok(r.ward.ready);
  p.immune=0;
  cast(r,'mantis',3);
  assert.equal(r.hits,1);
  assert.equal(p.blocks,1);
  assert.equal(p.health,hp);
  assert.ok(!r.ward.ready);
  assert.ok(r.events.some(e=>e.type==='ward' && e.element==='fire'));
  p.immune=0;
  cast(r,'gecko',3);
  assert.equal(r.fields.length,2);
  assert.equal(p.blocks,0);
  p.immune=0;
  step(r,idle);
  assert.equal(p.health,hp-1);
});

test('waves only strike at the front and changing elements does not spend the wrong ward',()=>{
  const r=arena('frostWard'), hp=r.player.health;
  cast(r,'cap',3);
  assert.equal(r.player.health,hp-1);
  assert.ok(r.ward.ready);
  r.fields=[]; r.player.immune=0;
  cast(r,'toad',3);
  assert.ok(r.ward.ready);
  for(let i=0;i<60;i++) step(r,idle);
  assert.ok(!r.ward.ready);
  assert.equal(r.player.health,hp-1);
  r.player.immune=0;
  step(r,idle);
  assert.equal(r.player.health,hp-1);
});

test('lightning blocks the first incoming bolt and dashing through bolts preserves it',()=>{
  const r=arena('stormWard');
  const hp=r.player.health;
  cast(r,'idol',2);
  assert.equal(r.shots.length,3);
  for(let i=0;i<35;i++) step(r,idle);
  assert.ok(!r.ward.ready);
  assert.equal(r.player.health,hp);
  const other=arena('stormWard');
  cast(other,'urchin',1);
  assert.equal(other.shots.length,8);
  other.player.dash=0.23;
  step(other,{x:-1,y:0});
  for(let i=0;i<8;i++) step(other,idle);
  assert.ok(other.ward.ready);
  assert.equal(other.hits,0);
});

test('lightning strikes fast, stops at cover and leaves a window to get past',()=>{
  for(const kind of ['urchin','idol']) {
    const r=arena('stormWard');
    const caster=cast(r,kind,5);
    for(let tick=1;tick<15;tick++) step(r,idle);
    assert.ok(!r.ward.ready,kind+' must hit within a quarter second at 5 m');
    for(let tick=15;tick<25;tick++) step(r,idle);
    assert.equal(r.shots.length,0);
    assert.equal(caster.state,'rest');
    assert.ok(caster.time>1.5);
  }
  const covered=arena('stormWard');
  covered.ground[index(38,210)]=WOOD;
  cast(covered,'idol',5);
  for(let i=0;i<25;i++) step(covered,idle);
  assert.ok(covered.ward.ready);
});

test('a sidestep during the warning avoids a full lightning volley',()=>{
  const r=arena('stormWard');
  const m={kind:'urchin',x:35,y:210,time:0,state:'idle'};
  r.enemies=[m];
  step(r,idle);
  assert.equal(m.state,'aim');
  for(let i=0;i<30;i++) step(r,{x:0,y:1});
  for(let i=0;i<100;i++) step(r,idle);
  assert.equal(m.state,'rest');
  assert.equal(r.shots.length,0);
  assert.equal(r.hits,0);
});

test('the Astronomer fires fast lightning while fire and ice volleys keep their pace',()=>{
  for(const [kind,attack,speed] of [['oracle','orbit',20],['bird','fan',4],['crab','fan',4]]) {
    const r=arena('stormWard');
    r.bosses=[{kind,hp:2,state:'aim',time:STEP,attack,angle:0,x:35,y:210}];
    for(let tick=0;tick<12;tick++) step(r,idle);
    const s=r.shots.find(shot=>shot.dy===0);
    assert.ok(Math.abs(s.x-35-12*STEP*speed)<1e-6);
  }
});

test('vents and spore beds use the same protection as monster attacks',()=>{
  for(const [zone,guard] of [[2,'fireWard'],[5,'venomWard']]) {
    const r=arena(guard);
    const p=r.player;
    const i=index(p.x,p.y);
    r.ground[i]=DANGER;
    r.zones[i]=r.zone=zone;
    step(r,idle);
    assert.equal(r.hits,1);
    assert.ok(!r.ward.ready);
    assert.ok(r.events.some(e=>e.type==='ward'));
  }
});

test('guardian volleys and lingering attacks keep their original element',()=>{
  assert.equal(attackElement('stag','rush'),undefined);
  assert.equal(attackElement('bird','fan'),'fire');
  assert.equal(attackElement('crab','fan'),'frost');
  assert.equal(attackElement('oracle','orbit'),'storm');
  assert.equal(attackElement('oracle','twin'),'frost');
  assert.equal(attackElement('oracle','rain'),'fire');
  const r=arena('venomWard');
  r.fields.push({x:40,y:210,age:0,radius:1.5,kind:'oracle',attack:'roots'});
  step(r,idle);
  assert.ok(!r.ward.ready);
  assert.ok(r.events.some(e=>e.type==='ward' && e.element==='venom'));
});

test('practice earns recharges only on a new perfect counter after spending the ward',()=>{
  for(const [trips,count] of [[0,0],[2,1],[5,2]]) {
    const r=arena('venomWard',trips);
    assert.equal(r.ward.left,count);
    const counter=foe=>{
      Object.assign(r.player,{x:40,y:210,dash:0,charges:1,immune:0});
      r.enemies=[Object.assign(foe,{kind:'boar',x:40.6,y:210,state:'aim',time:0.2})];
      step(r,{x:1,y:0,dash:true});
    };
    cast(r,'bud',1.5);
    assert.ok(!r.ward.ready);
    const foe={};
    counter(foe);
    assert.equal(r.ward.ready,count>0);
    r.ward.ready=false;
    counter(foe);
    assert.ok(!r.ward.ready);
    counter({});
    assert.equal(r.ward.ready,count===2);
    assert.equal(r.ward.left,0);
  }
});
