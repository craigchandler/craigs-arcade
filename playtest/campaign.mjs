// One continuous economy test. No starting purchases, hand-picked seeds,
// edited inventory or resets. Rehydrate from the actual save format each trip.
import { playTrip } from './expedition.mjs';
import { randomSource } from '../docs/beyond-the-map/world.mjs';
import { profile, purchase, readSave } from '../docs/beyond-the-map/progress.mjs';
import { learn, completeAtlas, suggestedSeed } from '../docs/beyond-the-map/atlas.mjs';

const rand=randomSource(64017);
let save=profile();
const summary=[];
const purchases = s => s.owned.length + [...Object.values(s.levels), ...Object.values(s.branches)].reduce((a,b)=>a+b,0);
let seed=Math.floor(rand()*1000000);
for (let trip=1;trip<=48;trip++) {
  const before=purchases(save);
  let goal=trip<=2?'short':'full';
  if (trip>3) {
    if (!save.known.includes('leaf')) goal=['leaf'];
    else if (save.levels.flask<10) goal=trip%2?['antler']:['leaf'];
    else if (!save.known.includes('tide')) goal=['tide'];
    else if (save.levels.flask<16) goal=trip%2?['leaf','tide']:['conch'];
    else if (!completeAtlas(save)) goal=['sun'];
    else if (!save.known.includes('star')) goal=['star'];
    else goal=[['antler','conch'],['leaf','tide','sun'],['plume'],['star']][trip%4];
  }
  const {r,result}=playTrip(save,seed,goal);
  // Prioritise movement, then range and a trade skill. Spend spare change
  // on the pack, instruments and branch training.
  const raise=(id,n)=>{while(save.levels[id]<n && purchase(save,id)) { /* pay for each rank */ }};
  raise('flask',2);
  raise('boots',2);
  raise('infirmary',1);
  raise('glove',1);
  if(!save.loadout.travel) purchase(save,'rush');
  raise('flask',5);
  raise('boots',4);
  if (!save.loadout.trade) purchase(save,'mapping');
  raise('blade',1);
  raise('glove',4);
  raise('flask',10);
  raise('infirmary',2);
  if (!save.loadout.guard) purchase(save,'parry');
  raise('boots',7);
  raise('rope',1);
  raise('flask',16);
  raise('boots',10);
  raise('flask',20);
  raise('glove',10);
  learn(save,'survivor');
  raise('pack',10);
  summary.push({trip,seed,goal:String(goal),outcome:r.outcome,earned:result.amount,purchases:purchases(save)-before,
    health:save.health,bank:save.bank,seconds:Math.round(r.time),contract:!!result.contract});
  seed=suggestedSeed(Math.floor(rand()*1000000),save,r);
  save=readSave(JSON.parse(JSON.stringify(save)));
}
console.table(summary);
console.log({safe:summary.filter(row=>row.outcome==='home').length,contracts:save.contracts,levels:save.levels,
  discoveries:save.known.length,loadout:save.loadout,path:save.path,guardianWins:save.stats.bosses,
  northStar:save.known.includes('star'),firstStar:summary.find(row=>row.goal==='star' && row.outcome==='home')?.trip});
