// All distances are in tiles. Durations are in seconds.
// The three seal quests are independent of which biome grows around them.
export const sealQuests = [
  {seal:'leaf', guardian:'stag', min:62, max:74, steps:8, relic:'bell', cacheMin:40},
  {seal:'tide', guardian:'crab', min:142, max:152, steps:13, relic:'lyre', cacheMin:100},
  {seal:'sun', guardian:'bird', min:222, max:232, steps:20, relic:'horn', cacheMin:164}
];

export const biomes = [
  { name:'Fernwood', colour:'#96df72', hazard:'briar', theme:0, equipment:'blade',
    layouts:['meadow','pillars','barricades','gauntlet'],
    native:'jackal', monsters:['slime','boar','bud'],
    note:'Briars close around your feet. Skirt the edges or dash through.' },
  { name:'Mirewater', colour:'#50e2c1', hazard:'mud', theme:1, equipment:'rope',
    layouts:['ford','ford','island','pillars','gauntlet'],
    native:'urchin', monsters:['bud','idol','slime'],
    note:'The violet bog slows you and drains supplies twice as fast. Dash over it.' },
  { name:'Cinder Ridge', colour:'#ff9668', hazard:'vent', theme:2, equipment:'rope',
    layouts:['barricades','pillars','gauntlet','island'],
    native:'gecko', monsters:['idol','boar','slime'],
    note:'Flames spread past the vents. Leave the marked area before it erupts.' },
  { name:'Frostpine', colour:'#98d5ff', hazard:'snow', theme:3, equipment:'rope',
    layouts:['ford','gauntlet','island','meadow'],
    native:'toad', monsters:['slime','boar','idol'],
    note:'Deep snow cuts your pace to a crawl. Save a dash for the drifts.' },
  { name:'Sunfields', colour:'#ffdc6c', hazard:'sand', theme:4, equipment:'blade',
    layouts:['meadow','gauntlet','pillars','meadow'],
    native:'mantis', monsters:['boar','bud','idol'],
    note:'Hot sand drains supplies three times as fast. Take the long way or dash.' },
  { name:'Duskwood', colour:'#e5a2ff', hazard:'spores', theme:5, equipment:'blade',
    layouts:['barricades','island','pillars','barricades'],
    native:'cap', monsters:['bud','idol','slime'],
    note:'Spore clouds spread past the mushrooms. Wait for the green mist to clear.' }
];

// A creature keeps its home tier when it chases the player. Faster attacks
// keep their original reach, damage and counter window.
export const dangerBands = [
  {from:0,   pace:0.90, windup:1.12, rest:1.12, elite:0,    pair:0,    gems:['amber','ore']},
  {from:24,  pace:1,    windup:1,    rest:1,    elite:0.05, pair:0.15, gems:['amber','ore','jade']},
  {from:56,  pace:1.08, windup:0.95, rest:0.91, elite:0.10, pair:0.19, gems:['ore','jade','opal']},
  {from:112, pace:1.16, windup:0.89, rest:0.82, elite:0.16, pair:0.23, gems:['jade','opal','ruby']},
  {from:176, pace:1.24, windup:0.84, rest:0.74, elite:0.23, pair:0.28, gems:['opal','ruby','ruby']}
];

// Distance from the tent in metres. Beyond the last band use the danger band loot.
export const campLoot = {
  eventDistance: 40,
  // Prices are fixed on departure. Only ordinary gems banked from that
  // sector count towards the next reduction.
  directions: ['North','East','South','West'],
  grades: [
    {after:0,  name:'Fresh', rate:1},
    {after:6, name:'Thinning', rate:0.75},
    {after:12, name:'Sparse', rate:0.5},
    {after:18, name:'Picked over', rate:0.25}
  ],
  bands: [
    { until: 24, amber: 0.82, ore: 0.18 },
    { until: 40, amber: 0.65, ore: 0.30 },
    { until: 56, amber: 0.45, ore: 0.35 }
  ]
};

export const gemSectors = campLoot.bands.flatMap((band,ring) =>
  campLoot.directions.map(direction => ({ring, direction, label:direction+' · '+ringLabel(ring)})));

export function gemGrade(count=0) {
  return campLoot.grades.findLast(grade => count >= grade.after);
}
export function ringLabel(index) {
  const from = campLoot.bands[index-1]?.until || 0;
  return from + '–' + (campLoot.bands[index].until-1) + ' m';
}

