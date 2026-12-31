import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterOpen, dangerBands, elements, hazards, monsters, training } from '../docs/beyond-the-map/data.mjs';
import { profile, readSave, purchase, equip, settle } from '../docs/beyond-the-map/progress.mjs';
import { attackElement } from '../docs/beyond-the-map/atlas.mjs';
import { createRun, step, STEP } from '../docs/beyond-the-map/simulation.mjs';
import { DANGER, PATH, WOOD, camp, index } from '../docs/beyond-the-map/world.mjs';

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
    assert.deepEqual(createRun(468,loaded).ward,{element,ready:true,left:0,resistance:element==='storm'?0.1:0.2});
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
  assert.equal(p.condition,null);
  p.immune=0;
  step(r,idle);
  assert.equal(p.health,hp-0.5);
  assert.equal(p.condition.element,'fire');
  for(let i=0;i<72;i++) step(r,idle);
  assert.equal(p.health,hp-0.9);
  assert.equal(p.condition,null);
});

test('waves only strike at the front and changing elements does not spend the wrong ward',()=>{
  const r=arena('frostWard'), hp=r.player.health;
  cast(r,'cap',3);
  assert.equal(r.player.health,hp-0.25);
  assert.ok(r.ward.ready);
  r.fields=[]; r.enemies=[];
  for(let i=0;i<180;i++) step(r,idle);
  assert.equal(r.player.health,hp-1);
  cast(r,'toad',3);
  assert.ok(r.ward.ready);
  for(let i=0;i<60;i++) step(r,idle);
  assert.ok(!r.ward.ready);
  assert.equal(r.player.condition,null);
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

test('shorter lightning warnings still leave time to react and step between lanes',()=>{
  for(const [kind,base] of [['urchin',1.15],['idol',0.95],['oracle',1.25]]) {
    const boss=kind==='oracle';
    for(const tier of boss ? [1] : [0,dangerBands.length-1]) {
      const r=arena('stormWard');
      const m={kind,tier,x:35,y:210,time:0,state:'idle',hp:3,phase:0};
      if(boss) r.bosses=[m];
      else r.enemies=[m];
      step(r,idle);
      const start=r.time, warning=boss ? base : base*dangerBands[tier].windup;
      assert.equal(m.state,'aim');
      assert.equal(m.time,warning);
      assert.ok(!counterOpen(m));
      ticks(r,24); // React after 400 ms, then walk sideways for 250 ms.
      ticks(r,15,{x:0,y:1});
      assert.equal(r.shots.length,0);
      ticks(r,Math.ceil(m.time/STEP)-1);
      assert.ok(boss ? m.exposed : counterOpen(m));
      assert.equal(r.shots.length,0);
      ticks(r,2);
      assert.ok(r.shots.length>0);
      assert.ok(Math.abs(m.firedAt-start-warning)<=STEP+1e-9);
      ticks(r,25);
      assert.equal(m.state,'rest');
      assert.equal(r.shots.length,0);
      assert.equal(r.hits,0);
    }
  }
});

test('only contact during the gold warning or a charge refunds the dash',()=>{
  for(const [state,time,perfect] of [['aim',0.32+STEP,false],['aim',0.32,true],['charge',0.4,true]]) {
    const r=arena('fireWard',2);
    r.ward.ready=false;
    const m={kind:'boar',state,time,x:40.7,y:210,angle:0};
    r.enemies=[m];
    assert.equal(counterOpen(m),perfect);
    step(r,{x:1,y:0,dash:true});
    assert.equal(m.state,'stunned');
    assert.equal(r.player.charges,Number(perfect));
    assert.equal(r.ward.ready,perfect);
  }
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

function ticks(r,count,input=idle) {
  for(let i=0;i<count;i++) step(r,input);
}

test('each ward rank reduces only its matching effect after the full block',()=>{
  for(const [practice,burnHP,venomHP,chillFrames,boltHP] of [
    [0,3.1,3.15,72,3.1], [2,3.2,3.3,54,3.2], [5,3.3,3.45,36,3.3]
  ]) {
    for(const [element,kind] of [['fire','mantis'],['venom','bud'],['frost','toad'],['storm','idol']]) {
      const r=arena(element+'Ward',practice), p=r.player;
      const strike=()=>{
        cast(r,kind,1.5);
        r.enemies=[];
        // Allow the frost wave or bolt to reach the player.
        for(let i=0;i<30 && !p.immune;i++) step(r,idle);
      };
      strike();
      assert.equal(r.ward.ready,false);
      assert.equal(p.health,4);
      assert.equal(p.condition,null);
      ticks(r,110);
      strike();
      if(element==='fire') {
        assert.equal(p.health,3.5);
        ticks(r,72);
        assert.equal(p.health,burnHP);
      } else if(element==='venom') {
        assert.equal(p.health,3.75);
        ticks(r,180);
        assert.equal(p.health,venomHP);
        assert.equal(r.events.filter(e=>e.type==='tick').length,3);
      } else if(element==='frost') {
        assert.equal(p.health,3);
        ticks(r,chillFrames-1);
        assert.equal(p.condition.element,'frost');
        step(r,idle);
      } else assert.equal(p.health,boltHP);
      assert.equal(p.condition,null);
      assert.equal(r.hits,2);
      assert.ok(!r.ward.ready);
    }
  }
});

test('spent wards soften repeated ground hazards and preserve fractional health across camp and reload',()=>{
  for(const [guard,zone,period,hp] of [['fireWard',2,3.1,1.3],['venomWard',5,2.15,1.45]]) {
    const r=arena(guard,5), p=r.player, i=index(p.x,p.y);
    p.health=2;
    r.ground[i]=DANGER;
    r.zones[i]=r.zone=zone;
    step(r,idle);
    assert.equal(p.health,2);
    ticks(r,period/STEP);
    assert.equal(r.hits,2);
    r.ground[i]=PATH;
    ticks(r,180);
    assert.equal(p.health,hp);
    Object.assign(p,camp);
    step(r,idle);
    const save=profile();
    assert.equal(settle(r,save).healed,1);
    const loaded=readSave(JSON.parse(JSON.stringify(save)));
    assert.equal(loaded.health,hp+1);
  }
});

test('a resisted venom tick can still be fatal, with no rounding residue',()=>{
  const r=arena('venomWard',5);
  r.ward.ready=false;
  r.player.health=0.55;
  cast(r,'bud',1.5);
  r.enemies=[];
  ticks(r,179);
  assert.equal(r.player.health,0.1);
  step(r,idle);
  assert.equal(r.player.health,0);
  assert.equal(r.outcome,'bud');
});

test('all eight marked lightning lanes match the swept hit radius, including between ticks',()=>{
  const r=arena('vest');
  const m={kind:'urchin',x:36,y:210,state:'idle',time:0,angle:0};
  r.enemies=[m];
  step(r,idle);
  assert.equal(m.volley.length,8);
  const paths=m.volley;
  // Put the player halfway between samples of a bolt travelling at 20 m/s.
  for(const ray of paths) for(const offset of [-0.001,0.001]) {
    const d=12.5*STEP*elements.storm.boltSpeed;
    const cross=ray.radius+offset;
    Object.assign(r.player,{x:m.x+d*ray.dx-cross*ray.dy,y:m.y+d*ray.dy+cross*ray.dx,immune:0,blocks:1});
    Object.assign(m,{state:'aim',time:STEP,volley:paths});
    const hits=r.hits;
    ticks(r,26);
    assert.equal(r.hits-hits,Number(offset<0));
  }
});

test('cover shortens just the affected warning and projectile',()=>{
  const r=arena('stormWard');
  const m={kind:'idol',x:38,y:210,state:'idle',time:0};
  r.enemies=[m];
  r.ground[index(42,210)]=WOOD;
  step(r,idle);
  const [centre,left,right]=m.volley;
  assert.ok(centre.range<3.5 && centre.range>3.3);
  assert.equal(left.range,monsters.idol.range);
  assert.equal(right.range,monsters.idol.range);
  r.player.x=44;
  m.time=STEP;
  step(r,idle);
  assert.equal(r.shots[0].range,centre.range);
  ticks(r,25);
  assert.equal(r.hits,0);
});

test('vents and spores extend beyond the tile and hit only once where patches overlap',()=>{
  for(const [zone,id] of [[2,'vent'],[5,'spores']]) {
    const r=arena('vest'), def=hazards[id];
    r.player.blocks=0;
    r.ground[index(40,210)]=DANGER;
    r.zones[index(40,210)]=zone;
    r.player.x=40+def.radius+0.01;
    step(r,idle);
    assert.equal(r.hits,0);
    r.player.x-=0.02;
    assert.ok(r.player.x>40.5);
    step(r,idle);
    assert.equal(r.hits,1);
    assert.equal(r.player.condition.element,def.element);
    r.ground[index(41,210)]=DANGER;
    r.zones[index(41,210)]=zone;
    r.player.x=40.5;
    r.time=def.period-0.1;
    r.player.immune=0;
    step(r,idle);
    assert.equal(r.hits,1,'no damage on the warning');
    ticks(r,10);
    assert.equal(r.hits,2,'two overlapping bursts give one hit');
  }
});

test('a dash extinguishes fire and a berry stops the remaining venom ticks',()=>{
  const r=arena('cloak'), p=r.player;
  cast(r,'mantis',3);
  step(r,{x:1,y:0,dash:true});
  assert.equal(p.condition,null);
  ticks(r,110);
  assert.equal(p.health,3.5);
  Object.assign(p,{x:40,y:210});
  cast(r,'bud',1.5);
  assert.equal(p.health,3.25);
  r.enemies=[];
  ticks(r,60);
  assert.equal(p.health,3);
  r.items=[{kind:'fruit',x:p.x,y:p.y}];
  step(r,idle);
  assert.equal(p.condition,null);
  ticks(r,180);
  assert.equal(p.health,4);
  assert.equal(r.hits,2);
});

test('chill reduces walking speed for 1.5s, without stacking with snow or reducing a dash',()=>{
  const r=arena('cloak'), p=r.player;
  r.fields=[{kind:'toad',x:p.x-1,y:p.y,age:0.22,radius:0}];
  step(r,idle);
  r.fields=[];
  assert.equal(p.condition.element,'frost');
  const right={x:1,y:0};
  const moved=input=>{const start=p.x;step(r,input);return p.x-start;};
  assert.ok(Math.abs(moved(right)-3.15*STEP*0.8)<1e-8);
  const i=index(p.x,p.y);
  r.ground[i]=DANGER; r.zones[i]=3;
  assert.ok(Math.abs(moved(right)-3.15*STEP*hazards.snow.slow)<1e-8);
  assert.ok(Math.abs(moved({...right,dash:true})-11.7*STEP)<1e-8);
  ticks(r,87);
  assert.equal(p.condition,null);
  assert.ok(Math.abs(moved(right)-3.15*STEP)<1e-8);
});

test('venom ticks respect pause, last stand, camp recovery and fractional save health',()=>{
  const r=arena('cloak');
  r.player.health=0.5;
  r.path='survivor';r.rank=3;
  cast(r,'bud',2);
  r.choice=['ward'];
  ticks(r,90);
  assert.equal(r.player.health,0.25);
  r.choice=null;
  ticks(r,60);
  assert.equal(r.player.health,1);
  assert.ok(r.lastStand);
  assert.equal(r.player.condition,null);
  assert.equal(r.hits,1);
  const trip=arena('cloak');
  trip.player.health=2;
  cast(trip,'bud',2);
  Object.assign(trip.player,camp);
  step(trip,idle);
  assert.equal(trip.outcome,'home');
  assert.equal(trip.player.condition,null);
  const save=profile();
  settle(trip,save);
  assert.equal(save.health,2.75);
  const loaded=readSave(JSON.parse(JSON.stringify(save)));
  assert.equal(createRun(120,loaded).player.health,2.75);
});
