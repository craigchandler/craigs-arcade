import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../docs/block-bloom/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

// Drive the real pointer handlers on a grid with 36px squares and 4px gaps.
function game(check, height = 640) {
  const elements = {};
  const element = () => ({
    dataset: {}, children: [], clientLeft: 2,
    style: {setProperty(name, value) { this[name] = value; }},
    classList: {
      names: new Set(),
      add(name) { this.names.add(name); },
      remove(name) { this.names.delete(name); },
      toggle(name, on) { if (on) this.add(name); else this.remove(name); }
    },
    appendChild(child) { this.children.push(child); child.parentElement = this; return child; },
    replaceChildren(...items) { this.children = items; },
    cloneNode: element, setAttribute() {}, setPointerCapture() {}, close() {},
    getBoundingClientRect: () => ({left:10, top:100, width:336, right:346, bottom:436})
  });
  const find = key => elements[key] ??= element();
  find('main').appendChild(find('#ghost'));
  const touch = (clientX,clientY) => ({pointerId:1, isPrimary:true, pointerType:'touch', clientX, clientY});
  runInNewContext(script + ';\n(' + check.toString() + ')()', {
    assert, touch, window:{}, innerHeight:height,
    document:{querySelector:find, createElement:element},
    getComputedStyle: () => ({paddingLeft:'8px', columnGap:'4px'})
  });
}

test('new rounds and restarts have 64 empty squares and keep the best score', () => {
  game(() => {
    assert.deepEqual(grid, Array(64).fill(0));
    select(0);
    board.onclick(touch(158,128));
    assert.equal(score,3);
    $('#restart').onclick();
    assert.deepEqual(grid, Array(64).fill(0));
    assert.equal(score,0);
    assert.equal(best,3);
    assert.equal(hand.filter(Boolean).length,3);
  });
});

test('touch lifts board-sized squares and release commits the last visible preview', () => {
  game(() => {
    tray.children[0].onpointerdown(touch(80,550));
    assert.equal(ghost.style['--cell'],'36px');
    assert.equal(ghost.children.length,3);
    window.onpointermove(touch(158,338));
    const preview = tiles.flatMap((tile,i) => tile.classList.names.has('preview') ? [i] : []);
    assert.deepEqual(preview,[34,35,36]);
    assert.ok(grid.every(v => !v));
    window.onpointerup(touch(181,338));
    assert.deepEqual(grid.flatMap((v,i) => v ? [i] : []),preview);
    assert.equal(ghost.hidden,true);
  });
});

test('tall pieces reach the bottom in landscape and blocked or cancelled drops cost nothing', () => {
  game(() => {
    hand[0] = piece('11111',5,1);
    render();
    tray.children[0].onpointerdown(touch(420,250));
    window.onpointermove(touch(38,440));
    assert.deepEqual(drag.ids,[24,32,40,48,56]);
    window.onpointercancel(touch(38,440));
    assert.ok(grid.every(v => !v));
    grid[40] = 1;
    tray.children[0].onpointerdown(touch(420,250));
    window.onpointermove(touch(38,440));
    assert.ok(ghost.classList.names.has('blocked'));
    window.onpointerup(touch(38,440));
    assert.equal(grid.filter(Boolean).length,1);
    assert.equal(score,0);
    assert.ok(hand[0]);
  }, 450);
});
