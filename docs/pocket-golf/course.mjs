// The course is always 800 × 440, with the tee towards the left. Only the
// camera turns for portrait play. All distances, including drag predictions,
// are simulated in these units and seconds.
export const radius = 10, step = 1 / 180, maxSpeed = 780;
const grass = 255;
const oval = (x, y, rx, ry) => ({x, y, rx, ry});
const wall = (x, y, u, v) => ({x, y, u, v});
const gate = (x, y, travel, length, phase = 0) => ({x, y, travel, length, phase});
const lane = [32,110, 92,50, 708,50, 768,110, 768,330, 708,390, 92,390, 32,330];
const links = [
  {
    name:'Palm Cove', par:2, tee:[155,303], cup:[639,135],
    edge:[32,227, 96,163, 352,163, 472,43, 691,43, 768,120, 768,217, 699,286,
      469,286, 355,400, 104,400, 32,328],
    sand:[oval(298,204,67,27), oval(532,242,77,31)]
  },
  {
    name:'Sandy Toes', par:2, tee:[137,145], cup:[665,294],
    edge:[32,108, 106,34, 301,34, 401,134, 691,134, 768,211, 768,341, 701,408,
      474,408, 378,312, 96,312, 32,248],
    sand:[oval(292,233,92,62), oval(557,187,72,30)]
  },
  {
    name:'The Bend', par:3, tee:[138,308], cup:[675,134],
    edge:[42,136, 141,37, 705,37, 766,98, 766,172, 697,241, 292,241, 292,356,
      241,407, 96,407, 42,353],
    sand:[oval(369,86,85,30)]
  },
  {
    name:'Driftwood', par:3, tee:[116,220], cup:[686,220], edge:lane,
    walls:[wall(400,145,400,295)], sand:[oval(266,333,61,31),oval(537,112,56,34)]
  },
  {
    name:'Rock Pool', par:3, tee:[142,310], cup:[659,302],
    edge:[36,123, 126,33, 674,33, 764,123, 764,350, 706,408, 530,408, 464,342,
      333,342, 267,408, 94,408, 36,350],
    water:[oval(400,255,144,78)]
  },
  {
    name:'Trade Winds', par:3, tee:[131,154], cup:[666,146],
    edge:[35,106, 106,35, 268,35, 330,97, 470,97, 532,35, 693,35, 764,106,
      764,250, 629,385, 169,385, 35,251],
    slopes:[{x:310,y:102,w:180,h:278,ay:310}], sand:[oval(580,313,82,44)]
  },
  {
    name:'Drawbridge', par:3, tee:[125,219], cup:[674,219], edge:lane,
    gates:[gate(391,220,100,111)], sand:[oval(248,133,74,45),oval(558,307,74,45)]
  },
  {
    name:'Skip Stone', par:3, tee:[124,295], cup:[655,178],
    edge:[34,189, 112,111, 316,111, 389,38, 680,38, 766,124, 766,253, 688,331,
      440,331, 366,405, 108,405, 34,331],
    ramps:[{x:373,y:234}], water:[oval(454,215,63,100)]
  },
  {
    name:'Secret Passage', par:3, tee:[130,313], cup:[669,130],
    edge:[34,115, 113,36, 694,36, 765,107, 765,335, 698,402, 102,402, 34,334],
    walls:[wall(403,36,403,307)], tunnels:[{x:245,y:140,u:522,v:228}],
    sand:[oval(438,361,84,26)]
  },
  {
    name:'Zigzag Bay', par:4, tee:[130,271], cup:[664,167],
    edge:[37,89, 90,36, 414,36, 476,98, 476,202, 570,202, 570,93, 636,36,
      714,36, 767,89, 767,340, 706,401, 379,401, 318,340, 318,189, 221,189,
      221,340, 160,401, 90,401, 37,348]
  },
  {
    name:'Twin Lagoons', par:3, tee:[118,219], cup:[681,218], edge:lane,
    water:[oval(278,157,83,102),oval(522,283,83,102)],
    sand:[oval(360,343,60,27),oval(440,97,60,27)]
  },
  {
    name:'Cross Current', par:3, tee:[129,305], cup:[673,287],
    edge:[37,136, 135,38, 665,38, 763,136, 763,347, 709,401, 94,401, 37,344],
    slopes:[{x:243,y:42,w:125,h:355,ay:-365},{x:432,y:42,w:125,h:355,ay:300}],
    walls:[wall(400,401,400,204)], water:[oval(405,103,32,56)]
  },
  {
    name:'Cut the Corner', par:4, tee:[118,314], cup:[688,316],
    edge:[34,193, 191,36, 614,36, 766,188, 766,341, 705,402, 577,402, 517,342,
      517,214, 275,214, 275,342, 215,402, 95,402, 34,341],
    gates:[gate(396,125,46,65)], sand:[oval(174,227,71,34)]
  },
  {
    name:'Volcano Run', par:4, tee:[129,138], cup:[670,274],
    edge:[36,99, 100,35, 299,35, 375,111, 665,111, 765,211, 765,344, 704,405,
      316,405, 241,330, 101,330, 36,265],
    water:[oval(440,258,65,144)], ramps:[{x:356,y:278}],
    walls:[wall(215,35,215,164)], sand:[oval(616,175,71,34)]
  },
  {
    name:'Switchback', par:4, tee:[117,220], cup:[682,220], edge:lane,
    walls:[wall(282,50,282,244),wall(518,390,518,196)],
    water:[oval(421,253,40,53)]
  },
  {
    name:'Island Express', par:4, tee:[138,312], cup:[670,319],
    edge:[36,99, 100,35, 698,35, 764,101, 764,340, 701,403, 100,403, 36,339],
    walls:[wall(36,209,213,209),wall(331,35,331,299),wall(486,403,486,136)],
    tunnels:[{x:148,y:116,u:586,v:106}], gates:[gate(621,222,92,58,Math.PI*2/3)],
    sand:[oval(380,350,65,30)]
  },
  {
    name:'Tidal Rush', par:4, tee:[111,145], cup:[680,301],
    edge:[32,92, 90,34, 309,34, 377,102, 482,102, 550,34, 707,34, 768,95, 768,342,
      705,405, 437,405, 369,337, 251,337, 183,405, 94,405, 32,343],
    water:[oval(298,141,71,101),oval(517,311,68,89)],
    gates:[gate(400,222,71,75)], slopes:[{x:578,y:39,w:99,h:170,ay:365}]
  },
  {
    name:'Sunset Summit', par:5, tee:[123,308], cup:[686,137],
    edge:[37,103, 105,35, 702,35, 765,98, 765,341, 701,405, 101,405, 37,341],
    walls:[wall(226,405,226,199),wall(567,35,567,236)],
    water:[oval(393,215,62,175)], ramps:[{x:312,y:148}],
    gates:[gate(649,249,78,65)], sand:[oval(487,344,54,35)]
  }
];

