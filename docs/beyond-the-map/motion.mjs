import { glint, paint, shadow, symbol } from './illustration.mjs';
import { monsterStats, counterOpen } from './data.mjs';

const tau=2*Math.PI;
const clamp=t=>Math.max(0,Math.min(1,t));

function dust(c,x,y,t,dx,dy) {
  for(let k=0;k<5;k++) {
    const age=(t*3+k/5)%1, side=Math.sin(k*2)*6;
    const u=x-18*dx*age+dy*side, v=y-18*dy*age-dx*side-5*age;
    shadow(c,u,v,2.8-age*2,2-age,'#ffefbb66');
  }
}

function streaks(c,x,y,dx,dy,colour) {
  c.save();
  c.translate(x,y);
  c.rotate(Math.atan2(dy,dx));
  c.strokeStyle=colour;
  c.lineCap='round';
  for(let k=-2;k<=2;k++) {
    c.lineWidth=k%2?1.4:2.3;
    c.beginPath();
    c.moveTo(-38+Math.abs(k)*7,k*4);
    c.lineTo(-4,k*6);
    c.stroke();
  }
  c.restore();
}

export function impact(c,x,y,age,colour) {
  if(age<0 || age>0.33) return;
  c.save();
  c.translate(x,y);
  const f=Math.sqrt(age/0.33);
  c.globalAlpha=1-f*f;
  c.fillStyle=colour;
  for(let i=0;i<9;i++) {
    c.rotate(tau/9);
    c.beginPath();
    c.moveTo(6+f*13,-2);
    c.lineTo(12+f*(i%2?23:17),0);
    c.lineTo(6+f*13,2);
    c.fill();
  }
  c.restore();
}

function beast(c,m,x,y,t,resting,dir) {
  const boar=m.kind==='boar', aim=m.state==='aim', charge=m.state==='charge';
  const dx=Math.cos(dir),dy=Math.sin(dir), side=Math.abs(dx)>0.63;
  const rear=!side && dy<0;
  const row=rear?(boar?0:4):boar?(side?4:0):(side?8:12);
  const def=monsterStats(m);
  const size=boar?46:40;
  let frame=0, rise=0;
  if(aim) {
    const f=clamp(1-m.time/def.windup);
    frame=1;
    x-=dx*3*f;
    y-=dy*3*f;
    if(boar && f>0.55) dust(c,x,y,t,dx,dy);
  } else if(charge) {
    const f=clamp(1-m.time*def.charge/def.range);
    frame=boar && Math.floor(f*8)%2?3:2;
    rise=boar?Math.abs(Math.sin(f*tau*2))*3:Math.sin(f*Math.PI)*10;
    streaks(c,x,y-11,dx,dy,'#fff4ccae');
    dust(c,x,y,t,dx,dy);
  } else if(resting) {
    frame=boar||rear?1:3;
  } else if(boar || Math.hypot(m.x-m.home.x,m.y-m.home.y)>0.1) {
    const stride=t*(boar?7:10);
    rise=1.8*Math.abs(Math.sin(stride*Math.PI/2));
    // Reserve the open jaws and extended legs for an actual strike.
    if(side) {
      paint(c,'patrol',(boar?8:12)+Math.floor(stride)%4,x,y-size*0.39+3-rise,size,dx<0);
      return size*0.77+rise;
    }
    if(rear && Math.floor(stride)%2) frame=3;
  } else rise=Math.sin(t*4)*0.7;
  const width=size+(frame===2 && side?6:0);
  const height=rear?width*0.94:side?width*([0.8,0.67,0.63,0.72][frame]):width*([1,0.82,0.95,0.82][frame]);
  paint(c,rear?'patrol':'wildlife',row+frame,x,y-height/2+3-rise,width,dx<0);
  return height+rise;
}

