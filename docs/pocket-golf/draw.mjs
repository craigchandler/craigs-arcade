import {gateAt,radius} from './course.mjs';
import {island,shimmer,loaded,boundary,material,sprite} from './scenery.mjs';

export const colours = ['#ffffff','#ff5b66','#58c8ff','#ffdf42'];
const base = document.querySelector('#beach');
const canvas = document.querySelector('#play');
const ctx = canvas.getContext('2d');
let view, sea, dpr;
const ink = '#172346', tau = Math.PI*2;
const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

function circle(c,x,y,r,fill,edge,width=2) {
  c.beginPath();
  c.arc(x,y,r,0,tau);
  if (fill) { c.fillStyle=fill; c.fill(); }
  if (edge) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(); }
}

function line(c,x,y,u,v,col,w) {
  c.beginPath();
  c.moveTo(x,y);
  c.lineTo(u,v);
  c.lineWidth=w;
  c.strokeStyle=col;
  c.stroke();
}

function gradient(c,x,y,u,v,...stops) {
  const g=c.createLinearGradient(x,y,u,v);
  stops.forEach((colour,i)=>g.addColorStop(i/(stops.length-1),colour));
  return g;
}

function shadow(c,size,opacity=.52) {
  const scale=Math.hypot(c.getTransform().a,c.getTransform().b);
  c.shadowColor='rgba(15,24,14,'+opacity+')';
  c.shadowBlur=size*scale;
  c.shadowOffsetX=size*scale*.7;
  c.shadowOffsetY=size*scale;
}

function rail(c,w,region) {
  c.save();
  c.translate(w.x,w.y);
  c.rotate(Math.atan2(w.v-w.y,w.u-w.x));
  const len=Math.hypot(w.u-w.x,w.v-w.y);
  const stone=region===1;
  const tones=stone?['#ffedd0','#bda88f','#907f71']:
    region===2?['#ffbe7d','#b96232','#713921']:['#ffda9a','#be8041','#925221'];
  line(c,0,0,len,0,gradient(c,0,-8,0,9,...tones),16);
  c.lineCap='butt';
  const count=Math.max(1,Math.round(len/(stone?43:83)));
  for (let i=0;i<count;i++) {
    const x=i*len/count, l=len/count;
    c.fillStyle=i%2?'#31230d17':'#fffffd0a';
    c.fillRect(x,-7,l,14);
    for(let j=0;j<26;j++) {
      const left=l*(Math.sin(j*33)*.34+.35);
      const y=Math.sin(j*42+i)*6.8;
      c.fillStyle=j%3?'#32180736':'#fffeda52';
      c.fillRect(x+left,y,stone?1:l*(.24+.06*Math.cos(j)),.55);
    }
    if (i) {
      line(c,x,-8,x,8,'#463626',1.7);
      line(c,x+1,-8,x+1,8,'#fff6c490',1);
    }
    if (!stone) {
      for(const bolt of [x+6,x+l-6]) {
        circle(c,bolt,0,1.7,'#4c3928');
        circle(c,bolt-.3,-.35,1.2,'#c8c6b4');
      }
    }
  }
  line(c,0,-7,len,-7,'#fff9caad',1.2);
  line(c,0,7,len,7,'#472b1b9e',1.6);
  c.restore();
}

function obstacle(c,g,time) {
  const w=gateAt(g,time);
  c.save();
  c.translate((w.x+w.u)/2,(w.y+w.v)/2);
  c.rotate(Math.atan2(w.v-w.y,w.u-w.x));
  const l=g.length/2;
  c.lineCap='round';
  shadow(c,g.spin?9:5);
  line(c,-l,0,l,0,'#52301c',21);
  c.shadowColor='transparent';
  line(c,-l,0,l,0,gradient(c,0,-8,0,9,'#fffde5','#f6e3b5','#c59468'),17);
  c.lineCap='butt';
  if (g.spin) {
    for(const side of [-1,1]) {
      c.save();
      c.scale(side,side);
      c.fillStyle='#fff7d5';
      c.fillRect(23,-9,l-23,18);
      line(c,25,-1,l,-1,'#b66230',3);
      for(let x=29;x<l;x+=13) line(c,x,-10,x,10,'#864521',2.5);
      line(c,l-11,-10,l-11,10,'#c92c1e',10);
      c.restore();
    }
  } else {
    for(let x=-l;x<l-7;x+=21) line(c,x,8,x+10,-8,'#d73525',11);
    for(const x of [-l,l]) circle(c,x,0,3,'#726a5f');
  }
  c.restore();
}

