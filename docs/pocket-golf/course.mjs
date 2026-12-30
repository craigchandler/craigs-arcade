// The course is always 800 × 440. Only the camera turns in portrait.
export const radius = 10, step = 1 / 180, maxSpeed = 780;
const grass = 255;
const oval = (x, y, rx, ry) => ({x, y, rx, ry});
const wall = (x, y, u, v) => ({x, y, u, v});
const gate = (x, y, travel, length, phase = 0) => ({x, y, travel, length, phase});
const sail = (x,y,phase) => ({x,y,phase,length:186,spin:.92});
const buoy = (x,y,r) => ({x,y,r});
const links = [
  {
    name:'Palm Cove', par:2, tee:[155,303], cup:[639,135],
    edge:[32,227, 96,163, 352,163, 472,43, 691,43, 768,120, 768,217, 699,286,
      469,286, 355,400, 104,400, 32,328],
    sand:[oval(298,204,67,27), oval(532,242,77,31)]
  },
  {
    name:'Sandy Toes', par:2, tee:[137,145], cup:[665,294],
    edge:[35,106, 118,34, 232,34, 560,117, 765,228, 765,334,
      705,397, 486,397, 106,257, 35,186],
    sand:[oval(292,233,92,62), oval(557,187,72,30)]
  },
  {
    name:'Bank Bend', par:3, tee:[664,312], cup:[146,136],
    edge:[35,109, 106,38, 556,38, 763,245, 763,344, 704,403, 594,403,
      538,347, 538,245, 106,245, 35,174],
    sand:[oval(326,195,81,28)]
  },
  {
    name:'Pinball Pier', par:3, tee:[125,220], cup:[675,220],
    edge:[36,160, 149,160, 271,38, 529,38, 651,160, 764,160,
      764,280, 651,280, 529,402, 271,402, 149,280, 36,280],
    bumpers:[buoy(287,220,38),buoy(400,126,29),buoy(400,314,29),buoy(513,220,38)]
  },
  {
    name:'Rock Pool', par:3, tee:[142,310], cup:[659,302],
    edge:[36,221, 128,108, 294,37, 506,37, 672,108, 764,221, 764,343, 706,401,
      536,401, 477,342, 323,342, 264,401, 94,401, 36,343],
    water:[oval(400,255,144,78)]
  },
  {
    name:'Riptide Return', par:3, tee:[657,112], cup:[637,325],
    edge:[38,154, 154,38, 710,38, 762,90, 762,134, 710,186, 302,186, 268,220,
      302,254, 710,254, 762,306, 762,350, 710,402, 154,402, 38,286],
    slopes:[{x:53,y:145,w:201,h:146,ay:465}]
  },
  {
    name:'Drawbridge', par:3, tee:[125,219], cup:[674,219],
    edge:[36,112, 110,38, 218,38, 296,116, 504,116, 582,38, 690,38, 764,112,
      764,328, 690,402, 582,402, 504,324, 296,324, 218,402, 110,402, 36,328],
    gates:[gate(391,220,70,44)], sand:[oval(191,119,55,40),oval(609,321,55,40)]
  },
  {
    name:'Skip Stone', par:3, tee:[124,295], cup:[655,178],
    edge:[34,277, 154,157, 340,157, 550,95, 609,36, 694,36, 766,108,
      766,248, 692,322, 560,322, 505,267, 370,307, 275,402, 107,402, 34,329],
    ramps:[{x:373,y:234}], water:[oval(454,215,63,100)]
  },
  {
    name:'Island Hop', par:3, tee:[130,313], cup:[673,128],
    edge:[35,232, 180,87, 274,87, 330,143, 330,242, 176,396, 95,396, 35,336],
    islands:[[475,243, 534,184, 534,113, 609,38, 690,38, 766,114, 766,215,
      619,362, 528,362, 475,309]],
    tunnels:[{x:245,y:154,u:556,v:280}]
  },
  {
    name:'Zigzag Bay', par:4, tee:[667,164], cup:[130,271],
    edge:[37,89, 90,36, 414,36, 476,98, 476,190, 570,190, 570,93, 636,36,
      714,36, 767,89, 767,340, 706,401, 379,401, 318,340, 318,210, 221,210,
      221,340, 160,401, 90,401, 37,348]
  },
  {
    name:'The Windmill', par:3, tee:[128,137], cup:[668,302],
    edge:[35,113, 110,38, 207,38, 269,100, 340,38, 460,38, 596,174,
      700,174, 765,239, 765,326, 690,401, 593,401, 531,339, 460,401,
      340,401, 204,265, 100,265, 35,200],
    gates:[sail(400,220,0),sail(400,220,Math.PI/2)],
    bumpers:[buoy(400,220,32)]
  },
  {
    name:'The Atoll', par:3, tee:[400,343], cup:[400,101],
    edge:[33,179, 104,108, 252,43, 548,43, 696,108, 767,179, 767,261,
      696,332, 548,397, 252,397, 104,332, 33,261],
    // The inner rail runs anticlockwise around a garden.
    garden:[213,220, 288,285, 512,285, 587,220, 512,155, 288,155],
    bumpers:[buoy(662,220,31)], sand:[oval(130,220,45,68)]
  },
  {
    name:'Diamond Bank', par:3, tee:[137,307], cup:[663,307],
    edge:[35,254, 265,34, 535,34, 765,254, 765,336, 701,400, 595,400,
      400,205, 205,400, 99,400, 35,336],
    walls:[wall(156,194,247,107),wall(553,107,644,194)],
    sand:[oval(400,145,80,30)]
  },
  {
    name:'Double Jump', par:4, tee:[715,301], cup:[121,140],
    edge:[37,100, 99,38, 441,38, 555,152, 695,152, 763,220,
      763,339, 700,402, 359,402, 245,288, 104,288, 37,221],
    water:[oval(221,158,57,134),oval(574,281,57,134)],
    ramps:[{x:642,y:299,reverse:true},{x:304,y:144,reverse:true}]
  },
  {
    name:'Spiral Shell', par:5, tee:[132,343], cup:[435,219],
    edge:[35,155, 156,34, 625,34, 765,174, 765,266, 625,406, 94,406,
      35,347, 35,281, 85,237, 35,187],
    walls:[wall(35,281,553,281),wall(553,281,593,241),wall(593,241,593,196),
      wall(593,196,553,156),wall(553,156,232,156)]
  },
  {
    name:'Treasure Trail', par:4, tee:[661,310], cup:[400,115],
    edge:[33,199, 90,78, 151,78, 195,122, 195,312, 146,361, 80,361, 33,268],
    islands:[[305,94, 365,34, 435,34, 495,94, 495,269, 445,374, 355,374, 305,269],
      [603,130, 658,75, 717,75, 765,123, 765,312, 684,393, 603,332]],
    tunnels:[{x:677,y:151,u:126,v:153},{x:126,y:290,u:400,v:299}],
    bumpers:[buoy(411,208,27)]
  },
  {
    name:'Tidal Rush', par:4, tee:[681,299], cup:[111,145],
    edge:[32,92, 90,34, 309,34, 377,102, 482,102, 550,34, 707,34, 768,95, 768,342,
      705,405, 437,405, 369,337, 251,337, 183,405, 94,405, 32,343],
    water:[oval(298,141,71,101),oval(517,311,68,89)],
    gates:[gate(400,222,71,75)], slopes:[{x:578,y:39,w:99,h:170,ay:365}]
  },
  {
    name:'The Crown', par:5, tee:[120,165], cup:[400,107],
    edge:[35,77, 119,77, 260,218, 352,38, 448,38, 540,218,
      681,77, 765,77, 765,330, 690,405, 110,405, 35,330],
    walls:[wall(260,218,292,248),wall(292,248,508,248),wall(508,248,540,218)],
    water:[oval(385,329,60,79)], ramps:[{x:304,y:326}],
    gates:[gate(573,326,46,44)], tunnels:[{x:680,y:166,u:400,v:199}]
  }
];

