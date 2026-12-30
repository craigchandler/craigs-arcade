// All distances are in tiles. Durations are in seconds.
export const biomes = [
  { name: 'Fernwood', colour: '#96df72', hazard: 'briar', seal: 'leaf',
    theme: 0, equipment: 'blade',
    monsters: ['slime', 'boar', 'bud'], loot: ['amber', 'ore', 'jade'],
    note: 'Briars close around your feet. Skirt the edges or dash through.' },
  { name: 'Mirewater', colour: '#69e3df', hazard: 'mud', seal: 'tide',
    theme: 1, equipment: 'rope',
    monsters: ['bud', 'slime', 'idol'], loot: ['jade', 'opal', 'ore'],
    note: 'The violet bog slows you and drains supplies twice as fast. Dash over it.' },
  { name: 'Cinder Ridge', colour: '#ffab6e', hazard: 'vent', seal: 'sun',
    theme: 2, equipment: 'rope',
    monsters: ['idol', 'boar', 'bud'], loot: ['opal', 'ruby', 'jade'],
    note: 'Vents glow before they erupt. Cross after the flames die down.' }
];

export const hazards = {
  briar: { snare: 0.65, damage: 1 },
  mud: { slow: 0.43, drain: 2 },
  vent: { period: 3.1, warn: 0.95, live: 1.15, damage: 1 }
};

export const monsters = {
  slime: { name: 'Gumdrop', behaviour: 'pursue', sight: 5.7, speed: 1.85, windup: 0.8,
    reach: 1.75, range: 2.6, rest: 1.7, colour: '#ff6478',
    note: 'It follows, then springs in a straight line. Sidestep the red stripe.' },
  bud: { name: 'Snaproot', behaviour: 'ambush', sight: 2.25, speed: 0, windup: 0.92,
    range: 2.05, rest: 2.45, colour: '#facc54',
    note: 'A buried bud snaps at everything inside its ring. Bait it and double back.' },
  boar: { name: 'Bristleback', behaviour: 'patrol', sight: 5.1, speed: 1.65, windup: 1,
    range: 6.2, rest: 2.3, colour: '#e193fd',
    note: 'It patrols the trail and charges on sight. Dodge sideways and pass as it rests.' },
  idol: { name: 'Stone eye', behaviour: 'guard', sight: 5.9, speed: 0, windup: 1.15,
    range: 7, rest: 1.7, colour: '#ff9851',
    note: 'It guards a clearing with three slow bolts. Slip between them or use cover.' }
};

export const loot = {
  spark: { name: 'Trail spark', value: 1, colour: '#fff779', refresh: true },
  amber: { name: 'Amber', value: 4, colour: '#ffb327' },
  ore: { name: 'Sky ore', value: 6, colour: '#55e6ff' },
  jade: { name: 'Jade', value: 9, colour: '#66ef8c' },
  opal: { name: 'Dusk opal', value: 14, colour: '#c396ff' },
  ruby: { name: 'Fire ruby', value: 20, colour: '#ff6275' },
  leaf: { name: 'Leaf seal', value: 36, colour: '#88f573', relic: true, seal: true },
  tide: { name: 'Tide seal', value: 58, colour: '#5ee6ff', relic: true, seal: true },
  sun: { name: 'Sun seal', value: 90, colour: '#ff904b', relic: true, seal: true },
  crown: { name: 'Lost crown', value: 32, colour: '#ffd664', relic: true },
  moon: { name: 'Moon glass', value: 46, colour: '#bdd7ff', relic: true },
  pearl: { name: 'Deep pearl', value: 68, colour: '#ffb7eb', relic: true },
  fruit: { name: 'Wild berries', effect: 'restore', seconds: 14, health: 1 },
  shrine: { name: 'Waystone', effect: 'blessing' }
};

export const upgrades = {
  boots: { name: 'Trail boots', effect: '+10% walking speed per level', costs: [30, 125], speed: 0.1 },
  flask: { name: 'Canteen', effect: '+40 seconds of supplies per level', costs: [26, 110], seconds: 40 },
  glove: { name: 'Magnet', effect: 'Gather from half a tile further per level', costs: [20, 95], reach: 0.5 },
  pack: { name: 'Rucksack', effect: '+5 pack slots per level', costs: [26, 105], slots: 5 },
  blade: { name: 'Machete', effect: 'Cut through vine gates into hidden groves', costs: [48], gate: 'vines', treasure: 'moon' },
  rope: { name: 'Climbing rope', effect: 'Cross broken spans to reach cliff vaults', costs: [92], gate: 'gap', treasure: 'pearl' }
};

