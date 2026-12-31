// All marks use world pixels, with the origin at the attacker or impact.
// Red edges warn of damage. The pale trace reaches the edge on release.
import { combat, elements, monsterStats, monsters } from './data.mjs';
import { attackElement, patterns } from './atlas.mjs';
import { paint, glint, shadow } from './illustration.mjs';
import { T } from './terrain.mjs';

const tau=2*Math.PI;
const physical={colour:'#ff4733',light:'#fff2b2'};
const palette=m=>elements[attackElement(m.kind,m.attack)] || physical;

export function glow(c,x,y,r,colour) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,colour);
  g.addColorStop(1,colour.slice(0,7)+'00');
  c.fillStyle=g;
  c.fillRect(x-r,y-r,2*r,2*r);
}

function rim(c,colour,w) {
  c.strokeStyle=colour;
  c.lineWidth=w;
  c.stroke();
}

function sector(c,r,angle=0,arc=Math.PI) {
  c.beginPath();
  if(arc<Math.PI) c.moveTo(0,0);
  c.arc(0,0,r,angle-arc,angle+arc);
  c.closePath();
}

function boundary(c,ink,f) {
  c.fillStyle=ink.colour+(f>0.72?'82':'54');
  c.fill();
  rim(c,'#b11e24',3.2);
  rim(c,ink.light,1.4);
}

function mark(c,x,y,r,ink,f,angle,arc) {
  c.save();
  c.translate(x,y);
  sector(c,r,angle,arc);
  boundary(c,ink,f);
  sector(c,r*f,angle,arc);
  rim(c,ink.light,1.7);
  if(arc) {
    c.rotate(angle);
    // Tapered tongues show which way the fan opens.
    for(let i=-3;i<=3;i++) {
      c.save();
      c.rotate(i*arc/4);
      const u=r*(0.26+f*0.44);
      c.fillStyle=ink.light;
      c.beginPath();
      c.moveTo(u-9,-3);c.lineTo(u+5,0);c.lineTo(u-9,3);c.lineTo(u-5,0);
      c.fill();
      c.restore();
    }
  } else {
    for(let i=0;i<4;i++) {
      c.rotate(tau/4);
      c.fillStyle=ink.light;
      c.fillRect(r-6,-1,9,2);
    }
    glint(c,0,0,7,ink.light);
  }
  c.restore();
}

function lane(c,a,r,w,ink,f,projectile=false) {
  c.save();
  c.rotate(a);
  c.beginPath();
  if(projectile) {
    // Rounded ends match the swept projectile. Keep the outline inside
    // the footprint so it never warns outside the hit radius.
    c.arc(r,0,w,-Math.PI/2,Math.PI/2);
    c.arc(0,0,w,Math.PI/2,Math.PI*1.5);
    c.closePath();
    c.clip();
  } else c.rect(0,-w,r,w*2);
  boundary(c,ink,f);
  for(const edge of [-w,w]) {
    c.beginPath();
    c.moveTo(0,edge); c.lineTo(r*f,edge);
    rim(c,ink.colour,2.5);
  }
  if(r>26) for(const delta of [-10,0]) {
    const u=r*(0.29+f*0.38)+delta;
    c.beginPath();
    c.moveTo(u-6,-w*0.44);c.lineTo(u,0);c.lineTo(u-6,w*0.44);
    rim(c,ink.light,2.8);
  }
  c.restore();
}

