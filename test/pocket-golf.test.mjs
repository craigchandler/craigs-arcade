import test from 'node:test';
import assert from 'node:assert/strict';
import {holes, par, launch, tick, step, predict, nearest, gateAt, inside, radius}
  from '../docs/pocket-golf/course.mjs';
import {start, teeOff, fresh, restore, settle, finished, complete, total}
  from '../docs/pocket-golf/round.mjs';

const point = ([x,y])=>({x,y});
const degrees = Math.PI/180;

// Reference playthrough using whole degrees, integer power percentages and
// optional waits in seconds. Clock starts at zero, as on a new tee.
const routes = [
  [[-19,70]],
  [[3,48],[28,56]],
  [[-85,38],[0,68]],
  [[-23,50],[21,54]],
  [[-40,52],[36,54]],
  [[-3,56],[-45,54]],
  [[0,68]],
  [[-12,56]],
  [[-56,40],[-32,54]],
  [[-47,44],[42,50],[-41,54]],
  [[15,48],[-79,36],[16,54]],
  [[-63,88],[10,54]],
  [[-76,74],[-1,60,3],[67,54]],
  [[77,34],[0,54]],
  [[28,44],[-63,44],[21,54]],
  [[-6,34],[-91,40],[176,30],[65,54]],
  [[47,42],[-41,44,2.5],[0,34],[53,42]],
  [[-80,38],[1,40],[86,34],[0,38,2],[-92,45]]
];

function onGreen(h,p) {
  let crossings=0;
  for (const w of h.rails) {
    if ((p.y<w.y)!==(p.y<w.v) && p.x < w.x+(w.u-w.x)*(p.y-w.y)/(w.v-w.y)) crossings++;
  }
  return crossings%2===1;
}

test('all holes have distinct layouts, clear tees and pins, and gates within the rails',()=>{
  assert.equal(holes.length,18);
  assert.equal(new Set(holes.map(h=>h.name)).size,18);
  assert.equal(new Set(holes.map(h=>JSON.stringify({...h,name:null}))).size,18);
  assert.equal(par,60);
  for (const h of holes) {
    for (const p of [point(h.tee),point(h.cup)]) {
      assert.ok(onGreen(h,p),h.name);
      for (const w of [...h.rails,...h.walls]) assert.ok(Math.hypot(...nearest(p,w))>=30,h.name);
      for (const o of [...h.water,...h.sand]) assert.ok(!inside(p,o),h.name);
    }
    for (const g of h.gates) {
      for (let t=0;t<4.1;t+=.05) {
        const w=gateAt(g,t);
        for (const y of [w.y,w.v]) {
          assert.ok(onGreen(h,{x:w.x,y}),h.name);
          for (const r of h.rails) assert.ok(Math.hypot(...nearest({x:w.x,y},r))>=9,h.name);
        }
      }
    }
  }
});

test('replay every hole within par, matching the guide, scores and save after every putt',()=>{
  let data=fresh();
  const events=new Set();
  for (const [i,h] of holes.entries()) {
    teeOff(data.round,i);
    let clock=0;
    for (const [angle,power,wait=0] of routes[i]) {
      assert.ok(!finished(data.round),h.name);
      const p=data.round.players[0];
      clock+=wait;
      const preview=predict(h,p,angle*degrees,power/100,clock);
      const b=launch(p,angle*degrees,power/100);
      while (!b.result) {
        clock+=step;
        tick(h,b,clock);
        assert.ok(onGreen(h,b),h.name);
        if (b.hit) events.add('bank');
        if (b.effect) events.add(b.effect);
      }
      assert.deepEqual(preview.ball,b);
      assert.notEqual(b.result,'water',h.name);
      settle(data,b);
      assert.deepEqual(restore(JSON.parse(JSON.stringify(data))),data,h.name);
    }
    assert.ok(finished(data.round),h.name);
    assert.equal(data.best[i],routes[i].length);
    assert.ok(data.best[i]<=h.par);
    if (i<17) assert.equal(data.course,null);
  }
  assert.ok(complete(data.round));
  assert.equal(data.course,total(data.best));
  assert.deepEqual(events,new Set(['bank','tunnel','jump']));
});

