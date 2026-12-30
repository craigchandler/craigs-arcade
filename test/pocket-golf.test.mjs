import test from 'node:test';
import assert from 'node:assert/strict';
import {holes, par, launch, tick, step, guideDots, nearest, gateAt, inside, radius}
  from '../docs/pocket-golf/course.mjs';
import {start, teeOff, fresh, restore, settle, finished, complete, total}
  from '../docs/pocket-golf/round.mjs';

const point = ([x,y])=>({x,y});
const degrees = Math.PI/180;

function playPutt(h,lie,angle,power,time=0) {
  const b=launch(lie,angle,power);
  while (!b.result) {
    time+=step;
    tick(h,b,time);
  }
  return b;
}

// Reference playthrough using whole degrees, integer power percentages and
// optional waits in seconds. Clock starts at zero, as on a new tee.
const routes = [
  [[-19,70]],
  [[3,48],[28,56]],
  [[-128,44],[179,56]],
  [[-29,52],[30,52]],
  [[-40,52],[36,54]],
  [[-179,64],[91,34],[0,62]],
  [[0,68]],
  [[-12,56]],
  [[-54,38],[-52,52]],
  [[136,40],[-147,52],[131,52]],
  [[43,51],[-8,58]],
  [[-170,44],[-90,58],[-7,52]],
  [[-40,76],[41,74]],
  [[180,34],[-95,36],[-178,52]],
  [[-10,66],[-85,44],[-178,64],[112,34],[0,52]],
  [[-84,34],[90,50],[-126,30],[-57,52]],
  [[-125,64],[168,38,2],[142,40],[-137,52]],
  [[83,36],[2,52,1.5],[-4,36,2],[-84,34],[-91,50]]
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
        for (const end of [{x:w.x,y:w.y},{x:w.u,y:w.v}]) {
          assert.ok(onGreen(h,end),h.name);
          for (const r of h.rails) assert.ok(Math.hypot(...nearest(end,r))>=10,h.name);
        }
      }
    }
  }
});

test('guide shows only a short starting direction, even on a winning line',()=>{
  const h=holes[0], tee=point(h.tee);
  const angle=-19*degrees;
  const dots=guideDots(h,tee,angle,0);
  assert.equal(dots.length,6);
  for (const power of [.1,.7,1]) {
    const b=launch(tee,angle,power);
    for (const p of dots) {
      const dx=p.x-tee.x, dy=p.y-tee.y;
      assert.ok(Math.hypot(dx,dy)<=106);
      assert.ok(dx*b.vx+dy*b.vy>0);
      assert.ok(Math.abs(dx*b.vy-dy*b.vx)<1e-8);
    }
  }
  assert.equal(playPutt(h,tee,angle,.7).result,'cup');
  assert.deepEqual(guideDots({...h,cup:[200,287],water:[{x:200,y:287,rx:20,ry:20}]},tee,angle,0),dots);
});

test('guide stops at nearby obstacles without drawing banks or predicting gate timing',()=>{
  const pier=holes[3];
  assert.deepEqual(guideDots(pier,{x:47,y:220},Math.PI,0),[]);
  assert.deepEqual(guideDots(pier,{x:201,y:220},0,0),[{x:236,y:220}]);
  const drawbridge=holes[6], p={x:330,y:220};
  assert.equal(guideDots(drawbridge,p,0,0).length,2);
  assert.equal(guideDots(drawbridge,p,0,1).length,6);
});

