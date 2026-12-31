import { equip, requirement, readSave, skill, masteryGoals, practiceItems, startingTime, packSize, pickupReach, maxHealth, campHealing, recovery, appraisal, packValue, tradeProgress } from './progress.mjs';
import { elements, biomes, sealQuests, dangerBands, monsters, upgrades, training, disciplines, loot, blessings, sealBonus, gemSectors, gemGrade } from './data.mjs';
import { skies, suggestedSeed, contractFor, guardians, paths, feats, patterns, learn, specialise } from './atlas.mjs';
import { paintCards, placard, briefing, fieldNotes, branches, gemSurvey } from './almanac.mjs';
import { camp, dangerTier, region, distance } from './world.mjs';
import { decideRelic, STEP, dashLimit, profile, purchase, settle, step, createRun, value, capacity, choose, cooldown, speed, homeRoute, journalKeys } from './simulation.mjs';
import { renderer, drawMap } from './render.mjs';
import { decorate } from './icons.mjs';
import { loadArt } from './illustration.mjs';

const $ = id => document.getElementById(id);
const storageKey = 'beyond-the-map.v1';
const sheet = $('sheet'), content = $('content');
const keys = new Set();
const input = { x:0, y:0, dash:false };
const setText = (el,text) => {
  if (el.textContent !== String(text)) el.textContent = text;
};
let save, storageOK = true, sessionOnly = false;
try { save = readSave(JSON.parse(localStorage.getItem(storageKey))); }
catch { save = profile(); }
function persist(data = save) {
  if (sessionOnly) return false;
  try {
    localStorage.setItem(storageKey,JSON.stringify(data));
    storageOK = true;
  } catch { storageOK = false; }
  return storageOK;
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

// A shared seed link affects just this departure. Future trips stay random.
const seedLink = location.hash.match(/^#seed=(\d{1,6})$/);
let run = createRun(seedLink ? Number(seedLink[1]) : nextSeed(),save), screen = '', result, ending;
let pin='', track = false, route = [], lastTile, alarm = false, fx = [], time = 0;
let pointer = null, stickX = 0, stickY = 0, audio;
if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('../sw.js').catch(() => {});
try {
  await loadArt();
} catch (err) {
  $('loading').textContent='Artwork unavailable. Tap to retry.';
  $('loading').onclick=()=>location.reload();
  throw err;
}
decorate();
$('loading').hidden=true;
$('game').hidden=false;
const draw = renderer($('world'));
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
    tick:[300,145,0.1], ward:[590,1450,0.22], stun:[310,700,0.09], warn:[114,140,0.12], bank:[440,920,0.35] };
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
  pin='';
  track = alarm = false;
  lastTile = undefined;
  route = [];
  fx = [];
  close();
  hud();
}

let tab = 'gear';
const tabIcons = { gear:'hammer', travel:'boots', guard:'shield', trade:'gem' };
const itemIcons = {
  rush:'dash', scope:'map', gaiters:'boots', retrace:'tent', waders:'flask', reserve:'bolt',
  vest:'shield', kit:'heart', cloak:'boots', snare:'rope', deflect:'shield', parry:'blade',
  insurance:'pack', mapping:'map', bounty:'blade', set:'gem', curator:'book', gamble:'heart'
};
function gearEffect(id,def,level) {
  if (def.gate) return def.effect;
  const format = {
    boots:n => Math.round(n*def.speed*100) + '%',
    flask:n => startingTime(n) + 's',
    pack:packSize,
    infirmary:n => '+' + campHealing(n) + ' ♥',
    glove:n => pickupReach(n).toFixed(2) + ' m'
  }[id];
  const name = {boots:'Speed bonus',flask:'Supplies',pack:'Pack slots',infirmary:'Each stay',glove:'Pickup reach'}[id];
  return name + ' · ' + format(level) + (def.costs[level] ? ' → ' + format(level+1) : '');
}

