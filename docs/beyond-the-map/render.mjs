import { biomes, dangerBands, monsterStats, monsters, loot } from './data.mjs';
import { W, H, index, region, randomSource, camp, WOOD, PATH, RIVER, BRIDGE, DANGER, VINES, GAP, SECRET, gates, FLOOD, BACKTRACK, SKY_GATE, distance } from './world.mjs';
import { hazardAt, nearby } from './simulation.mjs';
import { stamp, box, oval, tree, tent, signs, fire, monster, treasure, explorer } from './sprites.mjs';

import { guardians, patterns, technique } from './atlas.mjs';
import { monarch, wilds, atmosphere, campDetails } from './art.mjs';

const T = 24, chunk = 8 * T;
const theme = (r,x,y) => biomes[region(r,x,y)].theme;
const grass = [
  ['#1d5746','#33804b','#539c49','#71b74b','#82c453','#98ce56','#b7db64'],
  ['#14344b','#17595b','#21746c','#29947a','#41a884','#5db78b','#7edfa4'],
  ['#562944','#814345','#ad573d','#bf7346','#d98950','#e79b58','#f8b755'],
  ['#1e3b65','#326087','#588cb2','#73a9cd','#95cbe8','#bce5f2','#e4faff'],
  ['#665029','#978032','#b29431','#cfb03f','#e3c850','#f4dc70','#fff39e'],
  ['#311e58','#54337e','#794b9f','#925bb0','#ad75cb','#c987de','#ecb0f4']
];
const dirt = [
  ['#ba8049','#d89c55','#eeb86b','#f5cb7f'],
  ['#806662','#9b7b60','#be9c79','#d8b88a'],
  ['#743b37','#984b37','#b95d40','#d9764e'],
  ['#54759c','#819abf','#aac2e0','#d2e1fd'],
  ['#ba7540','#d99850','#f3bd6b','#ffd499'],
  ['#794066','#965781','#bd78aa','#d18bb7']
];

const hash = (x,y) => {
  let a = Math.imul(x, 716719) ^ Math.imul(y, 174173);
  a = Math.imul(a ^ a >>> 16, 2654435761);
  return (a ^ a >>> 15) >>> 0;
};
const isCampProp = (x,y) => y === camp.y - 1 && [-3,-2,2].includes(x - camp.x);
const ripple = (x,y) => Math.sin(x * 0.068 + Math.cos(y * 0.06)) + Math.cos(y * 0.104 - x * 0.05);

