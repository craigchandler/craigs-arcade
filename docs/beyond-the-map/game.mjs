import { biomes, monsters, upgrades, loot, blessings } from './data.mjs';
import { STEP, MAX_HP, profile, purchase, settle, step, createRun, value, capacity, choose, cooldown, speed, homeRoute, journalKeys } from './simulation.mjs';
import { renderer, drawMap } from './render.mjs';
import { decorate, logo } from './icons.mjs';

const $ = id => document.getElementById(id);
const storageKey = 'beyond-the-map.v1';
const sheet = $('sheet'), content = $('content');
const keys = new Set();
const input = { x:0, y:0, dash:false };
const setText = (el,text) => {
  if (el.textContent !== String(text)) el.textContent = text;
};
let save, storageOK = true;
try { save = profile(JSON.parse(localStorage.getItem(storageKey))); }
catch { save = profile(); }
function persist() {
  try { localStorage.setItem(storageKey,JSON.stringify(save)); }
  catch { storageOK = false; }
}
persist();
const nextSeed = () => Math.floor(Math.random()*1000000);
const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2,'0');
const icon = id => '<i data-icon="' + id + '"></i>';
const button = (action,label,style = 'panel') =>
  '<button class="wide ' + style + '" data-action="' + action + '">' + label + '</button>';
const row = (title,note,extra = '') =>
  '<div class="row"><div class="details">' + title + '<small>' + note + '</small></div>' + extra + '</div>';
const money = amount => icon('coin') + ' ' + amount;

let run = createRun(nextSeed(),save), screen = '', result;
let track = false, route = [], lastTile, alarm = false, fx = [], time = 0;
let pointer = null, stickX = 0, stickY = 0, audio;
const draw = renderer($('world'));
$('hearts').innerHTML = icon('heart').repeat(MAX_HP);
decorate();
logo($('title'));
const touch = () => $('game').classList.add('touch');
if (matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints) touch();

