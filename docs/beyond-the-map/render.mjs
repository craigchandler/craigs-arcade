import { biomes, dangerBands, monsterStats, monsters, loot } from './data.mjs';
import { W, H, index, region, camp, WOOD, RIVER, BRIDGE, DANGER, VINES, GAP, SECRET, gates, FLOOD, BACKTRACK, SKY_GATE, distance } from './world.mjs';
import { hazardAt, nearby } from './simulation.mjs';
import { box, oval, monster, treasure } from './sprites.mjs';
import { guardians, patterns, technique } from './atlas.mjs';
import { monarch, atmosphere, campDetails } from './art.mjs';
import { T, hash, terrain } from './terrain.mjs';
import { paint, shadow, glint, symbol } from './illustration.mjs';
import { drawEnemy, drawScout, impact } from './motion.mjs';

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
      paint(c,'gear',5,i,j+Math.sin(time*1.7),14);
    }
  }
  if (tile === DANGER) {
    const {state,period} = hazardAt(r,x,y);
    const hazard = biomes[region(r,x,y)].hazard;
    if (hazard==='briar') {
      shadow(c,i,j,14,11,'#2d3e33a8');
      paint(c,'camp',4,i,j-2,state==='safe'?31:36,!!(seed%2));
      if(state!=='safe') circle(c,i,j,13,'#f3403566','#ffe596');
      return;
    }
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
      const size = bolts ? 7 : 0.76*T;
      const length=def.range*T, progress=1-m.time/def.windup;
      const lane=c.createLinearGradient(0,-size,0,size);
      lane.addColorStop(0,'#ff392999');
      lane.addColorStop(0.5,m.time < 0.3 ? '#ff4028bd':'#f94d386e');
      lane.addColorStop(1,'#ff392999');
      c.fillStyle=lane;
      c.fillRect(0,-size,length,2*size);
      c.strokeStyle='#fff1b2';
      c.lineWidth=0.9;
      c.strokeRect(0,-size,length,2*size);
      c.strokeStyle='#ee3828';
      c.lineWidth=1.6;
      for(const edge of [-size,size]) {
        c.beginPath(); c.moveTo(0,edge); c.lineTo(length*progress,edge); c.stroke();
      }
      c.lineWidth=bolts?1.8:3.2;
      c.strokeStyle='#ffe8bd';
      c.lineJoin='round';
      for(const delta of [-10,0]) {
        const u=length*(0.26+progress*0.22)+delta;
        c.beginPath();
        c.moveTo(u-5,-size*0.36); c.lineTo(u,0); c.lineTo(u-5,size*0.36);
        c.stroke();
      }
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
  c.imageSmoothingEnabled=false;
  c.drawImage(art,x-32,y-52,64,58);
  c.imageSmoothingEnabled=true;
  const width=def.hearts*11;
  box(c,x-width/2-2,y-55,width+3,7,'#16162e');
  for(let j=0;j<def.hearts;j++) box(c,x-width/2+j*11,y-53,10,3,j<b.hp?ready?'#ffe159':b.armoured?'#ddefff':def.colour:'#393549');
}

