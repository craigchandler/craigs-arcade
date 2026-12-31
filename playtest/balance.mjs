// Run from the repository root with node playtest/balance.mjs.
import { expedition } from './expedition.mjs';
import { capacity } from '../docs/beyond-the-map/progress.mjs';
import { upgrades } from '../docs/beyond-the-map/data.mjs';

const seeds = [42,811,1928,8055,771,85025,303,3321,102024,24357,25000,5678,
  ...Array.from({length:24},(_,i) => i+12)];
const basic = { boots:2, flask:2, pack:1, glove:1 };
const early = { boots:4, flask:5, pack:2, glove:4, blade:1 };
const mid = { boots:6, flask:12, pack:4, glove:6, blade:1, rope:1 };
const full = Object.fromEntries(Object.entries(upgrades).map(([id,def]) => [id,def.costs.length]));
const scout = {travel:'scope',guard:'cloak',trade:'mapping'};
const runner = {travel:'rush',guard:'snare',trade:'bounty'};
const retrace = {travel:'retrace',guard:'parry',trade:'curator'};
const risk = {travel:'reserve',guard:'deflect',trade:'gamble'};
// Use the same worlds and inputs at successive stages of progression.
const builds = process.argv[2]==='seals' ? [
  ['Fresh',['leaf'],{}], ['Basic gear',['leaf'],basic],
  ['Early gear',['tide'],early], ['Mid gear',['tide'],mid],
  ['Mid gear',['sun'],mid], ['Max gear',['sun'],full]
] : [
  ['Short trip', 'short', {}],
  ['Fresh', 'full', {}],
  ['Fresh, no dash', 'full', {}, {}, false],
  ['Basic gear', 'full', basic],
  ['Early gear', 'full', early],
  ['Fresh', ['leaf'], {}],
  ['Basic, no dash', ['leaf'], basic, {}, false],
  ['Scout', ['leaf'], early, scout],
  ['Runner', ['leaf'], early, runner],
  ['Mid gear', ['tide'], mid],
  ['Dealer', ['leaf','tide'], mid, retrace],
  ['Max gear', ['leaf','tide','sun'], full],
  ['Dealer', ['leaf','tide','sun'], full, retrace],
  ['Gambler', ['leaf','tide','sun'], full, risk],
  ['Max gear, no dash', ['leaf','tide','sun'], full, {}, false]
];

for (const [build,goals,gear,loadout={},careful=true] of builds) {
  const hauls = [];
  let wins = 0, coins = 0, seconds = 0, left = 0, hearts = 0, timedOut = 0, caught = 0;
  for (const seed of seeds) {
    const {r,result} = expedition(seed,gear,careful,goals,loadout);
    coins += result.amount;
    if (r.outcome === 'supplies') timedOut++;
    else if (!result.safe) caught++;
    const achieved = goals === 'full' ? r.bag.length === capacity(r) :
      goals === 'short' ? r.bag.length >= 6 : goals.every(id => r.bag.includes(id));
    if (result.safe && achieved) {
      wins++;
      hauls.push(result.amount);
      seconds += r.time;
      left += r.supplies;
      hearts += r.player.health;
    }
  }
  hauls.sort((a,b) => a-b);
  const median = wins ? (hauls[Math.floor((wins-1)/2)]+hauls[Math.floor(wins/2)])/2 : '–';
  const won = n => wins ? Math.round(n/wins*10)/10 : '–';
  const goal = Array.isArray(goals) ? goals.join('+') : goals;
  console.log(build, goal, {
    bankedGoal:wins+'/'+seeds.length, timedOut, caught, coinsPerTrip:Math.round(coins/seeds.length),
    medianHaul:median, heartsPerWin:won(hearts), duration:won(seconds), spareSeconds:won(left)
  });
}
