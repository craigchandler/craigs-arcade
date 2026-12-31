import { biomes, upgrades, campLoot, gemGrade, gemSectors, loot } from './data.mjs';

import { skyFor, guardians } from './atlas.mjs';

export const BACKTRACK = 9, FLOOD = 10, SKY_GATE = 11;
export const summit = {x:55,y:6};
const rowsPerZone = 5, spacing = 16;
const zoneHeight = rowsPerZone * spacing;
export const W = 111, H = 35 + zoneHeight * biomes.length;
export const camp = { x: 55, y: H - 33 };
export const [WOOD, GRASS, PATH, RIVER, BRIDGE, DANGER, VINES, GAP, SECRET] =
  [0, 1, 2, 3, 4, 5, 6, 7, 8];
const gateTiles = { vines: VINES, gap: GAP };
export const gates = Object.fromEntries(Object.entries(upgrades)
  .filter(([, def]) => def.gate)
  .map(([id, def]) => [gateTiles[def.gate], id]));
const zoneGate = z => gateTiles[upgrades[biomes[z].equipment].gate];
export const index = (x, y) => Math.round(y) * W + Math.round(x);
export const region = y => Math.max(0,Math.min(biomes.length-1, Math.floor((camp.y + spacing/2 - y) / zoneHeight)));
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

