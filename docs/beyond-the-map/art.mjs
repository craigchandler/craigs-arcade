// Guardian sprites, the camp forecast and animated environmental details.
import { stamp, box, oval } from './sprites.mjs';
import { randomSource, distance } from './world.mjs';
import { paint, shadow } from './illustration.mjs';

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

export function monarch(id,frame) {
  const a=frame*Math.PI/4, breath=Math.round(2*Math.sin(a));
  return stamp(86,78,c=>{
    const y=48+breath;
    if (id==='stag') {
      for (const sign of sides) {
        const x=43+sign*15;
        for (let k=0;k<2;k++) {
          const u=43+sign*(6+8*k),v=72-k*5;
          stroke(c,u,y-1,u+2*sign,v,7,ink);
          stroke(c,u,y-1,u+2*sign,v-4,4,'#93573b');
          box(c,u+2*sign-2,v-6,5,2,brass);
        }
        for (const [dx,dy,u,v] of [[-6,-9,12,-21],[12,-21,18,-35],[5,-16,4,-33],[4,-28,9,-38],[15,-27,22,-28],[0,-14,-7,-24]]) {
          for (const [w,col] of [[6,ink],[4,'#c77636'],[2,'#ffd675']])
            stroke(c,x+sign*dx,y+dy,x+sign*u,y+v,w,col);
          if (dy<-20) oval(c,x+sign*u,y+v,2,3,'#adff99');
        }
        facet(c,x,y+1,10,13,'#093948','#176a54','#449e51');
        facet(c,x+sign*4,y-5,8,6,'#15513a','#58ac44','#a5d753');
        facet(c,x-sign*2,y-11,6,4,'#76432f','#c67b39',ivory);
      }
      facet(c,43,y-4,13,13,'#744030','#c97732','#ffbd5a');
      facet(c,43,y+4,8,10,'#483034','#7e4832','#bd713e');
      for(const s of sides) {
        stroke(c,43+s*11,y-4,43+s*4,y,4,ink);
        box(c,41+s*7,y-2,4,2,'#ceff70');
      }
      facet(c,43,y+10,6,4,'#402639','#654038','#96563b');
      jewel(c,43,y-10,'#71ff91');
    } else if(id==='crab') {
      for(const s of sides) {
        const x=43+s*27;
        for(let k=0;k<3;k++) {
          const u=43+s*(29-4*k),v=51+k*7;
          for (const [w,col] of [[6,ink],[3,'#58a6bf']]) {
            stroke(c,43+s*12,v-5,u,v-2,w,col);
            stroke(c,u,v-2,u+4*s,v+5+(k%2?breath:0),w,col);
          }
        }
        stroke(c,43,y,x,33-breath,11,ink);
        stroke(c,43,y,x,33-breath,7,'#ba4253');
        facet(c,x,32-breath,11,11,'#8d3353','#d64141','#ff9858');
        for (const d of sides) {
          const u=x+d*(6+breath);
          stroke(c,x+7*d,28-breath,u,15-breath,6,ink);
          stroke(c,x+7*d,28-breath,u,15-breath,4,'#ffaf63');
        }
      }
      facet(c,43,y,20,14,'#24476a','#348da8','#72e6cf');
      for(const s of sides) {
        facet(c,43+s*9,y-6,5,5,'#443551','#272039',brass);
        stroke(c,43+s*8,y+7,43+s*3,y+4,3,ivory);
      }
      jewel(c,43,y-14,'#6dfbff');
      for(let k=0;k<4;k++) oval(c,39+k*3,y+8,1,2,ivory);
    } else if (id==='bird') {
      for(const s of sides) {
        for(let k=0;k<6;k++) {
          const u=43+s*(39-k*4),v=20+k*8+breath*4;
          stroke(c,43,y-9+k*2,u,v,9,ink);
          stroke(c,43,y-9+k*2,u,v,7,'#a92846');
          stroke(c,43,y-10+k*2,u,v-1,4,k%2?'#fa552c':'#ff9231');
          stroke(c,u-5*s,v+1,u+2*s,v-4,3,ivory);
        }
        stroke(c,43,y-8,43+17*s,y-13,8,'#ffa930');
        stroke(c,43,y-10,43+18*s,y-16,3,ivory);
        stroke(c,43,y+2,43+s*9,y+21,5,'#ff6c36');
        stroke(c,43+s*5,y+13,43+s*11,y+18,3,brass);
        stroke(c,43,y-10,43+s*10,y-30,6,'#f39a36');
      }
      facet(c,43,y,11,14,'#64263b','#bb2f4b','#ff5b2e');
      facet(c,43,y-12,12,9,'#b53042','#ff8429','#ffda4e');
      for(const s of sides) stroke(c,43+s*10,y-13,43+s*4,y-10,3,ink);
      jewel(c,43,y-6,brass);
      jewel(c,43,y+6,'#fff58d');
    } else {
      const v=y-8;
      for(let k=0;k<80;k++) {
        const t=k*Math.PI/40;
        box(c,42+Math.cos(t)*28,v+Math.sin(t)*28,2,2,k%5?brass:ivory);
      }
      for(let k=0;k<8;k++) {
        const t=(k+frame/8)*Math.PI/4;
        jewel(c,43+Math.cos(t)*28,v+Math.sin(t)*28,k%2?brass:'#7ff9ff');
      }
      facet(c,43,v,17,20,'#38204e','#69449e','#ac6ae0');
      facet(c,43,v,14,9,'#2d244f','#493079','#392b5e');
      facet(c,43,v,7,7,'#357cc4','#63dbff','#feffe8');
      oval(c,43,v,2,5,ink);
      for(const s of sides) stroke(c,43,v-13,43+s*9,v-18,3,brass);
      jewel(c,43,v+15,'#fff4d4');
    }
  });
}

