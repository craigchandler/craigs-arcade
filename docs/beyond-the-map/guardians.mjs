import { boltSpeed, guardians, patterns } from './atlas.mjs';
import { distance, open, index } from './world.mjs';
import { combat, loot } from './data.mjs';

// Bosses commit to fixed marks during the entire warning. A successful
// counter or a pass through the recovery window breaks one armour plate.
function prepare(r,b) {
  const def=guardians[b.kind], p=r.player;
  // The second plate stays silver through the whole attack. The player
  // has to dodge first, then close the distance during recovery.
  b.armoured=b.hp===def.hearts-1;
  b.attack=def.cycle[b.phase++ % def.cycle.length];
  const pattern=patterns[b.attack];
  b.state='aim';
  b.time=pattern.time;
  b.angle=Math.atan2(p.y-b.y,p.x-b.x);
  b.targets=[];
  if (pattern.radius) {
    const a=Math.cos(b.angle), h=Math.sin(b.angle);
    for (const offset of b.attack==='rain' ? [-2.5,0,2.5] : [0]) {
      const x=p.x-h*offset,y=p.y+a*offset;
      if (open(r.ground[index(x,y)],r.levels)) b.targets.push({x,y});
    }
  }
  r.events.push({type:'warn'});
}

function strike(r,b) {
  b.firedAt=r.time;
  const def=patterns[b.attack];
  if (b.attack==='rush') {
    b.state='charge';
    b.time=def.range/8;
    return;
  }
  if (def.rays) for (const offset of def.rays) {
    const a=offset+b.angle;
    r.shots.push({x:b.x,y:b.y,dx:Math.cos(a),dy:Math.sin(a),time:def.range/boltSpeed(b.kind,b.attack),kind:b.kind,attack:b.attack});
  }
  if (def.waveSpeed) for (const age of [0,-0.82]) {
    r.fields.push({x:b.x,y:b.y,age,radius:0,attack:b.attack,kind:b.kind});
  }
  if (def.radius) for (const pos of b.targets) {
    r.fields.push({...pos,age:0,radius:def.radius,attack:b.attack,kind:b.kind});
  }
  b.state='rest';
  b.time=1.48;
}

export function updateGuardians(r,dt,hit,refresh,tell) {
  for (const b of r.bosses) {
    if (!b.hp) continue;
    const p=r.player, d=distance(b,p);
    if (d>12) {
      if (b.state!=='idle' || b.x!==b.home.x || b.y!==b.home.y) Object.assign(b,b.home,{state:'idle',time:0,exposed:false});
      continue;
    }
    if (!r.finds.includes(b.kind) && d<6) {
      r.finds.push(b.kind);
      tell(r,'Dash through on gold to break armour',3);
    }
    if (b.state==='idle') {
      if (d<5.65) prepare(r,b);
      continue;
    }
    b.exposed=b.state==='rest' || (!b.armoured && (b.state==='charge' || (b.state==='aim' && b.time<0.32)));
    if (b.exposed && p.dash && d<1.45) {
      b.hp--;
      refresh(r);
      b.state='stunned';
      b.exposed=false;
      b.time=0.95;
      if (b.hp===guardians[b.kind].hearts-1) tell(r,'Silver armour · dodge first, counter on gold',2.8);
      p.immune=Math.max(p.immune,0.55);
      r.events.push({type:'stun',x:b.x,y:b.y},{type:'bonus',x:b.x,y:b.y,text:b.hp?'Armour broken!':'Guardian fallen'});
      if (!b.hp) {
        const prize=guardians[b.kind].prize;
        r.defeated.push(b.kind);
        r.items.push({kind:prize,x:b.x,y:b.y});
        r.shots=r.shots.filter(s=>s.kind!==b.kind);
        r.fields=r.fields.filter(f=>f.kind!==b.kind);
        tell(r,'Collect the '+loot[prize].name+' and return to camp');
      }
      continue;
    }
    b.time-=dt;
    if (b.state==='charge') {
      const x=b.x+Math.cos(b.angle)*8*dt, y=b.y+Math.sin(b.angle)*8*dt;
      if (b.time<=0 || !open(r.ground[index(x,y)],r.levels) || distance({x,y},b.home)>5) {
        b.state='rest';
        b.time=1.6;
      } else {
        b.x=x;
        b.y=y;
        if (distance(b,p)<combat.rushRadius) hit(r,b.kind);
      }
    } else if (b.state==='aim') {
      if (b.time<=0) strike(r,b);
    } else if (b.time<=0) {
      b.state='idle';
      b.exposed=false;
    }
  }
}