export function renderer(canvas) {
  const c = canvas.getContext('2d',{ alpha:false });
  const ground = terrain();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gems = {}, foes = {};
  for (const id in loot) gems[id] = treasure(id);
  for (const id in monsters) foes[id] = monster(id);
  const courts = {};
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
    const reduced=reduce.matches, p=r.player;
    const zoom=1+(ending && !reduced?0.27*Math.min(1,ending.age*1.4):0);
    const camera=n=>Math.round(n*pixels)/pixels;
    const ox=camera(p.x*T-w/2), oy=camera(p.y*T-h*0.554);
    const X=x=>x*T-ox, Y=y=>y*T-oy;
    c.setTransform(pixels*zoom,0,0,pixels*zoom,(1-zoom)*w*pixels/2,(1-zoom)*h*pixels/2);
    ground(c,r,w,h,ox,oy);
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
      const bob = reduced?0:Math.sin(time*3+item.x)*1.6;
      const size=item.kind==='shrine'?40:item.kind==='fruit'?19:item.kind==='spark'?13:
        item.worth?10+5*item.worth/info.value:19;
      shadow(c,x,y+1,size*0.35,2.4);
      if(symbol(c,item.kind,x,y-size*0.46+bob,size)) {
        const twinkle=Math.sin(time*3.5+item.x*5+item.y);
        if(!reduced && twinkle>0.4 && !item.worth) {
          const u=x-size*0.24,v=y-size*0.84+bob;
          glow(c,u,v,10,'#fff8aecc');
          glint(c,u,v,7*(twinkle-0.4));
        }
        continue;
      }
      if (item.kind !== 'fruit') glow(c,x,y-4,info.relic ? 24 : 15,info.relic ? '#ffef4fdd':'#fff688ad');
      c.imageSmoothingEnabled=false;
      c.drawImage(art,x-Math.floor(art.width/2),y-art.height+2+bob);
      c.imageSmoothingEnabled=true;
      if (Math.sin(time*4+item.x)>0) spark(c,x+6,y-13+bob,'#fffad7');
    }
    const enemies=nearby(r).enemies.filter(m=>Math.abs(X(m.x)-w/2)<w/2+220 && Math.abs(Y(m.y)-h/2)<h/2+220);
    for (const m of enemies) {
      if(!ending && m.state==='aim') attack(c,m,X(m.x),Y(m.y));
    }
    for (const m of enemies) {
      const x=X(m.x),y=Y(m.y);
      if(m.hunter) glow(c,x,y-7,32,'#ff5efbda');
      drawEnemy(c,m,x,y,time,foes[m.kind],p,ending);
    }
    if (r.lure) {
      c.globalAlpha=0.65;
      paint(c,'scout',4,X(r.lure.x),Y(r.lure.y)-19,46);
      c.globalAlpha=1;
      circle(c,X(r.lure.x),Y(r.lure.y),14,'#44fffc22','#99ffff');
    }
    for (const b of r.bosses) {
      if (b.hp && Math.abs(b.x-p.x)<19 && Math.abs(b.y-p.y)<19) {
        const frame=b.kind+'-'+Math.floor(time*8)%8;
        courts[frame] ??= monarch(b.kind,Math.floor(time*8)%8);
        drawGuardian(c,b,X,Y,courts[frame],time);
      }
    }
    for (const shot of r.shots) {
      const x = X(shot.x), y = Y(shot.y);
      oval(c,x,y,6,6,'#ff412a');
      oval(c,x,y,4,4,'#fff778');
    }
    const x = X(p.x), y = Y(p.y);
    if (ending || p.immune>1.4 || r.supplies<6) {
      const shade=c.createRadialGradient(x,y-16,23,x,y-16,Math.max(w,h)*0.52);
      const fade=ending?Math.min(1,ending.age*1.4):0;
      shade.addColorStop(0,'#101b2b00');
      shade.addColorStop(1,ending?'rgba(9,19,37,'+fade*0.94+')':p.immune>1.4?'#ef242488':'#b5342555');
      c.fillStyle=shade;
      c.fillRect(0,0,w,h);
    }
    if(p.blocks) circle(c,x,y-18,23,'#8ce2ff42','#c5f6ff');
    drawScout(c,p,x,y,time,r.active && r.supplies<6,ending,reduced);
    if(ending) return;
    for (const f of fx) {
      const a = time-f.born;
      if (f.type==='stun') impact(c,X(f.x),Y(f.y)-12,a,'#fff4a1');
      else if (f.arc) sector(c,X(f.x),Y(f.y),T*f.range,f.angle,f.arc,'#ff413887');
      else if (f.type === 'snap') circle(c,X(f.x),Y(f.y),T*f.range,'#ff413886','#fff5ca');
      else {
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
  paint(c,'camp',0,camp.x*2,camp.y*2-9*marker,30*marker);
  circle(c,r.player.x*2+1,r.player.y*2+1,5*marker,'#ff6243','white');
  c.lineWidth=marker*1.5;
  c.stroke();
}