export const holes = links.map((h,index) => {
  const outlines = [h.edge,...(h.islands || [])];
  if (h.garden) outlines.push(h.garden);
  const rails = [];
  for (const loop of outlines) {
    for (let i=0; i<loop.length; i+=2) {
      const j = (i+2) % loop.length;
      rails.push(wall(loop[i], loop[i+1], loop[j], loop[j+1]));
    }
  }
  return {sand:[],water:[],slopes:[],walls:[],gates:[],tunnels:[],ramps:[],bumpers:[],
    ...h, rails, outlines, region:Math.floor(index/6)};
});
export const par = holes.reduce((n,h) => n+h.par, 0);

export function gateAt(g, time) {
  if (g.spin) {
    const theta = time*g.spin+g.phase;
    const dx = Math.cos(theta)*g.length/2, dy = Math.sin(theta)*g.length/2;
    return {...wall(g.x-dx,g.y-dy,g.x+dx,g.y+dy), spin:g.spin};
  }
  const angle = time * 1.55 + g.phase;
  const y = g.y + g.travel * Math.sin(angle);
  return {...wall(g.x, y-g.length/2, g.x, y+g.length/2), vy:1.55*g.travel*Math.cos(angle)};
}

export function inside(b, o) {
  return ((b.x-o.x)/o.rx)**2 + ((b.y-o.y)/o.ry)**2 < 1;
}

export function nearest(b, w) {
  const dx = w.u-w.x, dy = w.v-w.y;
  const f = Math.max(0, Math.min(1, ((b.x-w.x)*dx+(b.y-w.y)*dy)/(dx*dx+dy*dy)));
  return [b.x-w.x-dx*f, b.y-w.y-dy*f];
}

