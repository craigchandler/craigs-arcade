import {holes,par,step,launch,tick,gateAt,nearest} from './course.mjs';
import {key,start,fresh,restore,settle,total,teeOff,finished,complete,validRound} from './round.mjs';
import {layout,loaded,rotation,draw,colours,holeMap} from './draw.mjs';
import {createRoom} from './rooms.mjs';
import {lobby} from './lobby.mjs';

const $ = id=>document.getElementById(id);
const canvas=$('play'), dialog=document.querySelector('dialog');
const pad = n=>String(n).padStart(2,'0');
const relative = n=>n===0?'E':n>0?'+'+n:String(n);
const resultName = (strokes,par)=>strokes===1?'Hole in one!':
  ({'-3':'Albatross!','-2':'Eagle!','-1':'Birdie!','0':'Par','1':'Bogey','2':'Double bogey'})[strokes-par] || relative(strokes-par);

let save = fresh();
try { save=restore(JSON.parse(localStorage.getItem(key))); }
catch { /* A corrupt save starts a fresh game. */ }

let round,hole,shot,aim,drag,burst,time=0,accumulator=0,lastFrame=0,noticeLeft=0;
const network=$('network');
const room=createRoom({change:connectionChanged,receive:receiveOnline,sync:syncRound});
let online, match=null, revision=0, waiting=false;
const practice=()=>!match && save.practice;
const current = ()=>round.players[round.turn];
function store() {
  try { localStorage.setItem(key,JSON.stringify(save)); }
  catch { $('storage').hidden=false; }
}

// Short synthesised impacts. No audio context until a player interacts.
let audio;
function unlock() {
  if (save.mute) return;
  try {
    audio ??= new AudioContext();
    if (audio.state==='suspended') audio.resume().catch(()=>{});
  } catch { /* Sound is optional. */ }
}
function ping(hz,end,volume,length,delay=0,type='sine') {
  if (save.mute || !audio) return;
  const tone=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime+delay;
  tone.connect(gain).connect(audio.destination);
  tone.type=type;
  tone.frequency.setValueAtTime(hz,now);
  tone.frequency.exponentialRampToValueAtTime(end,now+length);
  gain.gain.setValueAtTime(.001,now);
  gain.gain.exponentialRampToValueAtTime(volume,now+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,now+length);
  tone.start(now);
  tone.stop(now+length);
}
function showSound() {
  const label=save.mute?'Enable sound':'Mute sound';
  $('sound').title=label;
  $('sound').setAttribute('aria-label',label);
  $('sound').querySelector('use').setAttribute('href',save.mute?'#muted':'#volume');
}
$('sound').onclick=()=>{
  save.mute=!save.mute;
  unlock();
  ping(720,460,.08,.1);
  showSound();
  store();
};

function hint(message='',duration=0) {
  if (match && !message) {
    message=!room.ready?'Reconnecting…':waiting?'Syncing score…':
      room.seat===round.turn+1?'Your putt':'Waiting for P'+(round.turn+1);
  }
  $('hint').querySelector('svg').style.display=message?'none':'';
  $('hint').querySelector('span').textContent=message || 'Drag back to aim';
  noticeLeft=duration;
}
function hud() {
  $('number').textContent=pad(round.index+1);
  $('par').textContent=hole.par;
  $('strokes').textContent=current().strokes+(shot && !shot.result?1:0);
  $('player').textContent=match?'P'+(round.turn+1)+(room.seat===round.turn+1?' · You':' · Turn'):
    round.players.length>1?'Player '+(round.turn+1):'Solo play';
  $('players').setAttribute('aria-label',match?'Online players':'Choose players');
  $('players').style.setProperty('--ball',colours[round.turn]);
  $('select').querySelector('small').textContent=practice()?'Practice':'Hole';
  $('select').title=hole.name+(match?'':' · Select hole');
  $('select').disabled=!!match;
  $('select').querySelector('.down').toggleAttribute('hidden',!!match);
}
function resize() {
  layout(hole,round.index);
  paint();
}
function begin() {
  dialog.close();
  round=match?.round || save.practice || save.round;
  hole=holes[round.index];
  time=accumulator=0;
  shot=burst=null;
  cancel();
  hint(!match && round.index ? hole.name : '',2.2);
  hud();
  clearGate();
  resize();
  if (finished(round)) summary();
}
function gateClear(when) {
  return hole.gates.every(g=>Math.hypot(...nearest(current(),gateAt(g,when)))>=20);
}
// Inactive balls are markers. When handing over the device never let a
// moving rail start on top of the next player's ball.
function clearGate() {
  for(let i=0;i<800 && !gateClear(time);i++) time+=step;
}

