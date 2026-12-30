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
  boots: { name: 'Trail boots', effect: '+10% walking speed per level', costs: [30, 85], speed: 0.1 },
  flask: { name: 'Canteen', effect: '+40 seconds of supplies per level', costs: [26, 76], seconds: 40 },
  glove: { name: 'Magnet', effect: 'Gather from half a tile further per level', costs: [20, 60], reach: 0.5 },
  pack: { name: 'Rucksack', effect: '+5 pack slots per level', costs: [26, 68], slots: 5 },
  blade: { name: 'Machete', effect: 'Cut through vine gates into hidden groves', costs: [48], gate: 'vines', treasure: 'moon' },
  rope: { name: 'Climbing rope', effect: 'Cross broken spans to reach cliff vaults', costs: [92], gate: 'gap', treasure: 'pearl' }
};

export const blessings = {
  wind: { name: 'Tailwind', effect: 'Dash recharges twice as fast.', cooldown: 0.5 },
  ward: { name: 'Bark armour', effect: 'Block the next two hits.', blocks: 2 },
  honey: { name: 'Forager', effect: 'Each gem restores 3 seconds of supplies.', seconds: 3 },
  wings: { name: 'Light feet', effect: 'Ignore mud and move 15% faster.', speed: 0.15 },
  satchel: { name: 'Saddlebags', effect: 'Carry 8 more treasures.', slots: 8 },
  luck: { name: 'Gilded touch', effect: 'Gems and relics sell for 50% more.', bonus: 0.5 }
};