function groundStamp(r, cx, cy, trees, shrubs, accents) {
  return stamp(chunk, chunk, c => {
    const ox = cx * chunk, oy = cy * chunk;
    const tile = (x,y) => x<0 || x>=W ? WOOD : r.ground[index(x,y)] ?? WOOD;
    const rand = randomSource(hash(cx,cy) + r.seed);
    const n = max => Math.floor(rand() * max);
    // Interpolate dirt paths across the underlying square grid.
    for (let j = 0; j < chunk; j += 2) {
      const y = (oy + j) / T, row = Math.floor(y), sy = y - row;
      for (let i = 0; i < chunk; i += 2) {
        const x = (ox + i) / T, col = Math.floor(x), sx = x - col;
        const z = theme(r,x,y), palette = grass[z], sand = dirt[z];
        const a = tile(col,row), b = tile(col + 1,row), d = tile(col,row + 1), e = tile(col + 1,row + 1);
        const weight = id => ((a === id) * (1-sx) + (b === id) * sx) * (1-sy)
          + ((d === id) * (1-sx) + (e === id) * sx) * sy;
        const wave = ripple(ox+i,oy+j);
        const path = weight(PATH) + wave * 0.07 + rand() * 0.14;
        let colour;
        if (path > 0.46) {
          colour = sand[path > 0.65 ? (wave > 1.2 ? 3 : 2) : 1];
          if (rand() < 0.048) colour = sand[n(4)];
        } else {
          const depth = weight(WOOD);
          const shade = Math.round(3.85 + 0.39 * wave + Math.sin(y*1.7 + x)*0.48 - depth * 3.8);
          colour = palette[Math.max(0,shade)];
          if (path > 0.32 && n(3) === 1) colour = sand[2];
        }
        box(c,i,j,2,2,colour);
      }
    }
    for (let k = 0; k < 1040; k++) {
      const i = n(chunk), j = n(chunk);
      const x = (ox + i) / T, y = (oy + j) / T, z = theme(r,x,y), p = grass[z];
      const t = tile(x,y);
      if (t === PATH) {
        box(c,i,j,1 + n(4),1,dirt[z][n(4)]);
        if (n(15) === 0) {
          box(c,i,j,3,2,dirt[z][1]);
          box(c,i,j,2,1,dirt[z][3]);
        }
      } else if (t !== WOOD) {
        const colour = p[2 + n(5)];
        box(c,i,j,n(3) + 1,1,colour);
        if (!n(5)) {
          box(c,i,j - 2,1,3,p[2]);
          box(c,i+2,j - 1,1,2,p[2]);
          box(c,i,j-3,1,2,p[6]);
        }
        if (!n(20)) {
          const tint = ['#fff79e','#ffbf38','#fffde0','#ff9573'][n(4)];
          for (let m = 0; m < 3; m++) {
            const a = i+n(9), b = j+n(7);
            box(c,a,b,1,3,p[1]);
            box(c,a-1,b,3,2,tint);
            box(c,a,b-1,1,2,'#fff5b5');
          }
        }
      }
    }
    for (let y = cy*8-1; y <= cy*8+9; y++) for (let x = cx*8-1; x <= cx*8+9; x++) {
      const i = x*T-ox, j = y*T-oy, t = tile(x,y), z = theme(r,x,y);
      if (t === RIVER || t === FLOOD || t === BRIDGE) {
        box(c,i-12,j-12,24,24,'#268fae');
        for (let k = 0; k < 50; k++) {
          box(c,i+n(20)-12,j+n(24)-12,2+n(5),1+n(2),['#27acc3','#35bccc','#2688ab','#247da4'][n(4)]);
        }
        for (const sign of [-1,1]) {
          if (![RIVER,BRIDGE].includes(tile(x+sign,y))) {
            box(c,i+sign*10-2,j-12,4,24,'#45d9ce');
            box(c,i+sign*11-1,j-12,2,24,'#f9efac');
            box(c,i+sign*13-1,j-12,2,24,'#925532');
          }
        }
      }
      if (t === BRIDGE) {
        box(c,i-12,j-12,24,24,'#63352e');
        for (let k = 0; k < 3; k++) {
          const a = i-12+8*k;
          box(c,a,j-12,7,24,k%2 ? '#ae663c':'#c77b44');
          box(c,a,j-12,2,24,'#e6a453');
          box(c,a+4,j-6,1,13,'#9a572f');
        }
        if (Math.abs(y-camp.y) === 1) {
          const edge = j + Math.sign(y - camp.y)*9;
          box(c,i-12,edge-3,24,6,'#553036');
          box(c,i-12,edge-2,24,3,'#fbba66');
          box(c,i-5,edge-7,9,11,'#542c26');
          box(c,i-4,edge-6,7,6,'#edac5d');
          box(c,i-2,edge-5,4,3,'#a25e3a');
        }
      }
      if (t === WOOD && !isCampProp(x,y)) {
        oval(c,i+2,j+6,19,9,'#102b3960');
        if (hash(x,y)%3 === 1) c.drawImage(shrubs[z][hash(y,x)%4],i-26,j-43);
      }
    }
    // Two offset rows of crowns break the grid without hiding the trail.
    for (let y = cy*8-1; y <= cy*8+10; y++) for (let x = cx*8-1; x <= cx*8+9; x++) {
      if (tile(x,y) !== WOOD || isCampProp(x,y)) continue;
      const h = hash(x,y), z = theme(r,x,y);
      const i = x*T-ox+h%9-4, j = y*T-oy+(h>>5)%7;
      const edge = tile(x,y-1) !== WOOD;
      if (h%10<[1,5,7,2,6,4][z]) {
        c.drawImage(accents[z][h%4],i-26,j-48);
        continue;
      }
      if (edge || (x + y)%2 === 0 && h%5 > 0) {
        c.drawImage(shrubs[z][h%4],i-26,j-48);
        if (edge) continue;
      }
      if ((x+y)%2 === 1 || tile(x,y+1) !== WOOD || h%5 === 0) {
        c.drawImage(trees[z][h%10],i-26,j-48);
      }
    }
  });
}