// Element IDs are shared by attacks, protective training and the journal.
export const elements = {
  fire: {name:'Fire', requires:'Cinder Ridge', colour:'#ff7135', light:'#ffec92', frame:0, protection:'burn damage',
    status:{label:'Burning',short:'Burn',hint:'Dash to put out the fire',duration:1.2,parts:2}},
  frost: {name:'Frost', requires:'Frostpine', colour:'#3cc9ff', light:'#dcffff', frame:1, protection:'time chilled',
    status:{label:'Chilled',short:'Chill',hint:'Dash at full speed',duration:1.5,pace:0.8}},
  storm: {name:'Lightning', boltSpeed:20, boltRadius:0.36, requires:'Mirewater', colour:'#aa87ff', light:'#fff471', frame:2, protection:'lightning damage'},
  venom: {name:'Venom', requires:'Duskwood', colour:'#91ed4d', light:'#eeff95', frame:3, protection:'venom damage over time',
    status:{label:'Poisoned',hint:'Berries cure venom',duration:3,parts:4}}
};

// The smallest change is 0.05 hearts. Keep hits, healing and saves on
// the same scale so repeated ticks cannot leave a sliver of phantom HP.
export const roundHealth = hp => Math.round(hp*20)/20;

// Unblocked damage, shared with the journal. Wards soften the secondary
// effect. Only elements with no secondary effect reduce the initial hit.
export function elementalImpact(element,ward,damage=1) {
  const status=elements[element]?.status;
  const scale=ward && ward.element===element ? 1-ward.resistance : 1;
  const impact=damage/(status?.parts ?? 1);
  if (!status) return {impact:roundHealth(impact*scale)};
  const duration=status.parts ? status.duration : Math.round(100*status.duration*scale)/100;
  return {impact,duration,tick:status.parts ? roundHealth(impact*scale) : 0};
}

export const hazards = {
  briar: { radius:0.72, snare: 0.52, damage: 1 },
  mud: { slow: 0.43, drain: 2 },
  snow: { slow: 0.26, drain: 1 },
  sand: { slow: 1, drain: 3 },
  spores: { element:'venom', radius:0.82, period: 2.15, warn: 0.82, live: 0.52, damage: 1 },
  vent: { element:'fire', radius:0.9, period: 3.1, warn: 0.95, live: 1.15, damage: 1 }
};

// Collision sizes in tiles, also used for the attack markings.
export const combat = { waveHalfWidth:0.26, boltRadius:0.47, boltSpeed:4, chargeRadius:0.76, rushRadius:0.9 };
export const monsters = {
  jackal: {name:'Trail jackal',behaviour:'pursue',sight:6.4,speed:3.1,windup:0.68,
    reach:2.7,range:3.8,rest:1.8,double:true,colour:'#ffb87f',
    note:'Bait its first leap, then sidestep when it turns for a second.'},
  urchin: { element:'storm',name:'Bog urchin',behaviour:'guard',sight:5.4,speed:0,windup:1.15,
    range:7.6,rays:Array.from({length:8},(_,i)=>i*Math.PI/4),rest:3,colour:'#ea99fe',
    tip:'Step between the marks before it fires',
    note:'Eight bolts shoot out at once. Step between the marked lanes before it fires.'},
  gecko: { element:'fire',name:'Glass skink',behaviour:'lob',sight:6.5,speed:0,windup:0.92,
    range:1.18,lead:0,duration:3,rest:1.85,scatter:true,colour:'#f59347',
    tip:'Leave both fire marks',
    note:'Two explosions leave burning ground. Keep moving sideways.'},
  shade: { element:'storm',name:'Bell wraith',behaviour:'pursue',sight:8,speed:3.4,windup:0.82,
    reach:2.6,range:3.7,rest:1.45,colour:'#ffa4fa',
    note:'Drawn to cursed relics. It follows through walls. Stun it with a dash.'},
  slime: { name: 'Gumdrop', behaviour: 'pursue', sight: 5.7, speed: 3.35, windup: 0.58,
    reach: 2.25, range: 3.4, rest: 1.1, colour: '#ff6478',
    note: 'It follows, then springs in a straight line. Sidestep the red stripe.' },
  bud: { element:'venom', name: 'Snaproot', behaviour: 'ambush', sight: 2.85, speed: 0, windup: 0.69,
    range: 2.5, rest: 1.65, colour: '#facc54',
    note: 'A buried bud snaps at everything inside its ring. Bait it and double back.' },
  boar: { name: 'Bristleback', behaviour: 'patrol', sight: 5.1, speed: 2.1, windup: 0.72,
    range: 6.5, rest: 1.55, colour: '#e193fd',
    note: 'It patrols the trail and charges on sight. Dodge sideways and pass as it rests.' },
  cap: { element:'venom', name: 'Blightcap', behaviour: 'lob', sight: 6.2, speed: 0, windup: 1.05,
    range: 1.55, lead: 1.6, duration: 2.7, rest: 1.6, colour: '#d394ff',
    tip: 'Turn away from the crosshairs',
    note: 'It spits ahead of you. Turn away from the crosshairs. The venom pool lingers.' },
  mantis: { element:'fire', name: 'Hookwing', behaviour: 'cleave', sight: 4.1, speed: 0, windup: 0.88,
    range: 4.5, arc: 1.05, rest: 1.4, colour: '#71ffd3',
    tip: 'Dash behind the flames',
    note: 'It sweeps a cone of fire. Dash behind it or break line of sight.' },
  toad: { element:'frost', name: 'Drumtoad', behaviour: 'wave', sight: 5.4, speed: 0, windup: 0.95,
    range: 6, waveSpeed: 4.2, rest: 2.05, colour: '#48c9ef',
    tip: 'Dash through the ring',
    note: 'An icy shockwave rolls out from its feet. Dash through the ring or hide behind cover.' },
  idol: { element:'storm', name: 'Stone eye', behaviour: 'guard', rays:[0,-0.48,0.48], sight: 5.9, speed: 0, windup: 0.95,
    range: 7.6, rest: 2.05, colour: '#ff9851',
    note: 'It guards a clearing with three lightning bolts. Slip between them or use cover.' }
};

