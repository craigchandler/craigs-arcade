import { biomes, sealQuests, dangerBands, upgrades, campLoot, gemGrade, gemSectors, loot } from './data.mjs';

import { skyFor, guardians } from './atlas.mjs';

export const BACKTRACK = 9, FLOOD = 10, SKY_GATE = 11;
const radius = 14, spacing = 16, side = 2*radius+1;
const centre = radius*spacing + 22;
export const W = 2*centre + 1, H = W;
export const camp = { x:centre, y:centre };
export const [WOOD, GRASS, PATH, RIVER, BRIDGE, DANGER, VINES, GAP, SECRET] =
  [0, 1, 2, 3, 4, 5, 6, 7, 8];
const gateTiles = { vines: VINES, gap: GAP };
export const gates = Object.fromEntries(Object.entries(upgrades)
  .filter(([, def]) => def.gate)
  .map(([id, def]) => [gateTiles[def.gate], id]));
const zoneGate = z => gateTiles[upgrades[biomes[z].equipment].gate];
export const index = (x, y) => Math.round(y) * W + Math.round(x);
export const region = (world,x,y) => x<0 || x>=W ? 0 : world.zones[index(x,y)] ?? 0;
export const dangerTier = point => {
  const metres = distance(point,camp);
  return dangerBands.findLastIndex(b => metres >= b.from);
};
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// The four trails run down the middle of each quadrant. The diagonals
// belong to the next quadrant clockwise. Distance uses the pickup position.
export function gemSector(point) {
  const metres = distance(point,camp);
  const ring = campLoot.bands.findIndex(b => metres < b.until);
  if (ring < 0) return -1;
  const bearing = Math.atan2(point.x-camp.x,camp.y-point.y);
  const quadrant = (Math.round(bearing/(Math.PI/2)) + 4)%4;
  return ring*4 + quadrant;
}

