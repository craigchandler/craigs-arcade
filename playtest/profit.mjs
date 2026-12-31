// Compare income per minute, holding gear fixed after the first trip.
// Use the same routes and seeds for each build, including rescues in all totals.
import assert from 'node:assert/strict';
import { playTrip, gather } from './expedition.mjs';
import { profile } from '../docs/beyond-the-map/progress.mjs';
import { randomSource } from '../docs/beyond-the-map/world.mjs';
import { suggestedSeed } from '../docs/beyond-the-map/atlas.mjs';

const builds = {
  starter: {},
  basic: {boots:2,flask:2,pack:1,glove:1},
  early: {boots:4,flask:5,pack:2,glove:4,blade:1},
  mid: {boots:6,flask:12,pack:4,glove:6,blade:1,rope:1}
};
const [build='starter', mode='seeds'] = process.argv.slice(2);
assert.ok(Object.hasOwn(builds,build), 'Use starter, basic, early or mid');
const start = () => profile({trips:1, levels:builds[build], known:build==='mid' ? ['leaf'] : []});
const pause = 3; // assumed seconds to tap through the results between trips

const routes = {
  nearby:gather(6), farther:gather(6,true), seal:['leaf'], bell:['bell'], guardian:['antler']
};
if (build==='mid') Object.assign(routes,{tide:['tide'],twoSeals:['leaf','tide']});

function compare(seeds) {
  const results = {};
  const plans = {quick:gather(2),four:gather(4),five:gather(5),...routes,eight:gather(8)};
  for (const [name,plan] of Object.entries(plans)) {
    let coins=0, seconds=0, home=0, furthest=0;
    for (const seed of seeds) {
      const {r,result} = playTrip(start(),seed,plan);
      coins += result.amount;
      seconds += r.elapsed;
      home += Number(result.safe);
      furthest += r.furthest;
    }
    // A ratio of totals gives short and long attempts their true time cost.
    const rate = delay => (60*coins/(seconds+delay*seeds.length)).toFixed(1);
    results[name] = {home:home+'/'+seeds.length, meanMetres:(furthest/seeds.length).toFixed(1),
      coinsPerTrip:(coins/seeds.length).toFixed(1), perMin:rate(pause), noPause:rate(0), sixSecPause:rate(6)};
  }
  console.table(results);
}

// Real sequences of suggested worlds. Keep the journal, contracts and camp
// buildings, but make no purchases. An unfinished haul at ten minutes pays zero.
function sessions() {
  const results = {};
  for (const [name,plan] of Object.entries(routes)) {
    let trips=0, home=0, coins=0;
    for (let i=0;i<6;i++) {
      const random = randomSource(303100+i);
      const save = start();
      let elapsed=0, seed=Math.floor(random()*1000000);
      while (elapsed<600) {
        const {r,result} = playTrip(save,seed,plan);
        elapsed += r.elapsed;
        if (elapsed>600) break;
        coins += result.amount;
        home += Number(result.safe);
        trips++;
        seed = suggestedSeed(Math.floor(random()*1000000),save,r);
        elapsed += pause;
      }
    }
    results[name] = {home:home+'/'+trips, meanCoinsInTenMinutes:(coins/6).toFixed(1)};
  }
  console.table(results);
}

// Deliberately favourable routes. Keep the same save for ten attempts so
// changes to the contract pool and any future replay rules take effect.
function replays() {
  const results = {};
  for (const [name,seed,plan] of [
    ['quick',8895,gather(2)],['five',17645,gather(5)],['nearby',57,routes.nearby],
    ['bell',94205,routes.bell],['seal',2,routes.seal],['guardian',29,routes.guardian]
  ]) {
    const save = start();
    let elapsed=0, contracts=0, first=0;
    for (let i=0;i<10;i++) {
      const {r,result} = playTrip(save,seed,plan);
      if (!i) first=result.amount;
      elapsed += r.elapsed+pause;
      contracts += result.contract;
    }
    results[name] = {seed,first,contractCoins:contracts,bank:save.bank,perMin:(save.bank*60/elapsed).toFixed(1)};
  }
  console.table(results);
}

console.log(build, mode, '·', pause, 'seconds between expeditions');
if (mode==='sessions') sessions();
else if (mode==='replays') replays();
else {
  assert.ok(['seeds','extended'].includes(mode), 'Use seeds, extended, sessions or replays');
  const starts = mode==='seeds' ? [0] : [0,8856,17640,94140];
  compare(starts.flatMap(first => Array.from({length:72},(_,i) => first+i)));
}
