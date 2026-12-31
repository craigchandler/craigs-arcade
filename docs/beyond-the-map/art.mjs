// The camp forecast and animated environmental details.
import { stamp, box, oval } from './sprites.mjs';
import { randomSource, distance } from './world.mjs';
import { paint, shadow, glint } from './illustration.mjs';

const ink='#15172e', ivory='#fff2ba', brass='#ffb93b';
function stroke(c,x,y,u,v,w,colour) {
  const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)));
  for (let i=0;i<=n;i++) box(c,x+(u-x)*i/n-w/2,y+(v-y)*i/n-w/2,w,w,colour);
}
function facet(c,x,y,w,h,shadow,mid,lit) {
  oval(c,x,y,w+1,h+1,ink);
  oval(c,x,y,w,h,shadow);
  oval(c,x-1,y-1,w-1,h-1,mid);
  oval(c,x-2,y-2,Math.max(1,w-3),Math.max(1,h-3),lit);
}
function jewel(c,x,y,tint) {
  for (let j=-5;j<=5;j++) {
    const w=5-Math.abs(j);
    box(c,x-w,y+j,2*w+1,1,ink);
    if(w) box(c,x-w+1,y+j,2*w-1,1,j<-1?ivory:tint);
    if(w>1) box(c,x-w+1,y+j,w-1,1,'#ffffff73');
  }
}
const sides=[-1,1];

export function landscape(weather) {
  const colours={
    clear:['#28629f','#65d9ef','#ffe6a1','#387793','#206562','#163c48'],
    gold:['#753f7b','#ec724c','#ffdd78','#b35749','#75394c','#392540'],
    fog:['#384979','#8293c7','#cef9ef','#63869d','#3e597b','#233854'],
    moon:['#301738','#9a2854','#ff7b55','#852549','#511838','#211936'],
    flood:['#20285c','#405ab0','#66d8d8','#344179','#19395a','#142437'],
    migration:['#422979','#bf6495','#ffd791','#815495','#493870','#201f41']
  }[weather];
  const rand=randomSource(173);
  return stamp(720,168,c=>{
    c.scale(3,3);
    c.imageSmoothingEnabled=true;
    const grad=c.createLinearGradient(0,0,0,39);
    grad.addColorStop(0,colours[0]);
    grad.addColorStop(0.65,colours[1]);
    grad.addColorStop(1,colours[2]);
    c.fillStyle=grad;c.fillRect(0,0,240,56);
    shadow(c,184,22,16,16,'#ffffd033');
    shadow(c,184,22,11,11,weather==='moon'?'#ff4938':'#fff3c0');
    for(let i=0;i<28;i++) shadow(c,rand()*240,rand()*25,2+rand()*12,0.35+rand(),'#fff1cf43');
    for(let j=0;j<3;j++) {
      c.fillStyle=colours[3+j];
      c.beginPath();
      c.moveTo(0,56);
      for(let x=0;x<=240;x++) {
        const y=24+j*8-6*Math.sin(x*0.09+j)-4*Math.sin(x*0.18+j*9)-Math.abs(x-175)*0.068+rand()*1.5;
        c.lineTo(x,y);
      }
      c.lineTo(240,56);
      c.fill();
    }
    for(let y=39;y<56;y+=0.6) {
      const w=9+(y-39)*2,x=176+Math.sin(y*0.53)*6;
      shadow(c,x,y,w,1,colours[1]);
      shadow(c,x,y,4+rand()*5,0.8,colours[2]);
    }
    paint(c,'canopy',4,102,34,91);
    paint(c,'fringe',8,241,25,74,true);
    paint(c,'canopy',8,137,57,44);
    paint(c,'canopy',8,220,57,51);
    for(let k=0;k<3;k++) {
      const x=150+7*k,y=11+k%2*5;
      c.strokeStyle=ink;c.lineWidth=0.9;
      c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo(x+2,y,x+3,y+2);
      c.quadraticCurveTo(x+4,y,x+6,y);
      c.stroke();
    }
  });
}

