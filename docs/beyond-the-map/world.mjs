import { biomes, upgrades } from './data.mjs';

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
    tile === SECRET || !!levels[gates[tile]];
}

export function generate(seed, tutorial = true) {
  const random = randomSource(seed);
  const pick = list => list[Math.floor(random() * list.length)];
  const between = (a, b) => a + Math.floor(random() * (b - a + 1));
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
      if (r) links.push({ a: rooms[id - 5], b: room, roll: random() });
      if (col) links.push({ a: rooms[id - 1], b: room, roll: random() });
    }
  }
  const parent = rooms.map(r => r.id);
  const root = i => parent[i] === i ? i : root(parent[i]);
  for (const edge of links) if (edge.a.id === 7 || edge.b.id === 7) edge.roll = -1;
  for (const { a, b, roll } of links.sort((l, r) => l.roll - r.roll)) {
    const extra = root(a.id) === root(b.id);
    if (extra && random() < 0.48) continue;
    parent[root(a.id)] = root(b.id);
    const vertical = a.col === b.col;
    const bend = roll < 0 ? 0 : between(-3, 3);
    const width = 1.7 + random() * 0.8;
    const lock = extra && random() < 0.35 ? zoneGate(b.zone) : 0;
    const hazard = roll > 0 && !lock && random() < 0.39;
    for (let step = 0; step <= 32; step++) {
      const t = step / 32, d = Math.sin(t * Math.PI) * bend;
      const x = a.x + (b.x - a.x) * t + (vertical ? d : 0);
      const y = a.y + (b.y - a.y) * t + (vertical ? 0 : d);
      paint(x, y, width, GRASS);
      paint(x, y, 0.94, PATH);
      if (step === 16) {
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
  for (const {x, y, vertical, tile} of edgeFeatures) {
    if (tile === DANGER) paint(x, y, 1.52, tile);
    else for (let k = -3; k <= 3; k++) {
      const i = index(x + (vertical ? k : 0), y + (vertical ? 0 : k));
      if (ground[i]) ground[i] = tile;
    }
  }

  // Each region has a marked objective, two waystones and two side chambers.
  for (let z = 0; z < biomes.length; z++) {
    const offset = z * rowsPerZone;
    const row = r => rooms.filter(room => room.r === offset + r);
    const seal = pick(row(rowsPerZone));
    place(biomes[z].seal, seal.x, seal.y);
    seal.seal = true;
    for (const r of [2, 4]) {
      const stone = z === 0 && r === 2 ? row(2)[2] : pick(row(r));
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
  for (const room of rooms) {
    if (room.id === 7) continue;
    const { x, y, zone, id, seal, stone } = room, biome = biomes[zone];
    place(pick(biome.loot), x + between(-2, 2), y - 2);
    if (random() < 0.53) place(pick(biome.loot), x + pick([-3, 3]), y + 1);
    if (random() < 0.2 || [2, 6, 8].includes(id)) place('fruit', x - 1, y + 2);
    if ((!stone && random() < 0.81) || seal || [2, 6, 8].includes(id)) {
      const kind = seal ? 'idol' : id === 6 ? 'boar' : id === 8 ? 'bud' : id === 2 ? 'slime' : pick(biome.monsters);
      const home = { x: x + (seal ? 2 : 0), y: y + (seal ? -1 : 0) };
      enemies.push({ kind, ...home, home, state: 'idle', time: 0, dir: 1, angle: 0 });
    }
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
  place(sample('jade'), x, y - 5);
  place(sample('amber'), x + 0.4, y + 5);
  return { ground, items, enemies, rooms, vaults };
}

export function gateHint(tile) {
  return tile === SECRET ? 'Shimmering leaves · walk through' :
    'Requires ' + upgrades[gates[tile]].name.toLowerCase();
}