// Permanent training. Only one purchase per discipline can be active.
// Prerequisites are journal keys, so discoveries on older saves count too.
export const disciplines = { gear: 'Gear', travel: 'Travel', guard: 'Guard', trade: 'Trade' };
export const training = {
  rush: { slot: 'travel', name: 'Quickstep', price: 38, boost: 0.15, duration: 1,
    effect: 'Run 15% faster for 1s after each dash.' },
  scope: { slot: 'travel', name: 'Surveyor', price: 45, radius: 12,
    effect: 'Map a 12 m radius. Mark nearby berries, waystones and hidden relics.' },
  gaiters: { slot: 'travel', name: 'Trail breaker', price: 62, requires: 'bud',
    effect: 'Dash through briars or mud for a free recharge. Once per patch.' },
  retrace: { slot: 'travel', name: 'Homeward bound', price: 108, requires: 'leaf', boost: 0.18,
    effect: 'Carry a seal to run 18% faster over your own tracks.' },
  waders: { slot: 'travel', name: 'Marsh runner', price: 115, requires: 'Mirewater', pace: 0.85,
    effect: 'Cross mud at 85% speed without losing extra supplies.' },
  reserve: { slot: 'travel', name: 'Double dash', price: 190, requires: 'tide', delay: 1.35,
    effect: 'Store two dashes. Each takes 35% longer to recharge.' },

  vest: { slot: 'guard', name: 'Padded vest', price: 36, blocks: 1, slots: -3,
    effect: 'Block the first hit. The padding takes 3 pack slots.' },
  kit: { slot: 'guard', name: 'First aid', price: 58, requires: 'fruit',
    effect: 'Save a berry at full health to heal the next hit. Once per trip.' },
  cloak: { slot: 'guard', name: 'Soft soles', price: 80, requires: 'boar', sight: 0.75,
    effect: 'Pursuers and patrols must get 25% closer to spot you.' },
  snare: { slot: 'guard', name: 'Trail snares', price: 106, requires: 'slime', uses: 3,
    effect: 'The first 3 enemies you stun stay trapped for the trip.' },
  deflect: { slot: 'guard', name: 'Mirror shield', price: 132, requires: 'idol', speed: 0.85, radius: 2.25,
    effect: 'Bolts fly 15% slower. Dash to shatter nearby bolts.' },
  parry: { slot: 'guard', name: 'Riposte', price: 170, requires: 'leaf', uses: 2,
    effect: 'Your first 2 perfect counters each earn a shield.' },

  insurance: { slot: 'trade', name: 'Salvage crew', price: 34, recovery: 0.55,
    effect: 'Rescue keeps 55% of your haul. Relics still need a safe return.' },
  mapping: { slot: 'trade', name: 'Trail guide', price: 54, coins: 2, limit: 18,
    effect: 'Bank 2 extra coins per new clearing this trip, up to 36.' },
  bounty: { slot: 'trade', name: 'Bounty hunter', price: 78, requires: 'bud', coins: 3, extra: 9, cap: 54,
    effect: 'Bank 3 per stunned foe plus 9 for a perfect counter. Once per foe, up to 54.' },
  set: { slot: 'trade', name: 'Gem dealer', price: 98, requires: 'jade', coins: 24,
    effect: 'Find 4 types of gem to bank 24 extra coins. Find all 5 for 48.' },
  curator: { slot: 'trade', name: 'Relic dealer', price: 155, requires: 'leaf', bonus: 0.3, slots: -4,
    effect: 'Bank 30% more for relics and seals. Cases take 4 pack slots.' },
  gamble: { slot: 'trade', name: 'High stakes', price: 210, requires: 'tide', bonus: 0.3, cap: 100, recovery: 0.15, hearts: -1,
    effect: 'Bank 30% extra, up to 100 coins. Lose a heart and rescue keeps only 15%.' }
};

export const blessings = {
  wind: { name: 'Tailwind', effect: 'Dash cooldown is 45% shorter.', cooldown: 0.55 },
  ward: { name: 'Bark armour', effect: 'Block the next two hits.', blocks: 2 },
  honey: { name: 'Forager', effect: 'The next 15 gems restore 3s each.', seconds: 3, limit: 15 },
  wings: { name: 'Light feet', effect: 'Ignore mud and move 12% faster.', speed: 0.12 },
  satchel: { name: 'Saddlebags', effect: 'Carry 6 more treasures.', slots: 6 },
  luck: { name: 'Gilded touch', effect: 'Earn 25% more from your haul, up to 75 coins.', bonus: 0.25, cap: 75 },
  smoke: { advanced: true, name: 'Smoke bomb', effect: 'Hits clear nearby bolts and refresh your dash.', radius: 5 },
  orchard: { advanced: true, name: 'Orchard', effect: 'Berries heal an extra heart and restore 10s more.', health: 1, seconds: 10 },
  crossing: { advanced: true, name: 'Fresh air', effect: 'Restore 20s when you enter a new region.', seconds: 20 },
  vortex: { advanced: true, name: 'Vortex', effect: 'Sweep up gems and relics within 3 tiles while dashing.', reach: 3 },
  mend: { advanced: true, name: 'Seal keeper', effect: 'Recover a heart when you take a seal.', health: 1 },
  focus: { advanced: true, name: 'Focus', effect: 'Perfect counters restore 8s per new enemy, up to 40s.', seconds: 8, limit: 5 }
};