const scaledMonsters = dangerBands.map(band => Object.fromEntries(
  Object.entries(monsters).map(([kind,def])=>[kind,{
    ...def, speed:def.speed*band.pace, rest:def.rest*band.rest,
    windup:Math.max(0.5,def.windup*band.windup), charge:9*band.pace
  }])
));
export const monsterStats = m => scaledMonsters[m.tier ?? 1][m.kind];
export const counterOpen = m => (m.state==='aim' && m.time<=0.32) || m.state==='charge';

export const sealBonus = 15; // Once per safe return with one or more seals.
export const loot = {
  gold: {name:'Sun gold',value:21,colour:'#ffca32',mineral:true},
  light: {name:'Ghost light',value:23,colour:'#c6fff9',mineral:true},
  bell: {name:'Hollow bell',value:49,colour:'#ffc261',relic:true,curse:true},
  lyre: {name:'Sunken lyre',value:76,colour:'#76f7ff',relic:true,curse:true},
  horn: {name:'Ember horn',value:105,colour:'#ff7773',relic:true,curse:true},
  antler: {name:'Verdant antler',value:67,colour:'#baff53',relic:true,trophy:true},
  conch: {name:'Opal conch',value:91,colour:'#87eaff',relic:true,trophy:true},
  plume: {name:'Phoenix plume',value:128,colour:'#ff9169',relic:true,trophy:true},
  star: {name:'North Star',value:240,colour:'#ffe0ff',relic:true,trophy:true,seconds:20},
  spark: { name: 'Trail spark', value: 1, colour: '#fff779', refresh: true },
  amber: { name: 'Amber', value: 4, colour: '#ffb327' },
  ore: { name: 'Sky ore', value: 6, colour: '#55e6ff' },
  jade: { name: 'Jade', value: 9, colour: '#66ef8c' },
  opal: { name: 'Dusk opal', value: 14, colour: '#c396ff' },
  ruby: { name: 'Fire ruby', value: 20, colour: '#ff6275' },
  leaf: { name: 'Leaf seal', value: 36, colour: '#88f573', relic: true, seal: true, seconds: 8 },
  tide: { name: 'Tide seal', value: 58, colour: '#5ee6ff', relic: true, seal: true, seconds: 8 },
  sun: { name: 'Sun seal', value: 90, colour: '#ff904b', relic: true, seal: true, seconds: 8 },
  crown: { name: 'Lost crown', value: 32, colour: '#ffd664', relic: true },
  moon: { name: 'Moon glass', value: 46, colour: '#bdd7ff', relic: true },
  pearl: { name: 'Deep pearl', value: 68, colour: '#ffb7eb', relic: true },
  fruit: { name: 'Wild berries', effect: 'restore', seconds: 4, health: 1 },
  shrine: { name: 'Waystone', effect: 'blessing' }
};