function shop() {
  const gear = tab === 'gear';
  const tabs = Object.entries(disciplines).map(([id,name]) => {
    const total = id === 'gear' ? Object.values(upgrades).reduce((sum,def) => sum+def.costs.length,0) :
      Object.values(training).filter(def => def.slot === id).length * masteryGoals.length;
    const owned = id === 'gear' ? Object.values(save.levels).reduce((sum,n) => sum+n,0) :
      save.owned.filter(key => training[key].slot === id).reduce((sum,key) => sum+skill(key,save.practice[key]).rank,0);
    return '<button data-tab="' + id + '" aria-pressed="' + (id === tab) + '">' + icon(tabIcons[id]) +
      name + '<small>' + owned + '/' + total + '</small></button>';
  }).join('');
  const active = training[save.loadout[tab]];
  let html = '<div class="shop-tabs" role="group" aria-label="Upgrade categories">' + tabs + '</div>';
  html += '<div class="shop-note">' + (gear ? 'Gear stays active. Bank different seals to unlock higher ranks.' :
    (active ? '<b>' + active.name + '</b> equipped. ' : 'One ' + disciplines[tab].toLowerCase() + ' skill at a time. ') +
    'Swap freely. Bank ' + practiceItems + '+ treasures in a trip to train equipped skills. Sparks don’t count.') + '</div>';
  if (tab==='guard') html+='<h3>Elemental wards</h3><small>Passive protection lasts all trip. A ready ward also blocks a matching hit before shields. Blocks count as hits. ↻ shows how many recharges remain. Dash through a foe marked with a gold diamond to recharge once per foe.</small>';
  const options = Object.entries(gear ? upgrades : training);
  if(tab==='guard') options.sort((a,b)=>Number(!!b[1].element)-Number(!!a[1].element));
  for (const [id,def] of options) {
    if (!gear && def.slot !== tab) continue;
    if (id==='vest' && tab==='guard') html+='<h3>Field training</h3>';
    const level = save.levels[id], owned = save.owned.includes(id), selected = save.loadout[tab] === id;
    const cost = gear ? def.costs[level] : def.price;
    const need = requirement(save,id);
    const current = gear ? null : skill(id,save.practice[id]);
    let control;
    if (!cost) control = '<strong class="maxed">Max</strong>';
    else if (owned) control = '<button class="' + (selected ? 'pale' : 'panel') + '" data-equip="' + id +
      '" aria-pressed="' + selected + '" aria-label="' + (selected ? 'Unequip ' : 'Equip ') + def.name +
      '">' + (selected ? 'Unequip' : 'Equip') + '</button>';
    else control = '<button class="gold" data-buy="' + id + '" aria-label="Buy ' + def.name + ' for ' + cost +
      ' coins" ' + (need || cost>save.bank ? 'disabled' : '') + '>' + money(cost) + '</button>';
    const status = gear ? ' <b>' + level + '/' + def.costs.length + '</b>' :
      owned ? ' <b>' + current.rank + '/' + masteryGoals.length + '</b>' : '';
    const effect = gear ? gearEffect(id,def,level) : current.effect;
    const next = owned && masteryGoals[current.rank];
    const progress = next ? '<small class="practice">Training · ' + save.practice[id] + '/' + next + ' trips</small>' : '';
    html += '<div class="skill' + (selected ? ' selected' : '') + '">' +
      '<div class="badge">' + icon(gear ? def.icon || id : def.element ? id : itemIcons[id]) + '</div><div class="details">' +
      def.name + status + '<small>' + effect + '</small>' + progress +
      (need ? '<small class="locked">' + icon('lock') + need + '</small>' : '') + '</div>' + control + '</div>';
  }
  return button('paths','Specialisations · '+(save.path?paths[save.path].name:'Choose a path'))+html+button('resume','Return to camp','pale');
}

function loadoutDetails() {
  let html = '';
  for (const id of Object.values(run.loadout)) {
    const def = run.skills[id];
    let progress = def.slot === 'trade' ? tradeProgress(run) : '';
    if (def.element) progress = (run.ward.ready ? 'Block ready' : 'Passive only') + ' · Recharges left ' + run.ward.left;
    if (id === 'kit') progress = { empty:'Ready to store a berry', packed:'Berry packed', used:'Berry used' }[run.kit];
    if (id === 'snare') progress = (def.uses-run.traps) + ' snares left';
    if (id === 'gaiters') progress = (def.uses-run.refunds) + ' recharges left';
    if (id === 'parry') progress = Math.max(0,def.uses-run.counters) + ' shield rewards left';
    html += row(def.name + ' · Rank ' + def.rank, def.effect + (progress ? '<br><b>' + progress + '</b>' : ''));
  }
  return html;
}
function recoveryText() {
  return Math.round(recovery(run)*100) + '% of the haul' + (appraisal(run).bonus ? ' before trade bonuses' : '');
}

