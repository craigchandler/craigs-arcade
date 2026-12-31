import { portrait } from './illustration.mjs';
import { campHealing, maxHealth } from './progress.mjs';
import { attackElement, feats, paths, fees, skies, guardians, buildings, books, studied } from './atlas.mjs';
import { elements, elementalImpact, monsters, loot, campLoot, gemGrade, ringLabel } from './data.mjs';
import { landscape } from './art.mjs';

export function paintCards(root,r) {
  for (const el of root.querySelectorAll('[data-art]')) {
    const id=el.dataset.art;
    el.replaceChildren(id==='sky' ? landscape(r.weather) : portrait(id));
  }
}

export function placard(r) {
  return '<span data-art="sky"></span><span class="caption"><b>'+skies[r.weather].name+
    '</b><small>'+r.contract.name+' · +'+r.contract.coins+'</small></span><span class="openArrow">›</span>';
}

export function gemSurvey(r,save) {
  const sectors = new Set(r.items.map(it => it.sector));
  const {directions,bands,grades} = campLoot;
  const heading = directions.map(name => '<th scope="col" title="'+name+'">'+name[0]+'</th>').join('');
  const rows = bands.map((band,i) => {
    const cells = directions.map((name,j) => {
      const index = i*directions.length+j;
      if (!sectors.has(index)) return '<td class="absent">–</td>';
      const grade = gemGrade(save.harvest[index]);
      const pct = grade.rate*100;
      return '<td data-yield="'+pct+'" title="'+name+' · '+grade.name+'">'+pct+'%</td>';
    }).join('');
    return '<tr><th scope="row">'+ringLabel(i)+'</th>'+cells+'</tr>';
  }).join('');
  return '<table class="survey"><caption>Gem values near camp</caption><thead><tr><th scope="col">Distance</th>'+
    heading+'</tr></thead><tbody>'+rows+'</tbody></table>'+
    '<small>Banking '+grades[1].after+' gems in one sector lowers its yield. A dash means no deposits here on this map. '+
    'Gems from '+bands.at(-1).until+' m out always pay full value.</small>';
}

export function briefing(r,s,{button,row}) {
  const job=r.contract;
  let html='<div class="vista" data-art="sky"></div><p>'+skies[r.weather].note+'</p>'+
    (job.replay ? '<small>Original contract paid. Hunt a relic on this route to earn another bonus.</small>' : '') +
    row(job.name,job.goal+' and return safely.'+(job.done(r)?' Ready to bank.':''),'+'+job.coins)+
    '<small>Seed '+r.seed+' · '+s.contracts+' completed contracts</small>';
  const healing = campHealing(r.levels.infirmary);
  html+=row('Camp rest','Each return restores '+healing+(healing===1?' heart':' hearts')+(healing<4?'. Upgrade the infirmary to heal more.':'.'),
    r.player.health+'/'+maxHealth(r)+' ♥');
  if (r.path) html+=row(paths[r.path].name+' · '+r.rank+'/3',paths[r.path].steps.slice(0,r.rank).map(step=>step[1]).join(' '));
  if (!r.active) html+=button('paths','Specialisations','gold');
  html+=button('resume',r.active?'Keep exploring':'Return to camp','pale');
  html+=gemSurvey(r,s)+'<h3>Expedition base</h3>';
  for (const b of buildings) {
    html+=row(b.building,(b.ready(s)?'':b.goal+'. ')+b.effect,b.ready(s)?'Built':'');
  }
  return html+button('journal','Research and collections');
}

export function branches(r,s,{button,icon,money}) {
  let html='<p>One active path. Each rank includes earlier techniques. Buying a rank equips its path. Swap freely at camp.</p>';
  for(const [id,def] of Object.entries(paths)) {
    const n=s.branches[id], chosen=s.path===id, next=def.steps[n], need=next && !next[2](s);
    html+='<article class="branch'+(chosen?' active':'')+'"><div class="line">'+icon(def.icon)+'<b>'+def.name+' · '+n+'/3</b>'+
      (n?'<button class="panel" data-switch="'+id+'">'+(chosen?'Unequip':'Equip')+'</button>':'')+'</div>';
    for(const [i,[name,effect]] of def.steps.entries()) {
      html+='<div class="node '+(i<n?'learned':i===n?'next':'')+'"><b>'+name+'</b><small>'+effect+'</small></div>';
    }
    if(next) html+='<div class="line"><small>'+(need?next[3]:'Learn '+next[0])+'</small><button class="gold" data-learn="'+id+'" '+
      (need||fees[n]>s.bank?'disabled':'')+'>'+money(fees[n])+'</button></div>';
    html+='</article>';
  }
  return html+button('shop','Gear and skills','pale');
}