// A panorama for the forecast, using the same palette in the full briefing.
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

export function atmosphere(c,r,w,h,t,ox,oy) {
  const night=r.weather==='moon',fog=r.weather==='fog',rain=r.weather==='flood',sky=distance(r.player,r.summit)<7;
  const x=w/2,y=h*0.535;
  const shade=c.createRadialGradient(x,y,18,x,y,fog?145:Math.max(265,h*0.6));
  shade.addColorStop(0,'#ffd69306');
  shade.addColorStop(0.63,fog?'#bddde88f':night?'#58134565':sky?'#290e6d99':'#1324460a');
  shade.addColorStop(1,fog?'#d2e7eff2':night?'#240d41c9':sky?'#17084dcc':'#14294448');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
  if(!night && !fog && !rain && !sky) {
    // Irregular bands of warm light slope through the canopy.
    c.save();
    c.transform(1,0,0.57,1,-w*0.31+Math.sin(t*0.36)*11,0);
    const rays=c.createLinearGradient(0,h*0.08,0,h*0.68);
    rays.addColorStop(0,'#fff3a53d');rays.addColorStop(1,'#ffd97600');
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
    sun.addColorStop(0,'#ffe27171');sun.addColorStop(1,'#ffda5400');
    c.fillStyle=sun;c.fillRect(0,0,w,h);
  }
  for(let k=0;k<(rain?88:28);k++) {
    const u=((k*93+Math.sin(k*47)*121+10000-ox*0.8+t*(rain?-49:4)+5*Math.sin(t+k))%w+w)%w;
    const v=((k*139+10000-oy*0.86+t*(rain?166:-11))%h+h)%h;
    if(rain) {
      c.beginPath();c.moveTo(u,v);c.lineTo(u-2,v+7);c.strokeStyle='#b9e7ff99';c.lineWidth=0.7;c.stroke();
    } else {
      c.globalAlpha=0.44+Math.sin(t*2+k)*0.4;
      const tint=night?'#ff9561':sky?'#d5bcff':'#fff7a5';
      shadow(c,u,v,1.1,1.1,tint);
    }
  }
  c.globalAlpha=1;
}
