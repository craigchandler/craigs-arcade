import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../docs/pool/index.html', import.meta.url), 'utf8');
const game = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Run the game's actual solver, with audio, drawing and networking disabled.
function table(seat=2, send=() => {}) {
  const noop = () => {};
  const elements = {};
  const env = {
    document: {
      getElementById: id => elements[id] ??= {
        addEventListener: noop, classList: {add:noop, remove:noop, toggle:noop}, style:{},
        getContext: () => ({setTransform:noop}), getBoundingClientRect: () => ({top:690}),
        clientWidth:420, clientHeight:760
      },
      querySelectorAll: () => [], addEventListener: noop
    },
    addEventListener: noop, performance, setTimeout: noop, clearTimeout: noop,
    poolRooms: () => ({seat, connected:true, allowed:() => true, send, synced:noop})
  };
  env.window = env;
  runInNewContext(game.replace('  loop();', `
    audioEnabled = false;
    window.physics = {applyRailImpulse, collideBalls, receiveAction, createRack,
    selectRules(value) { ruleset = value; createRack(); },
    // Set up a known shot result and let the game settle, score and sync it.
    finishShot(ids, first=1) {
      executeShot(0, 0.1, true);
      stopMotion(getCue());
      firstContactId = first;
      railHitAfterContact = true;
      pottedThisShot = ids;
      for (const b of balls) if (ids.includes(b.id)) b.potted = true;
      stepPhysics();
    },
    play(preset, angle, draw) {
      setTableGeometry(preset);
      createRack();
      balls.length = 1;
      cueSpin.y = draw;
      executeShot(angle, 0.5, true);
      const cue = balls[0];
      let distance = 0;
      for (let i = 0; i < 1200 && state === 'moving'; i++) {
        const x = cue.x, y = cue.y;
        stepPhysics();
        distance += Math.hypot(cue.x-x, cue.y-y);
      }
      return {lengths:distance/TABLE_W, stopped:state !== 'moving' && !cue.potted};
    }};
  `), env);
  return {...env.physics, text:id => elements[id].textContent};
}

const ball = (vx, vy=0, rollX=0, rollY=0, sideSpin=0) =>
  ({x:10, y:10, vx, vy, rollX, rollY, sideSpin});
const energy = b => b.vx**2+b.vy**2+0.4*(b.rollX**2+b.rollY**2+b.sideSpin**2);

test('a square rolling cushion hit returns 82% of the incoming centre speed', () => {
  const {applyRailImpulse} = table();
  for (const speed of [0.1, 1, 5]) {
    const b = ball(-speed, 0, -speed);
    assert.ok(applyRailImpulse(b, 1, 0));
    assert.ok(Math.abs(b.vx / speed - 0.82) < 1e-10);
    assert.equal(applyRailImpulse(b, 1, 0), false);
  }
});

test('rail impacts separate the ball and dissipate total energy at varying angles and spins', () => {
  const {applyRailImpulse} = table();
  for (const normal of [0.001, 0.5, 1, 4]) {
    for (const roll of [-5, -1, 0, 1, 1.298, 2.125, 5]) {
      for (const side of [-2, 0, 2]) {
        const b = ball(1, -normal, 1, roll, side);
        const before = energy(b);
        assert.ok(applyRailImpulse(b, 0, 1));
        assert.ok(b.vy > 0 && energy(b) <= before + 1e-10);
      }
    }
  }
});

test('a small change in draw cannot add two extra cushion rebounds', () => {
  const {play} = table();
  const a = play('pub6', Math.PI/2, -0.572);
  const b = play('pub6', Math.PI/2, -0.573);
  assert.ok(a.stopped && b.stopped);
  assert.ok(Math.abs(a.lengths-b.lengths) < 0.01);
});

test('head-on ball contact transfers momentum without adding energy', () => {
  const {collideBalls} = table();
  const a = ball(1), b = ball(0);
  b.x += 2; // default pub balls are two inches in diameter
  assert.ok(collideBalls(a, b));
  assert.ok(Math.abs(a.vx+b.vx-1) < 1e-10);
  assert.ok(b.vx > 0.95 && energy(a)+energy(b) < 1);
});

test('a half-power centre shot stops in roughly three to four table lengths', () => {
  const {play} = table();
  for (const preset of ['pub6', 'pub7', 'pro9']) {
    const {lengths, stopped} = play(preset, 0, 0);
    assert.ok(stopped && lengths > 2.6 && lengths < 4, preset);
  }
});

test('House assigns both groups on a legal break and sends the remaining counts to P2', () => {
  const guest = table(2);
  const host = table(1, msg => guest.receiveAction(structuredClone(msg)));
  host.finishShot([13, 2, 9]);
  for (const {text} of [host, guest]) {
    assert.equal(text('p1Target'), 'Yellows');
    assert.equal(text('p1Count'), '5 left');
    assert.equal(text('p2Target'), 'Reds');
    assert.equal(text('p2Count'), '6 left');
    assert.match(text('p1Name'), /Turn/);
    assert.equal(text('turnLabel'), 'Player 1 · Pot Yellows');
  }
  host.finishShot([3], 9);
  assert.equal(guest.text('p2Target'), 'Reds');
  assert.equal(guest.text('p2Count'), '5 left');
  assert.equal(guest.text('p2Name'), 'You · Turn');
});

test('a new rack, a dry break and a scratch leave both groups open', () => {
  const game = table(0);
  game.finishShot([1]);
  assert.equal(game.text('p1Target'), 'Reds');
  assert.equal(game.text('p1Count'), '6 left');
  for (const pots of [[], [4, 0]]) {
    game.createRack();
    assert.equal(game.text('p1Target'), 'Open');
    game.finishShot(pots);
    assert.equal(game.text('p1Count'), 'Unassigned');
    assert.equal(game.text('p2Count'), 'Unassigned');
    assert.match(game.text('p2Name'), /Turn/);
  }
});

test('House re-spots the black on the break and only counts group balls', () => {
  let snapshot;
  const game = table(1, msg => { snapshot = msg; });
  game.finishShot([8]);
  assert.equal(snapshot.balls.find(b => b.id === 8).potted, false);
  assert.equal(game.text('p1Target'), 'Open');
  game.createRack();
  game.finishShot([8, 3]);
  assert.equal(game.text('p1Target'), 'Reds');
  assert.equal(game.text('p1Count'), '6 left');
  assert.equal(game.text('p2Count'), '7 left');
});

test('open-table modes wait for a legal pot after the break', () => {
  const game = table(0);
  for (const rules of ['wpa', 'bca', 'wepf', 'first8']) {
    game.selectRules(rules);
    const first = rules === 'first8' ? 8 : 1;
    game.finishShot([9], first);
    assert.equal(game.text('p1Target'), 'Open', rules);
    game.finishShot([1], first);
    assert.equal(game.text('p1Target'), 'Reds', rules);
    assert.equal(game.text('p2Count'), '6 left', rules);
  }
});