export const holes = links.map(h => {
  const rails = [];
  for (let i=0; i<h.edge.length; i+=2) {
    const j = (i+2) % h.edge.length;
    rails.push(wall(h.edge[i], h.edge[i+1], h.edge[j], h.edge[j+1]));
  }
  return {sand:[], water:[], slopes:[], walls:[], gates:[], tunnels:[], ramps:[], ...h, rails};
});
export const par = holes.reduce((n,h) => n+h.par, 0);

export function gateAt(g, time) {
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
  const d = Math.hypot(dx,dy);
  if (!d || d >= limit) return;
  const nx = dx/d, ny = dy/d;
  b.x += nx*(limit-d);
  b.y += ny*(limit-d);
  const inward = -(b.vx*nx + (b.vy-(w.vy||0))*ny);
  if (inward <= 0) return;
  b.vx += 1.76 * nx * inward;
  b.vy += 1.76 * ny * inward;
  b.hit = Math.max(b.hit, inward);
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
  if (b.hit) b.flight = 0;

  for (const r of h.ramps) {
    if (previous<=r.x && b.x>r.x && Math.abs(b.y-r.y) <= 44 && b.vx>120) {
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

// Use the same fixed steps for aiming and live shots, including the moving
// gates. Break the path across a tunnel instead of drawing through a wall.
export function predict(h,lie,angle,power,time) {
  const ball = launch(lie,angle,power);
  const path = [[lie.x,lie.y]];
  for (let i=0; !ball.result; i++) {
    time += step;
    tick(h,ball,time);
    if (i%5===0 || ball.hit || ball.effect || ball.result)
      path.push([ball.x,ball.y,ball.effect==='tunnel']);
  }
  return {path,ball};
}