function glow(c, x, y, radius, colour) {
  const halo = c.createRadialGradient(x,y,1,x,y,radius);
  halo.addColorStop(0,colour);
  halo.addColorStop(1,colour.slice(0,7)+'00');
  c.fillStyle = halo;
  c.fillRect(x-radius,y-radius,2*radius,2*radius);
}
function circle(c, x, y, radius, fill, line) {
  c.beginPath();
  c.arc(x,y,radius,0,Math.PI*2);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = line;
  c.lineWidth = 1.25;
  c.stroke();
}
function spark(c,x,y,col) {
  box(c,x-2,y,5,1,col);
  box(c,x,y-2,1,5,col);
}

function feature(c,r,tile,x,y,i,j,time) {
  const seed = hash(x,y);
  if (tile===BACKTRACK || tile===SKY_GATE) {
    const sky=tile===SKY_GATE, unlocked=sky?r.levels.summit:r.levels.returnGate;
    const tint=sky?'#ffc5ff':'#74e8ff';
    box(c,i-12,j-12,24,24,unlocked?'#37778e':'#21314b');
    for(let m=0;m<3;m++) {
      const a=j-10+m*8;
      box(c,i-11,a,22,6,unlocked?'#63aebd':'#324769');
      box(c,i-11,a,22,1,tint);
    }
    if (!unlocked) {
      box(c,i-5,j-3,11,9,'#13233c');
      box(c,i-3,j-7,7,6,tint);
      box(c,i-2,j-6,5,3,'#13233c');
      box(c,i-5,j-2,11,8,tint);
      box(c,i-1,j,3,4,'#13233c');
    } else spark(c,i,j+Math.sin(time*4)*5,'#ffffff');
  }
  if (tile === RIVER || tile===FLOOD) {
    for (let k = 0; k < 4; k++) {
      const offset = (time * 10 + seed%241 + 7*k) % 24;
      box(c,i-10+((seed>>k)&15),j-12+offset,3+k,1,k%2 ? '#97ecde':'#4ad5ec');
    }
    if (tile===FLOOD) {
      for(let dy=-8;dy<=8;dy+=8) box(c,i-10+Math.sin(time*5+dy)*3,j+dy,15,1,'#97eaff');
    }
    if (seed%5 === 0) {
      oval(c,i,j,5,3,'#20876c');
      oval(c,i,j-1,5,2,'#92cf52');
      box(c,i+1,j-3,3,2,'#ffadc1');
    }
  }
  if (tile === DANGER) {
    const {state,period} = hazardAt(r,x,y);
    const hazard = biomes[region(r,x,y)].hazard;
    if (state === 'slow') {
      const [base,light,shade] = {
        mud:['#674687','#cd89e1','#8654a1'],
        snow:['#d0f3ff','#ffffff','#90c3ea'],
        sand:['#9f5236','#ffdf78','#eb8d3e']
      }[hazard];
      box(c,i-12,j-12,24,24,base);
      for (let k = 0; k < 8; k++) {
        const dy = Math.sin(time*3+k);
        box(c,i-10+((seed>>k)&15),j-11+k*3+dy,4,1,dy>0 ? light:shade);
      }
    } else {
      const live = state === 'live', warn = state === 'warn', lava = !!period;
      const colour = live ? '#ff442e' : warn ? '#ff9945' : lava ? '#663641' : '#43683e';
      box(c,i-12,j-12,24,24,live ? '#bb3432' : warn ? '#b66635' : lava ? '#452b39':'#295348');
      for (let k = 0; k < 9; k++) {
        const a = i-10+8*(k%3), b = j-6+8*Math.floor(k/3);
        const size = live ? 7 : warn ? 4 : 2;
        for (let h = 0; h < size; h++) box(c,a+Math.floor(h/2),b-h,6-h,1,colour);
        box(c,a+2,b-size,2,2,live ? '#fff3b3':warn ? '#ffcc56':'#9db65e');
      }
      if (warn && Math.sin(time*22)>0) {
        box(c,i-1,j-6,3,7,'white');
        box(c,i-1,j+3,3,3,'white');
      }
    }
  }
  if (tile === SECRET || tile === VINES || tile === GAP) {
    if (tile === GAP) {
      box(c,i-12,j-12,24,24,'#201f37');
      for (const dy of [-7,7]) box(c,i-12,j+dy,24,2,'#c99561');
      if (r.levels[gates[tile]]) for (let k = -11; k < 12; k+=6) box(c,i+k,j-10,4,20,'#af7249');
    } else if (tile === SECRET || !r.levels[gates[tile]]) {
      box(c,i-12,j-12,24,24,'#14433c');
      for (let k = 0; k < 6; k++) {
        box(c,i-11+k*4,j-12,2,24,k%2 ? '#659740':'#35793a');
        oval(c,i-11+k*4,j+(k%3)*6-7,3,2,tile === SECRET ? '#91cb4b':'#62a540');
      }
      if (tile === SECRET) spark(c,i,j+Math.sin(time*3)*5,'#fff49e');
    }
    if (gates[tile] && !r.levels[gates[tile]]) {
      box(c,i-4,j-6,8,8,'#fff6b7');
      box(c,i-2,j-4,4,5,'#2a2834');
      box(c,i-6,j-1,12,8,'#ffbd43');
      box(c,i-1,j+1,2,4,'#462c30');
    }
  }
}