export function warning(c,m,x,y) {
  const def=m.attack?patterns[m.attack]:monsterStats(m);
  const f=Math.min(1,Math.max(0,1-m.time/(def.windup||def.time)));
  const r=def.range*T, ink=palette(m);
  c.save();
  c.translate(x,y);
  if(def.radius || def.behaviour==='lob') {
    const points=m.targets || [m.target,m.second];
    for(const p of points) if(p) mark(c,(p.x-m.x)*T,(p.y-m.y)*T,(def.radius||def.range)*T,ink,f);
  } else if(def.waveSpeed) {
    // The leading edge alone is dangerous. Leave the inside clear.
    c.setLineDash([5,5]);
    sector(c,r);
    rim(c,'#22578099',2.5);rim(c,ink.light,1.1);
    c.setLineDash([]);
    for(const ratio of [0.63,1]) {
      const radius=(15+f*34)*ratio;
      sector(c,radius);
      rim(c,'#267cc9',4);rim(c,ink.light,1.6);
      for(let i=0;i<8;i++) glint(c,Math.cos(i*tau/8)*radius,Math.sin(i*tau/8)*radius,3.5,ink.light);
    }
  } else if(def.arc || def.behaviour==='ambush') {
    mark(c,0,0,r,ink,f,m.angle,def.arc);
  } else if(def.rays) {
    for(const ray of m.volley) {
      if(ray.range>0) lane(c,ray.angle,ray.range*T,ray.radius*T,ink,f,true);
    }
  } else {
    const half=m.attack?combat.rushRadius:combat.chargeRadius;
    lane(c,m.angle,r,half*T,ink,f);
  }
  if(ink!==physical) glow(c,0,-8,20+f*22,ink.colour+'ca');
  c.restore();
}

// Only stroke the outside of a patch. Overlapping vents should read
// as one continuous danger area with no false safe seams.
function outerArcs(c,points,radius) {
  c.beginPath();
  for(const p of points) {
    const hidden=[];
    for(const q of points) {
      if(p===q) continue;
      const x=q.x-p.x, y=q.y-p.y;
      const ratio=Math.hypot(x,y)/(2*radius);
      if(ratio>=1) continue;
      const angle=Math.atan2(y,x), half=Math.acos(ratio);
      const start=(angle-half+tau)%tau, end=start+2*half;
      hidden.push([start,end]);
      if(end>tau) hidden.push([0,end-tau]);
    }
    let from=0;
    hidden.sort((a,b)=>a[0]-b[0]);
    hidden.push([tau,tau]);
    for(const [a,b] of hidden) {
      if(a>from) {
        c.moveTo(p.x+Math.cos(from)*radius,p.y+Math.sin(from)*radius);
        c.arc(p.x,p.y,radius,from,a);
      }
      from=Math.max(from,b);
    }
  }
}

export function bursts(c,points,t) {
  const {element,state,radius}=points[0].hazard;
  const ink=elements[element], r=radius*T, live=state==='live';
  c.save();
  c.beginPath();
  for(const p of points) {
    c.moveTo(p.x+r,p.y);
    c.arc(p.x,p.y,r,0,tau);
  }
  c.clip();
  c.fillStyle=ink.colour+(live?'b0':'5c');
  c.fill();
  const signs=[];
  for(const {x,y,flip,seed} of points) {
    const pulse=Math.sin(t*9+seed%71);
    if(live) {
      glow(c,x,y,r,ink.light);
      const size=r*(1.28+seed%6*0.1+pulse*0.13);
      paint(c,'charms',12+ink.frame,x,y-1+pulse*2,size,flip);
      glint(c,x+(seed%13-6),y-10-pulse*3,2,ink.light);
    } else {
      glow(c,x,y,r*(0.8+0.18*pulse),ink.colour);
      if(signs.some(p=>Math.hypot(x-p.x,y-p.y)<T*1.7)) {
        glint(c,x,y,3+pulse,ink.light);
        continue;
      }
      signs.push({x,y});
      c.font='bold 15px sans-serif';c.textAlign='center';
      c.lineWidth=3;c.strokeStyle='#84221f';c.strokeText('!',x,y+5);
      c.fillStyle='#fff9c7';c.fillText('!',x,y+5);
    }
  }
  outerArcs(c,points,r);
  rim(c,'#ac2525',5);
  rim(c,ink.light,live?3.5:2.3);
  c.restore();
}

function ice(c,r,ink) {
  const thick=T*combat.waveHalfWidth;
  sector(c,r);
  rim(c,'#17519750',thick*3.1);
  rim(c,'#1545a7',thick*2+1);
  rim(c,ink.colour,thick*2-1);
  rim(c,ink.light,2);
  const n=Math.max(8,Math.round(tau*r/18));
  for(let i=0;i<n;i++) {
    c.rotate(tau/n);
    // A split blue and white facet gives each tip a sunlit side.
    const tip=r+thick, foot=r-thick;
    c.beginPath();
    c.moveTo(foot,-6);c.lineTo(tip,0);c.lineTo(foot,6);c.lineTo(foot+3,0);
    c.fillStyle=ink.light;c.fill();
    c.beginPath();c.moveTo(tip,0);c.lineTo(foot,6);c.lineTo(foot+3,0);
    c.fillStyle='#589ffa';c.fill();
    if(i%3===0 && r>14) paint(c,'charms',13,r-1,0,15+i%4*2);
    if(i%4===1) glint(c,r,0,4,'#ffffff');
  }
}

