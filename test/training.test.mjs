import { test } from 'node:test';
import assert from 'node:assert/strict';
import { training, blessings } from '../docs/beyond-the-map/data.mjs';
import { profile, equip, purchase, journalKeys, capacity, appraisal, settle, requirement, maxHealth } from '../docs/beyond-the-map/progress.mjs';
import { step, createRun, choose, STEP, speed, cooldown } from '../docs/beyond-the-map/simulation.mjs';
import { camp, index, DANGER, PATH } from '../docs/beyond-the-map/world.mjs';

const idle = {x:0,y:0};
const right = {x:1,y:0};
const dash = {...right,dash:true};
function wait(r,ticks) {
  for (let i=0; i<ticks; i++) step(r,idle);
}

// Keep movement and combat real but put the character in a clear test lane.
function lane(loadout = {},y = 210) {
  const r = createRun(42,profile({loadout,owned:Object.values(loadout),trips:1}));
  r.enemies = [];
  r.items = [];
  Object.assign(r.player,{x:40,y});
  for (let x=29; x<60; x++) r.ground[index(x,y)] = PATH;
  step(r,idle);
  return r;
}
function pickup(r,kind) {
  r.items.push({kind,x:r.player.x,y:r.player.y});
  step(r,idle);
}
function bolt(r,offset=0) {
  r.shots.push({kind:'idol',time:1.9,x:r.player.x+offset,y:r.player.y,dx:1,dy:0});
}

test('old saves migrate, purchases honour discoveries and swaps never spend twice', () => {
  const save = profile({levels:{boots:2},known:['tide'],trips:6,bank:300});
  assert.equal(save.levels.boots,2);
  assert.deepEqual(save.loadout,{});
  assert.ok(!purchase(save,'retrace'));
  assert.ok(!equip(save,'reserve'));
  assert.equal(save.bank,300);
  assert.ok(purchase(save,'reserve'));
  assert.ok(!purchase(save,'reserve'));
  const before = createRun(42,save);
  assert.ok(purchase(save,'rush'));
  assert.equal(before.loadout.travel,'reserve');
  assert.equal(save.loadout.travel,'rush');
  assert.ok(equip(save,'reserve'));
  assert.equal(save.loadout.travel,'reserve');
  assert.equal(save.bank,72);
  assert.deepEqual(profile(JSON.parse(JSON.stringify(save))),save);
  assert.ok(equip(save,'reserve'));
  assert.deepEqual(save.loadout,{});
  assert.deepEqual(profile({owned:['fake','rush'],loadout:{guard:'rush',travel:'reserve'}}).loadout,{});
});

test('every skill is attainable and every three-skill loadout has room for all seals', () => {
  const save = profile({bank:10000,known:journalKeys});
  for (const id of Object.keys(training)) {
    assert.equal(requirement(save,id),'');
    assert.ok(purchase(save,id));
    assert.equal(save.loadout[training[id].slot],id);
  }
  const group = slot => Object.keys(training).filter(id => training[id].slot === slot);
  for (const travel of group('travel')) for (const guard of group('guard')) for (const trade of group('trade')) {
    const r = {...save,loadout:{travel,guard,trade},perks:[]};
    assert.ok(capacity(r)>=5);
    assert.ok(maxHealth(r)>=3);
  }
  // The riskier trading skill must cost a heart even in the heaviest armour.
  const r = lane({guard:'vest',trade:'gamble'});
  assert.equal(r.player.health,3);
  assert.equal(r.player.blocks,1);
  assert.equal(capacity(r),9);
});

test('starter samples cannot be farmed for their original value', () => {
  const save = profile();
  for (const expected of [9,1,1]) {
    const r = createRun(42,save);
    for (let i=0;i<100;i++) step(r,{x:0,y:-1});
    for (let i=0;i<100;i++) step(r,{x:0,y:1});
    assert.equal(settle(r,save).amount,expected);
  }
});

