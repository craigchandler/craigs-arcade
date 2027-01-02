import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pack, card, start, shuffle, play, replay, canFlee, outcome, cardsNeeded} from '../docs/cryptfall/dungeon.mjs';

function deal(...opening) {
  return start([...opening, ...pack.filter(id => !opening.includes(id))]);
}

test('Cryptfall deals the four suits from a 44-card pack and illustrates both courts', () => {
  for (const first of [true, false]) {
    const deck = shuffle(first);
    assert.equal(deck.length, 44);
    assert.deepEqual(new Set(deck), new Set(pack));
    assert.equal(new Set(deck.slice(0,4).map(id => id[0])).size, 4);
  }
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
  const deck = shuffle(true);
  const moves = [{id:'D7'},{id:'S11'},{id:'H5'}];
  const s = replay({deck,moves});
  assert.equal(s.room,2);
  assert.equal(s.hp,20);
  assert.deepEqual(s,play(replay({deck,moves:moves.slice(0,2)}),moves[2]));
  assert.throws(() => replay({deck:deck.slice(1),moves}));
  assert.throws(() => replay({deck,moves:[moves[0],moves[0]]}));
  assert.throws(() => replay({deck,moves:[{id:'H11'}]}));
});
