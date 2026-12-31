import { biomes, dangerBands, elements, loot } from './data.mjs';
import { W, H, index, region, camp, WOOD, RIVER, BRIDGE, DANGER, VINES, GAP, SECRET, gates, FLOOD, BACKTRACK, SKY_GATE, distance } from './world.mjs';
import { hazardAt, nearby } from './simulation.mjs';
import { box, oval } from './sprites.mjs';
import { guardians, technique } from './atlas.mjs';
import { atmosphere, campDetails } from './art.mjs';
import { T, hash, terrain } from './terrain.mjs';
import { paint, shadow, glint, symbol } from './illustration.mjs';
import { drawEnemy, drawScout, impact } from './motion.mjs';
import { glow, warning, bursts, field, snap, bolt, condition, wardFlash } from './effects.mjs';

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

function feature(c,r,tile,x,y,i,j,time,patches) {
  const seed = hash(x,y);
  if (tile===BACKTRACK || tile===SKY_GATE) {
    const sky=tile===SKY_GATE, unlocked=sky?r.levels.summit:r.levels.returnGate;
    const tint=sky?'#ffc5ff':'#74e8ff';
    paint(c,'gear',6,i,j,31);
    if (!unlocked) symbol(c,'lock',i,j-2,21);
    else {
      glow(c,i,j,19,tint);
      glint(c,i,j+Math.sin(time*4)*5,6);
    }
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
      paint(c,'gear',5,i,j+Math.sin(time*1.7),14);
    }
  }
  if (tile === DANGER) {
    const tileHazard=hazardAt(r,x,y);
    const {state,radius}=tileHazard;
    const hazard = biomes[region(r,x,y)].hazard;
    if (hazard==='briar') {
      shadow(c,i,j,14,11,'#2d3e33a8');
      paint(c,'camp',4,i,j-2,2*radius*T,!!(seed%2));
      if(state!=='safe') circle(c,i,j,radius*T,'#f3403566','#ffe596');
      return;
    }
    const frame={mud:12,vent:13,snow:14,spores:15}[hazard];
    const flip=!!(seed%2);
    if(hazard==='sand') symbol(c,'sand',i,j,30,flip);
    else paint(c,'bog',frame,i,j,31,flip);
    if(state==='slow') {
      if(hazard==='mud') {
        const rise=(time*0.8+seed%7*0.16)%1;
        shadow(c,i+seed%11-5,j+4-8*rise,1+rise,1+rise,'#e2a7ee99');
      }
      return;
    }
    if(state!=='safe') {
      patches[hazard] ??= [];
      patches[hazard].push({x:i,y:j,hazard:tileHazard,flip,seed});
    }
  }
  if (tile === SECRET || tile === VINES || tile === GAP) {
    const locked=gates[tile] && !r.levels[gates[tile]];
    if (tile === GAP) {
      shadow(c,i,j,15,12,'#201f37');
      if(!locked) paint(c,'gear',6,i,j,31);
    } else if (tile === SECRET || locked) {
      paint(c,'fringe',6,i,j-3,34);
      if (tile === SECRET) glint(c,i,j+Math.sin(time*3)*5,6);
    }
    if(locked) symbol(c,'lock',i,j-2,19);
  }
}

function drawGuardian(c,b,x,y,clock,t) {
  const def=guardians[b.kind];
  const ready=b.exposed;
  oval(c,x,y,26,7,'#160d36a8');
  if (ready) {
    glow(c,x,y-16,46,'#ffdb66c0');
    circle(c,x,y,T*1.45,'#ffd54644','#fff098');
  }
  const striking=b.state==='charge' || (b.state==='rest' && clock-b.firedAt<0.32);
  const pose=b.state==='aim'?1:striking?2:['stunned','rest'].includes(b.state)?3:0;
  const size=[64,70,77,58][pose];
  const lift=(pose===3?0:Math.sin(t*4)*2)+(striking?5:0);
  if(b.state==='charge' && b.kind==='bird') {
    const dx=Math.cos(b.angle),dy=Math.sin(b.angle);
    for(let k=3;k>0;k--) {
      const u=x-dx*k*12,v=y-18-dy*k*12;
      glow(c,u,v,22,'#ff7d28aa');
      glint(c,u,v,10-k*2,'#fff299');
    }
  }
  symbol(c,b.kind,x,y-size*0.44-lift+2,size,Math.cos(b.angle)<0,pose);
  y-=size-53+lift;
  const width=def.hearts*11;
  box(c,x-width/2-2,y-55,width+3,7,'#16162e');
  for(let j=0;j<def.hearts;j++) box(c,x-width/2+j*11,y-53,10,3,j<b.hp?ready?'#ffe159':b.armoured?'#ddefff':def.colour:'#393549');
}