function cancel() {
  drag=aim=null;
  $('power').hidden=true;
  $('hint').hidden=false;
}
function aimAt(angle,power) {
  aim={angle,power};
  $('hint').hidden=true;
  $('power').hidden=false;
  $('percent').textContent=Math.round(power*100)+'%';
  $('power').querySelector('.bar>div').style.setProperty('--empty',(100-power*100)+'%');
}
function pull(e) {
  const dx=drag.x-e.clientX, dy=drag.y-e.clientY;
  const length=Math.hypot(dx,dy);
  if (length<7) {
    aim=null;
    $('power').hidden=true;
    $('hint').hidden=false;
    return;
  }
  const reach=Math.min(176,Math.max(92,Math.min(innerWidth,innerHeight)*.285));
  aimAt(Math.atan2(dy,dx)+rotation(),Math.min(1,(length-5)/reach));
}
function shoot() {
  if (!aim || !ready()) return;
  unlock();
  const putt={type:'putt',revision,time,angle:aim.angle,power:aim.power};
  if (match) room.send(putt);
  roll(putt);
}
function roll(putt) {
  // Replay the shooter's gate and windmill phase, even on a slower device.
  time=putt.time;
  shot=launch(current(),putt.angle,putt.power);
  ping(930,240,.13,.065,0,'triangle');
  ping(290,100,.16,.13);
  cancel();
  hud();
  hint('Rolling…');
}
function ready() {
  return !dialog.open && !network.open && !shot && !finished(round) &&
    (!room.active || (match && room.ready && !waiting && room.seat===round.turn+1));
}

// The host resolves every putt. Guests send only their shot, never a score
// or a player number. The next snapshot commits the stroke on every device.
function syncRound(to=0) {
  if (match && room.seat===1 && !shot)
    room.send({type:'round',revision,time,round},to);
}
function startOnline() {
  if (room.playing) {
    if (room.seat!==1 || !room.ready || !complete(round)) return;
  } else if (!room.start()) return;
  match=fresh();
  match.round=start(room.roster.length);
  revision++;
  waiting=false;
  network.close();
  begin();
  canvas.focus({preventScroll:true});
  syncRound();
}
function connectionChanged() {
  online.update();
  if (!room.active) {
    if (match) {
      match=null;
      waiting=false;
      revision=0;
      begin();
    }
    if (room.notice && !network.open) online.show();
    return;
  }
  if (!match) return;
  if (!room.ready) {
    cancel();
    if (!room.roster.length) waiting=true;
    if (!network.open) online.show();
  }
  if (!shot) hint();
}
function receiveOnline(data,from) {
  if (from===1 && data.type==='round') {
    if (!Number.isSafeInteger(data.revision) || data.revision<revision ||
        !Number.isFinite(data.time) || data.time<0 || data.time>1e7 ||
        !validRound(data.round,false) || data.round.players.length!==room.roster.length) return;
    const first=!match;
    const changeHole=first || data.round.index!==round.index;
    if (first) match=fresh();
    round=match.round=data.round;
    hole=holes[round.index];
    revision=data.revision;
    time=data.time;
    accumulator=lastFrame=0;
    waiting=false;
    shot=burst=null;
    cancel();
    if (first) network.close();
    if (changeHole) dialog.close();
    hud();
    hint();
    if (changeHole) {
      resize();
      canvas.focus({preventScroll:true});
    } else paint();
    if (finished(round)) summary();
    else refreshCard();
    return;
  }
  if (!match || shot || data.type!=='putt') return;
  const {angle,power,time:when}=data;
  if (data.revision!==revision || finished(round) || !room.ready ||
      (from===1 ? round.turn+1===room.seat : round.turn+1!==from) ||
      !Number.isFinite(angle) || !Number.isFinite(power) || power<=.045 || power>1 ||
      !Number.isFinite(when) || when<0 || when>1e7 || !gateClear(when)) {
    if (room.seat===1) syncRound(from);
    return;
  }
  if (room.seat===1) {
    for (let player=2;player<=room.roster.length;player++) {
      if (player!==from) room.send({type:'putt',revision,angle,power,time:when},player);
    }
  }
  roll(data);
}

