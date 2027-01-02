import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import {piece, deal, fit as fitOn, lines, settle, stuck} from '../docs/block-bloom/rules.mjs';

const html = readFileSync(new URL('../docs/block-bloom/index.html', import.meta.url), 'utf8');
const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^import .*$/gm,'');

// Drive the real pointer handlers on a grid with 36px squares and 4px gaps.
function game(check, height = 640, random = Math.random) {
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
    piece, deal:()=>deal(random), fitOn, lines, settle, stuck, attachOnline:callbacks=>({...callbacks,canMove:()=>true}),
    document:{querySelector:find, createElement:element},
    getComputedStyle: () => ({paddingLeft:'8px', columnGap:'4px'})
  });
}

test('new rounds and restarts have 64 empty squares and keep the best score', () => {
  game(() => {
    assert.deepEqual(grid, Array(64).fill(0));
    const size = hand[0].blocks.length;
    select(0);
    board.onclick(touch(158,128));
    assert.equal(score,size);
    $('#restart').onclick();
    assert.deepEqual(grid, Array(64).fill(0));
    assert.equal(score,0);
    assert.equal(best,size);
    assert.equal(hand.filter(Boolean).length,3);
  });
});

test('the first hand and each restart draw three fresh random pieces', () => {
  let draws = 0;
  game(() => {
    assert.deepEqual(Array.from(hand,p => p.blocks.length),[1,1,1]);
    $('#restart').onclick();
    assert.deepEqual(Array.from(hand,p => p.blocks.length),[9,9,9]);
  }, 640, () => draws++ < 9 ? 0 : .999);
});

test('touch lifts board-sized squares and release commits the last visible preview', () => {
  game(() => {
    hand[0] = piece('111',2);
    render();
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

test('a single line bursts in the original colours with no multi-line bonus', () => {
  game(() => {
    grid.fill(3,0,5);
    hand[0] = piece('111',2);
    select(0);
    place(fit(hand[0],5,0));
    assert.equal(score,13);
    assert.ok(grid.every(v => !v));
    const bursts = effects.children.filter(el => el.className === 'burst');
    assert.equal(bursts.length,8);
    assert.equal(bursts[0].dataset.c,3);
    assert.equal(bursts[7].dataset.c,2);
    assert.equal(effects.children.at(-1).children.length,0);
    effects.children.at(-1).onanimationend();
    assert.equal(effects.children.length,0);
  });
});

test('crossing lines score both ways and burst the shared square once', () => {
  game(() => {
    for (let i=1; i<8; i++) grid[i] = grid[i*8] = 4;
    hand[0] = piece('1',1);
    select(0);
    place(fit(hand[0],0,0));
    assert.equal(score,41);
    assert.equal(best,41);
    assert.ok(grid.every(v => !v));
    assert.equal(effects.children.filter(el => el.className === 'burst').length,15);
    assert.equal(effects.children.at(-1).children[0].textContent,'+20 BONUS');
    select(1);
    assert.equal(effects.children.length,0);
  });
});

test('three rows cleared together earn 30 line points and a 60 point bonus', () => {
  game(() => {
    for (let row=0; row<3; row++) grid.fill(1,8*row,8*row+7);
    hand[0] = piece('1/1/1',3);
    select(0);
    place(fit(hand[0],7,0));
    assert.equal(score,93);
    assert.ok(grid.every(v => !v));
    assert.equal(effects.children.at(-1).children[0].textContent,'+60 BONUS');
    $('#restart').onclick();
    assert.equal(effects.children.length,0);
    assert.equal(best,93);
  });
});

test('tall pieces reach the bottom in landscape and blocked or cancelled drops cost nothing', () => {
  game(() => {
    hand[0] = piece('11111',5,1);
    render();
    tray.children[0].onpointerdown(touch(420,250));
    window.onpointermove(touch(38,440));
    assert.deepEqual(Array.from(drag.ids),[24,32,40,48,56]);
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

test('online attacks keep a held piece under control and recheck its landing squares', () => {
  game(() => {
    const player = {grid:Array(64).fill(0), score:0, out:false};
    const pieces = [piece('111',2),piece('11',3),piece('1',4)];
    online.display(player,pieces,null,[]);
    const held = tray.children[0];
    held.onpointerdown(touch(80,550));
    window.onpointermove(touch(158,338));
    player.grid[1] = 6;
    online.display(player,pieces,null,[1]);
    assert.equal(tray.children[0],held);
    assert.deepEqual(Array.from(drag.ids),[34,35,36]);
    player.grid[35] = 6;
    online.display(player,pieces,null,[35]);
    assert.equal(drag.ids,null);
    assert.ok(ghost.classList.names.has('blocked'));
    window.onpointermove(touch(158,298));
    assert.deepEqual(Array.from(drag.ids),[26,27,28]);
    let submitted;
    online.play = (slot,anchor) => {submitted = [slot,anchor];};
    window.onpointerup(touch(158,298));
    assert.deepEqual(submitted,[0,26]);
  });
});