function unlock() {
  if (save.muted || !window.AudioContext) return;
  if (!audio) audio = new AudioContext();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
function sound(type) {
  if (!audio || save.muted) return;
  const notes = { loot:[650,1320,0.12], dash:[350,64,0.15], hit:[165,46,0.24],
    stun:[310,700,0.09], warn:[114,140,0.12], bank:[440,920,0.35] };
  if (!notes[type]) return;
  const [from,to,duration] = notes[type];
  const osc = audio.createOscillator(), volume = audio.createGain(), start = audio.currentTime;
  osc.type = type === 'hit' ? 'sawtooth' : 'triangle';
  osc.frequency.setValueAtTime(from,start);
  osc.frequency.exponentialRampToValueAtTime(to,start+duration);
  volume.gain.setValueAtTime(0.09,start);
  volume.gain.exponentialRampToValueAtTime(0.0001,start+duration);
  osc.connect(volume).connect(audio.destination);
  osc.start();
  osc.stop(start+duration);
}

function resetInput() {
  keys.clear();
  pointer = null;
  stickX = stickY = 0;
  input.dash = false;
  $('stick').removeAttribute('style');
  $('knob').removeAttribute('style');
}
function close() {
  screen = '';
  sheet.close();
  resetInput();
  document.activeElement.blur();
}
function fresh(seed) {
  run = createRun(seed,save);
  track = alarm = false;
  lastTile = undefined;
  route = [];
  fx = [];
  close();
  hud();
}

function goal() {
  const seals = biomes.filter(b => save.known.includes(b.seal));
  const target = biomes.find(b => !save.known.includes(b.seal));
  return '<strong>Seals ' + seals.length + '/' + biomes.length + '</strong> · ' + (target ?
    'Bring the ' + loot[target.seal].name + ' home from ' + target.name + '.' :
    'Atlas complete! Try bringing back all three in one trip.');
}
function show(name) {
  resetInput();
  screen = name;
  const titles = { pause:'Paused', shop:'Camp upgrades', journal:'Field journal', map:'Expedition map',
    bag:'Rucksack', choice:'Choose a blessing', end:result?.safe ? 'Back at camp' : 'Rescued',
    quit:'End expedition?', seed:'Choose a seed' };
  $('heading').textContent = titles[name];
  $('close').hidden = ['choice','end'].includes(name);
  sheet.querySelector('footer').hidden = name === 'choice';
  let html = '';
  if (name === 'pause') {
    html = button('resume','Resume','gold') +
      '<p>' + goal() + '</p><p>Drag or use WASD or arrows to move. Dash with Space or the dash button. Dash through enemies to stun them. Counter just before a strike to dash again instantly.</p>' +
      '<p>The gold arrow points towards a seal. Walk over gems and waystones. Follow the dotted trail home to bank loot before supplies or hearts run out.</p>' +
      '<small>Seed ' + run.seed + ' · Expedition ' + (save.trips+1) + ' · Best haul ' + save.best + '</small>' +
      button('sound','Sound ' + (save.muted ? 'off' : 'on')) +
      (run.active ? button('quit','End expedition') : button('seed','Choose a seed'));
  }
  if (name === 'seed') {
    html = '<p>Replay a world with the same terrain, treasures and monsters.</p>' +
      '<form id="seedForm"><label for="seed">World seed</label><div class="row"><input required id="seed" type="number" inputmode="numeric" min="0" max="999999" step="1" value="' + run.seed +
      '"><button class="gold">Load</button></div></form>' + button('random','Random world');
  }
  if (name === 'quit') {
    html = '<p>The rescue team will recover 35% of your haul. Unbanked relics will be lost.</p>' +
      button('resume','Keep exploring','gold') + button('rescue','Call for rescue');
  }
  if (name === 'shop') {
    html = '<div class="shop-header">Bank ' + money(save.bank) + '</div>';
    for (const [id,def] of Object.entries(upgrades)) {
      const level = save.levels[id], cost = def.costs[level];
      const buy = cost ? '<button class="gold" data-buy="' + id + '" ' + (cost>save.bank ? 'disabled' : '') + '>' + money(cost) + '</button>' : '<b>Max</b>';
      html += row(def.name + ' <b>' + level + '/' + def.costs.length + '</b>',def.effect,buy);
    }
    html += button('resume','Return to camp','pale');
  }
  if (name === 'bag') {
    html = row('Bank', 'Permanent coins', money(save.bank)) +
      row('Pack ' + run.bag.length + '/' + capacity(run), 'Higher value finds replace cheaper ones automatically.',money(value(run)));
    for (const id of new Set(run.bag)) {
      const n = run.bag.filter(k => k === id).length;
      html += row(loot[id].name + ' × ' + n,loot[id].relic ? 'Relic' : 'Resource',money(loot[id].value*n));
    }
    for (const id of run.perks) html += row(blessings[id].name, blessings[id].effect);
    html += '<p>' + goal() + '</p>' + button('resume',run.active ? 'Keep exploring' : 'Return to camp','gold');
  }
  if (name === 'journal') {
    const known = new Set([...save.known, ...run.finds]);
    html = '<p>' + goal() + '</p><small>' + known.size + ' of ' + journalKeys.length + ' discoveries · Bank relics to record them.</small>';
    for (const b of biomes) html += row(b.name,known.has(b.name) ? b.note : 'Unexplored · ' + loot[b.seal].name);
    for (const [id,m] of Object.entries(monsters)) html += known.has(id) ? row(m.name,m.note) : row('Unknown creature','Find it on a trail');
    for (const [id,info] of Object.entries(loot)) {
      const note = info.effect === 'restore' ? '+1 heart and 14 seconds' : info.effect === 'blessing' ?
        'Grants a blessing for one expedition' : (info.relic ? 'Relic' : 'Resource') + ' · ' + info.value + ' coins';
      const clue = { crown:'Walk through sparkling leaves', moon:'Cut vines with the machete', pearl:'Cross a broken span with rope' };
      html += known.has(id) ? row(info.name,note) : row(info.relic ? 'Lost relic' : 'Unknown find',clue[id] || 'Keep exploring');
    }
  }
  if (name === 'map') {
    html = '<div class="chartrow"><canvas id="chart" aria-label="Explored trails, camp and seals"></canvas><div><p>' + goal() +
      '</p><p><b>North ↑</b></p>' +
      [...biomes].reverse().map(b => '<p style="color:' + b.colour + '">' + b.name + '</p>').join('') +
      '<small>Red dot · you<br>Gold rings · seals<br>White line · way home</small></div></div>' +
      (run.active ? button('track',track ? 'Hide trail home' : 'Show trail home','gold') : button('resume','Return to camp','gold')) +
      '<small>Seed ' + run.seed + (run.active ? ' · About ' + estimate() + 's to walk home' : '') + '</small>';
  }
  if (name === 'choice') {
    html = '<p>The waystone grants one gift for this expedition.</p>';
    for (const id of run.choice) html += button('choose-' + id,'<div>' + blessings[id].name + '<small>' + blessings[id].effect + '</small></div>','gold');
  }
  if (name === 'end') {
    const reason = { supplies:'Out of supplies', rescue:'Rescue requested', briar:'Caught in briars', vent:'Caught in an eruption' };
    if (!result.safe) html = '<p>' + (reason[run.outcome] || 'Caught by ' + monsters[run.outcome].name) + '. You kept 35% of the haul and your notes.</p>';
    const relics = run.bag.filter(id => loot[id].relic).map(id => loot[id].name);
    html += row(result.safe ? 'Banked' : 'Recovered','Bank now holds ' + save.bank + ' coins',money(result.amount)) +
      row(result.fresh.length + ' new journal entries',result.safe && relics.length ? relics.join(', ') : 'Best safe haul · ' + save.best) +
      '<p>' + goal() + '</p><small>Seed ' + run.seed + ' · ' + clock(run.time) + ' in the field</small>' +
      button('upgrade','Upgrades · ' + save.bank + ' coins','gold') + button('random','New expedition','pale') + button('again','Replay this seed');
  }
  if (run.active && !run.outcome && name !== 'choice') html += '<small>Leaving for the arcade ends this trip. Bank your loot at camp first.</small>';
  if (!storageOK) html += '<p>Storage unavailable. Progress will last until this page closes.</p>';
  content.innerHTML = html;
  decorate(content);
  if (name === 'map') drawMap($('chart'),run,route);
  if (name === 'seed') $('seedForm').onsubmit = e => { e.preventDefault(); fresh(Number($('seed').value)); };
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
function finish() {
  result = settle(run,save);
  persist();
  sound(result.safe ? 'bank' : 'hit');
  show('end');
}
function dismiss() {
  if (!['choice','end'].includes(screen)) close();
}
$('close').onclick = dismiss;
sheet.oncancel = e => { e.preventDefault(); dismiss(); };
content.onclick = e => {
  const el = e.target.closest('button');
  if (!el) return;
  if (el.dataset.buy && purchase(save,el.dataset.buy)) {
    persist();
    sound('bank');
    const scroll = sheet.scrollTop;
    fresh(run.seed);
    show('shop');
    sheet.scrollTop = scroll;
    return;
  }
  const action = el.dataset.action || '';
  if (action.startsWith('choose-')) {
    choose(run,action.slice(7));
    close();
  } else if (action === 'resume') close();
  else if (action === 'random') fresh(nextSeed());
  else if (action === 'again') fresh(run.seed);
  else if (action === 'upgrade') { fresh(nextSeed()); show('shop'); }
  else if (action === 'track') { track = !track; close(); }
  else if (action === 'sound') {
    save.muted = !save.muted;
    persist();
    unlock();
    sound('loot');
    show('pause');
  } else if (action === 'rescue') { run.outcome = 'rescue'; finish(); }
  else if (action) show(action);
};
for (const id of ['map','pause','journal','shop','bag']) $(id).onclick = () => show(id);
$('home').onclick = () => { track = !track; };
$('dash').onpointerdown = e => {
  e.preventDefault();
  input.dash = true;
};
$('dash').onclick = e => { if (!e.detail) input.dash = true; };

function steer(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const dx = e.clientX-pointer.x, dy = e.clientY-pointer.y;
  const d = Math.hypot(dx,dy), range = $('stick').clientWidth/3;
  stickX = d < 4 ? 0 : dx/Math.max(range,d);
  stickY = d < 4 ? 0 : dy/Math.max(range,d);
  $('knob').style.transform = 'translate(' + stickX*range + 'px,' + stickY*range + 'px)';
}
document.addEventListener('pointerdown',unlock,{capture:true});
$('world').onpointerdown = e => {
  if (pointer || e.button !== 0) return;
  touch();
  const stick = $('stick'), b = stick.getBoundingClientRect();
  let x = b.x+b.width/2, y = b.y+b.height/2;
  if (Math.hypot(e.clientX-x,e.clientY-y)>b.width/2) {
    x = e.clientX;
    y = e.clientY;
    stick.style.left = x-b.width/2+'px';
    stick.style.top = y-b.height/2+'px';
  }
  pointer = { x,y,id:e.pointerId };
  $('world').setPointerCapture(e.pointerId);
  steer(e);
};
$('world').onpointermove = steer;
$('world').onlostpointercapture = e => {
  if (pointer?.id === e.pointerId) resetInput();
};
window.addEventListener('keydown',e => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  unlock();
  const key = e.key.toLowerCase();
  if (screen) {
    if (e.repeat) return;
    if (key === 'p' && screen === 'pause' || key === 'm' && screen === 'map' || key === 'j' && screen === 'journal') dismiss();
    return;
  }
  if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(key)) {
    e.preventDefault();
    keys.add(key);
    if (!e.repeat && key === ' ') input.dash = true;
  }
  if (e.repeat) return;
  if (key === 'escape' || key === 'p') { e.preventDefault(); show('pause'); }
  if (key === 'm') show('map');
  if (key === 'j') show('journal');
  if (key === 'u' && !run.active) show('shop');
  if (key === 'h' && run.active) track = !track;
});
window.addEventListener('keyup',e => keys.delete(e.key.toLowerCase()));
window.addEventListener('resize',resetInput);
function pause() {
  resetInput();
  if (!screen && run.active) show('pause');
}
window.addEventListener('blur',pause);
window.addEventListener('pagehide',pause);
document.addEventListener('visibilitychange',() => { if (document.hidden) pause(); });