export function fieldNotes(r,s,known,row) {
  let html='';
  if (s.known.includes('star')) {
    html+='<h3>North Star trials · '+s.medals.length+'/4</h3><p>Complete each trial in one trip to turn a pair of camp pennants blue.</p>';
    for(const [id,feat] of Object.entries(feats)) html+=row(feat.name,feat.goal,s.medals.includes(id)?'✓':'');
  }
  html+='<h3>Elemental attacks</h3><p>Keep the dot at your feet outside the marks. Ready wards and shields block the hit and its effect. Camp clears all effects.</p>';
  if(r.ward) html+='<small>These figures include your '+elements[r.ward.element].name+' ward’s passive protection, even after the block is spent.</small>';
  const fire=elementalImpact('fire',r.ward), venom=elementalImpact('venom',r.ward);
  const frost=elementalImpact('frost',r.ward), storm=elementalImpact('storm',r.ward);
  html+=row('Fire','Lose '+fire.impact+' ♥ now and '+fire.tick+' ♥ after '+fire.duration+'s. Dash to put out the fire.','<span class="portrait small" data-art="fireWard"></span>');
  html+=row('Venom','Lose '+venom.impact+' ♥ now and '+venom.tick+' ♥ each second for '+venom.duration+'s. Berries stop the damage.','<span class="portrait small" data-art="venomWard"></span>');
  html+=row('Frost','Lose '+frost.impact+' ♥ and walk 20% slower for '+frost.duration+'s. Your dash stays at full speed.','<span class="portrait small" data-art="frostWard"></span>');
  html+=row('Lightning','Fast bolts cost '+storm.impact+' ♥. Step between lanes during the warning or hide behind cover.','<span class="portrait small" data-art="stormWard"></span>');
  html+='<h3>Collections</h3>';
  for(const group of books) {
    const count=group.keys.filter(k=>s.known.includes(k)).length;
    html+=row(group.name+' · '+count+'/3',group.keys.map(k=>(s.known.includes(k)?'✓ ':'')+loot[k].name).join(' · ')+
      '<br>Builds the '+group.building+'.');
  }
  html+='<h3>Guardians</h3><p>Steal a seal or fight for a trophy. Dash through when the armour turns gold. Each break restores your dash. Dodge the silver phase and counter during recovery.</p>';
  for (const [id,def] of Object.entries(guardians)) {
    if (id==='oracle' && !r.levels.summit) continue;
    const wards=[...new Set(def.cycle.map(attack=>attackElement(id,attack)).filter(Boolean))];
    const types=wards.map(w=>elements[w].name).join(' · ');
    html+=row(def.name,def.note+'<br>Wards · '+types+'<br>Reward · '+loot[def.prize].name,'<span class="portrait" data-art="'+id+'"></span>');
  }
  html+='<h3>Field research · '+studied(s)+' species studied</h3><p>Stun a species on three expeditions to study it. Dash through a foe marked with a gold diamond for a perfect counter. This restores your dash. Foes with gold crests attack twice and drop gold on their first perfect counter.</p>';
  for (const [id,m] of Object.entries(monsters)) {
    const n=Math.min(3,s.research[id]+Number(!r.settled && r.studied.has(id)));
    const ward=m.element?'<br>Guard · '+elements[m.element].name+' ward':'';
    html+=known.has(id)?row(m.name+' · '+n+'/3',m.note+ward+(n===3?'<br>Wind-up · '+m.windup+'s · Reach · '+m.range+' m':''),
      '<span class="portrait small" data-art="'+id+'"></span>'):row('Unknown creature','Find it on a trail');
  }
  return html+'<h3>Finds</h3>';
}
