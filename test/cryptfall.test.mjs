import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pack, card, start, shuffle, play, replay, effect, canStrike, canFlee, outcome, cardsNeeded} from '../docs/cryptfall/dungeon.mjs';

function deckWith(...opening) {
  return [...opening, ...pack.filter(id => !opening.includes(id))];
}

function deal(...opening) {
  return start(deckWith(...opening));
}

test('The first room takes the shuffled top four, even when all four are spades', t => {
  // Swapping each card with the first rotates the pack left by one.
  t.mock.method(Math, 'random', () => 0);
  const deck = shuffle();
  assert.deepEqual(deck, [...pack.slice(1), pack[0]]);
  for (const rules of ['custom','original']) {
    const s = start(deck, rules);
    assert.deepEqual(s.slots, ['S3','S4','S5','S6']);
    assert.deepEqual(s.deck, deck.slice(4));
  }
});

test('Cryptfall shuffles all 44 cards and illustrates both courts', () => {
  const deck = shuffle();
  assert.equal(deck.length, 44);
  assert.deepEqual(new Set(deck), new Set(pack));
  const court = pack.map(card).filter(c => c.art === 'court');
  assert.equal(new Set(court.map(c => c.name)).size, 6);
  assert.deepEqual(court.map(c => c.rank), ['J','Q','K','J','Q','K']);
  assert.equal(card('C14').rank, 'A');
  assert.ok(!pack.includes('H14') && !pack.includes('D11'));
});

test('Flee moves the whole room to the bottom and is locked until three plays', () => {
  const initial = deal('S14', 'C14', 'S13', 'S12', 'D7', 'S4', 'H2', 'S3');
  let s = play(initial, 'flee');
  assert.deepEqual(s.deck.slice(-4), initial.slots);
  assert.throws(() => play(s, 'flee'));
  for (const id of ['S4', 'H2', 'D7']) s = play(s, {id});
  assert.equal(s.room, 2);
  assert.equal(s.slots[3], 'S3');
  assert.equal(s.deck.length, 37);
  assert.ok(canFlee(s));
  assert.ok(!canFlee(play(s, {id:'S3'})));
  assert.ok(!canFlee({...s,deck:['H7']}));
});

test('Reforging caps at 12, bare hands preserve power and a final strike breaks the weapon', () => {
  let s = deal('D10','D4','S7','C14','S3');
  s = play(play(s, {id:'D10'}), {id:'D4'});
  assert.equal(s.power, 12);
  s = play(s, {id:'S7',bare:true});
  assert.equal(s.hp, 13);
  assert.equal(s.power, 12);
  s = play(s, {id:'C14'});
  assert.equal(s.hp, 11);
  assert.equal(s.power, 10);
  s = play({...s,power:1}, {id:'S3'});
  assert.equal(s.hp, 9);
  assert.equal(s.weapon, null);
  assert.equal(s.power, 0);
});

test('Potions are capped, even when the first is wasted, and refresh next room', () => {
  let s = deal('H10','S9','H8','H7');
  for (const id of ['H10','S9','H8']) s = play(s,{id});
  assert.equal(s.hp,11);
  assert.equal(play(s,{id:'H7'}).hp,18);
  assert.equal(play({...s,hp:19},{id:'H7'}).hp,20);
});

test('The last two cards must both be played and lethal damage takes priority', () => {
  const s = {...start(['D7','H5','S2','C10','S14']),room:14};
  const final = ['D7','H5','S2'].reduce((s,id) => play(s,{id}),s);
  assert.equal(final.room,15);
  assert.equal(cardsNeeded(final),2);
  const last = play(final,{id:'C10'});
  assert.equal(outcome(last),null);
  assert.equal(outcome(play(last,{id:'S14'})), 'Victory');
  const lost = play({...last,hp:1},{id:'S14'});
  assert.equal(outcome(lost),'Defeat');
  assert.throws(() => play(lost, 'flee'));
});

test('Replaying a save recovers the room and undo state, rejecting damaged runs', () => {
  const deck = deckWith('S11','D7','C6','H5');
  const moves = [{id:'D7'},{id:'S11'},{id:'H5'}];
  const s = replay({deck,moves});
  assert.equal(s.room,2);
  assert.equal(s.hp,20);
  assert.deepEqual(s,play(replay({deck,moves:moves.slice(0,2)}),moves[2]));
  assert.throws(() => replay({deck:deck.slice(1),moves}));
  assert.throws(() => replay({deck,moves:[moves[0],moves[0]]}));
  assert.throws(() => replay({deck,moves:[{id:'H11'}]}));
});