function sector(c,x,y,radius,angle,arc,fill) {
  c.beginPath();
  c.moveTo(x,y);
  c.arc(x,y,radius,angle-arc,angle+arc);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = '#ffcf86';
  c.lineWidth = 1.5;
  c.stroke();
}

function attack(c,m,x,y) {
  const def = monsterStats(m);
  c.save();
  c.translate(x,y);
  const colour = m.time < 0.3 ? '#ff342d99':'#e923334a';
  if (def.behaviour === 'lob') {
    if (m.second) circle(c,(m.second.x-m.x)*T,(m.second.y-m.y)*T,def.range*T,colour,'#ffcf86');
    c.translate((m.target.x-m.x)*T,(m.target.y-m.y)*T);
    circle(c,0,0,def.range*T,colour,'#ffcf86');
    circle(c,0,0,def.range*T*m.time/def.windup,'transparent','#ffdf9f');
    box(c,-10,-1,20,2,'#fff5c9');
    box(c,-1,-10,2,20,'#fff5c9');
  } else if (def.behaviour === 'wave') {
    circle(c,0,0,def.range*T,'#ff68621f','#ff7258');
    for (const ratio of [0.6,1]) circle(c,0,0,ratio*T*(1-m.time/def.windup)*2.4,colour,'#ffde82');
  } else if (def.arc) sector(c,0,0,def.range*T,m.angle,def.arc,colour);
  else if (def.behaviour === 'ambush') circle(c,0,0,def.range*T,colour,'#ff493f');
  else {
    c.rotate(m.angle);
    const bolts = def.behaviour === 'guard';
    for (const a of bolts ? (def.rays || [0,-0.48,0.48]) : [0]) {
      c.save();
      c.rotate(a);
      const size = bolts ? 7 : 15;
      box(c,0,-size,def.range*T,2*size,colour);
      for (const dir of [-1,1]) box(c,0,dir*size,def.range*T,1,'#ff5147');
      box(c,0,-1,def.range*T*(1-m.time/def.windup),2,'#ffcc89');
      c.restore();
    }
  }
  c.restore();
}

