// Commit the warning paths once, including any solid cover. Rendering
// and launch use these same segments, regardless of later player movement.
import { combat, elements } from './data.mjs';
import { attackElement, boltSpeed } from './atlas.mjs';
import { clear, distance } from './world.mjs';

export function aimVolley(r,m,def) {
  const radius=elements[attackElement(m.kind,m.attack)]?.boltRadius ?? combat.boltRadius;
  m.volley=def.rays.map(offset=>{
    const angle=m.angle+offset, dx=Math.cos(angle), dy=Math.sin(angle);
    let range=0;
    const steps=Math.ceil(def.range*20);
    for(let i=1;i<=steps;i++) {
      const d=def.range*(i/steps);
      if(!clear(r,m.x+dx*d,m.y+dy*d,0.1)) break;
      range=d;
    }
    return {angle,dx,dy,range,radius};
  });
}

export function fireVolley(r,m,def) {
  if(!m.volley) aimVolley(r,m,def);
  const speed=boltSpeed(m.kind,m.attack);
  for(const ray of m.volley) {
    if(!ray.range) continue;
    r.shots.push({...ray,x:m.x,y:m.y,kind:m.kind,attack:m.attack,time:ray.range/speed});
  }
  m.volley=null;
}

// Sweep the whole step. Testing only the tip at 60 Hz leaves scalloped
// gaps along the outside of fast shots, especially on diagonal lanes.
export function advanceShot(r,s,dt,hit) {
  const p=r.player, mirror=r.skills.deflect;
  if(s.cleared || (mirror && p.dash && distance(s,p)<=mirror.radius)) return false;
  const elapsed=Math.min(s.time,dt*(mirror?.speed ?? 1));
  const length=elapsed*boltSpeed(s.kind,s.attack);
  const u=p.x-s.x, v=p.y-s.y;
  const along=Math.min(length,Math.max(0,u*s.dx+v*s.dy));
  const radius=s.radius ?? combat.boltRadius;
  if(Math.hypot(u-along*s.dx,v-along*s.dy)<=radius) {
    hit(r,s.kind,1,s.attack);
    return false;
  }
  s.x+=length*s.dx;
  s.y+=length*s.dy;
  s.time-=elapsed;
  return s.time>1e-9;
}