function bumper(c,o,pivot=false) {
  c.save();
  shadow(c,6);
  circle(c,o.x,o.y,o.r,'#39392e');
  c.shadowColor='transparent';
  if (pivot) {
    const metal=c.createRadialGradient(o.x-12,o.y-15,0,o.x,o.y,o.r);
    metal.addColorStop(0,'#fff3c1');
    metal.addColorStop(.43,'#d7843c');
    metal.addColorStop(.87,'#833c16');
    metal.addColorStop(1,'#442109');
    circle(c,o.x,o.y,o.r,metal,'#4c3018',2);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      circle(c,o.x+Math.cos(a)*24,o.y+Math.sin(a)*24,2,'#e6cc84','#533d2e',1);
    }
  } else sprite(c,7,o.x,o.y,o.r*2.15);
  const r=o.r*.44;
  circle(c,o.x,o.y,r,gradient(c,o.x-r,o.y-r,o.x+r,o.y+r,'#fff9d5','#947134','#493519'),'#372719',2);
  circle(c,o.x,o.y,r*.33,'#8d6f40','#efdda9',1.4);
  c.restore();
}

// Closely follow the physics ellipse with a ragged sand or water line.
function hazard(c,o,wet) {
  c.save();
  c.translate(o.x,o.y);
  const {rx,ry}=o;
  c.beginPath();
  for(let i=0;i<112;i++) {
    const a=tau*i/112;
    const edge=Math.sin(7*a+rx)*1.4+Math.sin(15*a)*.74;
    c.lineTo(Math.cos(a)*(rx+edge),Math.sin(a)*(ry+edge));
  }
  c.closePath();
  c.lineWidth=7;
  c.strokeStyle=wet?'#385d31':'#859844';
  c.stroke();
  c.clip();
  c.fillStyle=wet?'#18bdcb':'#f4d388';
  c.fill();
  material(c,wet?2:1,-rx-3,-ry-3,rx*2+6,ry*2+6);
  c.fillStyle=gradient(c,0,-ry,0,ry,...(wet?['#005675a1','#00739987','#23cfbe28']:['#945b264c','#fce2bd41','#fff1c98a']));
  c.fill();
  c.strokeStyle=wet?'#c2fff974':'#ffedc290';
  c.lineWidth=11;
  c.stroke();
  c.translate(2,4);
  c.shadowColor='#172e20ce';
  c.shadowOffsetX=3;
  c.shadowOffsetY=4;
  c.shadowBlur=7;
  c.strokeStyle=wet?'#2d4938':'#8a6538';
  c.lineWidth=3;
  c.stroke();
  c.restore();
}

function ramp(c,r) {
  c.save();
  c.translate(r.x,r.y);
  if(r.reverse) c.rotate(Math.PI);
  shadow(c,4);
  c.fillStyle='#734221';
  c.fillRect(-68,-47,69,94);
  c.shadowColor='transparent';
  c.fillStyle=gradient(c,0,-44,0,44,'#ed901c','#ffc64d','#ee901c');
  c.fillRect(-68,-44,68,88);
  for(let i=0;i<6;i++) line(c,-i*11,-43,-i*11,43,'#69310559',1.6);
  for(const dir of [-1,1]) line(c,-66,dir*44,0,dir*44,'#f9df93',4);
  for(let j=0;j<3;j++) chevron(c,-52+j*19,0,0,'#763818',1.25);
  c.restore();
}

function tunnel(c,t,i) {
  for (const [x,y,inlet] of [[t.x,t.y,true],[t.u,t.v,false]]) {
    c.save();
    shadow(c,4);
    circle(c,x,y,35,gradient(c,x-20,y-20,x+20,y+20,'#f1ecdf','#897f68','#453931'));
    c.shadowColor='transparent';
    circle(c,x,y,29,i?'#8b310e':'#44237c',i?'#ff9b37':'#c69aff',5);
    circle(c,x,y,24,gradient(c,x,y-22,x,y+22,'#0d1013','#221d26','#4e464e'));
    chevron(c,x-11,y,inlet?0:Math.PI,'#fff7ee',.74);
    chevron(c,x+11,y,inlet?Math.PI:0,'#fff7ee',.74);
    c.restore();
  }
}

