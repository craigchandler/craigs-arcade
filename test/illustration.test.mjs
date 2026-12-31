import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { biomes, loot, elements, monsters } from '../docs/beyond-the-map/data.mjs';
import { guardians } from '../docs/beyond-the-map/atlas.mjs';
import { loadArt, symbol } from '../docs/beyond-the-map/illustration.mjs';
import { drawScout, drawEnemy } from '../docs/beyond-the-map/motion.mjs';

// Exercise the same atlas lookup as the browser without installing a DOM
// in the dependency-free simulation tests.
before(async () => {
  const catalogue = JSON.parse(readFileSync(new URL('../docs/games.json',import.meta.url)));
  const game = catalogue.find(entry=>entry.id==='beyond-the-map');
  const original = globalThis.Image;
  globalThis.Image = class {
    naturalWidth = 1200;
    async decode() {
      const name = this.src.pathname.split('/beyond-the-map/')[1];
      assert.ok(game.assets.includes(name),name+' must work offline');
      this.name = name;
    }
  };
  try { await loadArt(); }
  finally {
    if (original) globalThis.Image=original;
    else delete globalThis.Image;
  }
});

function sprite(draw) {
  const calls=[];
  const ctx = {
    drawImage(img,x,y,w,h,...dest) {
      assert.ok(dest.every(Number.isFinite));
      assert.ok(x>=0 && y>=0 && x+w<=img.naturalWidth && y+h<=img.naturalWidth);
      calls.push([img.name,x,y]);
    },
    beginPath(){}, moveTo(){}, lineTo(){}, closePath(){}, stroke(){}, fill(){}, ellipse(){},
    save(){}, restore(){}, translate(){}, scale(){}, rotate(){}, strokeText(){}, fillText(){}
  };
  draw(ctx);
  assert.equal(calls.length,1);
  return JSON.stringify(calls[0]);
}

test('exhaustion and knockout use separate sequences and settle on a still pose',()=>{
  const player=Object.freeze({dx:1,dy:0,moving:true});
  const frame=(age,exhausted,reduced=false)=>sprite(c=>
    drawScout(c,player,50,50,0,false,{age,exhausted},reduced));
  const poses=new Set();
  for(const tired of [true,false]) {
    for(const t of tired?[0,0.3,0.7,1]:[0,0.2,0.4,1]) poses.add(frame(t,tired));
    assert.equal(frame(0,tired,true),frame(1.4,tired));
    assert.equal(frame(1,tired),frame(1.4,tired));
  }
  assert.equal(poses.size,8);
});

test('Fernwood patrols, warnings and lunges read as different poses in every direction',()=>{
  for(const kind of ['jackal','boar']) for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
    const frame=state=>sprite(c=>{
      const enemy=Object.freeze({kind,state,angle,time:0.2,dir:1,x:0,y:0,home:{x:1,y:1}});
      drawEnemy(c,enemy,50,50,0.25,{x:1,y:0});
    });
    const warning=frame('aim');
    assert.notEqual(frame('idle'),frame('charge'));
    assert.notEqual(warning,frame('charge'));
    assert.notEqual(warning,frame('idle'));
  }
});

test('biome creatures and the wraith have distinct idle, warning, release and recovery art',()=>{
  for(const kind of ['urchin','gecko','toad','mantis','cap','shade']) {
    const poses=new Set();
    for(const [state,age] of [['idle',1],['aim',1],['rest',0.15],['rest',0.45]]) {
      const m={kind,state,angle:0,x:0,y:0,firedAt:0,time:0.4};
      poses.add(sprite(c=>drawEnemy(c,m,50,50,age,{x:1,y:0},false,age,false)));
    }
    assert.equal(poses.size,4,kind);
  }
});

test('all journal discoveries and wards have an offline illustration',()=>{
  const wards=Object.keys(elements).map(key=>key+'Ward');
  for(const id of [...biomes.map(b=>b.name),...Object.keys({...loot,...monsters,...guardians}),...wards]) {
    sprite(c=>assert.ok(symbol(c,id,50,50,32),id));
  }
});