test('maximum-power drives and corner rebounds stay inside the playable boundary',()=>{
  for(const h of holes) {
    for(let angle=0;angle<360;angle+=7) {
      const b=launch(point(h.tee),angle*degrees,1);
      for(let frame=1;!b.result;frame++) {
        tick(h,b,frame*step);
        assert.ok(onGreen(h,b),h.name+' '+angle);
        assert.ok(frame < 1100,h.name);
      }
      for (const w of h.rails) assert.ok(Math.hypot(...nearest(b,w))>=radius-.1,h.name+' '+angle);
    }
  }
});

test('friction, sand, banks, downhill roll, water and speed-sensitive cup capture',()=>{
  const h={...holes[3],walls:[],sand:[],cup:[730,220]};
  const p={x:200,y:200};
  const putt=(course,power)=>predict(course,p,0,power,0).ball;
  const grass=putt(h,.4);
  assert.ok(Math.abs(grass.x-390)<3);
  const bunker=putt({...h,sand:[{...p,rx:120,ry:60}]},.4);
  assert.ok(bunker.x<grass.x-100);
  assert.ok(putt({...h,slopes:[{x:150,y:130,w:140,h:140,ay:310}]},.4).y>240);
  const bank=launch({x:755,y:230},0,.9);
  tick(h,bank,step);
  assert.ok(bank.vx<0 && Math.abs(bank.vx)<700 && bank.x<=758);
  assert.equal(putt({...h,cup:[350,200]},.4).result,'cup');
  assert.equal(putt({...h,cup:[350,200]},.8).result,'rest');
  assert.equal(predict(holes[4],point(holes[4].tee),0,.7,0).ball.result,'water');
});

test('waiting for a gap in the moving barrier changes both guide and shot',()=>{
  const h=holes[6], tee=point(h.tee);
  const open=predict(h,tee,0,.68,0);
  const closed=predict(h,tee,0,.68,1.5);
  assert.equal(open.ball.result,'cup');
  assert.equal(closed.ball.result,'rest');
  assert.ok(closed.ball.x<h.gates[0].x);
  assert.equal(tee.x,h.tee[0]);
});

test('the large bunker on Sandy Toes stops a hard drive but allows a recovery putt',()=>{
  const h=holes[1], tee=point(h.tee);
  const towardsCup=p=>Math.atan2(h.cup[1]-p.y,h.cup[0]-p.x);
  for (const [power,recoveryPower] of [[.88,.8],[1,.64]]) {
    const drive=predict(h,tee,towardsCup(tee),power,0).ball;
    assert.equal(drive.result,'rest');
    assert.ok(inside(drive,h.sand[0]));
    const recovery=predict(h,drive,towardsCup(drive),recoveryPower,0).ball;
    assert.equal(recovery.result,'cup');
  }
});

for (const count of [2,3,4]) {
  test(count+' players rotate, keep individual lies, skip finishers and record the lowest full round',()=>{
    const save=fresh();
    const r=save.round=start(count);
    for (const [i,h] of holes.entries()) {
      teeOff(r,i);
      const cup={...point(h.cup),result:'cup'};
      settle(save,{result:'water',x:0,y:0});
      assert.equal(r.turn,1);
      assert.equal(r.players[0].x,h.tee[0]);
      assert.equal(r.players[0].strokes,1);
      for (let player=1;player<count;player++) {
        assert.equal(r.turn,player);
        settle(save,cup);
      }
      assert.equal(r.turn,0);
      settle(save,{result:'rest',x:152,y:125});
      assert.equal(r.turn,0);
      assert.equal(r.players[0].x,152);
      assert.equal(finished(r),false);
      settle(save,cup);
      assert.ok(finished(r));
      assert.equal(r.players[0].scores[i],3);
      assert.equal(save.best[i],1);
    }
    assert.equal(save.course,18);
    assert.equal(total(r.players[0].scores),54);
    assert.equal(total(r.players[1].scores),18);
  });
}

test('practice and malformed saves cannot replace a valid round or set a course record',()=>{
  const data=fresh();
  data.practice=start(1,17);
  settle(data,{...point(holes[17].cup),result:'cup'});
  assert.equal(data.course,null);
  assert.equal(data.best[17],1);
  assert.deepEqual(data.round,fresh().round);
  assert.deepEqual(restore(3),fresh());
  assert.deepEqual(restore({round:{index:0,turn:0,players:[null]},course:-1}),fresh());
  data.practice.players[0].x=-20;
  assert.equal(restore(data).practice,null);
  assert.equal(restore(data).best[17],1);
});