// Place the timber outside the collision edge. Neighbouring planks meet
// on the angle bisector so concave corners don't protrude into the lane.
function edging(loop) {
  const normals=[];
  for(let i=0;i<loop.length;i+=2) {
    const next=(i+2)%loop.length;
    const dx=loop[next]-loop[i], dy=loop[next+1]-loop[i+1];
    const len=Math.hypot(dx,dy);
    normals.push([dy/len,-dx/len]);
  }
  const joints=normals.map(([nx,ny],i)=>{
    const [px,py]=normals[(i+normals.length-1)%normals.length];
    const offset=8/(1+nx*px+ny*py);
    return [loop[2*i]+(nx+px)*offset,loop[2*i+1]+(ny+py)*offset];
  });
  return joints.map(([x,y],i)=>{
    const [u,v]=joints[(i+1)%joints.length];
    return {x,y,u,v};
  });
}

function floor(c,h) {
  const fence=boundary(h);
  c.save();
  c.lineJoin='round';
  c.clip(fence);
  c.fillStyle='#62b339';
  c.fill(fence);
  // Two mirrored swathes keep the grass fine even on a high-DPI display.
  for(const side of [-1,1]) {
    c.save();
    c.translate(400,0);
    c.scale(side,1);
    material(c,0,0,0,400,440);
    c.restore();
  }
  c.fillStyle=['#0e984957','#08735376','#af7e1638'][h.region];
  c.fill(fence);
  c.save();
  c.translate(400,220);
  c.rotate([-.55,.63,0][h.region]);
  c.fillStyle='#ebffd422';
  for(let x=-510;x<510;x+=98) c.fillRect(x,-500,49,1000);
  c.rotate(Math.PI/2);
  c.fillStyle='#003c2410';
  for(let x=-510;x<510;x+=98) c.fillRect(x,-500,49,1000);
  c.restore();
  c.lineWidth=42;
  c.strokeStyle='#16461556';
  c.stroke(fence);
  c.lineWidth=24;
  c.strokeStyle='#11370d40';
  c.stroke(fence);
  for(const o of h.sand) hazard(c,o,false);
  for(const o of h.water) hazard(c,o,true);
  for (const slope of h.slopes) {
    const {x,y,w,h:height,ay}=slope;
    c.save();
    c.translate(x+w/2,y+height/2);
    c.scale(1,Math.sign(ay));
    c.fillStyle=gradient(c,0,-height/2,0,height/2,'#cff59455','#226d4242','#04452f7a');
    c.fillRect(-w/2,-height/2,w,height);
    for(let j=-height/2+26;j<height/2-7;j+=34) {
      for (let i=-1;i<=1;i++) chevron(c,i*w/3.2,j,Math.PI/2,'#f9ffd0bd',.68);
    }
    c.restore();
  }
  for (const r of h.ramps) ramp(c,r);
  h.tunnels.forEach((t,i)=>tunnel(c,t,i));
  c.restore();

  const rails=h.outlines.flatMap(edging).concat(h.walls);
  c.lineCap='round';
  c.save();
  shadow(c,6);
  for(const r of rails) line(c,r.x,r.y,r.u,r.v,'#422e1f',18);
  c.restore();
  for(const r of rails) rail(c,r,h.region);
  if(!h.gates.some(g=>g.spin)) for(const o of h.bumpers) bumper(c,o);
}
function chevron(c,x,y,angle,colour,size) {
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(size,size);
  c.lineJoin='round';
  c.beginPath();
  c.moveTo(-6,-13);
  c.lineTo(5,0);
  c.lineTo(-6,13);
  c.strokeStyle=colour;
  c.lineWidth=6;
  c.stroke();
  c.restore();
}

function world(c,v) {
  c.translate(view.x/v,view.y/v);
  c.scale(view.zoom/v,view.zoom/v);
  if (view.portrait) {
    c.translate(0,800);
    c.rotate(-Math.PI/2);
  }
}

