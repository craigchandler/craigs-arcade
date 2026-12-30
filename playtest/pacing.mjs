// Compare early purchases on the same routes, without needing a full bag or a seal.
import { playTrip } from './expedition.mjs';
import { randomSource } from '../docs/beyond-the-map/world.mjs';
import { profile, purchase } from '../docs/beyond-the-map/progress.mjs';
import { suggestedSeed } from '../docs/beyond-the-map/atlas.mjs';

const plans = {
  speed: ['flask','boots','rush','flask','boots','flask','boots','flask'],
  collection: ['glove','mapping','blade','pack','glove','pack','glove','pack'],
  defence: ['vest','flask','insurance','boots','flask','boots','flask','boots']
};

function campaign(start,plan) {
  const rand = randomSource(start);
  const save = profile();
  let seed = Math.floor(rand()*1000000);
  let purchases = 0, first = 0, gap = 0, longest = 0, safe = 0;
  for (let trip=1;trip<=8;trip++) {
    const {r,result} = playTrip(save,seed,8);
    if (result.safe) safe++;
    const before = purchases;
    while (purchases < plan.length && purchase(save,plan[purchases])) {
      purchases++;
      if (!first) first = trip;
    }
    gap = purchases === before ? gap+1 : 0;
    longest = Math.max(longest,gap);
    seed = suggestedSeed(Math.floor(rand()*1000000),save,r);
  }
  return {safe,first,purchases,longest};
}

for (const [build,plan] of Object.entries(plans)) {
  const runs = Array.from({length:12},(_,i) => campaign(63032+i,plan));
  const range = key => {
    const values = runs.map(run => run[key]).sort((a,b) => a-b);
    return {min:values[0], median:(values[5]+values[6])/2, max:values.at(-1)};
  };
  console.log(build, '· 8 trips per campaign · first purchase of 0 means none');
  console.table({safeReturns:range('safe'),firstPurchase:range('first'),purchases:range('purchases'),longestGap:range('longest')});
}