// Persistent hazards keep their boundary after the initial detonation.
export function field(c,f,x,y,t) {
  const ink=palette(f), r=f.radius*T;
  const def=f.attack?patterns[f.attack]:monsters[f.kind];
  c.save();
  c.translate(x,y);
  if(def.waveSpeed) {
    ice(c,r,ink);
  } else {
    sector(c,r);
    c.fillStyle=ink===elements.venom?'#335209b3':'#952510c2';
    c.fill();
    rim(c,'#801835',3.2);rim(c,ink.light,1.6);
    glow(c,0,0,r,ink.colour);
    paint(c,'bog',ink===elements.venom?15:13,0,0,r*1.9);
    for(let k=0;k<10;k++) {
      const age=(t*1.42+k*0.27)%1, a=k*2.4, d=r*(0.22+0.55*(k%3)/2);
      const u=Math.cos(a)*d,v=Math.sin(a)*d;
      if(ink===elements.venom) {
        const radius=(1-age)*5+1;
        shadow(c,u,v-7*age,radius,radius,'#90ed47b8');
        rim(c,'#cbff8c',0.9);
        shadow(c,u-1,v-7*age-radius/2,1,1,'#ffffcc');
      } else {
        const lift=(1-age)*12;
        c.beginPath();
        c.moveTo(u-5,v);c.quadraticCurveTo(u-5,v-6,u+Math.sin(t*7+k)*3,v-6-lift);
        c.quadraticCurveTo(u+9,v-3,u+4,v);c.closePath();
        c.fillStyle='#ff5c12';c.fill();
        c.fillStyle=ink.light;
        c.beginPath();c.moveTo(u-2,v);c.lineTo(u+1,v-5-lift*0.5);
        c.quadraticCurveTo(u+6,v+1,u-2,v);c.fill();
        glint(c,u+4,v-16*age-6,1.6,ink.light);
      }
    }
    const burst=Math.min(1,f.age/0.46);
    c.globalAlpha=1-burst*burst;
    paint(c,'charms',12+ink.frame,0,-r*0.34,r*(1.3+burst*1.25));
  }
  c.restore();
}

export function snap(c,f,x,y,age) {
  const ink=palette(f), r=T*f.range, phase=Math.min(1,age/0.46);
  c.save();
  c.translate(x,y);
  c.globalAlpha=1-phase*phase;
  sector(c,r,f.angle,f.arc);
  c.fillStyle=ink.colour+'ac';
  c.fill();
  rim(c,ink.light,2);
  c.clip();
  if(f.arc) {
    c.rotate(f.angle-f.arc);
    // The first flash spans the whole cone. The curled tips narrow and
    // burn away as the attacker lands, with no lingering damage.
    const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,'#fffbcc');g.addColorStop(0.36,'#fff447');
    g.addColorStop(0.72,'#ff941a');g.addColorStop(1,'#f82b12');
    c.fillStyle=g;
    c.beginPath();c.arc(0,0,r*(0.84-phase*0.32),0,tau);c.fill();
    for(let i=0;i<19;i++) {
      c.rotate(f.arc*2/19);
      const tip=r*(0.95-phase*0.12+Math.sin(i*7.8+phase*4)*0.1);
      c.fillStyle=g;
      c.beginPath();
      c.moveTo(0,0);c.quadraticCurveTo(tip*0.82,-20,tip,2);
      c.quadraticCurveTo(tip*0.69,-6,tip*0.8,8);c.lineTo(0,0);c.fill();
      if(i%3===1) {
        c.beginPath();c.moveTo(0,0);
        c.quadraticCurveTo(tip*0.5,-10,tip*0.81,3);
        c.quadraticCurveTo(tip*0.52,-3,tip*0.62,6);
        c.fillStyle='#fff9a4';c.fill();
      }
      glint(c,tip*0.91,5,i%3+1,ink.light);
    }
  } else {
    paint(c,'charms',15,0,0,r*(1.6+phase));
    for(let i=0;i<12;i++) {
      c.rotate(tau/12);
      glint(c,r*(0.52+phase*0.43),0,6,ink.light);
    }
  }
  c.restore();
}

