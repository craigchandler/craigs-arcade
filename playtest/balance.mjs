// Run from the repository root with node playtest/balance.mjs.
// Each row uses the same seeds, objectives and waystone priority.
import { expedition } from './expedition.mjs';

const seeds = [42,811,1928,8055,771,85025,303,3321,102024,24357,25000,5678];
const mid = { boots:1, pack:1, glove:1, flask:1, blade:1 };
const full = { boots:2, pack:2, glove:2, flask:2, blade:1, rope:1 };
const builds = [
  ['Fresh',{},{}],
  ['Basic gear',mid,{}],
  ['Scout',mid,{travel:'scope',guard:'cloak',trade:'mapping'}],
  ['Sprinter',mid,{travel:'rush',guard:'snare',trade:'bounty'}],
  ['Salvager',mid,{travel:'gaiters',guard:'vest',trade:'insurance'}],
  ['Forager',mid,{travel:'waders',guard:'kit',trade:'set'}],
  ['Full gear',full,{}],
  ['Dealer',full,{travel:'retrace',guard:'deflect',trade:'curator'}],
  ['Gambler',full,{travel:'reserve',guard:'parry',trade:'gamble'}],
  ['Direct',full,{travel:'gaiters',guard:'vest',trade:'insurance'},false]
];

for (const goals of [['leaf'],['leaf','tide'],['leaf','tide','sun']]) {
  console.log('Objectives:',goals.join(', '));
  const table = [];
  for (const [build,gear,loadout,careful=true] of builds) {
    let wins = 0, coins = 0, seconds = 0, bonus = 0, hearts = 0;
    for (const seed of seeds) {
      const {r,result} = expedition(seed,gear,careful,goals,loadout);
      coins += result.amount;
      if (result.safe && goals.every(id => r.bag.includes(id))) {
        wins++;
        seconds += r.time;
        hearts += r.player.health;
        bonus += result.bonus;
      }
    }
    const won = n => wins ? Math.round(n/wins*10)/10 : '–';
    table.push({ build, returns:wins+'/'+seeds.length, 'coins/trip':Math.round(coins/seeds.length),
      'bonus/win':won(bonus), 'hearts/win':won(hearts), 'seconds/win':won(seconds) });
  }
  console.table(table);
}
