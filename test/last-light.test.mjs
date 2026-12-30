import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../docs/last-light/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Exercise the actual game loop with a manual clock and no display.
function simulate(check) {
  const noop = () => {};
  const brush = new Proxy({}, { get: () => () => brush });
  const element = () => ({
    getContext: () => brush,
    append: noop,
    replaceChildren: noop,
    close: noop,
    showModal: noop,
    classList: { toggle: noop },
  });
  runInNewContext(
    script + ';\n(' + check.toString() + ')()',
    {
      assert,
      window: {},
      location: { protocol: 'file:' },
      requestAnimationFrame: noop,
      document: { createElement: element, getElementById: element, addEventListener: noop },
    },
    { timeout: 15000 },
  );
}

test('Last Light targets the leader, splashes groups and slows within range', () => {
  simulate(() => {
    const tower = { x: 0, y: 0, rank: 1, type: 0 };
    enemies = [10, 40, 200].map((d) => ({ x: d, y: 0, d, kind: 0, life: 100 }));
    fire(tower);
    assert.equal(enemies[0].life, 100);
    assert.equal(enemies[1].life, 90);
    fire({ ...tower, type: 1 });
    assert.equal(enemies[0].life, 69);
    assert.equal(enemies[1].life, 59);
    fire({ ...tower, type: 2 });
    assert.ok(enemies[0].slow > 0 && enemies[1].slow > 0);
    assert.equal(enemies[2].life, 100);
  });
});

test('Last Light protects the budget and restores the pre-wave formation', () => {
  simulate(() => {
    selected = 0;
    buy(0);
    buy();
    buy();
    assert.equal(cash, 44);
    assert.equal(pads[0].rank, 2);
    launch();
    cash = 0;
    setup(0, true);
    assert.equal(cash, 44);
    assert.equal(pads[0].rank, 2);
    selected = 0;
    sell();
    assert.equal(cash, 136);
    assert.ok(!pads[0].rank);
  });
});

test('Last Light allows a mixed defence to clear all eight maps in 5–10 minutes each', () => {
  simulate(() => {
    assert.equal(maps.length, 8);
    for (let n = 0; n < maps.length; n++) {
      setup(n);
      // Prioritise sites covering the longest stretch of road.
      const sites = pads
        .map((p, index) => {
          let coverage = 0;
          for (let d = 1; d < length; d += 5) {
            const e = { d };
            place(e);
            assert.ok(dist(p, e) > 35, 'build site clear of path');
            if (dist(p, e) < types[0].range) coverage++;
          }
          return { index, coverage };
        })
        .sort((a, b) => b.coverage - a.coverage);
      for (let w = 1; w <= 12; w++) {
        sites.forEach(({ index }, i) => {
          selected = index;
          buy([0, 1, 2, 0][i % 4]);
        });
        launch();
        assert.equal(queue.includes(3), w % 4 === 0);
        for (let i = 0; active && i < 3000; i++) tick(step);
        assert.ok(!active && hp > 0, maps[n][0] + ' wave ' + w);
      }
      assert.ok(finished && best(n) > 0);
      assert.ok(elapsed >= 300 && elapsed <= 600, maps[n][0] + ' took ' + elapsed);
    }
  });
});
