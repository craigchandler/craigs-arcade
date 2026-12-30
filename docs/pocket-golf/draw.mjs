import {gateAt,radius} from './course.mjs';
import {island,shimmer,loaded} from './scenery.mjs';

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

function rail(c,w,moving=false) {
  c.save();
  c.translate(w.x,w.y);
  c.rotate(Math.atan2(w.v-w.y,w.u-w.x));
  const len = Math.hypot(w.u-w.x,w.v-w.y);
  c.lineCap='round';
  line(c,0,0,len,0,'#45233a',21);
  line(c,0,0,len,0,'#973c2e',16);
  line(c,0,0,len,0,moving?'#c22645':'#de6b2c',13);
  line(c,0,-2,len,-2,moving?'#ff5262':'#ffab40',9);
  line(c,0,-5,len,-5,moving?'#ffb992':'#ffe483',3);
  const count = Math.max(1,Math.round(len/(moving?28:58)));
  for (let i=0;i<count;i++) {
    const x=i*len/count;
    if (moving) {
      c.lineCap='butt';
      line(c,x+9,7,x+17,-7,'#fff1b9',11);
    } else {
      if (i) {
        line(c,x,-7,x,7,'#86302a',2.5);
        line(c,x+3,-6,x+3,4,'#ffce64',2);
      }
      line(c,x+13,1,x+len/count*.61,1,'#ef8235',2);
      circle(c,x+7,-1,2.2,'#763b36');
      circle(c,x+7,-2,1.2,'#ffe5a4');
    }
  }
  c.restore();
}

