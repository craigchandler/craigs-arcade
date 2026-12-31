import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, step } from '../docs/beyond-the-map/simulation.mjs';
import { profile, settle, purchase, readSave, appraisal } from '../docs/beyond-the-map/progress.mjs';
import { camp, gemSector, PATH } from '../docs/beyond-the-map/world.mjs';
import { gemGrade, loot, upgrades } from '../docs/beyond-the-map/data.mjs';
import { gather, playTrip } from '../playtest/expedition.mjs';

const reload = s => readSave(JSON.parse(JSON.stringify(s)));
const sector = (x,y) => gemSector({x:camp.x+x,y:camp.y+y});

test('the four trails split each distance ring into independent sectors', () => {
  for (const [metres,first] of [[23.99,0],[24,4],[39.99,4],[40,8],[55.99,8]]) {
    assert.equal(sector(0,-metres),first);
    assert.equal(sector(metres,0),first+1);
    assert.equal(sector(0,metres),first+2);
    assert.equal(sector(-metres,0),first+3);
  }
  assert.equal(sector(10,-10.01),0);
  assert.equal(sector(10,-10),1);
  assert.equal(sector(10,10),2);
  assert.equal(sector(-10,10),3);
  assert.equal(sector(-10,-10),0);
  assert.equal(sector(0,-56),-1);
});

test('only gems in a worked sector shrink, with stable positions, types and a positive floor', () => {
  const before=createRun(42,profile({trips:1}));
  const allFresh=before.items.filter(it=>it.sector===0);
  assert.ok(allFresh.length);
  assert.ok(before.items.some(it=>it.sector===1));
  assert.ok(before.items.some(it=>it.sector===4));
  for (const count of [0,5,6,11,12,17,18]) {
    const save=reload(profile({trips:1,harvest:[count]}));
    const {items}=createRun(42,save);
    const rate=count<6 ? 1 : count<12 ? 0.75 : count<18 ? 0.5 : 0.25;
    assert.equal(gemGrade(count).rate,rate);
    assert.equal(items.length,before.items.length);
    items.forEach(({worth,...it},i)=>{
      assert.deepEqual(it,before.items[i]);
      if (it.sector===0) assert.equal(worth ?? loot[it.kind].value,Math.round(rate*loot[it.kind].value));
      else assert.equal(worth,undefined);
    });
  }
  assert.deepEqual(readSave({version:3,bank:66}).harvest,Array(12).fill(0));
  assert.deepEqual(profile({paidSeeds:[-1,'42',42,42,1000000]}).paidSeeds,[42]);
});

// Feed a sequence of pickups through real collision, pricing, bag replacement
// and settlement, isolating the economy from monster movement.
function collect(save,items) {
  const r=createRun(42,save);
  r.items=[];
  r.enemies=[];
  r.ground.fill(PATH);
  r.player.y-=10;
  for (const item of items) {
    r.items.push({...item,x:r.player.x,y:r.player.y});
    step(r,{x:0,y:0});
  }
  return r;
}

test('only returned gems advance the sector, once, and prices change next trip', () => {
  let save=profile({trips:1,harvest:[5]});
  const items=[{kind:'amber',sector:0},{kind:'spark'}];
  const failed=collect(save,items);
  failed.outcome='supplies';
  settle(failed,save);
  assert.equal(save.harvest[0],5);
  const r=collect(save,items);
  r.outcome='home';
  const result=settle(r,save);
  assert.deepEqual(result.thinning,[0]);
  assert.equal(appraisal(r).base,5);
  assert.equal(settle(r,save),undefined);
  save=reload(save);
  assert.equal(save.harvest[0],6);
  assert.equal(save.harvest.reduce((a,b)=>a+b),6);
  assert.equal(gemGrade(save.harvest[1]).rate,1);
  assert.equal(gemGrade(save.harvest[4]).rate,1);
});

test('a fresh gem replaces a worn one and the gem press uses each actual price', () => {
  const s=profile({trips:1,harvest:[12]});
  const small={kind:'amber',sector:0,worth:2}, fresh={kind:'amber',sector:1};
  const r=collect(s,[small,...Array(11).fill({kind:'ore'}),fresh]);
  assert.equal(appraisal(r).base,11*6+4);
  r.outcome='home';
  settle(r,s);
  assert.equal(s.harvest[0],12);
  assert.equal(s.harvest[1],1);
  const hunter=profile({trips:1,path:'hunter',branches:{hunter:3},harvest:[12]});
  const pressed=collect(hunter,[small,small,fresh]);
  assert.equal(pressed.pressed,2+2+4+5);
  assert.equal(pressed.bag.length,0);
  pressed.outcome='home';
  settle(pressed,hunter);
  assert.deepEqual(hunter.harvest.slice(0,2),[14,1]);
});

test('replaying a paid contract needs a relic, and the seal premium requires a safe return', () => {
  let save=profile({trips:1});
  const tryJob = (bag,outcome='home') => {
    const r=createRun(0,save);
    r.bag=bag;
    r.outcome=outcome;
    const result=settle(r,save);
    save=reload(save);
    return result;
  };
  const gems=Array(6).fill('amber');
  assert.equal(tryJob(gems,'supplies').contract,0);
  assert.equal(tryJob(gems).contract,14);
  assert.equal(tryJob(gems).contract,0);
  assert.equal(tryJob(['leaf'],'supplies').delivery,0);
  const result=tryJob(['leaf','tide']);
  assert.equal(result.contract,18);
  assert.equal(result.delivery,15);
  assert.deepEqual(save.paidSeeds,[0]);
  assert.equal(save.contracts,2);
});

test('two good short hauls or one strong forest run can buy the second boots rank', () => {
  for (const gear of Object.values(upgrades).filter(g=>!g.gate)) {
    assert.equal(gear.costs[1],gear.costs[0]*2);
    assert.ok(gear.costs.every((price,i)=>!i || price>gear.costs[i-1]));
  }
  const opening=profile();
  assert.equal(playTrip(opening,421617,'short').result.amount,40);
  assert.ok(purchase(opening,'boots'));
  assert.equal(opening.bank,0);
  const local=reload(opening), deep=reload(opening);
  assert.equal(playTrip(local,2,gather(6)).result.amount,50);
  assert.ok(!purchase(local,'boots'));
  assert.equal(playTrip(local,15,gather(6)).result.amount,30);
  assert.ok(purchase(local,'boots'));
  assert.equal(local.bank,0);
  assert.ok(playTrip(deep,0,['leaf']).result.amount>=80);
  assert.ok(purchase(deep,'boots'));
  assert.equal(deep.levels.boots,2);
});