function upgradeLabel() {
  const label = 'Upgrades · ' + save.bank + ' coins';
  const gear = Object.entries(upgrades)
    .filter(([id,def]) => save.levels[id] < def.costs.length && !requirement(save,id))
    .map(([id,def]) => ({name:def.name, price:def.costs[save.levels[id]]}))
    .sort((a,b) => a.price - b.price);
  const next = gear[0];
  if (!next || save.bank >= next.price) return label;
  return '<div>' + label + '<small>' + (next.price-save.bank) + ' more for ' + next.name + '</small></div>';
}

function goal() {
  const seals = sealQuests.filter(q => save.known.includes(q.seal));
  const target = sealQuests.find(q => !save.known.includes(q.seal));
  const prefix = '<strong>Seals ' + seals.length + '/' + sealQuests.length + '</strong> · ';
  if (target) {
    const room = run.rooms.find(r=>r.seal===target.seal);
    const where = run.outcome || run.bag.includes(target.seal) ? '' : ' from ' + biomes[room.zone].name;
    return prefix + 'Bring the ' + loot[target.seal].name + ' home' + where + '.';
  }
  return prefix + (save.known.includes('star') ? 'North Star recovered · '+save.medals.length+'/4 trials complete. See the journal for your next challenge.' :
    'Observatory open · defeat the Astronomer and bank the North Star.');
}
function show(name) {
  resetInput();
  screen = name;
  const titles = { paths:'Specialisations', brief:skies[run.weather].name, cursed:'A cursed find', pause:'Paused', shop:'Camp upgrades', journal:'Field journal', map:'Expedition map',
    bag:'Rucksack', choice:'Choose a blessing', end:result?.safe ? 'Back at camp' : 'Rescued',
    quit:'End expedition?', seed:'Choose a seed', reset:'Reset character?' };
  $('heading').textContent = titles[name];
  sheet.classList.toggle('workshop',name === 'shop' || name==='paths');
  $('wallet').hidden = name !== 'shop' && name !== 'paths';
  setText($('balance'),save.bank);
  $('close').hidden = ['choice','end','cursed'].includes(name);
  sheet.querySelector('footer').hidden = name === 'choice' || name==='cursed';
  let html = '';
  if (name==='brief') html=briefing(run,save,{button,row});
  if (name==='paths') html=branches(run,save,{button,icon,money});
  if (name==='cursed') {
    const item=loot[run.offer.kind];
    html=row(item.name,'Worth '+item.value+' coins','<span class="portrait small" data-art="'+run.offer.kind+'"></span>')+
      '<p>Taking this relic awakens a wraith. It can follow through walls until you reach camp. Dash through it to stun it.</p>'+
      button('accept','Take it · awaken the wraith','gold')+button('decline','Leave it here','pale');
  }
  if (name === 'pause') {
    html = button('resume','Resume','gold') +
      '<p>' + goal() + '</p><p>Drag or use WASD or arrows to move. Dash with Space or the dash button. Dash through enemies to stun them. If you make contact while the gold diamond is showing, you land a perfect counter and can dash again immediately.</p>' +
      '<p>The gold arrow points towards a seal. Each seal gives 8s. Bring one or more home for a ' + sealBonus + '-coin bonus. Walk over gems and waystones. Tap Home for the route back. Follow the dotted trail home to bank loot before supplies or hearts run out.</p>' +
      '<small>Seed ' + run.seed + ' · Expedition ' + (save.trips+1) + ' · Best haul ' + save.best + '</small>' +
      button('brief',skies[run.weather].name+' · '+run.contract.name)+
      button('sound','Sound ' + (save.muted ? 'off' : 'on')) +
      (run.active ? button('quit','End expedition') :
        button('seed','Choose a seed') + button('reset','Reset character','panel reset'));
  }
  if (name === 'reset') {
    html = row('Current character','Trips · ' + save.trips + ' &nbsp; Finds · ' + save.known.length,money(save.bank)) +
      '<p>Start again with ' + startingTime(0) + ' seconds of supplies and an empty ' + packSize(0) + '-slot pack.</p>' +
      '<p>This clears all Beyond the Map progress, including coins, upgrades and discoveries. ' +
      'Sound settings and other games stay unchanged.</p>' +
      (storageOK ? '<p><strong>This cannot be undone.</strong></p>' :
        '<p>Unable to save a reset. You can restart this session only. Stored progress may return on reload.</p>') +
      button('pause','Keep character','pale') +
      button('confirm-reset',storageOK ? 'Erase progress and start again' : 'Restart this session','panel reset');
  }
  if (name === 'seed') {
    html = '<p>Replay a world with the same terrain, treasures and monsters. Once you complete its contract, replays offer a relic hunt.</p>' +
      '<form id="seedForm"><label for="seed">World seed</label><div class="row"><input required id="seed" type="number" inputmode="numeric" min="0" max="999999" step="1" value="' + run.seed +
      '"><button class="gold">Load</button></div></form>' + button('random','Random world');
  }
  if (name === 'quit') {
    html = '<p>The rescue team will recover ' + recoveryText() + '. Unbanked relics will be lost.</p>' +
      button('resume','Keep exploring','gold') + button('rescue','Call for rescue');
  }
  if (name === 'shop') html = shop();
  if (name === 'bag') {
    const bill = appraisal(run);
    const active=elements[run.player.condition?.element]?.status;
    html = (active ? row(active.label,active.hint) : '') + row('Bank', 'Permanent coins', money(save.bank)) +
      row('Pack ' + run.bag.length + '/' + capacity(run), 'Better finds automatically replace cheaper ones.',money(bill.base));
    if (run.pressed) html+=row('Pressed jewels','Included in pack value',money(run.pressed));
    if (bill.delivery) html+=row('Seal delivery','Once per safe return','+' + bill.delivery);
    if (bill.moon) html+=row('Blood moon','Safe return bonus','+'+bill.moon);
    html+=row(run.contract.name,run.contract.goal+' and return safely.',bill.contract?'+'+bill.contract:'');
    if (bill.gold) html += row('Gilded touch','Waystone bonus','+' + bill.gold);
    if (bill.bonus) html += row(training[run.loadout.trade].name,'Safe return bonus','+' + bill.bonus);
    html += row('Safe return','Rescue would recover ' + bill.rescued + (bill.rescued===1 ? ' coin' : ' coins'),money(bill.total));
    for (const id of new Set(run.bag)) {
      const n = run.bag.filter(k => k === id).length;
      const total = run.bag.reduce((sum,k,i) => sum + (k===id ? packValue(run,i) : 0),0);
      const note = total < loot[id].value*n ? 'Includes smaller gems' : loot[id].relic ? 'Relic' : 'Resource';
      html += row(loot[id].name + ' × ' + n,note,money(total));
    }
    html += loadoutDetails();
    for (const id of run.perks) html += row(blessings[id].name, blessings[id].effect);
    html += '<p>' + goal() + '</p>' + button('resume',run.active ? 'Keep exploring' : 'Return to camp','gold');
  }
  if (name === 'journal') {
    const known = new Set([...save.known, ...run.finds]);
    html = '<p>' + goal() + '</p><small>' + known.size + ' of ' + journalKeys.length + ' discoveries · Bank relics to record them.</small>';
    for (const b of biomes) {
      const ward=Object.values(elements).find(e=>e.requires===b.name);
      const note=b.note+' Home to the '+monsters[b.native].name+'.'+(ward?' Unlocks the '+ward.name+' ward.':'');
      html += known.has(b.name) ? row(b.name,note,'<span class="portrait" data-art="'+b.name+'"></span>') :
        row(b.name,'Unexplored');
    }
    html+=fieldNotes(run,save,known,row);
    const haunted = {};
    for (const {relic} of sealQuests) {
      const it = run.items.find(it=>it.kind===relic);
      haunted[relic] = 'Haunted cache in ' + biomes[region(run,it.x,it.y)].name;
    }
    for (const [id,info] of Object.entries(loot)) {
      const note = info.refresh ? '1 coin and a dash charge near camp after your first trip' : info.effect === 'restore' ? '+1 heart and ' + info.seconds + ' seconds' : info.effect === 'blessing' ?
        'Grants a blessing for one expedition' : (info.relic ? 'Relic' : 'Resource') + ' · ' + info.value + ' coins' + (['amber','ore','jade'].includes(id) ? ' at full value' : '') + (info.seal ? ' · +' + info.seconds + 's' : '');
      const clue = { ...haunted,
        star:'Defeat the Astronomer in the Observatory',antler:'Defeat the Briar King',conch:'Defeat Tideclaw',
        plume:'Defeat Pyrelark',light:'Visit a distant waystone in fog',gold:'Counter a gold-crested foe',crown:'Walk through sparkling leaves', moon:'Cut vines with the machete', pearl:'Cross a broken span with rope' };
      html += known.has(id) ? row(info.name,note,'<span class="portrait small" data-art="'+id+'"></span>') : row(info.relic ? 'Lost relic' : 'Unknown find',clue[id] || 'Keep exploring');
    }
  }
  if (name === 'map') {
    const risk = dangerTier(run.player)+1;
    html = '<p>' + goal() + '</p><div class="charthead"><span><b>North ↑</b> · Risk '+risk+'/'+dangerBands.length+
      '<br>'+Math.floor(distance(run.player,camp))+' m from camp</span>' +
      '<button class="panel" data-action="zoom" aria-controls="chart" aria-pressed="false">Zoom in</button></div>' +
      '<canvas id="chart" aria-label="Biomes, explored trails, risk rings, camp and seals"></canvas>' +
      '<div class="biome-key">' + biomes.map(b => '<span style="color:' + b.colour + '">' + b.name + '</span>').join('') + '</div>' +
      '<small>Faster attacks beyond each ring · ' + dangerBands.slice(1).map(b=>b.from).join(' / ') + ' m</small>' +
      (run.active ? button('track',track ? 'Hide trail home' : 'Show trail home','gold') : button('resume','Return to camp','gold')) +
      '<small>Red dot · you &nbsp; Gold rings · seals &nbsp; White line · home<br>Blue gates open with a seal.' +
      (run.loadout.travel === 'scope' ? '<br>Pink · berries &nbsp; Cyan · waystones &nbsp; Gold · relics' : '') + '</small>' +
      '<p>Point the compass towards a find</p><div class="pins">'+
      [...sealQuests.map(q=>q.seal),...(run.levels.summit?['star']:[]),...(save.known.includes('leaf')?sealQuests.map(q=>q.relic):[])]
        .filter(id=>!run.bag.includes(id) && !run.items.some(it=>it.kind===id && it.declined))
        .map(id=>{
          const target=id==='star' ? run.summit : run.items.find(it=>it.kind===id);
          return '<button class="panel" data-pin="'+id+'" aria-pressed="'+(pin===id)+'">'+loot[id].name+
            '<small>'+Math.round(distance(run.player,target))+' m</small></button>';
        }).join('')+
      '</div><small>Seed ' + run.seed + (run.active ? ' · About ' + estimate() + 's to walk home' : '') + '</small>' +
      gemSurvey(run,save);
  }
  if (name === 'choice') {
    html = '<p>The waystone grants one gift for this expedition.</p>';
    for (const id of run.choice) html += button('choose-' + id,'<div>' + blessings[id].name + '<small>' + blessings[id].effect + '</small></div>','gold');
  }
  if (name === 'end') {
    const job = contractFor(result.nextSeed,save);
    const replay = contractFor(run.seed,save);
    const reason = { supplies:'Out of supplies', rescue:'Rescue requested', briar:'Caught in briars', vent:'Caught in an eruption', spores:'Caught in a spore burst' };
    if (!result.safe) html = '<p>' + (reason[run.outcome] || 'Caught by ' + (monsters[run.outcome] || guardians[run.outcome]).name) + '. You kept ' + recoveryText() + ' and your notes.</p>';
    const relics = run.bag.filter(id => loot[id].relic).map(id => loot[id].name);
    if (result.fresh.includes('star')) html+='<div class="vista" data-art="sky"></div><h3>Beyond the Map</h3><p>The North Star shines above camp. Four new trials await in your journal.</p>';
    if (result.medals.length) html+=row('Trial complete',result.medals.map(id=>feats[id].name).join(' · '));
    html += row(result.safe ? 'Banked' : 'Recovered','Bank now holds ' + save.bank + ' coins',money(result.amount)) +
      row('Camp rest',result.healed ? 'Restored '+result.healed+(result.healed<=1?' heart':' hearts') : 'Already at full health',
        save.health+'/'+maxHealth(run)+' ♥') +
      (result.contract ? row(run.contract.name,'Contract complete','+'+result.contract) : '') +
      (result.delivery ? row('Seal delivery','Included in the banked haul','+'+result.delivery) : '') +
      (result.moon ? row('Blood moon','Safe return bonus','+'+result.moon) : '') +
      (result.thinning.length ? row('Smaller gems next trip',result.thinning.map(i =>
        gemSectors[i].label + ' · ' + gemGrade(save.harvest[i]).rate*100 + '% value').join('<br>')) : '') +
      (result.built.length ? row('Base expanded',result.built.join(' · ')) : '') +
      (result.bonus ? row(training[run.loadout.trade].name,'Included in the banked haul','+' + result.bonus) : '') +
      (result.gold ? row('Gilded touch','Included in the banked haul','+' + result.gold) : '') +
      (result.promoted.length ? row('Skill rank gained',result.promoted.map(id => training[id].name + ' · ' + skill(id,save.practice[id]).rank).join(', ')) : '') +
      (result.unlocked.length ? row('New camp training',result.unlocked.map(id => training[id].name).join(' · ')) : '') +
      row(result.fresh.length + (result.fresh.length===1 ? ' new journal entry' : ' new journal entries'),result.safe && relics.length ? relics.join(', ') : 'Best safe haul · ' + save.best) +
      '<p>' + goal() + '</p><small>Seed ' + run.seed + ' · ' + clock(run.time) + ' in the field</small>' +
      button('upgrade',upgradeLabel(),'gold') +
      button('random','<div>New expedition<small>' + job.goal + ' · +' + job.coins + ' coins</small></div>','pale') +
      button('again',replay.replay ? '<div>Replay this seed<small>' + replay.name + ' · +' + replay.coins + ' coins</small></div>' : 'Replay this seed');
  }
  if (run.active && !run.outcome && name !== 'choice' && name!=='cursed') html += '<small>Leaving for the arcade ends this trip. Bank your loot at camp first.</small>';
  if (!storageOK && name !== 'reset') html += '<p>Storage unavailable. Progress will last until this page closes.</p>';
  content.innerHTML = html;
  decorate(content);
  paintCards(content,run);
  if (name === 'map') drawMap($('chart'),run,route);
  if (name === 'seed') $('seedForm').onsubmit = e => { e.preventDefault(); fresh(Number($('seed').value)); };
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  if (name === 'reset') content.querySelector('[data-action="pause"]').focus({preventScroll:true});
}
function finish() {
  result = settle(run,save);
  result.nextSeed = suggestedSeed(nextSeed(),save,run);
  persist();
  if (result.safe || run.outcome==='rescue') {
    sound(result.safe ? 'bank' : 'hit');
    show('end');
    return;
  }
  // Settle immediately, including when the page is hidden mid-animation.
  // No more simulation steps or menu actions until the result is shown.
  resetInput();
  screen='ending';
  ending={age:0,exhausted:run.outcome==='supplies'};
  $('game').inert=true;
  $('ending').textContent=ending.exhausted?'Out of supplies':'Explorer down';
  $('game').classList.add('ending');
  if (ending.exhausted) sound('warn');
}
function dismiss() {
  if (screen === 'reset') return show('pause');
  if (!['choice','end','cursed'].includes(screen)) close();
}
$('close').onclick = dismiss;
sheet.oncancel = e => { e.preventDefault(); dismiss(); };
content.onclick = e => {
  const el = e.target.closest('button');
  if (!el) return;
  if (screen==='map' && el.dataset.action==='zoom') {
    const zoom = el.getAttribute('aria-pressed')==='false';
    el.setAttribute('aria-pressed',String(zoom));
    setText(el,zoom ? 'Full map' : 'Zoom in');
    drawMap($('chart'),run,route,zoom);
    return;
  }
  if (screen==='map' && el.dataset.pin) {
    pin=pin===el.dataset.pin?'':el.dataset.pin;
    track=false;
    close();
    return;
  }
  if (screen === 'shop' && el.dataset.tab) {
    tab = el.dataset.tab;
    show('shop');
    if (!e.detail) content.querySelector('[data-tab="' + tab + '"]').focus();
    return;
  }
  if (screen==='paths' && !run.active && (el.dataset.learn || el.dataset.switch)) {
    const changed=el.dataset.learn ? learn(save,el.dataset.learn) : specialise(save,el.dataset.switch);
    if (!changed) return;
    const top=sheet.scrollTop;
    persist();
    sound('bank');
    run=createRun(run.seed,save);
    lastTile=undefined;
    hud();
    show('paths');
    sheet.scrollTop=top;
    return;
  }
  const {buy,equip:swap} = el.dataset;
  if (screen === 'shop' && !run.active && (buy || swap)) {
    const changed = buy ? purchase(save,buy) : equip(save,swap);
    if (!changed) return;
    persist();
    sound('bank');
    const scroll = sheet.scrollTop;
    run = createRun(run.seed,save);
    lastTile = undefined;
    hud();
    show('shop');
    sheet.scrollTop = scroll;
    if (!e.detail) {
      const id = buy || swap;
      const target = content.querySelector('[data-equip="' + id + '"], [data-buy="' + id + '"]:enabled');
      (target || content.querySelector('[data-tab="' + tab + '"]')).focus({preventScroll:true});
    }
    return;
  }
  const action = el.dataset.action || '';
  if (action === 'confirm-reset') {
    if (screen !== 'reset' || run.active) return;
    const starter = profile({muted:save.muted});
    // Keep the current character if saving failed. A temporary restart
    // requires its own explicit confirmation.
    if (storageOK && !persist(starter)) return show('reset');
    sessionOnly = !storageOK;
    save = starter;
    tab = 'gear';
    result = undefined;
    fresh(nextSeed());
    return;
  }
  if (action==='accept'||action==='decline') {
    decideRelic(run,action==='accept');
    close();
  } else if (action.startsWith('choose-')) {
    choose(run,action.slice(7));
    close();
  } else if (action === 'resume') close();
  else if (action === 'random') fresh(screen === 'end' ? result.nextSeed : nextSeed());
  else if (action === 'again') fresh(run.seed);
  else if (action === 'upgrade') { fresh(result.nextSeed); show('shop'); }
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
for (const id of ['map','pause','journal','shop','bag','brief']) $(id).onclick = () => show(id);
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
  if (pin && !run.bag.includes(pin)) {
    const marked=run.items.find(it=>it.kind===pin && !it.taken && !it.declined);
    if (marked) return marked;
    if (pin==='star' && run.levels.summit) return {...run.summit,kind:'star'};
  }
  if (run.levels.summit && !run.bag.includes('star') && !save.known.includes('star')) {
    return run.items.find(it=>it.kind==='star') || {...run.summit,kind:'star'};
  }
  const seals = run.seals.filter(i => !i.taken);
  return seals.find(i => !save.known.includes(i.kind)) || seals[0];
}
function estimate() { return Math.ceil(Math.max(0,route.length-2) / speed(run)); }
function hud() {
  const p = run.player;
  if (run.lastTile !== lastTile) {
    lastTile = run.lastTile;
    route = run.active ? homeRoute(run) : [];
  }
  const turnBack = estimate()*1.2+6;
  if (run.supplies > turnBack+4) alarm = false;
  if (!alarm && run.supplies < turnBack) {
    alarm = track = true;
    run.hint = 'Supplies low · follow the dots to camp';
    run.hintTime = 5;
  }
  $('game').classList.toggle('away',run.active);
  $('shop').hidden = run.active;
  $('home').hidden = !run.active;
  $('home').setAttribute('aria-pressed',track);
  setText($('home').lastElementChild,'Home ~' + estimate() + 's');
  $('brief').hidden=run.active;
  $('zone').hidden=!run.active;
  if (!run.active && $('brief').dataset.seed!==run.seed+'-'+run.contract.name) {
    $('brief').dataset.seed=run.seed+'-'+run.contract.name;
    $('brief').innerHTML=placard(run);
    paintCards($('brief'),run);
  }
  const boss=run.bosses.find(b=>b.hp && distance(b,p)<6.75);
  $('boss').hidden=!boss;
  if (boss) setText($('boss'),guardians[boss.kind].name+' · '+(boss.exposed?'Dash through!':boss.state==='aim'?patterns[boss.attack].name:'Armour '+boss.hp));
  $('title').hidden = run.active;
  const place = distance(p,run.summit)<7 ? 'Observatory' : distance(p,camp)<8 ? 'Base Camp' : biomes[run.zone].name;
  setText($('place'),place + ' · Risk ' + (dangerTier(p)+1));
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
  const badge=$('ward');
  badge.hidden=!run.ward || !run.active;
  if(run.ward) {
    const {element,ready,left,resistance}=run.ward;
    const status=element+ready+left+resistance;
    if(badge.dataset.status!==status) {
      badge.dataset.status=status;
      const amount=Math.round(resistance*100)+'%';
      const name=elements[element].name;
      const effect=elements[element].status?.short ?? name;
      const label=ready ? name+' · Ready' : effect+' −'+amount+(left?' ↻'+left:'');
      badge.innerHTML=icon(element+'Ward')+'<span>'+label+'</span>';
      badge.setAttribute('aria-label',name+' ward. '+amount+' less '+elements[element].protection+'. '+
        (ready?'Block ready.':left?'Counter to recharge. Recharges left '+left+'.':'Passive only.'));
      badge.classList.toggle('spent',!ready);
      decorate(badge);
    }
  } else delete badge.dataset.status;
  setText($('count'),run.bag.length + '/' + capacity(run));
  setText($('worth'),run.active ? value(run) : save.bank);
  setText($('time'),clock(Math.ceil(Math.max(0,run.supplies))));
  $('fill').style.width = Math.max(0,100*run.supplies/run.start) + '%';
  $('supplies').classList.toggle('low',alarm);
  const hearts = $('hearts');
  const status = maxHealth(run) + '-' + p.blocks + '-' + run.kit;
  if (hearts.dataset.status !== status) {
    hearts.dataset.status = status;
    delete hearts.dataset.hp;
    hearts.innerHTML = icon('heart').repeat(maxHealth(run)) +
      (p.blocks ? '<span class="shieldCount">' + icon('shield') + p.blocks + '</span>' : run.kit === 'packed' ? '<b>+</b>' : '');
    decorate(hearts);
  }
  if(hearts.dataset.hp!==String(p.health)) {
    hearts.dataset.hp=p.health;
    hearts.setAttribute('aria-label',p.health+' of '+maxHealth(run)+' hearts');
    hearts.querySelectorAll('[data-icon="heart"]').forEach((el,k)=>{
      const remaining=p.health-k;
      el.classList.toggle('empty',remaining<=0);
      if(remaining>0 && remaining<1) el.style.setProperty('--fraction',remaining*100+'%');
      else el.style.removeProperty('--fraction');
    });
  }
  setText($('dashLabel'),dashLimit(run) > 1 ? 'Dash ' + p.charges : 'Dash');
  $('dash').style.setProperty('--ready',100*(1-p.cooldown/cooldown(run))+'%');
  $('dash').classList.toggle('cool',!p.charges);
  const hint=$('hint'), effect=p.condition;
  hint.hidden=!run.active || (!effect && !run.gate && run.hintTime<=0);
  if(effect) {
    const ink=elements[effect.element], {label,hint:advice}=ink.status;
    hint.classList.add('condition');
    hint.style.setProperty('--tint',ink.colour);
    hint.style.setProperty('--remaining',100*(1-(run.time-effect.start)/effect.duration)+'%');
    setText(hint,label+' · '+advice);
  } else {
    hint.classList.remove('condition');
    setText(hint,run.gate || run.hint);
  }
  $('keys').hidden = run.active;
  if ($('game').classList.contains('touch')) setText($('keys'),'Drag to move · Tap dash to dodge');
}
const held = (a,b) => Number(keys.has(a) || keys.has(b));
function frame(ms) {
  const elapsed = Math.max(0,Math.min(0.1,(ms-last)/1000));
  last = ms;
  if (screen==='ending') {
    ending.age+=elapsed;
    draw(run,time,[],[],ending);
    if(ending.age>=1.5) {
      $('game').inert=false;
      $('game').classList.remove('ending');
      $('ending').textContent='';
      ending=null;
      show('end');
    }
  } else if (!screen) {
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
        const text = e.text || (e.worth ? 'Small ' + info.name.toLowerCase() : info.name) + (info.value ? ' +' + (e.worth ?? info.value) : '');
        fx.push({...e,text,born:time});
      }
      if (e.type==='ward') fx.push({...e,born:time,text:elements[e.element].name+' blocked'});
      if (['bonus','snap','stun','tick'].includes(e.type)) fx.push({...e,born:time});
    }
    run.events.length = 0;
    fx = fx.filter(f => time-f.born < (f.type === 'snap' ? 0.46 : 1.1));
    hud();
    draw(run,time,track ? route : [],fx);
    if (run.outcome) finish();
    else if (run.choice) show('choice');
    else if (run.offer) show('cursed');
  }
  requestAnimationFrame(frame);
}
let last = performance.now(), debt = 0;
requestAnimationFrame(frame);