export function layout(h,index) {
  const width=innerWidth, height=innerHeight;
  const top=document.querySelector('header').getBoundingClientRect().bottom;
  const bottom=document.querySelector('footer').getBoundingClientRect().top;
  const portrait=width < height*.93;
  const w=portrait?440:800, l=portrait?800:440;
  const zoom=Math.min(width/(w+30),(bottom-top)/(l+8));
  view={zoom,portrait,x:(width-w*zoom)/2,y:(bottom+top-l*zoom)/2};
  dpr = Math.min(2,devicePixelRatio);
  canvas.width=Math.round(width*dpr);
  canvas.height=Math.round(height*dpr);
  sea = island(base,h,index,view);
  const c=base.getContext('2d');
  c.save();
  world(c,sea.pixels);
  floor(c,h);
  c.restore();
}

export {loaded};
export function rotation() { return view.portrait ? Math.PI/2 : 0; }

function flag(c,x,y,time) {
  c.save();
  c.translate(x,y);
  c.rotate(rotation());
  c.lineCap='round';
  // Cast a soft shadow from the pin and pennant across the green.
  line(c,0,0,34,49,'#14250756',4);
  c.beginPath();
  c.moveTo(20,30);
  c.lineTo(34,49);
  c.lineTo(75,44);
  c.fillStyle='#152d0c4d';
  c.fill();
  circle(c,0,0,17,gradient(c,0,-17,0,17,'#1a1b15','#4d4940','#efe9dd'),'#f7f5e8',1.7);
  circle(c,0,-2,14,'#0b0c09');
  line(c,0,-2,0,-66,'#443932',4);
  line(c,-.6,-2,-.6,-66,'#fffadd',2.8);
  for(let i=0;i<3;i++) line(c,-.6,-10-i*15,-.6,-15-i*15,'#c52414',2.7);
  const wave=Math.sin(time*3.3)*3;
  c.beginPath();
  c.moveTo(1,-66);
  c.bezierCurveTo(16,-72+wave,28,-57-wave,47,-57+wave);
  c.bezierCurveTo(34,-46+wave,18,-43-wave,1,-35);
  c.closePath();
  c.fillStyle=gradient(c,1,-65,39,-55,'#bc171a','#fa3522','#ff5141','#cb1019','#f62019');
  c.fill();
  c.lineWidth=1.2;
  c.strokeStyle='#ac1017';
  c.stroke();
  line(c,2,-65,2,-36,'#ffb689',1);
  circle(c,0,-69,2.5,'#f2d480','#664c2a',1);
  c.restore();
}

function ball(c,p,id,active,t,r=radius) {
  c.save();
  c.translate(p.x,p.y);
  c.rotate(rotation());
  const flight=p.flight ? Math.sin(p.flight*Math.PI/168) : 0;
  if (active) {
    const size=22+Math.sin(3*t)*2;
    circle(c,0,0,size,null,'#17321272',4);
    circle(c,0,0,size,null,'#fffff7',2);
  }
  c.save();
  shadow(c,flight*6+2);
  circle(c,2+flight*4,3+flight*6,r,'#0a271253');
  c.restore();
  c.translate(0,-flight*26);
  c.scale(1+flight*.3,1+flight*.3);
  const surface=c.createRadialGradient(-r*.38,-r*.49,0,0,0,r);
  surface.addColorStop(0,'#fff');
  surface.addColorStop(.46,colours[id]);
  surface.addColorStop(.88,['#cccdd3','#c93031','#1178cb','#f5b21f'][id]);
  surface.addColorStop(1,['#928f86','#86172e','#1b4489','#b1751f'][id]);
  circle(c,0,0,r,surface,'#222b2533',1);
  for(let j=-2;j<=2;j++) for(let i=-2;i<=2;i++) {
    const x=i*3.3+j%2*1.65,y=j*3;
    if (x*x+y*y<61) circle(c,x,y,.9,'#2a2a440e');
  }
  c.restore();
}

function guide(c,aim) {
  const {path,ball}=aim;
  c.beginPath();
  for (const [x,y,skip] of path) {
    if (skip) c.moveTo(x,y);
    else c.lineTo(x,y);
  }
  c.lineCap='round';
  c.setLineDash([1,13]);
  c.lineWidth=6;
  c.strokeStyle='#1a535795';
  c.stroke();
  c.lineWidth=4;
  c.strokeStyle='#fffff9';
  c.stroke();
  c.setLineDash([]);
  const colour=ball.result==='water'?'#ff3140':ball.result==='cup'?'#ffea36':'white';
  circle(c,ball.x,ball.y,13,null,ink,5);
  circle(c,ball.x,ball.y,13,null,colour,3);
  if (ball.result==='water') {
    line(c,ball.x-5,ball.y-5,ball.x+5,ball.y+5,colour,4);
    line(c,ball.x-5,ball.y+5,ball.x+5,ball.y-5,colour,4);
  }
}