export function drawEnemy(c,m,x,y,t,player,ending,clock,reduced) {
  const resting=['rest','stunned','trapped'].includes(m.state);
  const aim=m.state==='aim', charge=m.state==='charge';
  const dir=aim||charge||resting ? m.angle : m.kind==='boar' ?
    (m.vertical?Math.PI/2:0)+(m.dir<0?Math.PI:0) : Math.atan2(player.y-m.y,player.x-m.x);
  shadow(c,x,y,15,4.6);
  let height;
  if(m.kind==='boar'||m.kind==='jackal') {
    height=beast(c,m,x,y,t,resting,dir);
  } else {
    const age=clock-m.firedAt;
    const striking=charge || (m.state==='rest' && age<0.3);
    const animated=!['slime','bud','idol'].includes(m.kind);
    const pose=!animated?0:aim?1:striking?2:resting?3:0;
    const power=aim?clamp(1-m.time/monsterStats(m).windup):0;
    const lift=reduced?0:charge?5:aim?power*2:resting?0:Math.sin(t*4)*1.5;
    const size=striking?48:resting?31:36+power*7;
    if(charge && !reduced) streaks(c,x,y-10,Math.cos(dir),Math.sin(dir),m.kind==='shade'?'#fff574':'#ffcc9ca1');
    const thrust=reduced?0:striking&&!charge?5*Math.sin(age/0.3*Math.PI):-power*2;
    const right=m.kind==='gecko'||m.kind==='mantis';
    const flip=right?Math.cos(dir)<0:Math.cos(dir)>0;
    symbol(c,m.kind,x+Math.cos(dir)*thrust,y-size*0.42+2-lift+Math.sin(dir)*thrust,size,flip,pose);
    height=size+lift;
  }
  if(ending) return;
  const top=y-height;
  if(m.elite) glint(c,x+13,top+4,6,'#ffd227');
  // Keep the marker clear of a scout approaching from above. Use the
  // committed aim so it stays on the same side throughout the warning.
  const sideMark=Math.sin(dir)<-0.8;
  const markX=sideMark ? x-24 : x, markY=sideMark ? top+10 : top;
  if(counterOpen(m)) {
    // The shape changes as well as the colour so the timing reads at phone size.
    c.save();
    c.translate(markX,markY-10);
    c.beginPath();
    c.moveTo(0,-13); c.lineTo(11,0); c.lineTo(0,13); c.lineTo(-11,0);
    c.closePath();
    c.fillStyle='#ffdf52';
    c.fill();
    c.strokeStyle='#402619';
    c.lineWidth=2;
    c.stroke();
    c.textAlign='center';
    c.font='1000 17px sans-serif';
    c.fillStyle='#402619';
    c.fillText('!',0,6);
    c.restore();
  } else if(aim) {
    c.textAlign='center';
    c.font='1000 23px sans-serif';
    c.strokeStyle='#fff6c7';
    c.lineWidth=2;
    c.lineJoin='round';
    c.strokeText('!',markX,markY-2);
    c.fillStyle='#f22d21';
    c.fillText('!',markX,markY-2);
  } else if(m.state==='trapped') {
    shadow(c,x,y-5,14,4,'#894e20');
    shadow(c,x,y-6,14,1,'#ffce84');
  } else if(resting && (m.state!=='rest' || clock-m.firedAt>=0.3)) {
    for(let i=0;i<3;i++) {
      const a=t*5+tau*i/3;
      glint(c,x+Math.cos(a)*11,top+Math.sin(a)*4,3,'#fff49e');
    }
  }
}

// 'age' is presentation time after the simulation has stopped. Supply
// exhaustion loses momentum gradually. A knockout recoils and lands hard.
function collapse(c,x,y,age,tired,flip,reduced) {
  const t=reduced?1.2:age, sign=flip?-1:1;
  const frame=tired ? (t<0.2?4:t<0.55?5:t<0.84?6:7)
    : (t<0.12?0:t<0.27?1:t<0.5?2:3);
  const height=[46,46,44,36,45,42,39,36][frame];
  const u=x+sign*(tired?clamp(t/0.48)*5:-clamp(t/0.5)*12);
  const jump=tired?0:Math.sin(clamp(t/0.5)*Math.PI)*13;
  shadow(c,u,y,frame===3?21:14,4);
  paint(c,'action',frame,u,y-height/2-jump+2,frame===3?50:height,flip);
  if(!tired) {
    impact(c,x,y-17,t,'#ff7952');
    impact(c,u,y-4,t-0.5,'#fff2ba');
    if(t>0.5) for(let k=0;k<3;k++) {
      const a=t*4+k*tau/3;
      glint(c,u+sign*8+Math.cos(a)*11,y-36+Math.sin(a)*3,3.3);
    }
  } else if(t>0.25 && t<0.8) {
    shadow(c,u+sign*(14+t*12),y-23-t*9,3+t,2+t,'#fff6e5ab');
  }
}

export function drawScout(c,p,x,y,t,low,ending,reduced,warded) {
  const flip=p.dx<0;
  if(ending) {
    collapse(c,x,y,ending.age,ending.exhausted,flip,reduced);
    return;
  }
  const side=Math.abs(p.dx)>0.6, back=p.dy<0;
  const row=side?8:back?0:4;
  let frame=row, sheet='scout', rise=0, width=50, mirror=flip;
  const hurt=!warded && p.immune>1.55;
  if(p.dash) {
    const f=clamp(1-p.dash/0.23);
    if(!reduced) {
      streaks(c,x,y-14,p.dx,p.dy,'#fffadcde');
      dust(c,x,y,t,p.dx,p.dy);
    }
    const lift=Math.sin(Math.PI*f);
    rise=lift*6;
    if(side) {
      frame=12; width=55;
    } else {
      sheet='action';
      frame=(back?9:13)+(f<0.18?0:f<0.8?1:2);
    }
  } else if(hurt) {
    sheet='action'; frame=0;
    rise=reduced?0:Math.sin(clamp((1.75-p.immune)*5)*Math.PI)*5;
  } else if(p.moving) {
    const cycle=t*11.5, beat=Math.floor(cycle)%4;
    frame=row+[1,2,3,2][beat];
    if(beat===2 && !side) { sheet='action'; frame=back?8:12; }
    rise=2.7*(1+Math.cos(cycle*Math.PI))/2;
    if(!reduced) dust(c,x,y,t,p.dx,p.dy);
  } else if(low) {
    sheet='action'; frame=5; width=43;
    rise=reduced?0:Math.sin(t*7)*1.4;
  } else if(!reduced) rise=Math.sin(t*3.25)*0.85;
  shadow(c,x,y,13,4);
  c.save();
  if(p.immune && !reduced) c.globalAlpha=0.84+Math.sin(t*23)*0.16;
  const offset=side || p.dash || low?0:mirror?3:-3;
  paint(c,sheet,frame,x+offset,y-(frame===12&&sheet==='scout'?18:width/2)-rise+3,width,mirror);
  c.restore();
  if(hurt && !reduced) impact(c,x,y-20,1.75-p.immune,'#ffec9a');
}