// Price the first three ranks at one, two and three good local hauls.
// The canteen has twice as many ranks, so give it smaller increments later.
function rankPrices(first, ranks, increment) {
  return Array.from({length:ranks}, (_,i) =>
    i < 3 ? first*(i+1) : first*3 + increment*(i-2));
}
export const upgrades = {
  boots: { name: 'Trail boots', speed: 0.02, costs: rankPrices(40,10,30) },
  flask: { name: 'Canteen', seconds: 5, costs: rankPrices(38,20,16) },
  glove: { name: 'Magnet', reach: 0.1, costs: rankPrices(34,10,30) },
  pack: { name: 'Rucksack', slots: 1, costs: rankPrices(36,10,30) },
  infirmary: { name: 'Camp infirmary', icon: 'heart', costs: rankPrices(78,3,0) },
  blade: { name: 'Machete', effect: 'Cut through vine gates into hidden groves', costs: [48], gate: 'vines', treasure: 'moon' },
  rope: { name: 'Climbing rope', effect: 'Cross broken spans to reach cliff vaults', costs: [92], gate: 'gap', treasure: 'pearl' }
};

// Permanent training. Only one purchase per discipline can be active.
// Prerequisites are journal keys, so discoveries on older saves count too.
export const disciplines = { gear: 'Gear', travel: 'Travel', guard: 'Guard', trade: 'Trade' };
const wards = Object.fromEntries(Object.entries(elements).map(([element,def])=>[
  element+'Ward', {
    name:def.name+' ward', slot:'guard', requires:def.requires, price:72, element,
    ranks:{recharges:[0,1,2],resistance:def.status ? [0.2,0.4,0.6] : [0.1,0.2,0.3]},
    describe: d => percent(d.resistance)+' less '+def.protection+'. Block one '+def.name.toLowerCase()+' hit.' +
      (d.recharges ? ' Recharge '+(d.recharges===1?'once':'twice')+' with perfect counters.' : '')
  }
]));