function drawGuardian(c,b,X,Y,art,time) {
  const x=X(b.x),y=Y(b.y), def=guardians[b.kind];
  if (b.state==='aim') {
    const a=patterns[b.attack], colour=b.time<0.32?'#f6363b98':'#fd304454';
    for (const target of b.targets) {
      circle(c,X(target.x),Y(target.y),a.radius*T,colour,'#ffaaa3');
      circle(c,X(target.x),Y(target.y),a.radius*T*b.time/a.time,'transparent','#fff5b2');
    }
    if (a.waveSpeed) {
      for (let i=0;i<2;i++) circle(c,x,y,12+i*16+(1-b.time/a.time)*20,colour,'#ffcf87');
    } else if (a.rays || b.attack==='rush') {
      for (const offset of a.rays || [0]) {
        c.save(); c.translate(x,y); c.rotate(b.angle+offset);
        const h=a.rays?8:21,range=(a.range||8)*T;
        box(c,0,-h,range,2*h,colour);
        box(c,0,-1,range*(1-b.time/a.time),2,'#ffe489');
        c.restore();
      }
    }
  }
  const ready=b.exposed;
  oval(c,x,y,26,7,'#160d36a8');
  if (ready) {
    glow(c,x,y-16,46,'#ffdb66c0');
    circle(c,x,y,T*1.45,'#ffd54644','#fff098');
  }
  c.drawImage(art,x-32,y-52,64,58);
  const width=def.hearts*11;
  box(c,x-width/2-2,y-55,width+3,7,'#16162e');
  for(let j=0;j<def.hearts;j++) box(c,x-width/2+j*11,y-53,10,3,j<b.hp?ready?'#ffe159':b.armoured?'#ddefff':def.colour:'#393549');
}

