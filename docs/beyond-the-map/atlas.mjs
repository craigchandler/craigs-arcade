import {combat,elements,sealQuests,loot,monsters,hazards} from './data.mjs';

export const skies = {
  clear: {name:'Clear skies', note:'Open trails and ordinary patrols. Look for the turquoise waystone.'},
  migration: {name:'Great migration', note:'Hunting packs roam together. Look for treasure in the clearings they left behind.'},
  gold: {name:'Gold rush', note:'Rich gold veins have drawn extra elite guards. Counter a gold-crested foe for a nugget.'},
  fog: {name:'Ghost fog', note:'The fog hides distant paths. Look for rare ghost lights at distant waystones.'},
  flood: {name:'Flash flood', note:'Water cuts across side trails. Find a dry route or build a bridge with an Engineer.'},
  moon: {name:'Blood moon', note:'More gold-crested elites attack twice. Gems and relics sell for 25% more at camp.'}
};
export const skyFor = seed => Object.keys(skies)[seed % Object.keys(skies).length];

export const guardians = {
  stag: { name:'Briar King', colour:'#ace979', prize:'antler', hearts:2, cycle:['rush','roots','rush'],
    note:'Sidestep the charge, then dodge roots that sprout where you stood.' },
  crab: { element:'frost', name:'Tideclaw', colour:'#82faff', prize:'conch', hearts:2, cycle:['twin','fan','twin'],
    note:'Wait for the gap between two rolling waves. Stay between the jets.' },
  bird: { element:'fire', name:'Pyrelark', colour:'#ffab55', prize:'plume', hearts:3, cycle:['rain','rush','fan'],
    note:'Leave the three fire marks before the dive. Dash across the fan of sparks.' },
  oracle: { element:'storm', name:'The Astronomer', colour:'#f4bbff', prize:'star', hearts:3, cycle:['orbit','roots','twin','rain'],
    note:'Look for gaps in the starburst. Its next strike changes after each opening.' }
};
export const patterns = {
  rush:{name:'Charge', time:1.1, range:5.8},
  roots:{element:'venom', name:'Roots', time:1.05, radius:1.5, duration:2.1},
  fan:{name:'Volley', range:8, time:1.08, rays:[-0.92,-0.46,0,0.46,0.92]},
  twin:{element:'frost', name:'Double wave', time:1.14, range:6.1, waveSpeed:4.4},
  rain:{element:'fire', name:'Firefall', time:1.15, radius:1.25, duration:1.2},
  orbit:{element:'storm', range:8, name:'Starburst', time:1.25, rays:Array.from({length:10},(_,i) => i*Math.PI/5)}
};

// Lingering fields retain the attack that created them even if the
// guardian has since changed its attack or been interrupted.
export function attackElement(source,attack) {
  return patterns[attack]?.element ?? guardians[source]?.element ??
    monsters[source]?.element ?? hazards[source]?.element;
}

export function boltSpeed(kind,attack) {
  return elements[attackElement(kind,attack)]?.boltSpeed ?? combat.boltSpeed;
}

export const books = [
  {name:'Lost regalia', keys:['crown','moon','pearl'], building:'Vault', effect:'Rescue keeps at least 45% unless you play High stakes.'},
  {name:'Guardian trophies', keys:['antler','conch','plume'], building:'Totem', effect:'Start with one shield.'},
  {name:'Haunted instruments', keys:['bell','lyre','horn'], building:'Beacon', effect:'Cursed finds give 6s more.'}
];
export const buildings = [
  ...books.map(b=>({...b,ready:s=>b.keys.every(id=>s.known.includes(id)),goal:'Complete '+b.name})),
  {building:'Supply cart',goal:'Finish 4 contracts',ready:s=>s.contracts>=4,effect:'Your first berry restores 4s more.'},
  {building:'Watchtower',goal:'Study 5 species',ready:s=>studied(s)>=5,effect:'Your map reveals the closest waystone before departure.'},
  {building:'Orrery',goal:'Bank the North Star',ready:s=>s.known.includes('star'),effect:'Start with a free emergency dash charge.'}
];
export const studied = save => Object.values(save.research).filter(n=>n>=3).length;
export const completeAtlas = s => sealQuests.every(q=>s.known.includes(q.seal));

export const cargo = r => r.bag.filter(k=>!loot[k].refresh).length+r.fused;
const tasks = [
  ['Supply run', 'Bring back six treasures', 14, r=>cargo(r)>=6],
  ['Gem sampler','Collect three kinds of gem',16,r=>r.gems.size>=3],
  ['Trail scout','Visit four clearings',17,r=>r.visits.size>=4],
  ['Close call','Land a perfect counter',18,r=>r.counters>0],
  ['Field notes','Stun three different foes',20,r=>r.tags>=3],
  ['Light foot','Return with five treasures and no hits',24,r=>r.hits===0 && cargo(r)>=5],
  ['Seal courier','Bring back any seal',30,r=>r.bag.some(k=>loot[k].seal)],
  ['Pilgrim','Visit two waystones',32,r=>r.perks.length>=2],
  ['Night courier','Bank a cursed relic',45,r=>r.bag.some(k=>loot[k].curse)],
  ['Big game','Break a guardian’s armour',50,r=>r.defeated.length>0]
];
// Keep replaying a favourite map worthwhile, but require a relic to
// earn another contract payment once the original job has been paid.
const relicHunt = {name:'Relic hunt', goal:'Bring back any relic', coins:18,
  replay:true, done:r=>r.bag.some(k=>loot[k].relic)};