function waypoint() {
  const seals = run.items.filter(i => loot[i.kind].seal && !i.taken);
  return seals.find(i => !save.known.includes(i.kind)) || seals[0];
}
function estimate() { return Math.ceil(Math.max(0,route.length-2) / speed(run)); }
function hud() {
  const p = run.player;
  if (run.lastTile !== lastTile) {
    lastTile = run.lastTile;
    route = run.active ? homeRoute(run) : [];
  }
  if (!alarm && run.supplies < estimate()*1.4+30) {
    alarm = track = true;
    run.hint = 'Supplies low · follow the dots to camp';
    run.hintTime = 5;
  }
  $('game').classList.toggle('away',run.active);
  $('shop').hidden = run.active;
  $('home').hidden = !run.active;
  $('home').setAttribute('aria-pressed',track);
  setText($('home').lastElementChild,track ? 'Home ~' + estimate() + 's' : 'Trail home');
  $('title').hidden = run.active;
  setText($('place'),run.active ? biomes[run.zone].name : 'Base Camp');
  $('compass').hidden = !run.active;
  if (run.active) {
    const target = track ? route[Math.min(3,route.length-1)] : waypoint();
    $('needle').hidden = !target;
    if (target) {
      const x = target.x-p.x, y = target.y-p.y;
      $('needle').style.transform = 'rotate(' + (Math.atan2(y,x)+Math.PI/2) + 'rad)';
      setText($('target'),track ? 'To camp' : loot[target.kind].name + ' · ' + Math.round(Math.hypot(x,y)) + 'm');
    } else setText($('target'),'Return to camp');
  }
  $('zone').firstElementChild.hidden = run.active;
  setText($('count'),run.bag.length + '/' + capacity(run));
  setText($('worth'),run.active ? value(run) : save.bank);
  setText($('time'),clock(Math.ceil(Math.max(0,run.supplies))));
  $('fill').style.width = 100*run.supplies/run.start + '%';
  $('supplies').classList.toggle('low',alarm);
  Array.from($('hearts').children).forEach((el,k) => el.classList.toggle('empty',k>=p.health));
  $('dash').style.setProperty('--ready',100*(1-p.cooldown/cooldown(run))+'%');
  $('dash').classList.toggle('cool',p.cooldown>0);
  $('hint').hidden = !run.active || !run.gate && run.hintTime <= 0;
  setText($('hint'),run.gate || run.hint);
  $('keys').hidden = run.active;
  if ($('game').classList.contains('touch')) setText($('keys'),'Drag to move · Tap dash to dodge');
}
const held = (a,b) => Number(keys.has(a) || keys.has(b));
function frame(ms) {
  const elapsed = Math.max(0,Math.min(0.1,(ms-last)/1000));
  last = ms;
  if (!screen) {
    time += elapsed;
    debt += elapsed;
    input.x = stickX || held('d','arrowright')-held('a','arrowleft');
    input.y = stickY || held('s','arrowdown')-held('w','arrowup');
    while (debt >= STEP) {
      step(run,input);
      input.dash = false;
      debt -= STEP;
    }
    for (const e of run.events) {
      sound(e.type);
      if (e.type === 'loot') {
        const info = loot[e.kind];
        const text = info.effect === 'restore' ? '+1 HP · +14s' : info.name + (info.value ? ' +' + info.value : '');
        fx.push({...e,text,born:time});
      }
      if (e.type === 'counter') fx.push({...e,text:'Perfect! Dash ready',born:time});
      if (e.type === 'snap') fx.push({...e,born:time});
    }
    run.events.length = 0;
    fx = fx.filter(f => time-f.born < (f.type === 'snap' ? 0.23 : 1.1));
    hud();
    draw(run,time,track ? route : [],fx);
    if (run.outcome) finish();
    else if (run.choice) show('choice');
  }
  requestAnimationFrame(frame);
}
let last = performance.now(), debt = 0;
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('../sw.js').catch(() => {});
requestAnimationFrame(frame);