// Resolve a circle against the whole segment, including its rounded ends.
// Reflect only the inward normal velocity in the rail's frame.
function bounce(b, w, limit) {
  if (b.x < Math.min(w.x,w.u)-limit || b.x > Math.max(w.x,w.u)+limit ||
      b.y < Math.min(w.y,w.v)-limit || b.y > Math.max(w.y,w.v)+limit) return;
  const [dx,dy] = nearest(b,w);
  // Tangential velocity varies along a windmill sail. Sample it at the
  // point of contact, relative to the pivot halfway along the segment.
  const vx = w.spin ? -w.spin*(b.y-dy-(w.y+w.v)/2) : 0;
  const vy = w.spin ? w.spin*(b.x-dx-(w.x+w.u)/2) : w.vy || 0;
  rebound(b,dx,dy,limit,vx,vy,.76);
}

function rebound(b,dx,dy,limit,vx,vy,elasticity) {
  const d = Math.hypot(dx,dy);
  if (!d || d >= limit) return;
  const nx = dx/d, ny = dy/d;
  b.x += nx*(limit-d);
  b.y += ny*(limit-d);
  const inward = -((b.vx-vx)*nx + (b.vy-vy)*ny);
  if (inward <= 0) return;
  b.vx += (1+elasticity) * nx * inward;
  b.vy += (1+elasticity) * ny * inward;
  b.hit = Math.max(b.hit, inward);
  return inward;
}

export function launch(lie, angle, power) {
  const speed = maxSpeed * power;
  return {x:lie.x,y:lie.y,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),
    flight:0, elapsed:0, result:null};
}

export function tick(h,b,time) {
  b.elapsed += step;
  b.hit = 0;
  b.effect = '';
  const speed = Math.hypot(b.vx,b.vy);
  if (b.flight > 0) {
    b.flight = Math.max(0,b.flight-speed*step);
  } else {
    // Sand resists fast drives more strongly. A firm recovery putt can
    // still escape from the middle of even the widest bunker.
    const drag = h.sand.some(s=>inside(b,s)) ? grass*5 + speed*2 : grass;
    const scale = speed ? Math.max(0,1-drag*step/speed) : 0;
    b.vx *= scale;
    b.vy *= scale;
    for (const s of h.slopes) {
      if (b.x>s.x && b.x<s.x+s.w && b.y>s.y && b.y<s.y+s.h) b.vy += s.ay*step;
    }
  }

  const previous = b.x;
  b.x += b.vx * step;
  b.y += b.vy * step;
  for (const w of h.rails) bounce(b,w,radius);
  for (const w of h.walls) bounce(b,w,radius+9);
  for (const g of h.gates) bounce(b,gateAt(g,time),radius+10);
  for (const o of h.bumpers) {
    if (rebound(b,b.x-o.x,b.y-o.y,radius+o.r,0,0,.97)>40) b.effect='buoy';
  }
  if (b.hit) b.flight = 0;

  for (const r of h.ramps) {
    const sign = r.reverse ? -1 : 1;
    if ((previous-r.x)*sign<=0 && (b.x-r.x)*sign>0 && Math.abs(b.y-r.y)<=44 && b.vx*sign>120) {
      b.flight = 168;
      b.effect = 'jump';
    }
  }
  if (b.flight) return;
  for (const t of h.tunnels) {
    if (Math.hypot(b.x-t.x,b.y-t.y) < 30) {
      b.x = t.u;
      b.y = t.v;
      b.effect = 'tunnel';
    }
  }
  if (h.water.some(o=>inside(b,o))) {
    b.result = 'water';
    return;
  }

  // A soft putt falling across the lip drops in. A fast ball needs to
  // pass closer to the centre; a hard drive rolls right over the cup.
  const distance = Math.hypot(b.x-h.cup[0],b.y-h.cup[1]);
  const rolling = Math.hypot(b.vx,b.vy);
  if (distance < 18 && rolling < 350 - 9*distance) {
    [b.x,b.y] = h.cup;
    b.result = 'cup';
  } else if (rolling < 3 || b.elapsed >= 6) {
    b.result = 'rest';
  }
}

// A short sight line, independent of power. Stop at obstacles as they
// appear now, leaving the player to judge banks and time moving gaps.
export function guideDots(h,lie,angle,time) {
  const dx=Math.cos(angle), dy=Math.sin(angle);
  const barriers=[...h.rails,...h.walls,...h.gates.map(g=>gateAt(g,time))];
  const dots=[];
  // Spacing is smaller than a rail's width. Check the gap inside the
  // aiming ring too, in case the ball is right up against the rail.
  for (let d=7;d<=105;d+=14) {
    const p={x:lie.x+dx*d,y:lie.y+dy*d};
    if (barriers.some(w=>Math.hypot(...nearest(p,w))<=9) ||
        h.bumpers.some(o=>Math.hypot(p.x-o.x,p.y-o.y)<=o.r)) break;
    if (d>=35) dots.push(p);
  }
  return dots;
}