export function contractFor(seed,s) {
  if (s.paidSeeds.includes(seed)) return relicHunt;
  const count = completeAtlas(s) ? tasks.length : s.known.includes('leaf') ? 8 : 6;
  const [name,goal,coins,done] = tasks[(Math.floor(seed/6)+seed%6)%count];
  return {name,goal,coins,done};
}

// Offer a change of weather and objective after each expedition. Keep
// explicit seeds and replays untouched, even if the contract pool expands.
export function suggestedSeed(seed,save,last) {
  const paid = new Set(save.paidSeeds);
  for (let i=0;i<1000000;i++) {
    const candidate = (seed+i)%1000000;
    if (!paid.has(candidate) && skyFor(candidate) !== last.weather &&
        contractFor(candidate,save).name !== last.contract.name) return candidate;
  }
  return seed;
}

// Three linked techniques in each specialisation. Only one branch is active.
export const paths = {
  explorer:{name:'Explorer',icon:'map',steps:[
    ['Wayfinder','See waystones and secret passages on the map.',s=>s.trips>=2,'Make two trips'],
    ['Far sight','See 3 m further, even in fog.',s=>s.known.includes('shrine'),'Visit a waystone'],
    ['Hidden trails','Reveal vault paths. Crossing each secret entrance restores 5s.',s=>s.known.includes('crown'),'Bank a Lost crown']]},
  survivor:{name:'Survivalist',icon:'flask',steps:[
    ['Rations','Gain 4s once when supplies hit zero.',s=>s.trips>=2,'Make two trips'],
    ['Herbalist','Your first berry heals an extra heart.',s=>s.known.includes('fruit'),'Find wild berries'],
    ['Last stand','Survive one fatal blow with one heart and a fresh dash.',s=>s.best>=100,'Bank 100 in one trip']]},
  acrobat:{name:'Acrobat',icon:'dash',steps:[
    ['Roll','Gain a brief guard after dashing.',s=>s.stats.counters>=1,'Perfect counter once'],
    ['Momentum','A perfect counter restores 1s per foe, up to 6s.',s=>s.stats.counters>=6,'Land six perfect counters'],
    ['Chain','Bank a spare dash on a perfect counter.',s=>s.stats.counters>=15,'Land 15 perfect counters']]},
  hunter:{name:'Treasure hunter',icon:'gem',steps:[
    ['Appraiser','Mark valuable finds on the explored map.',s=>s.best>=30,'Bank 30 in one trip'],
    ['Sorting','Fit two more items once you collect three gem types.',s=>s.stats.hauls>=3,'Bank six treasures three times'],
    ['Gem press','Three matching gems fuse into a jewel worth their sum plus 5.',s=>s.stats.hauls>=8,'Bank six treasures eight times']]},
  trapper:{name:'Trapper',icon:'rope',steps:[
    ['Decoy','Dash to leave a lure for 1.4s. Recharges in 10s.',s=>studied(s)>=1,'Study one species'],
    ['Barbed wire','Stuns last 1s longer.',s=>studied(s)>=3,'Study three species'],
    ['False trail','Lures last 3s and also distract the curse hunter.',s=>studied(s)>=6,'Study six species']]},
  engineer:{name:'Engineer',icon:'hammer',steps:[
    ['Pontoon','Build bridges across flooded trails on approach.',s=>s.contracts>=1,'Complete a contract'],
    ['Winch','Open the blue return gates in both directions.',s=>s.contracts>=4,'Complete four contracts'],
    ['Star key','Open the ancient supply caches at all three seals for a shield.',s=>s.contracts>=8 && s.known.includes('tide'),'Finish eight contracts and bank the Tide seal']]}
};
export const fees = [45,115,240];
export const technique = (r,id,rank=1) => r.path===id && r.rank>=rank;
export function learn(s,id) {
  if (!Object.hasOwn(paths,id)) return false;
  const n=s.branches[id], price=fees[n];
  if (!price || s.bank<price || !paths[id].steps[n][2](s)) return false;
  s.bank-=price;
  s.branches[id]++;
  s.path=id;
  return true;
}
export function specialise(s,id) {
  if (!Object.hasOwn(paths,id) || !s.branches[id]) return false;
  s.path=s.path===id ? '' : id;
  return true;
}

// Optional single-trip feats after the observatory. They don't increase
// player stats. The four pennants at camp record the completed challenges.
export const feats={
  courier:{name:'Untouched',goal:'Bank two different seals without taking a hit.',done:r=>!r.hits && r.bag.filter(k=>loot[k].seal).length>=2},
  choir:{name:'Ghost choir',goal:'Bring home two cursed instruments together.',done:r=>r.bag.filter(k=>loot[k].curse).length>=2},
  crown:{name:'Three crowns',goal:'Defeat all three regional guardians in one trip.',done:r=>['stag','crab','bird'].every(id=>r.defeated.includes(id))},
  eclipse:{name:'Eclipse',goal:'Return with the North Star on a Blood moon.',done:r=>r.weather==='moon' && r.bag.includes('star')}
};
