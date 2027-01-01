import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../docs/pool/index.html', import.meta.url), 'utf8');
const game = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Run the game's actual solver, with audio, drawing and networking disabled.
function table() {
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
    poolRooms: () => ({seat:2, allowed:() => true, send:noop})
  };
  env.window = env;
  runInNewContext(game.replace('  loop();', `
    audioEnabled = false;
    window.physics = {applyRailImpulse, collideBalls, play(preset, angle, draw) {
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
  return env.physics;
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