// Only the leading spark can hit. Draw the forked afterglow behind it,
// never extending past the caster, even on the first frame.
function lightning(c,s,ink,t) {
  const tail=Math.min(68,Math.max(0,s.range-s.time*ink.boltSpeed)*T);
  const w=s.radius*T;
  const phase=Math.floor(t*24)+s.dx*3+s.dy*5;
  c.lineJoin='round';
  c.beginPath();
  c.moveTo(0,0);
  for(let i=1;i<=8;i++) {
    const u=-tail*i/8;
    const v=(i%2?1:-1)*w*(0.33+Math.sin(phase+i*7)*0.16);
    c.lineTo(u,v);
    if(i===2 || i===5) {
      c.lineTo(u-tail*0.12,v*2);
      c.lineTo(u-tail*0.15,v*1.7);
      c.lineTo(u-tail*0.28,v*2.1);
      c.moveTo(u,v);
    }
  }
  rim(c,'#5f2bdd8c',8);
  rim(c,ink.colour,4.5);
  rim(c,'#fffece',1.9);
  glow(c,0,0,18,ink.light);
  c.beginPath();
  c.moveTo(w,0); c.lineTo(-10,1.5-w); c.lineTo(-6,0); c.lineTo(-10,w-1.5);
  c.closePath();
  rim(c,'#6432bf',3);
  c.fillStyle=ink.light;
  c.fill();
  glint(c,0,0,7,'#ffffff');
}

export function bolt(c,s,x,y,t) {
  const ink=palette(s);
  c.save();
  c.translate(x,y); c.rotate(Math.atan2(s.dy,s.dx));
  if(ink===elements.storm) lightning(c,s,ink,t);
  else {
    glow(c,0,0,18,ink.colour);
    c.beginPath();c.moveTo(1,0);c.lineTo(-20,0);
    rim(c,ink.colour+'bf',6);rim(c,ink.light,1.8);
    c.rotate(0.66);
    shadow(c,0,0,8,8,'#391945cd');
    paint(c,'charms',12+ink.frame,0,0,22);
    glint(c,3,-2,2.8,ink.light);
  }
  c.restore();
}

export function condition(c,effect,x,y,t) {
  const ink=elements[effect.element];
  glow(c,x,y-8,22,ink.colour+'90');
  if(effect.element==='frost') {
    shadow(c,x,y,14,4,'#77dfff9c');
    for(const side of [-1,1]) paint(c,'charms',13,x+11*side,y-4,14+Math.sin(t*4)*2,side<0);
  } else {
    const fire=effect.element==='fire';
    for(let i=0;i<8;i++) {
      const f=(t*(fire?1.4:0.8)+i/8)%1;
      const u=x+(i%2?1:-1)*(9+Math.sin(i*5+f*6)*3), v=y-27*f;
      if(fire) {
        paint(c,'charms',12,u,v,14*(1-f));
      } else {
        const r=3.5-f*2;
        shadow(c,u,v,r,r,'#3f8a18');
        shadow(c,u,v-0.6,r*0.74,r*0.74,ink.colour);
        shadow(c,u-0.4,v-1,0.7,0.7,ink.light);
      }
    }
  }
}

export function wardFlash(c,element,x,y,age) {
  const ink=elements[element];
  c.save();
  c.translate(x,y-18);
  c.globalAlpha=1-age;
  sector(c,24+age*20);
  rim(c,ink.colour,5);rim(c,ink.light,2);
  for(let i=0;i<8;i++) {
    c.rotate(tau/8);
    glint(c,24+age*20,0,5,ink.light);
  }
  c.restore();
  paint(c,'charms',8+ink.frame,x+15,y-8,21);
}
