import {normalise,validCode} from './rooms.mjs';
import {colours} from './draw.mjs';

const $=id=>document.getElementById(id);
export function lobby(room,{start,open,close}) {
  const dialog=$('network'), field=$('code');
  let joining;
  function status(text,error=false) {
    $('roomStatus').classList.toggle('error',error);
    $('roomStatus').textContent=text;
  }
  function update() {
    const {active,playing,seat,roster,code,ready,notice}=room;
    const host=seat===1;
    const count=roster.filter(Boolean).length;
    const waiting=roster.findIndex(mode=>!mode);
    $('online').classList.toggle('connected',ready);
    $('online').classList.toggle('playing',playing);
    $('online').querySelector('span').textContent=playing?'P'+seat:'Online';
    $('online').setAttribute('aria-label',playing?'Online room · P'+seat:'Play online');
    $('onlineTitle').textContent=playing?'Online round':active?'Game room':'Play online';
    $('roomStatus').classList.toggle('connected',ready);
    $('lobby').hidden=active;
    $('room').hidden=!active;
    $('closeRoom').hidden=active && !playing;
    $('inviteRow').hidden=!room.registered;
    $('roomCode').textContent=code;
    $('invite').hidden=!host || playing || count>=4;
    $('teeOff').hidden=!host || playing;
    $('teeOff').disabled=!ready;
    $('teeOff').textContent=ready?'Start with '+count+' players':'Start round';
    $('viewCourse').hidden=!playing || !ready;
    $('leave').textContent=playing?(host?'End game for everyone':'Leave game'):seat?'Leave room':'Cancel';
    const rows=[];
    for (let i=0;i<(playing?roster.length:4) && roster.length;i++) {
      const mode=roster[i];
      const row=document.createElement('li'), ball=document.createElement('span'), label=document.createElement('small');
      ball.className='marble';
      ball.style.setProperty('--ball',colours[i]);
      if (!mode) row.className='vacant';
      const player='P'+(i+1)+(i+1===seat?' · You':'');
      label.textContent=mode==='host'?'Host':mode==='relay'?'Via relay':mode?'Connected':playing?'Reconnecting…':'Open';
      row.append(ball,player,label);
      rows.push(row);
    }
    $('roster').replaceChildren(...rows);
    if (!active) return status(notice || '2–4 players · 18 holes',!!notice);
    status(notice || (waiting!==-1?'Waiting for P'+(waiting+1)+' to reconnect…':
      'P'+seat+' · '+count+' of '+(playing?roster.length:4)+' connected'));
    $('roomHint').textContent=playing?'Keep this tab open. The host controls the next hole.':
      !roster.length?'Keep this window open while connecting.':
      !host?'Connected. Waiting for the host to start.':
      count===1?'Share the link or code. You can start when one friend joins.':
      count<4?'Start now or wait for more players. Seats lock at tee-off.':'Everyone is here. Ready to tee off!';
  }
  function show() {
    clearTimeout(joining);
    open();
    update();
    if (!dialog.open) dialog.showModal();
  }
  function dismiss() {
    clearTimeout(joining);
    dialog.close();
    close();
  }
  function join() {
    clearTimeout(joining);
    room.join(field.value);
  }
  field.oninput=()=>{
    clearTimeout(joining);
    const value=field.value=normalise(field.value);
    if (!value) return status('2–4 players · 18 holes');
    if (/[^A-HJ-NP-Z2-9]/.test(value) || value.length>8)
      return status('Check the code. It never contains I, O, 0 or 1.',true);
    status(value.length===8?'Joining room…':'Enter the code · '+value.length+' of 8');
    if (validCode(value)) joining=setTimeout(join,400);
  };
  field.onkeydown=e=>{ if (e.key==='Enter') join(); };
  $('online').onclick=show;
  $('closeRoom').onclick=$('viewCourse').onclick=dismiss;
  dialog.oncancel=e=>{ e.preventDefault(); if (!$('closeRoom').hidden) dismiss(); };
  $('host').onclick=()=>{ clearTimeout(joining); room.host(); };
  $('join').onclick=join;
  $('teeOff').onclick=start;
  $('leave').onclick=()=>{ room.leave(); dismiss(); };
  $('invite').onclick=async()=>{
    const url=location.href.split('#')[0]+'#room='+room.code;
    try {
      if (navigator.share) await navigator.share({title:'Join Pocket Golf',url});
      else {
        await navigator.clipboard.writeText(url);
        status('Invite link copied');
      }
    } catch { status('Share the room code with your friends.'); }
  };
  const invitation=new URLSearchParams(location.hash.slice(1)).get('room');
  if (invitation && validCode(normalise(invitation))) {
    field.value=normalise(invitation);
    show();
    status('Tap Join to play in this room.');
  }
  return {show,update};
}