test('double dash stores two charges and refills them one at a time', () => {
  const r = lane({travel:'reserve'});
  step(r,dash);
  wait(r,14);
  step(r,dash);
  wait(r,14);
  assert.equal(r.player.charges,0);
  const x = r.player.x;
  step(r,{...idle,dash:true});
  assert.equal(r.player.x,x);
  wait(r,Math.ceil(r.player.cooldown/STEP));
  assert.equal(r.player.charges,1);
  wait(r,Math.ceil(cooldown(r)/STEP));
  assert.equal(r.player.charges,2);
});

test('movement skills reward dashing, retracing paths and mapping', () => {
  const rush = lane({travel:'rush'});
  const base = speed(rush);
  step(rush,dash);
  wait(rush,15);
  assert.ok(speed(rush)>base);
  wait(rush,80);
  assert.equal(speed(rush),base);
  const returning = lane({travel:'retrace'});
  pickup(returning,'leaf');
  for (let i=0; i<24; i++) step(returning,right);
  assert.equal(speed(returning),base);
  for (let i=0; i<24; i++) step(returning,{x:-1,y:0});
  assert.ok(speed(returning)>base);
  const scout = lane({travel:'scope'});
  assert.ok(scout.seen[index(51,210)]);
  assert.ok(!rush.seen[index(51,210)]);
});

test('trail breaker refunds only active dashes and only once per patch', () => {
  const r = lane({travel:'gaiters'});
  r.ground[index(40,210)] = r.ground[index(41,210)] = DANGER;
  step(r,idle);
  assert.equal(r.crossed.size,0);
  step(r,dash);
  assert.equal(r.player.charges,1);
  wait(r,14);
  step(r,{x:-1,y:0,dash:true});
  wait(r,14);
  assert.equal(r.player.charges,0);
  const bog = lane({travel:'waders'},130);
  bog.ground[index(40,130)] = DANGER;
  const start = bog.supplies;
  step(bog,right);
  assert.ok(Math.abs((start-bog.supplies)-STEP)<1e-8);
  assert.ok(Math.abs(bog.player.x-40-speed(bog)*0.85*STEP)<1e-8);
});

test('first aid only stores a full-health berry once, and deflection takes a dash', () => {
  const r = lane({guard:'kit'});
  pickup(r,'fruit');
  assert.equal(r.kit,'packed');
  bolt(r);
  step(r,idle);
  assert.equal(r.player.health,4);
  pickup(r,'fruit');
  assert.equal(r.kit,'used');
  wait(r,110);
  bolt(r);
  step(r,idle);
  assert.equal(r.player.health,3);
  const mirror = lane({guard:'deflect'});
  bolt(mirror,1);
  step(mirror,idle);
  assert.equal(mirror.shots.length,1);
  step(mirror,dash);
  assert.equal(mirror.shots.length,0);
});

function aimed(r) {
  return {kind:'bud',x:r.player.x+0.5,y:r.player.y,state:'aim',time:0.25};
}

test('perfect counters, shields, focus and bounties cannot be farmed from one enemy', () => {
  const r = lane({guard:'parry',trade:'bounty'});
  r.perks = ['focus'];
  r.supplies = 100;
  const m = aimed(r);
  r.enemies = [m];
  step(r,dash);
  assert.equal(r.bounty,12);
  assert.equal(r.player.blocks,1);
  assert.ok(r.supplies>107);
  wait(r,14);
  Object.assign(m,aimed(r));
  step(r,{x:-1,y:0,dash:true});
  assert.equal(r.bounty,12);
  assert.equal(r.player.blocks,1);
  assert.ok(r.supplies<108);
  for (let i=0; i<6; i++) {
    wait(r,14);
    r.enemies = [aimed(r)];
    step(r,{x:i%2 ? -1 : 1,y:0,dash:true});
  }
  assert.equal(r.bounty,training.bounty.cap);
  assert.equal(r.player.blocks,training.parry.uses);
  assert.ok(r.supplies<141);
});