test('Original limits follow only armed hits, including equal ranks, across rooms and flight', () => {
  const deck = deckWith('D10','S6','C6','S7','H5','D2','C4','S8','S5','C9','D3');
  const moves = [{id:'D10'}, {id:'S6'}, {id:'C6'}];
  const room = replay({deck, moves, rules:'original'});
  assert.equal(room.room, 2);
  assert.equal(room.power, 10);
  assert.equal(room.limit, 6);
  assert.equal(room.hp, 20);
  assert.throws(() => play(room,{id:'S7'}), /exceeds/);
  const unarmed = play(room,{id:'S7',bare:true});
  assert.equal(unarmed.limit, 6);
  assert.equal(unarmed.hp, 13);
  assert.equal(unarmed.power, 10);
  assert.equal(play(unarmed,{id:'C4'}).limit, 4);
  const fled = play(room,'flee');
  assert.equal(fled.limit,6);
  assert.throws(() => play(fled,{id:'S8'}), /exceeds/);
  const hit = play(fled,{id:'S5'});
  assert.equal(hit.limit,5);
  assert.equal(hit.weapon,'D10');
  assert.deepEqual(replay({deck,moves:[...moves,'flee',{id:'S5'}],rules:'original'}),hit);
  assert.deepEqual(replay({deck,moves:[...moves,'flee'],rules:'original'}),fled);
});

test('Replacing a weapon can lower power and resets the Original rank limit', () => {
  let s = start(['D9','S2','D3','C14','H3'],'original');
  for (const id of ['D9','S2','D3']) s = play(s,{id});
  assert.equal(s.limit,null);
  assert.equal(s.power,3);
  assert.equal(s.weapon,'D3');
  assert.ok(canStrike(s,'C14'));
  const next = play(s,{id:'C14'});
  assert.equal(next.hp,9);
  assert.equal(next.limit,14);
  assert.equal(next.power,3);
  assert.equal(next.weapon,'D3');
  assert.equal(play(next,{id:'H3'}).limit,14);
});

test('Only Custom gains power by combining diamonds, and every armed hit costs power', () => {
  const s = play(deal('D3','S2','D10','C14'),{id:'D3'});
  const blocked = play(s,{id:'S2'});
  assert.equal(blocked.hp,20);
  assert.equal(blocked.power,1);
  assert.equal(blocked.limit,null);
  assert.equal(play(blocked,{id:'D10'}).power,11);
  const broken = play(blocked,{id:'C14'});
  assert.equal(broken.hp,7);
  assert.equal(broken.power,0);
  assert.equal(broken.weapon,null);
  assert.equal(play(broken,{id:'D10'}).power,10);
});

test('Combat previews and resolved damage agree across every monster, power and rank limit', () => {
  for (const rules of ['original','custom']) {
    const limits = rules === 'original' ? [null, ...Array.from({length:13},(_,i) => i+2)] : [null];
    for (const limit of limits) {
      for (let power = 0; power <= (rules === 'original' ? 10 : 12); power++) {
        if (rules === 'original' && (power === 1 || (!power && limit))) continue;
        for (const id of pack.filter(id => 'SC'.includes(id[0]))) {
          const rank = Number(id.slice(1));
          const s = {...start([id,'H4','H5','H6','H7'],rules), power, limit,
            weapon:power ? 'D'+Math.min(10,Math.max(2,power)) : null};
          const allowed = power > 0 && (limit === null || rank <= limit);
          assert.equal(canStrike(s,id),allowed);
          if (power) {
            const bare = play(s,{id,bare:true});
            assert.equal(bare.hp,20-rank);
            assert.equal(bare.power,power);
            assert.equal(bare.limit,limit);
          }
          if (power && !allowed) {
            assert.throws(() => play(s,{id}), /exceeds/);
            assert.throws(() => effect(s,id), /exceeds/);
            continue;
          }
          const hit = play(s,{id});
          const preview = effect(s,id);
          assert.equal(hit.hp,20-Math.max(rank-power,0));
          assert.equal(hit.hp,20+preview.health);
          assert.equal(hit.power,power+preview.power);
          assert.equal(hit.power,rules === 'original' ? power : Math.max(0,power-2));
          assert.equal(hit.limit,rules === 'original' && power ? rank : null);
        }
      }
    }
  }
});