export function randomSource(seed) {
  let n = seed >>> 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let z = Math.imul(n ^ (n >>> 15), n | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
}

export function open(tile, levels) {
  return tile === GRASS || tile === PATH || tile === BRIDGE || tile === DANGER ||
    tile === SECRET || (tile === BACKTRACK && !!levels.returnGate) ||
    (tile === SKY_GATE && !!levels.summit) || !!levels[gates[tile]];
}

export function clear(r, x, y, radius) {
  for (const dx of [-radius, radius]) for (const dy of [-radius, radius]) {
    if (!open(r.ground[index(x + dx, y + dy)], r.levels)) return false;
  }
  return true;
}

// Jittered seeds grow irregular patches across the square. Shuffle a fresh
// deck for the four exits, the inner sites and the outer sites so a climate
// can turn up anywhere and every world contains the full set.
function climates(seed) {
  const random = randomSource(seed ^ 0xf34a1b);
  let deck = [];
  function draw() {
    if (!deck.length) deck = biomes.map((_,i)=>i);
    return deck.splice(Math.floor(random()*deck.length),1)[0];
  }
  const sites = [[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>({
    x:camp.x+x*spacing, y:camp.y+y*spacing, zone:draw()
  }));
  const jitter = () => (random()-0.5)*spacing*1.4;
  for (let ring=1;ring<=Math.round(radius/3);ring++) {
    deck = [];
    for (let j=-ring;j<=ring;j++) for (let i=-ring;i<=ring;i++) {
      if (Math.max(Math.abs(i),Math.abs(j))!==ring) continue;
      sites.push({x:camp.x+3*i*spacing+jitter(), y:camp.y+3*j*spacing+jitter(), zone:draw()});
    }
  }
  const zones = new Uint8Array(W*H);
  const nearest = new Float32Array(W*H).fill(Infinity);
  const offsets = Array.from({length:W},(_,i)=>2*Math.sin(i*0.23+seed)+Math.cos(i*0.67));
  for (const site of sites) {
    // Bound the search to the neighbourhood of each site.
    for (let y=Math.max(0,Math.floor(site.y)-76);y<=Math.min(H-1,site.y+76);y++) {
      const dx=site.x+offsets[y], dy=site.y-y;
      for (let x=Math.max(0,Math.floor(site.x)-76);x<=Math.min(W-1,site.x+76);x++) {
        const k=y*W+x, d=(dx-x)**2+(dy+offsets[x])**2;
        if (d<nearest[k]) {
          nearest[k]=d;
          zones[k]=site.zone;
        }
      }
    }
  }
  // Leave the immediate camp clearing green. Discovery starts on departure.
  for (let y=-7;y<=7;y++) for (let x=-7;x<=7;x++)
    if (x*x+y*y<=49) zones[index(camp.x+x,camp.y+y)]=0;
  return zones;
}

// Project each seed's original seal distance onto nearby clearings. The
// inner five by five tiles of a guardian clearing are always walkable.
function sealSites(rooms,origin,quest) {
  const options=[];
  function add(room,x,y) {
    const detour=Math.max(0,room.steps-quest.steps);
    const change=Math.abs(room.steps-origin.steps)+distance(room,{x,y});
    options.push({x,y,room,detour,change});
  }
  for (const room of rooms) {
    if (Math.abs(room.metres-origin.metres)>2) continue;
    const scale=origin.metres/room.metres;
    add(room,camp.x+(room.x-camp.x)*scale,camp.y+(room.y-camp.y)*scale);
  }

  // Every quarter turn lands within two tiles of a clearing centre, even
  // with grid jitter. Together the rotations guarantee a separated trio.
  let dx=origin.x-camp.x, dy=origin.y-camp.y;
  for (let turn=0;turn<4;turn++) {
    const col=radius+Math.round(dx/spacing), row=radius+Math.round(dy/spacing);
    add(rooms[row*side+col],camp.x+dx,camp.y+dy);
    [dx,dy]=[-dy,dx];
  }
  return options;
}

function spreadSeals(rooms,anchors) {
  // A non-positive dot product means at least 90° between camp bearings.
  const apart = (a,b) => (a.x-camp.x)*(b.x-camp.x)+(a.y-camp.y)*(b.y-camp.y)<=0;
  const [leaves,tides,suns]=anchors.map((room,i)=>sealSites(rooms,room,sealQuests[i]));
  // Try the original Leaf site first. Only move it if this avoids a detour
  // beyond a quest's trail budget. Score whole trios to avoid dead ends.
  leaves.sort((a,b)=>a.change-b.change);
  let best, detour=Infinity, change=Infinity;
  for (const a of leaves) {
    for (const b of tides) {
      if (!apart(a,b)) continue;
      for (const c of suns) {
        if (!apart(a,c) || !apart(b,c)) continue;
        const extra=a.detour+b.detour+c.detour;
        const delta=a.change+b.change+c.change;
        if (extra<detour || (extra===detour && delta<change)) {
          best=[a,b,c];
          detour=extra;
          change=delta;
        }
      }
    }
    if (detour===0) break;
  }
  return best;
}

export function generate(seed, tutorial = true, unlocked = false, harvest = []) {
  const weather = skyFor(seed), rollEvent = randomSource(seed ^ 0x913df2);
  const bosses = [], shortcuts = [], flooded = [];
  const blocked = [];
  const random = randomSource(seed);
  const pick = list => list[Math.floor(random() * list.length)];
  const between = (a, b) => a + Math.floor(random() * (b - a + 1));
  const zones = climates(seed);
  const styles = biomes.map(() => pick(['loops','winding','vertical','horizontal']));
  const ground = new Uint8Array(W * H);
  const edgeFeatures = [], items = [], enemies = [], rooms = [], links = [], vaults = [];
  const place = (kind, x, y) => items.push({ kind, x, y });
  const paint = (x, y, radius, tile) => {
    for (let j = Math.ceil(y - radius); j <= y + radius; j++)
      for (let i = Math.ceil(x - radius); i <= x + radius; i++)
        if ((x - i) ** 2 + (y - j) ** 2 <= radius ** 2) {
          const k = index(i, j);
          if (tile !== GRASS || ground[k] !== PATH) ground[k] = tile;
        }
  };

  // Kruskal's tree guarantees a route to every clearing without equipment.
  // Extra links create loops. Locked passages are always optional.
  const centreId = radius * side + radius;
  const exits = [centreId+side,centreId-1,centreId+1,centreId-side];
  const paths = [];
  for (let r = 0; r < side; r++) {
    for (let col = 0; col < side; col++) {
      const id = rooms.length, near = exits.includes(id) || id===centreId;
      const x = camp.x + spacing * (col - radius) + (near ? 0 : between(-1, 1));
      const y = camp.y + spacing * (r - radius) + (near ? 0 : between(-1, 1));
      const room = { x, y, id, r, col, zone:zones[index(x,y)], metres:distance({x,y},camp) };
      room.tier = dangerTier(room);
      rooms.push(room);
      paths.push([]);
      paint(x, y, 4.3 + random() * 1.1, GRASS);
      for (let k = 0; k < 5; k++) paint(x + between(-3, 3), y + between(-3, 3), 2.2, GRASS);
      const link = (a,dir) => links.push({a,b:room,roll:random()*(styles[room.zone]===dir ? 0.68 : 1)});
      if (r) link(rooms[id-side],'vertical');
      if (col) link(rooms[id-1],'horizontal');
    }
  }
  const parent = rooms.map(r => r.id);
  const root = i => parent[i] === i ? i : root(parent[i]);
  for (const edge of links) if (edge.a.id === centreId || edge.b.id === centreId) edge.roll = -1;
  for (const { a, b, roll } of links.sort((l, r) => l.roll - r.roll)) {
    const extra = root(a.id) === root(b.id);
    const style = styles[b.zone];
    if (extra && random() < (style === 'loops' ? 0.32 : 0.58)) {
      blocked.push({a,b});
      continue;
    }
    parent[root(a.id)] = root(b.id);
    const vertical = a.col === b.col;
    const bend = roll < 0 ? 0 : style === 'winding' ? pick([-4,-3,3,4]) : between(-3, 3);
    const width = 1.7 + random() * 0.8;
    const lock = extra && random() < 0.35 ? zoneGate(b.zone) : 0;
    const water = weather === 'flood' && extra && !lock && rollEvent()<0.55;
    if (!lock && !water) {
      paths[a.id].push(b.id);
      paths[b.id].push(a.id);
    }
    const hazard = roll > 0 && !lock && random() < 0.43 + Math.min(a.tier,b.tier)*0.06;
    for (let step = 0; step <= 32; step++) {
      const t = step / 32, d = Math.sin(t * Math.PI) * bend;
      const x = a.x + (b.x - a.x) * t + (vertical ? d : 0);
      const y = a.y + (b.y - a.y) * t + (vertical ? 0 : d);
      paint(x, y, width, GRASS);
      paint(x, y, 0.94, PATH);
      if (step === 16) {
        if (water) edgeFeatures.push({x,y,vertical,tile:FLOOD});
        if (hazard) {
          const offset = pick([-1, 1]);
          // Offset patches leave a dry shoulder for careful walkers.
          edgeFeatures.push({ x: x + (vertical ? offset : 0), y: y + (vertical ? 0 : offset), tile: DANGER });
        }
        if (lock) edgeFeatures.push({ x, y, vertical, tile: lock });
        if (!lock && !hazard && roll > 0 && random() < 0.38) place(pick(dangerBands[dangerTier({x,y})].gems), x, y);
      }
    }
  }
  // Apply bridge closures last, so a hazard cannot paint over water.
  edgeFeatures.sort((a,b)=>a.tile-b.tile);
  for (const {x, y, vertical, tile} of edgeFeatures) {
    if (tile === DANGER) paint(x, y, 1.52, tile);
    else for (let k = -3; k <= 3; k++) {
      const i = index(x + (vertical ? k : 0), y + (vertical ? 0 : k));
      if (ground[i]) {
        ground[i] = tile;
        if (tile===FLOOD) flooded.push(i);
      }
    }
  }

  // Only carve return gates on missing links, never across the spanning tree.
  for (const {a,b} of blocked) {
    if (Math.min(a.metres,b.metres)<24 || rollEvent()>0.64) continue;
    const vertical=a.col===b.col;
    const x=Math.round((a.x+b.x)/2), y=Math.round((a.y+b.y)/2);
    const cells=[-1,0,1].map(k=>index(x+(vertical?k:0),y+(vertical?0:k)));
    if (cells.some(i=>ground[i]!==WOOD)) continue;
    for (let i=1;i<16;i++) {
      const px=Math.round(a.x+(b.x-a.x)*i/16), py=Math.round(a.y+(b.y-a.y)*i/16);
      for (const d of [-1,0,1]) {
        const pos=index(px+(vertical?d:0),py+(vertical?0:d));
        if (!ground[pos]) ground[pos]=d ? GRASS : PATH;
      }
    }
    for (const i of cells) ground[i]=BACKTRACK;
    shortcuts.push({x,y});
  }

  // Count open trail segments to keep mandatory detours in check.
  // Shortcuts and equipment gates never count towards this budget.
  const queue = [centreId];
  rooms[centreId].steps = 0;
  for (const id of queue) for (const n of paths[id]) {
    if (rooms[n].steps !== undefined) continue;
    rooms[n].steps = rooms[id].steps+1;
    queue.push(n);
  }
  function reachable(candidates,extra) {
    const best = Math.min(...candidates.map(r=>r.steps));
    return pick(candidates.filter(r=>r.steps<=best+extra));
  }
  // Reproduce the original three distance rolls before assigning bearings.
  // The shorter route variant used nearby rooms to roll the next distance.
  const short = randomSource(seed ^ 0x923452)() < 0.5;
  const anchors = [];
  for (const q of sealQuests) {
    const band = rooms.filter(r=>r.metres>=q.min && r.metres<q.max);
    const direct = band.filter(r=>r.steps<=q.steps);
    let options = direct.length ? direct : band;
    const last = anchors.at(-1);
    if (!last && !short) {
      const winding = options.filter(r=>r.steps>=6);
      if (winding.length) options=winding;
    }
    if (short && last) {
      const nearest = Math.min(...options.map(r=>distance(r,last)));
      options = options.filter(r=>distance(r,last)<=nearest+spacing);
    }
    anchors.push(pick(options));
  }
  const sites = spreadSeals(rooms,anchors);
  for (const [i,{room,x,y}] of sites.entries()) {
    const q=sealQuests[i];
    room.seal=q.seal;
    place(q.seal,x,y);
    // Guard from the inside of the clearing, away from solid cover.
    bosses.push(makeBoss(q.guardian,x,y+(y<room.y ? 1 : -1)));
  }
  const firstStone = exits[(seed+1) % exits.length];
  const stones = [rooms[firstStone]];
  for (let tier=1;tier<dangerBands.length;tier++) {
    for (let n=0;n<(tier<3?2:3);n++) {
      const sites = rooms.filter(r=>r.tier===tier && !r.seal && stones.every(s=>distance(r,s)>29));
      if (sites.length) stones.push(pick(sites));
    }
  }
  for (const stone of stones) {
    stone.stone = true;
    place('shrine',stone.x,stone.y);
  }

  // Edge chambers extend outwards on any of the four sides. Each has
  // exactly one entrance, protected from the other trails by solid woods.
  const edge = rooms.filter(r=>[0,side-1].includes(r.r) || [0,side-1].includes(r.col));
  function chamber(host,tile,length,size) {
    const dx = host.col===0 ? -1 : host.col===side-1 ? 1 : 0;
    const dy = dx ? 0 : Math.sign(host.r-radius);
    const x=host.x+dx*length, y=host.y+dy*length;
    for (let i=4;i<length;i++) paint(host.x+dx*i,host.y+dy*i,1.25,GRASS);
    paint(x,y,size,GRASS);
    for (let k=-1;k<=1;k++) ground[index(host.x+dx*7+dy*k,host.y+dy*7+dx*k)]=tile;
    return {x,y,dx,dy,tile,depth:length,gate:length-7};
  }
  const peak = reachable(edge.filter(r=>!r.seal && !r.stone && r.metres<250),2);
  const summit = chamber(peak,SKY_GATE,14,5.1);
  if (unlocked) bosses.push(makeBoss('oracle',summit.x,summit.y));
  const hosts = edge.filter(r=>r!==peak && !r.seal && !r.stone);
  // Retain early equipment goals in pockets on unused links. A one-tile
  // rim of solid wood keeps each pocket separate from neighbouring trails.
  function pocket(tile,goal) {
    const options=[];
    for (const {a,b} of blocked) {
      const dx=a.col===b.col?0:1, dy=1-dx;
      const x=a.x+8*dx, y=a.y+8*dy, metres=distance({x,y},camp);
      if (metres<56 || metres>goal+65 || a.seal) continue;
      const cells=[];
      for (let j=-2;j<=2;j++) for (let i=-2;i<=2;i++) cells.push(index(x+i,y+j));
      if (cells.some(k=>ground[k]!==WOOD)) continue;
      options.push({x,y,dx,dy,tile,depth:8,gate:2,offset:Math.abs(metres-goal)});
    }
    const best=options.sort((a,b)=>a.offset-b.offset)[0];
    if (!best) return;
    const {x,y,dx,dy}=best;
    paint(x,y,1.5,GRASS);
    ground[index(x-2*dx,y-2*dy)]=tile;
    ground[index(x-3*dx,y-3*dy)]=GRASS;
    return best;
  }
  const vaultsAt = [[SECRET,66],[VINES,90],[GAP,137],[SECRET],[VINES],[GAP]];
  for (const [tile,goal] of vaultsAt) {
    const host=hosts.splice(between(0,hosts.length-1),1)[0];
    const kind=tile===SECRET ? 'crown' : upgrades[gates[tile]].treasure;
    const site=(goal && pocket(tile,goal)) || chamber(host,tile,12,3.25);
    const vault={...site,kind};
    vaults.push(vault);
    place(kind,vault.x,vault.y);
  }
  // Shapes use a common local coordinate system. Keep the outer ring
  // walkable, even around barriers, so no mandatory entrance can be sealed.
  const firstGem = new Map();
  const residents = new Map();
  function spawn(room,kind,home,vertical) {
    const enemy={kind,...home,home,vertical,tier:dangerTier(home),state:'idle',time:0,dir:1,angle:0};
    enemies.push(enemy);
    residents.set(enemy,room);
  }
  const opening = new Set();
  for (const room of rooms) {
    if (room.id === centreId) continue;
    const { x, y, zone, id, seal, stone } = room, biome = biomes[zone];
    const near = exits.includes(id), band = dangerBands[room.tier];
    // Keep a clearing and its resident species together at climate borders.
    for (let j=-4;j<=4;j++) for (let i=-4;i<=4;i++) zones[index(x+i,y+j)]=zone;
    const vertical = random() < 0.5;
    const point = (u,v) => vertical ? { x:x+v, y:y+u } : { x:x+u, y:y+v };
    const set = (u,v,tile) => {
      const pos = point(u,v);
      ground[index(pos.x,pos.y)] = tile;
    };
    const cache = !near && !stone && !seal && random() < band.pair;
    room.cache = cache;
    const layout = room.layout = (near && stone) ? 'meadow' : pick(biome.layouts);
    // The ford has two narrow crossings. Barricades give cover. In a
    // gauntlet, alternating patches reward cutting diagonally between them.
    paint(x,y,4.6,GRASS);
    for (const sign of [-1,1]) {
      if (layout === 'ford') {
        for (let i=-3; i<=3; i++) set(sign*2,i,i === sign || i === -2*sign ? BRIDGE : RIVER);
      } else if (layout === 'barricades') {
        for (let i=-2; i<=1; i++) set(sign*2,i*sign,WOOD);
      } else if (layout === 'pillars') {
        set(2*sign,2,WOOD);
        set(2*sign,-2,WOOD);
        set(2*sign,0,DANGER);
      } else if (layout === 'gauntlet') {
        for (let i=-3; i<=1; i++) set(sign*2,i*sign,DANGER);
      } else if (layout === 'island') {
        for (let i=-2; i<=2; i++) {
          set(sign*2,i,DANGER);
          if (i) set(i,sign*2,DANGER);
        }
      }
    }
    // Loot sits in different pockets of the clearing, off solid cover.
    const pockets = [[0,-2],[0,2],[-3,-1],[3,1],[-1,3],[1,-3],[-3,1],[3,-1]];
    if (seal) {
      const pickup=sites.find(site=>site.room===room);
      const overlap=pockets.findIndex(pair=>distance(point(...pair),pickup)<0.85);
      if (overlap>=0) pockets.splice(overlap,1);
    }
    const scatter = kind => {
      const pos = point(...pockets.splice(between(0,pockets.length-1),1)[0]);
      place(kind,pos.x,pos.y);
      if (!firstGem.has(room)) firstGem.set(room,items.at(-1));
    };
    scatter(pick(band.gems));
    if (cache || random() < 0.46) scatter(pick(band.gems));
    if (cache) scatter(band.gems.at(-1));
    if (random() < (near ? 0.1 : 0.16) || (!near && (stone || (seal && room.tier>=3)))) scatter('fruit');
    if (stone || (!near && !cache && !seal && random() < 0.09)) continue;
    const pool = [biome.native,biome.native,...biome.monsters];
    const kind = near ? pick(pool.filter(k=>!opening.has(k))) : seal ? biome.native : pick(pool);
    if (near) opening.add(kind);
    if (cache) {
      spawn(room,kind,point(-1,-1),vertical);
      spawn(room,pick(pool.filter(k=>k!==kind)),point(1,1),vertical);
    } else if (seal) {
      const escort=point(1,1);
      const crowded=bosses.some(b=>distance(b,escort)<1) || sites.some(s=>distance(s,escort)<1);
      spawn(room,kind,crowded ? point(-1,-1) : escort,vertical);
      for (let dx=-2;dx<=2;dx++) for (let dy=-2;dy<=2;dy++)
        ground[index(x+dx,y+dy)]=GRASS;
    } else spawn(room,kind,point(0,0),vertical);
  }

  // Keep event rolls isolated from the terrain random stream.
  // Enrich an existing pocket. Event loot shouldn't fill a fresh pack for free.
  function enrich(kind,room,m) {
    const item=firstGem.get(room);
    if (item) Object.assign(item,{kind,x:m.x,y:m.y});
    firstGem.delete(room);
  }
  for (const q of sealQuests) {
    const candidates=rooms.filter(r=>r.metres>=q.cacheMin && r.metres<q.max && !r.stone && !r.seal);
    const special=candidates.filter(r=>r.cache);
    const shrine=reachable(special.length?special:candidates,2);
    place(q.relic,shrine.x,shrine.y);
  }
  const guards=enemies.filter(m=>m.tier>0 && !residents.get(m).seal);
  for (const [i,m] of guards.entries()) {
    const roll=rollEvent();
    if (weather==='migration' && i%5===2) {
      const leader=guards[i-1];
      if (distance(m,leader)>8 && !residents.get(leader).cache) {
        enrich('gold',residents.get(m),m);
        m.kind=biomes[zones[index(leader.x,leader.y)]].native;
        m.x=leader.x+1;
        m.y=leader.y;
        if (!open(ground[index(m.x,m.y)],{})) m.x=leader.x;
        m.home={x:m.x,y:m.y};
        m.tier=dangerTier(m);
        leader.kind=biomes[zones[index(leader.x,leader.y)]].monsters[0];
      }
    }
    m.elite = roll < dangerBands[m.tier].elite + (weather==='moon'?0.26:0);
    if (weather==='gold' && i%4===0) {
      m.elite=true;
      enrich('gold',residents.get(m),m);
    }
  }
  if (weather==='fog') for (const r of rooms.filter(r=>r.stone)) enrich('light',r,{x:r.x+1,y:r.y});

  // Keep the original placement rolls and terrain stream intact. Apply the
  // same distance curve to trail finds, ordinary clearings and guarded caches.
  const rollGem = randomSource(seed ^ 0x518ca7);
  for (const item of items) {
    const {value,relic,mineral} = loot[item.kind];
    if (!value || relic) continue;
    const metres = distance(item,camp);
    if (mineral && metres >= campLoot.eventDistance) continue;
    const sector = gemSector(item);
    if (sector < 0) continue;
    const band = campLoot.bands[gemSectors[sector].ring];
    const roll = rollGem();
    item.kind = roll < band.amber ? 'amber' : roll < band.amber + band.ore ? 'ore' : 'jade';
    item.sector = sector;
    const grade = gemGrade(harvest[sector]);
    if (grade.rate < 1) item.worth = Math.max(1,Math.round(loot[item.kind].value*grade.rate));
  }

  // A recognisable landmark on every seed. Four safe exits, one over water.
  const { x, y } = camp;
  paint(x, y, 5.35, GRASS);
  paint(x - 3, y - 1, 3.35, GRASS);
  for (let i = -10; i <= 10; i++) {
    paint(x + i, y + Math.sin(i * 0.53) * 0.85, 2.35, GRASS);
    paint(x + i, y + Math.sin(i * 0.53) * 0.85, 1.22, PATH);
    paint(x + Math.sin(i * 0.48) * 0.72, y + i, 1.03, PATH);
  }
  paint(x, y, 2.58, PATH);
  paint(x - 1.6, y - 0.86, 2.25, PATH);
  for (let j = -9; j <= 9; j++) {
    const bank = Math.abs(j) <= 3 ? 8 : 7 + Math.round(Math.sin(j * 0.62));
    for (let i = bank - 1; i <= bank + 1; i++)
      ground[index(x + i, y + j)] = Math.abs(j) <= 1 ? BRIDGE : RIVER;
  }
  // The tent and campfire are solid decorations.
  for (let i = -3; i <= -2; i++) ground[index(x + i, y - 1)] = WOOD;
  ground[index(x + 2, y - 1)] = WOOD;
  // The four safe samples teach banking once. Repeat visits give mobility
  // instead of making the shortest walk in the game the best income source.
  const sample = kind => tutorial ? kind : 'spark';
  place(sample('ore'), x - 4.18, y + 0.24);
  place(sample('amber'), x + 4.18, y + 0.45);
  place(sample('amber'), x, y - 5);
  place(sample('amber'), x + 0.4, y + 5);
  const accessible = items.filter(it=>ground[index(it.x,it.y)]!==FLOOD);
  return { ground, zones, summit, items:accessible, enemies, rooms, vaults, weather, bosses, shortcuts, flooded };
}

function makeBoss(kind,x,y) {
  return {kind,x,y,home:{x,y},state:'idle',time:0,phase:0,hp:guardians[kind].hearts};
}

export function gateHint(tile) {
  if (tile===BACKTRACK) return 'Carry a seal to open blue gates';
  if (tile===FLOOD) return 'Flooded · detour or equip Engineer';
  if (tile===SKY_GATE) return 'Bank all three seals to enter';
  return tile === SECRET ? 'Shimmering leaves · walk through' :
    'Requires ' + upgrades[gates[tile]].name.toLowerCase();
}