test('replay every hole within par, checking scores and save after every putt',()=>{
  let data=fresh();
  const events=new Set();
  for (const [i,h] of holes.entries()) {
    teeOff(data.round,i);
    let clock=0;
    for (const [angle,power,wait=0] of routes[i]) {
      assert.ok(!finished(data.round),h.name);
      const p=data.round.players[0];
      clock+=wait;
      const b=launch(p,angle*degrees,power/100);
      while (!b.result) {
        clock+=step;
        tick(h,b,clock);
        assert.ok(onGreen(h,b),h.name);
        if (b.hit) events.add('bank');
        if (b.effect) events.add(b.effect);
      }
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
  const h={...holes[3],bumpers:[],cup:[730,220]};
  const p={x:200,y:200};
  const putt=(course,power)=>playPutt(course,p,0,power);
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
  assert.equal(playPutt(holes[4],point(holes[4].tee),0,.7).result,'water');
});

test('waiting for a gap changes the shot while the distant guide stays the same',()=>{
  const h=holes[6], tee=point(h.tee);
  const open=playPutt(h,tee,0,.68,0);
  const closed=playPutt(h,tee,0,.68,1.5);
  assert.deepEqual(guideDots(h,tee,0,0),guideDots(h,tee,0,1.5));
  assert.equal(open.result,'cup');
  assert.equal(closed.result,'rest');
  assert.ok(closed.x<h.gates[0].x);
  assert.equal(tee.x,h.tee[0]);
});

test('the large bunker on Sandy Toes stops a hard drive but allows a recovery putt',()=>{
  const h=holes[1], tee=point(h.tee);
  const towardsCup=p=>Math.atan2(h.cup[1]-p.y,h.cup[0]-p.x);
  for (const [power,recoveryPower] of [[.88,.8],[1,.64]]) {
    const drive=playPutt(h,tee,towardsCup(tee),power);
    assert.equal(drive.result,'rest');
    assert.ok(inside(drive,h.sand[0]));
    const recovery=playPutt(h,drive,towardsCup(drive),recoveryPower);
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

test('every hole has a distinct outline and the atoll garden is outside the green',()=>{
  assert.equal(new Set(holes.map(h=>JSON.stringify(h.outlines))).size,18);
  assert.equal(onGreen(holes[11],{x:400,y:220}),false);
  assert.equal(holes[15].outlines.length,3);
});

test('life rings rebound and rotating sails change the shot with time',()=>{
  const pier=holes[3], b=launch(point(pier.tee),0,.55);
  while(!b.result && !b.effect) tick(pier,b,b.elapsed+step);
  assert.equal(b.effect,'buoy');
  assert.ok(b.vx<0);
  const mill=holes[10];
  const angle=Math.atan2(mill.cup[1]-mill.tee[1],mill.cup[0]-mill.tee[0]);
  const first=playPutt(mill,point(mill.tee),angle,.65,0);
  const later=playPutt(mill,point(mill.tee),angle,.65,1);
  assert.ok(Math.hypot(first.x-later.x,first.y-later.y)>100);
});

test('both reverse ramps clear their water channels and tunnel exits are playable',()=>{
  const h=holes[13];
  for(const r of h.ramps) {
    const b=launch({x:r.x+35,y:r.y},Math.PI,.36);
    let jumped=false;
    while(!b.result) {
      tick(h,b,b.elapsed+step);
      if(b.effect==='jump') jumped=true;
    }
    assert.ok(jumped);
    assert.notEqual(b.result,'water');
    assert.ok(b.x<r.x-168);
  }
  for(const h of holes) for(const t of h.tunnels) {
    const dest={x:t.u,y:t.v};
    assert.ok(onGreen(h,dest));
    for(const w of [...h.rails,...h.walls]) assert.ok(Math.hypot(...nearest(dest,w))>radius);
    for(const o of h.water) assert.ok(!inside(dest,o));
  }
});

test('old rounds keep scores and turns while obsolete lies move back to the tee',()=>{
  const data=fresh();
  delete data.layout;
  data.round=start(3,11);
  data.round.turn=1;
  for(const p of data.round.players) p.scores=Array(11).fill(3);
  const [done,moved,legal]=data.round.players;
  Object.assign(done,{x:673,y:287,strokes:2});
  done.scores.push(2);
  Object.assign(moved,{x:400,y:220,strokes:1});
  Object.assign(legal,{x:135,y:300,strokes:1});
  data.best[11]=2;
  const updated=restore(data);
  assert.equal(updated.round.turn,1);
  assert.equal(updated.round.index,11);
  assert.equal(updated.best[11],2);
  assert.equal(updated.round.players[0].scores[11],2);
  assert.deepEqual(updated.round.players[1],{...moved,...point(holes[11].tee),strokes:0});
  assert.deepEqual(updated.round.players[2],legal);
  assert.deepEqual(restore(updated),updated);
});