test('Both modes enforce potion, movement, carry and final-room rules', () => {
  for (const rules of ['original','custom']) {
    const s = start(['S8','H3','H10','H2','C14'],rules);
    const hurt = play(s,{id:'S8'});
    assert.equal(hurt.hp,12);
    assert.equal(hurt.taken,1);
    assert.ok(!canFlee(hurt));
    const healed = play(hurt,{id:'H3'});
    assert.equal(healed.hp,15);
    assert.throws(() => play(healed,{id:'H3'}));
    const final = play(healed,{id:'H10'});
    assert.equal(final.hp,15);
    assert.equal(final.drank,false);
    assert.equal(final.slots[3],'H2');
    assert.equal(cardsNeeded(final),2);
    assert.ok(!canFlee(final));
    const last = play(final,{id:'H2'});
    assert.equal(last.hp,17);
    assert.equal(outcome(last),null);
    assert.equal(outcome(play(last,{id:'C14'})),'Victory');
    assert.equal(outcome(play({...last,hp:14},{id:'C14'})),'Defeat');
    const fatal = play({...healed,hp:1,slots:[null,null,'C14','H2']},{id:'C14'});
    assert.equal(fatal.room,1);
    assert.deepEqual(fatal.deck,healed.deck);
    assert.equal(outcome(fatal),'Defeat');
  }
});

test('Legacy saves remain Custom, invalid modes and impossible action histories fail closed', () => {
  const deck = deckWith('S11','D7','C6','H5');
  const legacy = {deck,moves:[{id:'D7'},{id:'C6'},{id:'S11'}]};
  assert.deepEqual(replay(legacy),replay({...legacy,rules:'custom'}));
  assert.equal(replay(legacy).power,3);
  assert.throws(() => replay({...legacy,rules:'original'}), /exceeds/);
  assert.throws(() => replay({...legacy,rules:'unknown'}), /Unknown/);
  for (const action of [{id:'C6',bare:true},{id:'D7',bare:true},{id:'C6',bare:'false'}]) {
    assert.throws(() => replay({deck,moves:[action]}));
  }
});

// Recorded winning runs. A leading ! means a voluntary or forced bare-handed hit.
for (const [rules, health, order, route] of [
  ['original', 18,
    'S11 D7 C6 H5 C14 H8 H9 H4 S12 D4 H2 D3 H10 S10 H6 S14 C8 D9 D8 D5 D6 C10 S8 C11 D2 C2 C5 S6 C12 S3 S13 C9 C4 D10 C7 C13 C3 S5 S2 S7 S9 H3 H7 S4',
    'D7 S11 C6 flee H4 D4 S12 flee D9 S14 H6 flee C11 C10 S8 S6 C5 !C2 flee C4 D10 C9 flee S9 S7 H3 H7 S4 S2 flee D3 S10 H10 flee S3 D6 S13 flee C7 S5 H8 D8 C14 H5 flee C13 C12 !C3 C8 H2 D2 H9 D5'],
  ['custom', 20,
    'S11 D7 C6 H5 C10 H4 D9 S7 S4 H7 H3 D10 S8 D3 H2 H9 C7 C3 S10 D6 C14 S6 C12 S14 D4 S3 S12 C13 H8 S13 S2 D8 S9 C2 C4 C11 D2 C8 H6 C5 D5 C9 H10 S5',
    'flee D9 C10 S7 flee S8 D10 H2 flee C14 S10 S6 D6 C12 S14 D4 S12 C13 flee S9 C4 D8 C11 D2 !C2 flee S11 C9 S5 C6 D7 H5 flee C7 D3 H3 flee S13 C5 H6 C8 D5 !S2 !S4 H7 H4 !C3 !S3 H9 H8 H10']
]) {
  test('A complete '+rules+' run accounts for every card through undo and reload', () => {
    const deck = order.split(' ');
    const moves = [];
    const played = [];
    let s = start(deck,rules);
    for (const step of route.split(' ')) {
      const action = step === 'flee' ? step : {id:step.replace(/^!/,''),bare:step.startsWith('!')};
      const before = s;
      s = play(s,action);
      if (action !== 'flee') played.push(action.id);
      assert.deepEqual([...s.deck,...s.slots.filter(Boolean),...played].sort(),[...pack].sort());
      assert.deepEqual(replay({deck,rules,moves}),before);
      moves.push(action);
      assert.deepEqual(replay({deck,rules,moves}),s);
    }
    assert.equal(played.length,44);
    assert.equal(s.room,15);
    assert.equal(s.hp,health);
    assert.equal(outcome(s),'Victory');
  });
}