export function renderer(canvas) {
  const c = canvas.getContext('2d',{ alpha:false });
  const ground = terrain();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Keep the gameplay field of view independent of the backing resolution.
  // Whole device pixels per world unit prevent seams between terrain chunks.
  let w,h,pixels;
  let density=3, slowFrames=0, lastTime=0;
  function resize() {
    const width=canvas.clientWidth, height=canvas.clientHeight;
    const scale=Math.max(width/606,height/596,Math.min(width/276,height/295));
    w=Math.round(width/scale); h=Math.round(height/scale);
    pixels=Math.min(density,Math.max(2,Math.round(scale*devicePixelRatio)));
    canvas.width=w*pixels; canvas.height=h*pixels;
  }
  resize();
  window.addEventListener('resize',resize);
  return (r,time,route,fx,ending) => {
    // On phones that consistently miss frames, reduce only the world
    // buffer. HUD, field of view, hit boxes and simulation stay unchanged.
    if(pixels>2 && !ending) {
      slowFrames=Math.max(0,slowFrames+(time-lastTime>0.025?1:-1));
      if(slowFrames>=12) { density=2; resize(); }
    }
    lastTime=time;
    const reduced=reduce.matches, p=r.player, motion=reduced?0:time;
    const zoom=1+(ending && !reduced?0.27*Math.min(1,ending.age*1.4):0);
    const camera=n=>Math.round(n*pixels)/pixels;
    const ox=camera(p.x*T-w/2), oy=camera(p.y*T-h*0.554);
    const X=x=>x*T-ox, Y=y=>y*T-oy;
    c.setTransform(pixels*zoom,0,0,pixels*zoom,(1-zoom)*w*pixels/2,(1-zoom)*h*pixels/2);
    ground(c,r,w,h,ox,oy);
    const patches={};
    for (let j = Math.floor(oy/T); j <= Math.ceil((oy+h)/T); j++) {
      for (let i = Math.floor(ox/T); i <= Math.ceil((ox+w)/T); i++) {
        if (i<0 || i>=W) continue;
        const tile = r.ground[index(i,j)];
        if (tile >= RIVER && tile !== BRIDGE) feature(c,r,tile,i,j,X(i),Y(j),motion,patches);
      }
    }
    for(const points of Object.values(patches)) bursts(c,points,motion);
    if (distance(r.player,r.summit)<24) {
      const x=X(r.summit.x),y=Y(r.summit.y);
      circle(c,x,y,114,'#261849','#9372cb');
      for (let rad=36;rad<=108;rad+=36) circle(c,x,y,rad,'transparent','#a991eb88');
      for(let k=0;k<36;k++) spark(c,x+Math.cos(k*2.4)*Math.sqrt(k)*17,y+Math.sin(k*2.4)*Math.sqrt(k)*17,'#ecdfff');
    }
    atmosphere(c,r,w,h,reduced?0:time,ox,oy);
    for (const [i,pt] of route.entries()) {
      if (i < 1 || i > 15) continue;
      const x = X(pt.x), y = Y(pt.y);
      oval(c,x,y,3,2,'#24424a88');
      oval(c,x,y-1,2,1,(Math.floor(time*5)+i)%4 ? '#fffad1':'#ffa828');
    }
    const tx = X(camp.x), ty = Y(camp.y);
    if (Math.abs(tx-w/2) < w/2+130 && Math.abs(ty-h/2) < h/2+140) {
      campDetails(c,tx,ty,reduced?0:time,r);
      const flicker=reduced?0:Math.sin(time*9)+Math.sin(time*5);
      shadow(c,tx-57,ty-21,40,8,'#4831224a');
      symbol(c,'camp',tx-61,ty-57,91);
      paint(c,'canopy',15,tx+86,ty-44,36);
      shadow(c,tx+48,ty-23,18,6);
      glow(c,tx+48,ty-33,44+flicker*3,'#ffb113ac');
      symbol(c,'fire',tx+48,ty-39-flicker*0.45,41+flicker);
      if(!reduced) for (let k=0;k<9;k++) {
        const age=(time*0.66+k/9)%1;
        const u=tx+48+Math.sin(age*7+k)*6+age*9, v=ty-49-age*32;
        shadow(c,u,v,1.3-age,1.6-age,'#ffec8ecf');
      }
      if(r.active) circle(c,tx,ty,1.92*T,'#fff4a52a','#fff8ad');
    }
    for (const f of r.fields) if(f.age>=0) field(c,f,X(f.x),Y(f.y),motion);
    for (const f of fx) if(f.type==='snap') snap(c,f,X(f.x),Y(f.y),time-f.born);
    for (const item of nearby(r).items) {
      const x = X(item.x), y = Y(item.y);
      if (item.taken || item.declined || x < -20 || y < -20 || x > w+20 || y > h+25) continue;
      const info = loot[item.kind];
      if (r.weather==='fog' && !r.seen[index(item.x,item.y)]) continue;
      if (info.curse) circle(c,x,y-5,15+Math.sin(time*4),'#5a107576','#ec92ff');
      if (info.relic && !info.seal && !r.seen[index(item.x,item.y)]) continue;
      const bob = reduced?0:Math.sin(time*3+item.x)*1.6;
      const size=item.kind==='shrine'?40:item.kind==='fruit'?19:item.kind==='spark'?13:
        item.worth?10+5*item.worth/info.value:19;
      shadow(c,x,y+1,size*0.35,2.4);
      if(info.relic) glow(c,x,y-6,22,info.colour+'e0');
      symbol(c,item.kind,x,y-size*0.46+bob,size);
      const twinkle=Math.sin(time*3.5+item.x*5+item.y);
      if(!reduced && twinkle>0.4 && !item.worth) {
        const u=x-size*0.24,v=y-size*0.84+bob;
        glow(c,u,v,10,'#fff8aecc');
        glint(c,u,v,7*(twinkle-0.4));
      }
    }
    const enemies=nearby(r).enemies.filter(m=>Math.abs(X(m.x)-w/2)<w/2+220 && Math.abs(Y(m.y)-h/2)<h/2+220);
    for (const m of enemies) {
      if(!ending && m.state==='aim') warning(c,m,X(m.x),Y(m.y));
    }
    const bosses=r.bosses.filter(b=>b.hp && Math.abs(b.x-p.x)<19 && Math.abs(b.y-p.y)<19);
    for(const b of bosses) {
      if(!ending && b.state==='aim') warning(c,b,X(b.x),Y(b.y));
    }
    for (const m of enemies) {
      const x=X(m.x),y=Y(m.y);
      if(m.hunter) glow(c,x,y-7,32,'#ff5efbda');
      drawEnemy(c,m,x,y,time,p,ending,r.time,reduced);
    }
    if (r.lure) {
      c.globalAlpha=0.65;
      paint(c,'scout',4,X(r.lure.x),Y(r.lure.y)-19,46);
      c.globalAlpha=1;
      circle(c,X(r.lure.x),Y(r.lure.y),14,'#44fffc22','#99ffff');
    }
    for (const b of bosses) drawGuardian(c,b,X(b.x),Y(b.y),r.time,motion);
    for (const shot of r.shots) bolt(c,shot,X(shot.x),Y(shot.y),motion);
    const x = X(p.x), y = Y(p.y);
    const warded=p.wardUntil>r.time;
    if (ending || (!warded && p.immune>1.4) || r.supplies<6) {
      const shade=c.createRadialGradient(x,y-16,23,x,y-16,Math.max(w,h)*0.52);
      const fade=ending?Math.min(1,ending.age*1.4):0;
      shade.addColorStop(0,'#101b2b00');
      shade.addColorStop(1,ending?'rgba(9,19,37,'+fade*0.94+')':!warded && p.immune>1.4?'#ef242488':'#b5342555');
      c.fillStyle=shade;
      c.fillRect(0,0,w,h);
    }
    if(p.blocks) circle(c,x,y-18,23,'#8ce2ff42','#c5f6ff');
    drawScout(c,p,x,y,time,r.active && r.supplies<6,ending,reduced,warded);
    if(p.condition && !ending) condition(c,p.condition,x,y,motion);
    if(!ending && (patches.vent || patches.spores || r.tangled || r.fields.length || r.shots.length || enemies.some(m=>m.state==='aim') || bosses.some(b=>b.state==='aim'))) {
      // The point at the scout’s feet decides whether a mark will hit.
      circle(c,x,y,2.6,'#fffbe1','#192536');
    }
    if(warded) wardFlash(c,r.ward.element,x,y,reduced?0:1-(p.wardUntil-r.time)/0.55);
    if(ending) return;
    for (const f of fx) {
      const a = time-f.born;
      if (f.type==='tick') impact(c,X(f.x),Y(f.y)-12,a,elements[f.element].colour);
      else if (f.type==='stun') impact(c,X(f.x),Y(f.y)-12,a,'#fff4a1');
      else if (f.type!=='snap') {
        c.textAlign = 'center';
        c.font = 'bold 11px DM, sans-serif';
        c.lineWidth = 2.5;
        c.strokeStyle = '#172735';
        c.fillStyle = '#fff3a2';
        c.strokeText(f.text,X(f.x),Y(f.y)-45-a*16);
        c.fillText(f.text,X(f.x),Y(f.y)-45-a*16);
      }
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
  const mapSymbol = (point,id) => {
    const size=22*marker, margin=14*marker;
    const x=Math.min(W*2-margin,Math.max(margin,point.x*2));
    const y=Math.min(H*2-margin,Math.max(margin,point.y*2));
    circle(c,x,y,13*marker,'#141e36','#ffe681');
    c.lineWidth=marker*1.5;
    c.stroke();
    symbol(c,id,x,y,size);
  };
  for (const item of r.items) {
    if (item.taken || item.declined) continue;
    if (loot[item.kind].seal) mapSymbol(item,item.kind);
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
  if (r.levels.summit) mapSymbol(r.summit,'star');
  paint(c,'camp',0,camp.x*2,camp.y*2-9*marker,30*marker);
  circle(c,r.player.x*2+1,r.player.y*2+1,5*marker,'#ff6243','white');
  c.lineWidth=marker*1.5;
  c.stroke();
}