export function campDetails(c,x,y,t,r) {
  for(const s of sides) {
    const u=x+s*76,v=y+46;
    shadow(c,u+2,v,13,4);
    paint(c,'camp',2,u,v-18,41,s<0);
    const lamp=u-s*8;
    const g=c.createRadialGradient(lamp,v-19,0,lamp,v-19,25+Math.sin(t*4)*3);
    g.addColorStop(0,'#ffef92bf');g.addColorStop(1,'#ffb23700');
    c.fillStyle=g;c.fillRect(lamp-30,v-49,60,60);
    // Four ribbons on a suspended line mark the completed trials.
    const line=k=>y-68+Math.sin(k/60*Math.PI)*9;
    c.strokeStyle='#62371c';c.lineWidth=1.1;
    c.beginPath();c.moveTo(x+s*82,line(0));
    c.quadraticCurveTo(x+s*112,y-50,x+s*142,line(60));c.stroke();
    for(let i=0;i<4;i++) {
      const k=i*14+4,a=x+s*(82+k),won=i<r.medals.length;
      c.beginPath();
      c.moveTo(a,line(k));c.lineTo(a+s*11,line(k+11));
      c.lineTo(a+s*6+Math.sin(t*3+k)*2,line(k+6)+(won?15:11));
      c.closePath();
      c.fillStyle=won?'#5bf2dc':i%2?'#f9b338':'#e53927';
      c.fill();c.lineWidth=0.6;c.stroke();
    }
  }
  const props=[
    ['Vault',-54,47],['Totem',54,47],['Beacon',79,-45],['Supply cart',-58,76],
    ['Watchtower',-80,-48],['Orrery',50,78]
  ];
  for(const [id,dx,dy] of props) if(r.base.has(id)) {
    const u=x+dx,v=y+dy;
    oval(c,u,v,13,3,'#31223888');
    if (id==='Supply cart' || id==='Vault') {
      facet(c,u,v-9,12,8,'#713d30','#ba6230',id==='Vault'?brass:'#389ba3');
      box(c,u-12,v-10,25,3,ink);
      for(const s of sides) {
        box(c,u+s*8,v-16,2,15,brass);
        if (id==='Supply cart') oval(c,u+s*8,v-2,4,4,ink);
      }
      box(c,u-2,v-11,5,5,ivory);
    } else {
      for (const s of sides) stroke(c,u+s*7,v,u+s*4,v-22,4,'#542f2d');
      box(c,u-10,v-21,21,5,'#ae6436');
      if (id==='Watchtower') {
        box(c,u-8,v-32,17,13,ink);
        box(c,u-5,v-29,11,6,brass);
        for(let i=0;i<10;i++) box(c,u-i-2,v-40+i,i*2+5,1,i<8?'#e34937':ink);
      } else {
        facet(c,u,v-25,10,10,'#292742','#3e5060','#507083');
        jewel(c,u,v-25,id==='Beacon'?'#ff88c6':'#69f9ed');
        if(id==='Orrery') for(let i=0;i<3;i++)
          oval(c,u+Math.cos(t+2.1*i)*15,v-25+Math.sin(t+2.1*i)*8,2,2,brass);
      }
    }
  }
}

// Light through the trees, edge tint, airborne particles, drift, fall.
const climates=[
  ['#ffe271','#142944','#fff7a5',4,-11],
  ['#97fff2','#103d52','#b3ffe1',6,-8],
  ['#ff8b4d','#431831','#ffb343',12,-32],
  ['#c4f4ff','#1a4975','#ffffff',-15,26],
  ['#ffda68','#793317','#ffdd7d',23,9],
  ['#ac86ff','#29104b','#c5fdff',-5,-12]
];

export function atmosphere(c,r,w,h,t,ox,oy) {
  const night=r.weather==='moon',fog=r.weather==='fog',rain=r.weather==='flood',sky=distance(r.player,r.summit)<7;
  const [sunlight,dusk,dust,drift,fall]=climates[r.zone];
  const x=w/2,y=h*0.535;
  const shade=c.createRadialGradient(x,y,18,x,y,fog?145:Math.max(265,h*0.6));
  shade.addColorStop(0,'#ffd69306');
  shade.addColorStop(0.63,fog?'#bddde88f':night?'#58134565':sky?'#290e6d99':'#1324460a');
  shade.addColorStop(1,fog?'#d2e7eff2':night?'#240d41c9':sky?'#17084dcc':dusk+'66');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  if(!night && !fog && !rain && !sky) {
    // Shafts of light pass through the canopy.
    c.save();
    c.transform(1,0,0.57,1,-w*0.31+Math.sin(t*0.36)*11,0);
    const rays=c.createLinearGradient(0,h*0.08,0,h*0.68);
    rays.addColorStop(0,sunlight+'41');rays.addColorStop(1,sunlight+'00');
    c.fillStyle=rays;
    for(const [left,width,a] of [[0,5,0.65],[9,44,1],[53,11,0.62],[70,4,1],[84,26,0.57],[134,6,0.45]]) {
      c.globalAlpha=a;
      c.beginPath();
      c.moveTo(left,0);c.lineTo(left+width,0);
      c.lineTo(left+width*1.6,h*0.7);c.lineTo(left-5,h*0.7);
      c.fill();
    }
    c.restore();
    const sun=c.createRadialGradient(0,h*0.14,0,0,h*0.14,w*0.64);
    sun.addColorStop(0,sunlight+'71');sun.addColorStop(1,sunlight+'00');
    c.fillStyle=sun;c.fillRect(0,0,w,h);
  }
  for(let k=0;k<(rain?88:r.zone===3?52:28);k++) {
    const u=((k*93+Math.sin(k*47)*121+10000-ox*0.8+t*(rain?-49:drift)+5*Math.sin(t+k))%w+w)%w;
    const v=((k*139+10000-oy*0.86+t*(rain?166:fall*(1+k%4*0.14)))%h+h)%h;
    if(rain) {
      c.beginPath();c.moveTo(u,v);c.lineTo(u-2,v+7);c.strokeStyle='#b9e7ff99';c.lineWidth=0.7;c.stroke();
    } else {
      c.globalAlpha=0.44+Math.sin(t*2+k)*0.4;
      const tint=night?'#ff9561':sky?'#d5bcff':dust;
      if(r.zone===1 || r.zone===5) shadow(c,u,v,3,3,tint+'44');
      if((r.zone===3 || r.zone===5) && k%4===0) glint(c,u,v,2.6,tint);
      else shadow(c,u,v,r.zone===4?2.2:1.1,r.zone===2?2:1.1,tint);
    }
  }
  c.globalAlpha=1;
}