export function draw(h,r,time,shot,aim,burst) {
  const c=ctx;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,innerWidth,innerHeight);
  const t = motion?time:0;
  if (motion) shimmer(c,sea,t);
  world(c,1);
  for(const g of h.gates) obstacle(c,g,time);
  if(h.gates.some(g=>g.spin)) for(const o of h.bumpers) bumper(c,o,true);
  c.save();
  if(h.water.length) c.clip(boundary(h));
  for(const o of h.water) {
    for(let i=0;i<6;i++) {
      const x=o.x+Math.sin(i*4+t)*o.rx*.56,y=o.y+Math.cos(i*17)*o.ry*.55;
      line(c,x-4,y,x+4,y,'#d8ffff8c',1);
    }
  }
  c.restore();
  const p=r.players[r.turn];
  c.save();
  if (Math.hypot((shot||p).x-h.cup[0],(shot||p).y-h.cup[1])<65) c.globalAlpha=.6;
  flag(c,...h.cup,t);
  c.restore();
  if (aim) guide(c,aim);
  for (const [i,other] of r.players.entries()) {
    if (i===r.turn || other.scores[r.index] || !other.strokes) continue;
    c.globalAlpha=.58;
    ball(c,other,i,false,t,8);
    c.globalAlpha=1;
  }
  if (!p.scores[r.index] && !shot?.result) ball(c,shot||p,r.turn,!shot,t);
  if (burst && motion) {
    c.save();
    const f=burst.age;
    c.globalAlpha=Math.max(0,1-f*1.6);
    c.translate(burst.x,burst.y);
    c.rotate(rotation());
    for(let j=0;j<28;j++) {
      const a=j*2.4, d=(60+65*Math.cos(j*49))*f;
      c.fillStyle=burst.wet?(j%2?'#ffffff':'#8effff'):['#ff3957','#fff399','#ffbb10','#ffffff'][j%4];
      c.fillRect(Math.cos(a)*d,Math.sin(a)*d-125*f+190*f*f,5,7);
    }
    c.restore();
  }
}

// Small landscape maps for hole selection share the actual playing outlines.
export function holeMap(canvas,h) {
  const c=canvas.getContext('2d');
  c.scale(canvas.width/800,canvas.height/440);
  const fence=boundary(h);
  c.lineJoin='round';
  c.lineCap='round';
  c.fillStyle=['#8ac852','#56b96d','#abcd59'][h.region];
  c.fill(fence);
  c.save();
  c.clip(fence);
  for(const o of [...h.sand,...h.water]) {
    c.fillStyle=h.water.includes(o)?'#1b9fc1':'#fee49e';
    c.beginPath();
    c.ellipse(o.x,o.y,o.rx,o.ry,0,0,tau);
    c.fill();
  }
  c.fillStyle='#4a9b57';
  for(const s of h.slopes) c.fillRect(s.x,s.y,s.w,s.h);
  c.fillStyle='#ffc033';
  for(const r of h.ramps) c.fillRect(r.reverse?r.x:r.x-68,r.y-44,68,88);
  c.restore();
  c.lineWidth=19;
  c.strokeStyle='#d1ad73';
  c.stroke(fence);
  for(const w of h.walls) line(c,w.x,w.y,w.u,w.v,'#815e34',24);
  for(const g of h.gates) {
    const w=gateAt(g,.75);
    line(c,w.x,w.y,w.u,w.v,'#d94624',24);
  }
  for(const o of h.bumpers) circle(c,o.x,o.y,o.r,'#ee4926','#ffe9c7',8);
  h.tunnels.forEach((t,i)=>{
    for(const [x,y] of [[t.x,t.y],[t.u,t.v]]) circle(c,x,y,31,ink,i?'#ff882a':'#9450e2',16);
  });
  circle(c,...h.tee,25,'#fff',ink,7);
  const [x,y]=h.cup;
  circle(c,x,y,20,ink);
  line(c,x,y,x,y-78,'#fff',11);
  c.fillStyle='#fa3224';
  c.fillRect(x,y-78,62,38);
}