function floor(c,h) {
  const [dx,dy] = view.portrait?[-6,3]:[3,6];
  const fence = new Path2D();
  for (const r of h.rails) fence.lineTo(r.x,r.y);
  fence.closePath();
  c.lineJoin='round';
  c.save();
  c.translate(dx,dy+2);
  c.strokeStyle='#1b3a566b';
  c.lineWidth=31;
  c.stroke(fence);
  c.restore();
  c.save();
  c.clip(fence);
  // Mown checks, a darker fringe and the occasional fleck of grass.
  for(let j=0;j<11;j++) for(let i=0;i<20;i++) {
    c.fillStyle=(i+j)%2?'#79da47':'#68d442';
    c.fillRect(i*42,j*42,43,43);
  }
  for (let i=0;i<2600;i++) {
    c.fillStyle = i%2?'#def7664d':'#269b5240';
    c.fillRect(i*271%801,i*i*17%443,2.4,1.5);
  }
  c.lineWidth=54;
  c.strokeStyle='#219f515c';
  c.stroke(fence);
  c.lineWidth=35;
  c.strokeStyle='#14984d9c';
  c.stroke(fence);
  c.translate(dx,dy);
  c.lineWidth=28;
  c.strokeStyle='#12634780';
  c.stroke(fence);
  c.translate(-dx,-dy);
  for (const o of [...h.sand,...h.water]) {
    const wet=h.water.includes(o);
    c.save();
    c.translate(o.x,o.y);
    c.beginPath();
    c.ellipse(0,0,o.rx,o.ry,0,0,tau);
    c.lineWidth=9;
    c.strokeStyle=wet?'#22804b':'#4da339';
    c.stroke();
    c.lineWidth=4;
    c.strokeStyle=wet?'#164e66':'#b78440';
    c.stroke();
    c.clip();
    c.fillStyle=wet?'#10b9de':'#ffda7f';
    c.fill();
    c.lineWidth=19;
    c.strokeStyle=wet?'#65eee3':'#ffeb99';
    c.stroke();
    c.lineWidth=7;
    c.strokeStyle=wet?'#b6fff6':'#f7b853';
    c.stroke();
    for(let i=0;i<o.rx*o.ry/(wet?63:24);i++) {
      c.fillStyle=wet?(i%2?'#179fd4':'#80f5f4'):(i%2?'#eda34b':'#fff6c3');
      c.fillRect((i*73%(o.rx*2))-o.rx,Math.sin(i*7.66)*o.ry,wet?12:3,2);
    }
    c.restore();
  }
  for (const slope of h.slopes) {
    const {x,y,w,h:height,ay}=slope;
    c.save();
    c.translate(x+w/2,y+height/2);
    c.scale(1,Math.sign(ay));
    c.fillStyle='#077e8660';
    c.fillRect(-w/2,-height/2,w,height);
    for(let j=-height/2+26;j<height/2-7;j+=34) {
      for (let i=-1;i<=1;i++) chevron(c,i*w/3.2,j,Math.PI/2,'#deff86',.77);
    }
    c.restore();
  }
  for (const {x,y} of h.ramps) {
    c.fillStyle='#7a4331';
    c.fillRect(x-68,y-47,69,94);
    for (let i=0;i<6;i++) {
      c.fillStyle=['#e48732','#f19732','#ffac34','#ffb637','#ffc039','#ffdb49'][i];
      c.fillRect(x-67+i*11,y-44,10,88);
    }
    for (const dir of [-1,1]) line(c,x-66,y+dir*44,x,y+dir*44,'#ffed91',5);
    for (let j=0;j<3;j++) chevron(c,x-52+j*19,y,0,'#af4229',1.3);
  }
  for (const {x,y,u,v} of h.tunnels) {
    for (const [a,b,inlet] of [[x,y,true],[u,v,false]]) {
      circle(c,a,b,33,'#773acc',ink,4);
      circle(c,a,b,26,'#241748','#de95ff',4);
      chevron(c,a-11,b,inlet?0:Math.PI,'#f1caff',.72);
      chevron(c,a+11,b,inlet?Math.PI:0,'#f1caff',.72);
    }
  }
  c.restore();
  c.lineCap='round';
  // Offset the outside rails so their inside face is the collision boundary.
  const rails=h.rails.map(r=>{
    const len=Math.hypot(r.u-r.x,r.v-r.y);
    const a=(r.v-r.y)*9/len, b=(r.x-r.u)*9/len;
    return {x:r.x+a,y:r.y+b,u:r.u+a,v:r.v+b};
  }).concat(h.walls);
  for (const r of rails) {
    line(c,r.x+dx,r.y+dy,r.u+dx,r.v+dy,'#502333',22);
    line(c,r.x+dx*.8,r.y+dy*.8,r.u+dx*.8,r.v+dy*.8,'#a0452d',17);
  }
  for (const r of rails) rail(c,r);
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
  line(c,0,0,42,15,'#034b5052',5);
  line(c,28,10,39,21,'#034b5052',7);
  c.scale(1,.76);
  circle(c,0,0,18,'#183842','#efffa2',3);
  circle(c,0,-2,15,'#0e1832');
  c.scale(1,1/.76);
  line(c,0,-3,0,-73,ink,6);
  line(c,0,-3,0,-73,'#fff6cd',3.5);
  for (let i=0;i<3;i++) line(c,0,-10-i*19,0,-17-i*19,'#ff4143',3.5);
  circle(c,0,-76,4,'#ffdc54',ink,2.5);
  const wave = Math.round(Math.sin(time*3.4)*3);
  c.beginPath();
  c.moveTo(3,-71);
  c.quadraticCurveTo(25,-78+wave,47,-54+wave);
  c.quadraticCurveTo(26,-56-wave,3,-41);
  c.closePath();
  c.lineJoin='round';
  c.lineWidth=5;
  c.strokeStyle='#881737';
  c.stroke();
  c.fillStyle='#ff283e';
  c.fill();
  line(c,7,-68,20,-67+wave,'#ff8580',4);
  line(c,7,-46,24,-54-wave,'#dc1435',4);
  c.restore();
}

function ball(c,p,id,active,t,r=radius) {
  c.save();
  c.translate(p.x,p.y);
  c.rotate(rotation());
  const flight=p.flight ? Math.sin(p.flight*Math.PI/168) : 0;
  circle(c,2,4,r+1,'#113f4466');
  if (active) {
    const size=21+Math.sin(3*t)*2;
    circle(c,0,0,size,null,'#13523260',4);
    circle(c,0,0,size,null,'#ffffe6',2.5);
  }
  c.translate(0,-flight*26);
  c.scale(1+flight*.3,1+flight*.3);
  circle(c,0,0,r,['#8d9fce','#ae2451','#1967c9','#f08927'][id],ink,2);
  circle(c,-1,-2,r*.83,colours[id]);
  circle(c,-3,-5,r*.25,'#ffffffcc');
  if (id===0) {
    circle(c,4,-1,1.3,'#c1d5ec');
    circle(c,1,3,1.3,'#c1d5ec');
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
  for(const g of h.gates) rail(c,gateAt(g,time),true);
  for(const o of h.water) {
    for(let i=0;i<6;i++) {
      const x=o.x+Math.sin(i*4+t)*o.rx*.56,y=o.y+Math.cos(i*17)*o.ry*.55;
      line(c,x-6,y,x+6,y,'#d8ffff',2);
    }
  }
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