export function renderer(canvas) {
  const c = canvas.getContext('2d',{ alpha:false });
  const trees = grass.map((_,z) => Array.from({length:10},(_,i) => tree(z,i)));
  const shrubs = grass.map((_,z) => [0,1,2,3].map(i => tree(z,i,true)));
  const tentArt = tent(), fireArt = [0,1,2,3].map(fire), sign = signs();
  const chars = [false,true].map(back => [0,1,2].map(i => explorer(i,back)));
  const gems = {}, foes = {};
  for (const id in loot) gems[id] = treasure(id);
  for (const id in monsters) foes[id] = monster(id);
  const accents = grass.map((_,z)=>[0,1,2,3].map(i=>wilds(z,i)));
  const courts = Object.fromEntries(Object.keys(guardians).map(id=>[id,Array.from({length:8},(_,i)=>monarch(id,i))]));
  const cache = new Map();
  let revision;
  let previous;
  function resize() {
    const { clientWidth:w, clientHeight:h } = canvas;
    const scale = Math.max(w/606,h/575,Math.min(w/286,h/295));
    canvas.width = Math.round(w/scale);
    canvas.height = Math.round(h/scale);
    c.imageSmoothingEnabled = false;
  }
  resize();
  window.addEventListener('resize',resize);
  return (r,time,route,fx) => {
    if (r !== previous || revision!==r.revision) cache.clear();
    revision=r.revision;
    previous = r;
    const p = r.player, w = canvas.width, h = canvas.height;
    const ox = Math.round(p.x*T-w/2), oy = Math.round(p.y*T-h*0.535);
    const X = x => Math.round(x*T)-ox, Y = y => Math.round(y*T)-oy;
    for (let j = Math.floor(oy/chunk); j <= Math.floor((oy+h)/chunk); j++) {
      for (let i = Math.floor(ox/chunk); i <= Math.floor((ox+w)/chunk); i++) {
        const id = i+j*100;
        if (!cache.has(id)) {
          if (cache.size > 60) cache.delete(cache.keys().next().value);
          cache.set(id,groundStamp(r,i,j,trees,shrubs,accents));
        }
        c.drawImage(cache.get(id),i*chunk-ox,j*chunk-oy);
      }
    }
    for (let j = Math.floor(oy/T); j <= Math.ceil((oy+h)/T); j++) {
      for (let i = Math.floor(ox/T); i <= Math.ceil((ox+w)/T); i++) {
        if (i<0 || i>=W) continue;
        const tile = r.ground[index(i,j)];
        if (tile >= RIVER && tile !== BRIDGE) feature(c,r,tile,i,j,X(i),Y(j),time);
      }
    }
    if (distance(r.player,r.summit)<24) {
      const x=X(r.summit.x),y=Y(r.summit.y);
      circle(c,x,y,114,'#261849','#9372cb');
      for (let rad=36;rad<=108;rad+=36) circle(c,x,y,rad,'transparent','#a991eb88');
      for(let k=0;k<36;k++) spark(c,x+Math.cos(k*2.4)*Math.sqrt(k)*17,y+Math.sin(k*2.4)*Math.sqrt(k)*17,'#ecdfff');
    }
    atmosphere(c,r,w,h,time,ox,oy);
    for (const [i,pt] of route.entries()) {
      if (i < 1 || i > 15) continue;
      const x = X(pt.x), y = Y(pt.y);
      oval(c,x,y,3,2,'#24424a88');
      oval(c,x,y-1,2,1,(Math.floor(time*5)+i)%4 ? '#fffad1':'#ffa828');
    }
    const tx = X(camp.x), ty = Y(camp.y);
    if (Math.abs(tx-w/2) < w/2+130 && Math.abs(ty-h/2) < h/2+140) {
      campDetails(c,tx,ty,time,r);
      c.drawImage(tentArt,tx-112,ty-98);
      c.drawImage(sign,tx+67,ty-67);
      const campfire = Math.floor(time*8)%4;
      glow(c,tx+48,ty-33,35+campfire,'#ffb113a8');
      c.drawImage(fireArt[campfire],tx+28,ty-59);
      for (let k=0;k<5;k++) {
        const age = (time*0.5+k*0.2)%1;
        oval(c,tx+48+Math.sin(age*8)*3+age*6,ty-43-age*35,2,2,'#fff3d566');
      }
      if (r.active) circle(c,tx,ty,1.92*T,'#fff4a518','#fffe9f');
    }
    for (const f of r.fields) {
      if (f.age<0) continue;
      const x = X(f.x), y = Y(f.y), radius = f.radius*T;
      if ((f.attack ? patterns[f.attack] : monsters[f.kind]).waveSpeed) {
        circle(c,x,y,radius,'transparent','#ff5c39');
        c.lineWidth = 9;
        c.stroke();
        circle(c,x,y,radius,'transparent','#fff16b');
      } else {
        circle(c,x,y,radius,'#730c7cd9','#ff83f5');
        for (let k=0; k<8; k++) oval(c,x+Math.cos(k*7)*20,y+Math.sin(k*7)*20,2+Math.sin(time*6+k),3,'#ffa6ed');
      }
    }
    for (const item of nearby(r).items) {
      const x = X(item.x), y = Y(item.y);
      if (item.taken || item.declined || x < -20 || y < -20 || x > w+20 || y > h+25) continue;
      const art = gems[item.kind], info = loot[item.kind];
      if (r.weather==='fog' && !r.seen[index(item.x,item.y)]) continue;
      if (info.curse) circle(c,x,y-5,15+Math.sin(time*4),'#5a107576','#ec92ff');
      if (info.relic && !info.seal && !r.seen[index(item.x,item.y)]) continue;
      const bob = Math.round(Math.sin(time*3+item.x)*1.7);
      oval(c,x,y+3,7,2,'#17372d66');
      if (item.worth) {
        const size = Math.round(6 + 5*item.worth/info.value);
        c.drawImage(art,x-Math.floor(size/2),y-size+2+bob,size,size);
        continue;
      }
      if (item.kind !== 'fruit') glow(c,x,y-4,info.relic ? 24 : 15,info.relic ? '#ffef4fdd':'#fff688ad');
      c.drawImage(art,x-Math.floor(art.width/2),y-art.height+2+bob);
      if (Math.sin(time*4+item.x)>0) spark(c,x+6,y-13+bob,'#fffad7');
    }
    for (const m of nearby(r).enemies) {
      const x = X(m.x), y = Y(m.y);
      if (x < -220 || y < -220 || x > w+220 || y > h+220) continue;
      if (m.state === 'aim') attack(c,m,x,y);
      if (m.hunter) glow(c,x,y-7,32,'#ff5efbda');
      const art = foes[m.kind];
      oval(c,x,y,12,4,'#182b3a77');
      const resting = ['rest','stunned','trapped'].includes(m.state);
      const size = resting ? 11 : art.height+4+Math.round(Math.sin(time*6));
      c.drawImage(art,x-13,y-size+2,26,size);
      if (m.elite) {
        box(c,x-7,y-size-3,14,5,'#643b2b');
        box(c,x-6,y-size-2,12,3,'#ffc845');
        for(const k of [-5,0,5]) box(c,x+k-1,y-size-5,3,4,'#fff074');
      }
      if (m.state === 'aim') {
        box(c,x-2,y-size-13,4,8,'#ff352b');
        box(c,x-2,y-size-3,4,3,'#ff352b');
      }
      if (m.state === 'trapped') {
        box(c,x-12,y-7,24,3,'#955933');
        box(c,x-12,y-7,24,1,'#ffdc85');
      } else if (resting) spark(c,x+Math.sin(time*6)*6,y-17,'#fff880');
    }
    if (r.lure) {
      c.globalAlpha=0.65;
      c.drawImage(chars[0][1],X(r.lure.x)-12,Y(r.lure.y)-27);
      c.globalAlpha=1;
      circle(c,X(r.lure.x),Y(r.lure.y),14,'#44fffc22','#99ffff');
    }
    for (const b of r.bosses) {
      if (b.hp && Math.abs(b.x-p.x)<19 && Math.abs(b.y-p.y)<19)
        drawGuardian(c,b,X,Y,courts[b.kind][Math.floor(time*8)%8],time);
    }
    for (const shot of r.shots) {
      const x = X(shot.x), y = Y(shot.y);
      oval(c,x,y,6,6,'#ff412a');
      oval(c,x,y,4,4,'#fff778');
    }
    const x = X(p.x), y = Y(p.y);
    oval(c,x,y+1,12,4,'#25342566');
    if (r.weather==='moon' || r.zone || r.weather==='fog') {
      glow(c,x,y-10,62+Math.sin(time*5)*4,'#ffcc6b65');
    }
    if (p.blocks) circle(c,x,y-12,18,'#8ce2ff42','#c5f6ff');
    if (p.dash) for (let k=1;k<8;k++) oval(c,x-k*p.dx*4,y-9-k*p.dy*4,9-k,9-k,'#fffbdd69');
    const art = chars[Number(p.dy < -0.4)][p.moving ? 1+Math.floor(time*10)%2 : 0];
    c.save();
    c.translate(x,y);
    if (p.immune && Math.sin(time*28)>0) c.globalAlpha = 0.45;
    if (p.dx < 0) c.scale(-1,1);
    c.drawImage(art,-12,-27-(p.moving ? Math.floor(time*10)%2 : 0));
    c.restore();
    if (p.moving && !p.dash) for(let i=0;i<3;i++) {
      const f=(time*2+i/3)%1;
      box(c,x-p.dx*f*13+Math.sin(i*4)*4,y-p.dy*f*13-f*4,3-f*2,2,'#f5d299a0');
    }
    for (let i = 0; i < 6; i++) {
      const px = (i*147+time*5)%w, py = (i*73+Math.sin(time+i)*6+time*3)%h;
      box(c,px,py,2,1,'#fff9a57a');
    }
    for (const f of fx) {
      const a = time-f.born;
      if (f.arc) sector(c,X(f.x),Y(f.y),T*f.range,f.angle,f.arc,'#ff413887');
      else if (f.type === 'snap') circle(c,X(f.x),Y(f.y),T*f.range,'#ff413886','#fff5ca');
      else {
        c.textAlign = 'center';
        c.font = 'bold 9px sans-serif';
        c.lineWidth = 2.5;
        c.strokeStyle = '#172735';
        c.fillStyle = '#fff3a2';
        c.strokeText(f.text,X(f.x),Y(f.y)-20-a*18);
        c.fillText(f.text,X(f.x),Y(f.y)-20-a*18);
      }
    }
    if (p.immune > 1.36) {
      c.strokeStyle = '#f64232a6';
      c.lineWidth = 8;
      c.strokeRect(0,0,w,h);
    }
  };
}