test('snares have limited uses and quiet movement shortens patrol sight', () => {
  const r = lane({guard:'snare'});
  for (let i=0; i<4; i++) {
    const m = aimed(r);
    r.enemies = [m];
    step(r,dash);
    assert.equal(m.state,i<3 ? 'trapped' : 'stunned');
    wait(r,14);
  }
  for (const guard of ['cloak','kit']) {
    const s = lane({guard});
    const m = {kind:'boar',x:44.5,y:210,dir:1,home:{x:44.5,y:210},state:'idle',time:0};
    s.enemies = [m];
    step(s,idle);
    assert.equal(m.state,guard === 'cloak' ? 'idle' : 'aim');
  }
});

test('trades reward distinct rooms and gem types and settle only once', () => {
  const r = lane({trade:'mapping'});
  for (const room of r.rooms) {
    if (room.x===camp.x && room.y===camp.y) continue;
    Object.assign(r.player,{x:room.x,y:room.y});
    step(r,idle);
  }
  assert.equal(appraisal(r).bonus,36);
  const set = lane({trade:'set'});
  for (const kind of ['amber','jade','ore','opal','amber']) pickup(set,kind);
  assert.equal(appraisal(set).bonus,24);
  pickup(set,'ruby');
  assert.equal(appraisal(set).bonus,48);
  const save = profile();
  set.outcome = 'home';
  const result = settle(set,save);
  assert.equal(result.bonus,48);
  assert.equal(settle(set,save),undefined);
  assert.equal(save.bank,result.amount);
  assert.ok(result.unlocked.includes('set'));
});

test('sale bonuses add independently, are capped, and rescue never pays trade premiums', () => {
  for (const trade of ['insurance','curator','gamble']) {
    const r = lane({trade});
    r.bag = ['sun','tide','leaf','pearl','pearl','moon','ruby'];
    r.perks = ['luck'];
    const bill = appraisal(r);
    assert.equal(bill.gold,blessings.luck.cap);
    if (trade==='gamble') assert.equal(bill.bonus,100);
    if (trade==='curator') assert.equal(bill.bonus,Math.floor((bill.base-20)*0.3));
    assert.equal(bill.total,bill.base+bill.gold+bill.bonus);
    r.outcome = 'supplies';
    const save = profile();
    const result = settle(r,save);
    const rate = trade==='gamble' ? 0.15 : trade==='insurance' ? 0.55 : 0.35;
    assert.equal(result.amount,Math.floor((bill.base+bill.gold)*rate));
    assert.ok(!save.known.includes('sun'));
    assert.ok(!result.unlocked.includes('gamble'));
  }
});

test('all six waystones give distinct, deterministic choices without permanent buffs', () => {
  const r = lane();
  const choices = [];
  for (let i=0; i<6; i++) {
    pickup(r,'shrine');
    assert.equal(r.choice.length,2);
    for (const id of r.choice) assert.ok(!r.perks.includes(id));
    if (i>0) assert.ok(r.choice.some(id => blessings[id].advanced));
    choices.push(...r.choice);
    choose(r,r.choice[1]);
  }
  assert.equal(new Set(r.perks).size,6);
  assert.ok(choices.every(id => Object.hasOwn(blessings,id)));
  assert.equal(lane().perks.length,0);
});

test('new waystone effects require their intended triggers', () => {
  const r = lane();
  r.perks = ['orchard','mend','crossing','vortex','smoke'];
  r.player.health = 1;
  r.supplies = 100;
  pickup(r,'fruit');
  assert.equal(r.player.health,3);
  assert.ok(r.supplies>123);
  pickup(r,'leaf');
  assert.equal(r.player.health,4);
  r.items.push({x:r.player.x+3,y:r.player.y,kind:'ruby'});
  step(r,idle);
  assert.ok(!r.bag.includes('ruby'));
  step(r,dash);
  assert.ok(r.bag.includes('ruby'));
  wait(r,14);
  bolt(r); bolt(r,2);
  step(r,idle);
  assert.equal(r.shots.length,0);
  assert.equal(r.player.charges,1);
  const before = r.supplies;
  r.player.y = 130;
  step(r,idle);
  assert.ok(r.supplies>before+19);
  r.player.y = 210;
  step(r,idle);
  assert.ok(r.supplies<before+20);
});