// Relative pulls allow an off-centre grab or a fresh drag anywhere on the
// course if a phone edge leaves no room behind the ball.
canvas.onpointerdown=e=>{
  if (!ready() || drag || e.button!==0 || !e.isPrimary) return;
  e.preventDefault();
  unlock();
  cancel();
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
};
canvas.onpointermove=e=>{ if (drag?.id===e.pointerId) pull(e); };
canvas.onpointerup=e=>{
  if (drag?.id!==e.pointerId) return;
  pull(e);
  if (aim && aim.power>.045) shoot();
  else cancel();
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{ if(drag?.id===e.pointerId) cancel(); };
canvas.oncontextmenu=e=>e.preventDefault();
window.addEventListener('blur',cancel);
window.addEventListener('resize',()=>{ cancel(); resize(); });
document.addEventListener('visibilitychange',()=>{ cancel(); lastFrame=0; });
window.addEventListener('keydown',e=>{
  if (dialog.open || network.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key==='Escape') return aim||drag?cancel():menu();
  if (!ready() || drag || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) return;
  if (e.key===' ' && e.target instanceof HTMLButtonElement) return;
  e.preventDefault();
  canvas.focus({preventScroll:true});
  if (e.key===' ' && aim) return shoot();
  // Start keyboard aim in the nearest of eight directions, then fine-tune.
  const direction=Math.atan2(hole.cup[1]-current().y,hole.cup[0]-current().x);
  const eighth=Math.PI/4;
  let angle=aim?.angle ?? Math.round(direction/eighth)*eighth;
  let power=aim?.power ?? .5;
  const speed=e.shiftKey?5:1;
  if (e.key==='ArrowUp') power+=.01*speed;
  if (e.key==='ArrowDown') power-=.01*speed;
  if (e.key==='ArrowLeft') angle-=Math.PI/180*speed;
  if (e.key==='ArrowRight') angle+=Math.PI/180*speed;
  aimAt(angle,Math.max(.05,Math.min(1,power)));
});

function advance() {
  if (shot || gateClear(time+step)) time+=step;
  if (burst && (burst.age+=step)>.65) burst=null;
  if (noticeLeft>0 && (noticeLeft-=step)<=0) hint();
  if (!shot) return;
  if (!shot.result) {
    tick(hole,shot,time);
    if (shot.hit>48) ping(410,164,Math.min(.17,shot.hit/2400),.115,0,'triangle');
    if (shot.effect==='buoy') ping(680,350,.14,.24);
    else if (shot.effect) ping(205,860,.09,.26);
    if (!shot.result) return;
    shot.wait=0;
    const wet=shot.result==='water';
    if (wet || shot.result==='cup') {
      burst={x:shot.x,y:shot.y,age:0,wet};
      if (wet) {
        ping(580,70,.15,.32);
        ping(310,870,.09,.13,.08);
        hint('Splash! Ball returned');
      } else {
        ping(610,128,.18,.19);
        ping(410,132,.14,.14,.064);
        ping(1180,1240,.08,.47,.12);
        hint(resultName(current().strokes+1,hole.par));
      }
    }
  }
  shot.wait+=step;
  if (shot.result!=='rest' && shot.wait<.7) return;
  const message=shot.result==='water'?'Splash! Ball returned':'';
  const previous=round.turn;
  if (match && room.seat!==1) {
    waiting=true;
    shot=null;
    hint();
    return;
  }
  settle(match || save,shot);
  shot=null;
  clearGate();
  hud();
  if (match) {
    revision++;
    syncRound();
    hint(message,message?1.4:0);
    if (finished(round)) summary();
    else refreshCard();
    return;
  }
  store();
  if (finished(round)) return summary();
  if (previous!==round.turn) hint('Player '+(round.turn+1)+' to putt',1.65);
  else hint(message,message?1.4:0);
}
function paint() { draw(hole,round,time,shot,aim,burst); }
function frame(now) {
  const dt=lastFrame ? (now-lastFrame)/1000 : 0;
  // Save battery between putts. Aiming, rolling and moving barriers still
  // update at the display's full frame rate. Physics always uses fixed steps.
  if (lastFrame && !shot && !drag && !aim && !hole.gates.length && dt<1/30) {
    requestAnimationFrame(frame);
    return;
  }
  lastFrame=now;
  if ((match || (!dialog.open && !network.open)) && !document.hidden) {
    accumulator+=Math.min(.1,dt);
    while (accumulator>=step) {
      advance();
      accumulator-=step;
    }
    paint();
  }
  requestAnimationFrame(frame);
}

const content=$('content');
function panel(title,html,back=resume) {
  cancel();
  $('title').textContent=title;
  content.innerHTML=html;
  $('close').hidden=!back;
  $('close').onclick=back;
  dialog.oncancel=e=>{e.preventDefault();back?.();};
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
}
function action(label,fn,style='',parent=content) {
  const button=document.createElement('button');
  button.className=style;
  button.textContent=label;
  button.onclick=fn;
  parent.append(button);
  return button;
}
function resume() {
  dialog.close();
  lastFrame=0;
  if (finished(round)) summary();
}
function change() { store(); begin(); }
function leavePractice() { save.practice=null; change(); }
function menu() {
  if (match) {
    panel('Online round','<h3>You are P'+room.seat+' · '+hole.name+'</h3><p>Play continues while this menu is open.</p>');
    action('View course',resume,'primary');
    action('Players and connection',online.show);
    action('Scorecard',()=>scores(menu));
    action('How to play',help);
    return;
  }
  panel('Paused','<h3>'+hole.name+' · Par '+hole.par+'</h3>');
  action('Resume',resume,'primary');
  action('Play online · 2–4 players',online.show);
  if (save.practice) action('Return to round',leavePractice);
  action('New round',()=>setup(menu));
  action('Select hole',()=>select(menu));
  action('Scorecard',()=>scores(menu));
  action('Course records',()=>records(menu));
  action('How to play',help);
}
function help() {
  panel('How to play',`
    <p>Drag back from the ball or anywhere on the course. Pull further for more power. Release to putt or drag back to your starting point to cancel.</p>
    <p>The dots show your starting direction. Use the power meter to judge distance. Ease off if the ball rolls over the cup.</p>
    <p>Bank off the rails or bounce off a life ring. Time your shot to clear the gates and windmill. Arrows on the turf point downhill.</p>
    <p>Sand slows the ball. Follow the gold ramps to jump water. A splash costs the shot and returns the ball. Enter a tunnel where the arrows point in and exit through its matching colour.</p>
    <p>Take turns after each shot. Finished players sit out until the next hole. Fewest strokes wins.</p>
    <p>Online, the host can start with 2–4 players and starts each new hole. Keep the host tab open for the whole round.</p>
    <p>Keyboard players can aim with left and right, set power with up and down, and putt with Space.</p>`,menu);
  action('Resume',resume,'primary');
}
function setup(back) {
  let count=round.players.length;
  const hasStarted=!complete(save.round) && (save.round.index>0 || save.round.players.some(p=>p.strokes) || shot);
  panel('New round','<h3>18 holes · Par '+par+'</h3><p>How many players?</p><div class="choice"></div><p id="mode"></p>'+
    (hasStarted?'<p>Starting again replaces your saved round.</p>':''),back);
  function choose(n) {
    count=n;
    for (const [i,b] of [...content.querySelectorAll('.choice button')].entries()) {
      b.classList.toggle('active',i+1===n);
      b.setAttribute('aria-pressed',i+1===n);
    }
    $('mode').textContent=n===1?'Solo play':'Pass and play on this device';
  }
  for(let n=1;n<=4;n++) action(n,()=>choose(n),'',content.querySelector('.choice'));
  choose(count);
  action(hasStarted?'Replace round':'Start round',()=>{
    save.round=start(count);
    leavePractice();
  },'primary');
  action('Play online · 2–4 players',online.show);
  if (save.practice) action('Return to round',leavePractice);
}
function select(back) {
  panel('Select hole','<p>Practise a hole with your current players. Your full round stays saved.</p><div class="choice holes"></div>',back);
  holes.forEach((h,i)=>{
    const button=action('',()=>{
      save.practice=start(round.players.length,i);
      change();
    },i===round.index?'active':'',content.querySelector('.choice'));
    button.innerHTML='<span>'+pad(i+1)+'<small>Par '+h.par+'</small></span>'+
      '<canvas width="240" height="132" aria-hidden="true"></canvas>'+h.name;
    holeMap(button.querySelector('canvas'),h);
    button.title=h.name;
  });
  action('Return to round',leavePractice,'primary');
}
function records(back) {
  panel('Course records','<h3>Best round · '+(save.course?save.course+' ('+relative(save.course-par)+')':'—')+'</h3>'+
    '<p>Personal bests on this device</p><table><tr><th>Hole</th><th>Name</th><th>Par</th><th>Best</th></tr>'+
    holes.map((h,i)=>'<tr><td>'+pad(i+1)+'</td><td>'+h.name+'</td><td>'+h.par+'</td><td class="good">'+(save.best[i]||'—')+'</td></tr>').join('')+'</table>',back);
  action('Back',back);
}
function refreshCard() {
  if (dialog.open && $('title').textContent==='Scorecard') scores(resume);
}
function scores(back) {
  const {players,index}=round;
  const ids=players.map((_,i)=>'<th style="color:'+colours[i]+'">'+
    (match && room.seat===i+1?'You':'P'+(i+1))+'</th>').join('');
  const rows=holes.map((h,i)=>{
    const cells=players.map(p=>{
      const value=p.scores[i];
      const ongoing=index===i?p.strokes:0;
      return '<td class="'+(value<h.par?'good':'')+'">'+(value||(ongoing?ongoing+'*':'—'))+'</td>';
    }).join('');
    return '<tr class="'+(i===index?'selected':'')+'"><td>'+pad(i+1)+'</td><td>'+h.par+'</td>'+cells+'</tr>';
  });
  const totals=players.map(p=>{
    const strokes=total(p.scores);
    const played=p.scores.reduce((n,v,i)=>v?n+holes[i].par:n,0);
    return '<td>'+strokes+'<br>'+relative(strokes-played)+'</td>';
  }).join('');
  panel('Scorecard',(practice()?'<h3>Practice</h3>':'')+'<table><tr><th>Hole</th><th>Par</th>'+ids+'</tr>'+
    (practice()?rows[index]:rows.join(''))+'<tr><th>Total</th><th>'+(practice()?hole.par:par)+'</th>'+totals+
    '</tr></table><p>* In play. Totals count completed holes.</p>',back);
  action('Course records',()=>records(()=>scores(back)));
  action('Back',back,'primary');
}
function summary() {
  const end=!practice() && complete(round);
  const {players,index}=round;
  const solo=players.length===1;
  const winner=Math.min(...players.map(p=>total(p.scores)));
  const names=players.flatMap((p,i)=>total(p.scores)===winner?['Player '+(i+1)]:[]);
  const title=end?'Round complete':solo?resultName(current().strokes,hole.par):'Hole complete';
  let result='<h3>'+pad(index+1)+' · '+hole.name+' · Par '+hole.par+'</h3>';
  if (end) result=solo?'<h3>Par '+par+'</h3>':'<h3>'+(names.length===1?names[0]+' wins!':'Tie · '+names.join(' & '))+'</h3>';
  result+=players.map((p,i)=>{
    const strokes=end?total(p.scores):p.strokes;
    return '<div>'+(solo?'':'Player '+(i+1)+' · ')+strokes+(strokes===1?' stroke':' strokes')+' ('+relative(strokes-(end?par:hole.par))+')</div>';
  }).join('');
  if (end && !match) result+='<p>Course record · '+save.course+' strokes</p>';
  if (match && room.seat!==1) result+='<p>Waiting for the host to '+(end?'start a new round':'start the next hole')+'.</p>';
  panel(title,result,null);
  if (match) {
    if (room.seat===1) action(end?'Play again':'Next hole',end?startOnline:()=>{
      if (!room.ready) return online.show();
      teeOff(round,index+1);
      revision++;
      begin();
      syncRound();
    },'primary');
    action('Scorecard',()=>scores(summary));
    action('Online room',online.show);
    return;
  }
  if (save.practice) {
    action('Practise again',()=>{save.practice=start(players.length,index);change();},'primary');
    action('Select hole',()=>select(summary));
    action('Return to round',leavePractice);
  } else if (end) action('New round',()=>setup(summary),'primary');
  else action('Next hole',()=>{teeOff(round,index+1);change();},'primary');
  action('Scorecard',()=>scores(summary));
}
$('select').onclick=()=>select(resume);
$('pause').onclick=menu;
$('players').onclick=()=>match?online.show():setup(resume);
$('scores').onclick=()=>scores(resume);
showSound();
begin();
online=lobby(room,{
  start:startOnline,
  open() { cancel(); dialog.close(); },
  close() { lastFrame=0; if (finished(round)) summary(); }
});
Promise.allSettled([loaded,document.fonts.ready]).then(resize);
requestAnimationFrame(frame);
if ('serviceWorker' in navigator && window.isSecureContext)
  navigator.serviceWorker.register('../sw.js').catch(()=>{});