export function drawMap(canvas,r,route,zoom=false) {
  const c = canvas.getContext('2d');
  canvas.width = W*2;
  canvas.height = H*2;
  c.imageSmoothingEnabled=false;
  const marker = zoom ? 1 : 2.4;
  if (zoom) {
    const offset = (position,size) => Math.max(0,Math.min(size*4/3,position*2-size/3));
    c.scale(3,3);
    c.translate(-offset(r.player.x,W),-offset(r.player.y,H));
  }
  // Tint the climate without disclosing uncharted paths, gates or loot.
  const tints = biomes.map(b=>b.colour+'45');
  for (let y=0;y<H;y++) {
    for (let x=0; x<W;) {
      const start=x, zone=r.zones[y*W+x];
      while (x<W && r.zones[y*W+x]===zone) x++;
      box(c,2*start,2*y,2*(x-start),2,tints[zone]);
    }
  }
  c.setLineDash([6*marker,5*marker]);
  for (const band of dangerBands.slice(1)) {
    circle(c,camp.x*2+1,camp.y*2+1,band.from*2,'transparent','#fdf6d382');
    c.lineWidth=marker;
    c.stroke();
  }
  c.setLineDash([]);
  for (let i = 0; i < r.ground.length; i++) {
    const tile = r.ground[i], x = i%W, y = Math.floor(i/W);
    if (!r.seen[i]) continue;
    const colour = tile===BACKTRACK ? '#5eeaff' : tile===FLOOD ? '#2f88e2' : tile===SECRET ? '#adff96' : tile === WOOD ? '#193b3b' : tile === RIVER ? '#317bb9' : tile === DANGER ? '#f77555' :
      tile === GAP || tile === VINES ? '#eba544' : biomes[r.zones[i]].colour;
    box(c,2*x,2*y,2,2,colour);
  }
  for (const s of route) box(c,s.x*2,s.y*2,2*marker,2*marker,'#fff5bd');
  const symbol = (point,id) => {
    const size=22*marker, margin=14*marker;
    const x=Math.min(W*2-margin,Math.max(margin,point.x*2));
    const y=Math.min(H*2-margin,Math.max(margin,point.y*2));
    circle(c,x,y,13*marker,'#141e36','#ffe681');
    c.lineWidth=marker*1.5;
    c.stroke();
    c.drawImage(treasure(id),x-size/2,y-size/2,size,size);
  };
  for (const item of r.items) {
    if (item.taken || item.declined) continue;
    if (loot[item.kind].seal) symbol(item,item.kind);
    else if (r.seen[index(item.x,item.y)]) {
      const marked = (r.loadout.travel === 'scope' && (loot[item.kind].effect || loot[item.kind].relic)) ||
        (technique(r,'hunter') && loot[item.kind].value>=14) ||
        (item.kind==='shrine' && (technique(r,'explorer') || r.base.has('Watchtower')));
      if (marked) {
        const colour = {fruit:'#ff779e',shrine:'#59f8ff'}[item.kind] || '#ffd554';
        circle(c,item.x*2,item.y*2,4*marker,colour,'#122032');
      } else box(c,item.x*2,item.y*2,3,3,'#ffe16c');
    }
  }
  if (r.levels.summit) symbol(r.summit,'star');
  c.drawImage(tent(),camp.x*2-15*marker,camp.y*2-22*marker,30*marker,24*marker);
  circle(c,r.player.x*2+1,r.player.y*2+1,5*marker,'#ff6243','white');
  c.lineWidth=marker*1.5;
  c.stroke();
}