export const training = {
  rush: { slot: 'travel', name: 'Quickstep', price: 38, duration: 1, ranks: { boost:[0.05,0.10,0.15] },
    describe: d => 'Run ' + percent(d.boost) + ' faster for 1s after each dash.' },
  scope: { slot: 'travel', name: 'Surveyor', price: 45, ranks: { radius:[8,10,12] },
    describe: d => 'Map a ' + d.radius + ' m radius. Mark berries, waystones and hidden relics.' },
  gaiters: { slot: 'travel', name: 'Trail breaker', price: 62, requires: 'bud', ranks: { uses:[2,4,6] },
    describe: d => 'Dash over briars, mud, snow or sand to recharge on the first ' + d.uses + ' different patches.' },
  retrace: { slot: 'travel', name: 'Homeward bound', price: 108, requires: 'leaf', ranks: { boost:[0.06,0.12,0.18] },
    describe: d => 'Carry a seal to run ' + percent(d.boost) + ' faster over your own tracks.' },
  waders: { slot: 'travel', name: 'Marsh runner', price: 115, requires: 'Mirewater', ranks: { pace:[0.55,0.7,0.85] },
    describe: d => 'Cross mud and snow at ' + percent(d.pace) + ' speed. Ignore extra supply loss on mud and hot sand.' },
  reserve: { slot: 'travel', name: 'Double dash', price: 190, requires: 'tide', ranks: { delay:[1.85,1.6,1.35] },
    describe: d => 'Store two dashes. Each takes ' + percent(d.delay-1) + ' longer to recharge.' },

  vest: { slot: 'guard', name: 'Padded vest', price: 36, blocks: 1, ranks: { slots:[-3,-2,-1] },
    describe: d => 'Block the first hit. Padding costs ' + (-d.slots) + ' pack ' + (d.slots === -1 ? 'slot.' : 'slots.') },
  kit: { slot: 'guard', name: 'First aid', price: 58, requires: 'fruit', ranks: { seconds:[0,1,2] },
    describe: d => 'Save a berry at full health to heal the next hit, once per trip.' + (d.seconds ? ' Berries give +' + d.seconds + 's.' : '') },
  cloak: { slot: 'guard', name: 'Soft soles', price: 80, requires: 'boar', ranks: { sight:[0.91,0.83,0.75] },
    describe: d => 'Pursuers and patrols must get ' + percent(1-d.sight) + ' closer to spot you.' },
  snare: { slot: 'guard', name: 'Trail snares', price: 106, requires: 'slime', ranks: { uses:[1,2,3] },
    describe: d => 'Trap stunned enemies for the trip. Traps available · ' + d.uses },
  deflect: { slot: 'guard', name: 'Mirror shield', price: 132, requires: 'idol', radius: 2.25, ranks: { speed:[0.95,0.9,0.85] },
    describe: d => 'Bolts fly ' + percent(1-d.speed) + ' slower. Dash to shatter nearby bolts.' },
  parry: { slot: 'guard', name: 'Riposte', price: 170, requires: 'leaf', ranks: { uses:[1,2,3] },
    describe: d => 'Earn a shield per perfect counter. Up to ' + d.uses + ' per trip.' },

  ...wards,

  insurance: { slot: 'trade', name: 'Salvage crew', price: 34, ranks: { recovery:[0.41,0.48,0.55] },
    describe: d => 'Rescue keeps ' + percent(d.recovery) + ' of your haul. Relics still need a safe return.' },
  mapping: { slot: 'trade', name: 'Trail guide', price: 54, coins: 2, ranks: { limit:[6,12,18] },
    describe: d => 'Bank 2 extra coins per new clearing this trip, up to ' + d.limit*d.coins + '.' },
  bounty: { slot: 'trade', name: 'Bounty hunter', price: 78, requires: 'bud', ranks: { coins:[1,2,3], extra:[3,6,9], cap:[18,36,54] },
    describe: d => 'Bank ' + d.coins + ' per stun plus ' + d.extra + ' for a perfect counter. Once per foe, up to ' + d.cap + '.' },
  set: { slot: 'trade', name: 'Gem dealer', price: 98, requires: 'jade', ranks: { coins:[8,16,24] },
    describe: d => 'Find 4 types of gem to bank ' + d.coins + ' extra coins. Find all 5 for ' + 2*d.coins + '.' },
  curator: { slot: 'trade', name: 'Relic dealer', price: 155, requires: 'leaf', slots: -4, ranks: { bonus:[0.1,0.2,0.3] },
    describe: d => 'Bank ' + percent(d.bonus) + ' more for relics and seals. Cases take 4 pack slots.' },
  gamble: { slot: 'trade', name: 'High stakes', price: 210, requires: 'tide', cap: 100, recovery: 0.15, hearts: -1,
    ranks: { bonus:[0.1,0.2,0.3] },
    describe: d => 'Bank ' + percent(d.bonus) + ' extra, up to 100 coins. Lose a heart and rescue keeps only 15%.' }
};
const percent = n => Math.round(100*n) + '%';

export const blessings = {
  wind: { name: 'Tailwind', effect: 'Dash cooldown is 45% shorter.', cooldown: 0.55 },
  ward: { name: 'Bark armour', effect: 'Block the next two hits.', blocks: 2 },
  honey: { name: 'Forager', effect: 'The next 6 gems restore 1s each.', seconds: 1, limit: 6 },
  wings: { name: 'Light feet', effect: 'Ignore mud, snow and hot sand. Move 12% faster.', speed: 0.12 },
  satchel: { name: 'Saddlebags', effect: 'Carry 6 more treasures.', slots: 6 },
  luck: { name: 'Gilded touch', effect: 'Earn 25% more from your haul, up to 75 coins.', bonus: 0.25, cap: 75 },
  smoke: { advanced: true, name: 'Smoke bomb', effect: 'Hits clear nearby bolts and refresh your dash.', radius: 5 },
  orchard: { advanced: true, name: 'Orchard', effect: 'Berries heal an extra heart and restore 4s more.', health: 1, seconds: 4 },
  crossing: { advanced: true, name: 'Fresh air', effect: 'Restore 8s when you enter a new region.', seconds: 8 },
  vortex: { advanced: true, name: 'Vortex', effect: 'Sweep up gems and relics within 3 tiles while dashing.', reach: 3 },
  mend: { advanced: true, name: 'Seal keeper', effect: 'Recover a heart when you take a seal.', health: 1 },
  focus: { advanced: true, name: 'Focus', effect: 'Perfect counters restore 3s per new enemy, up to 15s.', seconds: 3, limit: 5 }
};