export function generate(seed, tutorial = true, unlocked = false, harvest = []) {
  const weather = skyFor(seed), rollEvent = randomSource(seed ^ 0x913df2);
  const bosses = [], shortcuts = [], flooded = [];
  const blocked = [];
  const random = randomSource(seed);
  const pick = list => list[Math.floor(random() * list.length)];
  const between = (a, b) => a + Math.floor(random() * (b - a + 1));
  // Each band favours loops, winding trails or long north/south runs.
  const styles = biomes.map(() => pick(['loops','winding','runs']));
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
  for (let r = 0; r <= rowsPerZone * biomes.length; r++) {
    for (let col = 0; col < 5; col++) {
      const id = rooms.length, near = Math.abs(r - 1) + Math.abs(col - 2) < 2;
      const x = camp.x + spacing * (col - 2) + (near ? 0 : between(-1, 1));
      const y = camp.y - spacing * (r - 1) + (near ? 0 : between(-1, 1));
      const room = { x, y, id, r, col, zone: region(y) };
      rooms.push(room);
      paint(x, y, 4.3 + random() * 1.1, GRASS);
      for (let k = 0; k < 5; k++) paint(x + between(-3, 3), y + between(-3, 3), 2.2, GRASS);
      if (r) links.push({ a: rooms[id - 5], b: room,
        roll: random() * (styles[room.zone] === 'runs' ? 0.68 : 1) });
      if (col) links.push({ a: rooms[id - 1], b: room, roll: random() });
    }
  }
  const parent = rooms.map(r => r.id);
  const root = i => parent[i] === i ? i : root(parent[i]);
  for (const edge of links) if (edge.a.id === 7 || edge.b.id === 7) edge.roll = -1;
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
    const hazard = roll > 0 && !lock && random() < 0.48 + b.zone * 0.08;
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
        if (!lock && !hazard && roll > 0 && random() < 0.38) place(pick(biomes[b.zone].loot), x, y);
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
    if (Math.min(a.r,b.r)<2 || rollEvent()>0.64) continue;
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

  const exits = [2,6,8,12];
  const firstStone = exits[(seed+1) % exits.length];
  // Each region has a marked objective, two waystones and two side chambers.
  for (let z = 0; z < biomes.length; z++) {
    const offset = z * rowsPerZone;
    const row = r => rooms.filter(room => room.r === offset + r);
    const seal = pick(row(rowsPerZone));
    place(biomes[z].seal, seal.x, seal.y);
    seal.seal = true;
    bosses.push(makeBoss(['stag','crab','bird'][z],seal.x,seal.y-1));
    for (const r of [2, 4]) {
      const stone = z === 0 && r === 2 ? rooms[firstStone] : pick(row(r));
      stone.stone = true;
      place('shrine', stone.x, stone.y);
    }
    const side = pick([-1, 1]);
    for (const sign of [side, -side]) {
      const host = row(between(3, rowsPerZone))[sign === 1 ? 4 : 0];
      const tile = sign === side ? SECRET : zoneGate(z);
      const kind = tile === SECRET ? 'crown' : upgrades[gates[tile]].treasure;
      const x = host.x + sign * 12, y = host.y;
      for (let i = 4; i < 12; i++) paint(host.x + sign * i, y, 1.25, GRASS);
      paint(x, y, 3.25, GRASS);
      for (let k = -1; k <= 1; k++) ground[index(host.x + sign * 7, y + k)] = tile;
      vaults.push({ x, y, tile, kind });
      place(kind, x, y);
    }
  }
  // Shapes use a common local coordinate system. Keep the outer ring
  // walkable, even around barriers, so no mandatory entrance can be sealed.
  const spawn = (kind,home,vertical) => enemies.push({ kind, ...home, home, vertical,
    state:'idle', time:0, dir:1, angle:0 });
  const opening = [...biomes[0].monsters];
  for (const room of rooms) {
    if (room.id === 7) continue;
    const { x, y, zone, id, seal, stone } = room, biome = biomes[zone];
    const near = exits.includes(id);
    const vertical = random() < 0.5;
    const point = (u,v) => vertical ? { x:x+v, y:y+u } : { x:x+u, y:y+v };
    const set = (u,v,tile) => {
      const pos = point(u,v);
      ground[index(pos.x,pos.y)] = tile;
    };
    const cache = !near && !stone && !seal && random() < 0.16 + 0.05 * zone;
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
    const scatter = kind => {
      const pos = point(...pockets.splice(between(0,pockets.length-1),1)[0]);
      place(kind,pos.x,pos.y);
    };
    scatter(pick(biome.loot));
    if (cache || random() < 0.46) scatter(pick(biome.loot));
    if (cache) scatter(biome.loot[zone === 0 ? 2 : 1]);
    if (random() < (near ? 0.1 : 0.16) || (zone && (stone || seal))) scatter('fruit');
    if (stone || (!near && !cache && !seal && random() < 0.09)) continue;
    const kind = near ? opening.splice(between(0,opening.length-1),1)[0] :
      seal ? pick(biome.guards) : pick(biome.monsters);
    if (cache || seal) {
      spawn(kind,point(-1,-1),vertical);
      spawn(pick(biome.monsters.filter(k => k !== kind)),point(1,1),vertical);
    } else spawn(kind,point(0,0),vertical);
  }

  // Keep event rolls isolated from the terrain random stream.
  for (const room of rooms.filter(r=>r.seal)) {
    // Give the boss and its escort room for dodging.
    enemies.splice(enemies.findIndex(m=>distance(m,room)<2),1);
    for (let dx=-2;dx<=2;dx++) for (let dy=-2;dy<=2;dy++)
      ground[index(room.x+dx,room.y+dy)]=GRASS;
  }
  // Enrich an existing pocket. Event loot shouldn't fill a fresh pack for free.
  function enrich(kind,m) {
    const item=items.find(it=>['amber','ore','jade','opal','ruby'].includes(it.kind) && distance(m,it)<5);
    if (item) Object.assign(item,{kind,x:m.x,y:m.y});
  }
  for (let zone=0;zone<3;zone++) {
    const candidates=rooms.filter(r=>r.zone===zone && !r.stone && !r.seal && r.r>=3);
    const special=candidates.filter(r=>r.cache);
    const from=special.length?special:candidates;
    const shrine=from[Math.floor(rollEvent()*from.length)];
    place(['bell','lyre','horn'][zone],shrine.x,shrine.y);
    const guards=enemies.filter(m=>candidates.some(r=>distance(m,r)<4));
    for (const [i,m] of guards.entries()) {
      if (i%6===1) m.kind=['jackal','urchin','gecko'][zone];
      m.elite = rollEvent() < (weather==='moon'?0.44:0.07+zone*0.04);
      if (weather==='migration' && i%5===2) {
        enrich('gold',m);
        const leader=guards[i-1];
        m.kind='jackal';
        m.x=leader.x+1;
        m.y=leader.y;
        if (!open(ground[index(m.x,m.y)],{})) m.x=leader.x;
        m.home={x:m.x,y:m.y};
        leader.kind='slime';
      }
      if (weather==='gold' && i%4===0) {
        m.elite=true;
        enrich('gold',m);
      }
    }
  }
  if (weather==='fog') for (const r of rooms.filter(r=>r.stone)) enrich('light',{x:r.x+1,y:r.y});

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

  // The observatory lies beyond all three regions. Its gate only opens
  // on a new expedition after the three seals are in the journal.
  const north=rooms[77];
  for (let y=summit.y;y<north.y;y++) paint(summit.x,y,1.3,GRASS);
  paint(summit.x,summit.y,5.1,GRASS);
  for (let d=-1;d<=1;d++) ground[index(summit.x+d,12)]=SKY_GATE;
  if (unlocked) bosses.push(makeBoss('oracle',summit.x,summit.y));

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
  return { ground, items:accessible, enemies, rooms, vaults, weather, bosses, shortcuts, flooded };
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
