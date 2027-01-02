import {createRoom,normalise,validCode} from '../pocket-golf/rooms.mjs?v=2'
import {createMatch,GuestMoves,handFor,move,readyUp,validMatch} from './match.mjs'

export const bloomRoom={prefix:'craigs-bloom-v1-',storage:'block-bloom.v1',title:'Block Bloom',players:2}
const titles={classic:'Classic Duel',battle:'Battle Mode'}
const rules={
 classic:'Same pieces, separate boards. If you run out of moves, your score freezes. Your rival can keep playing until they beat it or get stuck.',
 battle:'Last player with a move wins. Clear 2, 3 or 4+ lines together to send 1, 3 or 5 blockers. Clear grey blocks by completing their row or column.'
}
const $=id=>document.getElementById(id)
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]

export function attachOnline({display,suspend,restore}){
 const dialog=$('network'),field=$('code'),tip=$('tip')
 const mini=Array.from({length:64},()=>$('mini').appendChild(document.createElement('i')))
 let mode='classic',match=null,waitingSync=false,drawn='',countdown,confirmLeave=false
 const guest=new GuestMoves()
 const boardState=()=>guest.view||match
 const room=createRoom({
  game:bloomRoom,change:changed,receive,sync:()=>broadcast(),
  departed:()=>room.leave('Your opponent left the room.')
 })
 const host=()=>room.seat===1
 const seat=()=>room.seat-1
 const connected=()=>room.ready&&room.playing&&!waitingSync&&!!match
 const confirmingWin=()=>guest.view&&match.players[0].out&&guest.view.players[1].score>match.players[0].score
 const canMove=()=>connected()&&match.phase==='playing'&&!boardState().players[seat()].out&&!confirmingWin()&&!dialog.open

 function choose(value){
  mode=value
  for(const key of Object.keys(titles))$(key).setAttribute('aria-pressed',key===mode)
  $('rules').textContent=rules[mode]
 }
 function open(){
  if(!dialog.open)dialog.showModal()
 }
 function setBoard(active){
  if($('scores').hidden===active)return
  document.querySelector('main').classList.toggle('playing',active)
  $('scores').hidden=$('logo').hidden=active
  $('duel').hidden=$('matchTitle').hidden=!active
  $('pause').textContent=active?'☰':'❚❚'
  $('pause').setAttribute('aria-label',active?'Match menu':'Pause')
 }
 function stopClock(){
  clearInterval(countdown)
  countdown=null
  $('countdown').hidden=true
 }
 function countIn(){
  if(countdown)return
  const end=performance.now()+3000
  $('countdown').hidden=false
  $('countdown').textContent='3'
  countdown=setInterval(()=>{
   const left=Math.ceil((end-performance.now())/1000)
   $('countdown').textContent=left>0?left:'Go!'
   if(left<=0&&host()&&connected()){
    match.phase='playing'
    broadcast()
    update()
   }
  },80)
 }
 function lobby(){
  const online=connected(),phase=match?.phase
  const playing=online&&phase==='playing'
  const result=online&&phase==='result'
  const done=result&&match.wins.includes(match.goal)
  const me=seat(),them=1-me
  const winner=result&&match.winner===me
  const title=match?titles[match.mode]:'Multiplayer'
  const format=match?.goal===2?'Best of three':'Single round'
  const codeVisible=host()&&room.registered&&!room.playing
  $('netTitle').textContent=result?(match.winner===-1?'Draw':winner?(done?'You win!':'Round won'):(done?'Match lost':'Round lost')):title
  dialog.classList.toggle('won',winner)
  $('setup').hidden=room.active
  $('connected').hidden=!room.active
  $('invitation').hidden=!codeVisible
  $('roomCode').textContent=room.code
  $('view').hidden=!playing
  $('ready').hidden=!online||playing||phase==='countdown'
  $('ready').disabled=!online||match.ready[me]
  $('ready').textContent=online&&match.ready[me]?'Ready ✓':result?(done?'Rematch':'Next round'):'Ready'
  $('result').textContent=result?'You '+match.players[me].score+' · Rival '+match.players[them].score:''
  $('roomInfo').textContent=online?(
   result?title+' · '+(match.goal===2?'Wins '+match.wins[me]+'–'+match.wins[them]:format):
   playing?rules[match.mode]+' Play continues while this menu is open.':
   format+' · You are P'+room.seat+'. '+rules[match.mode]
  ):codeVisible?'Share this link or code with one friend. Keep this tab open.':''
  $('status').textContent=room.notice||(
   !room.active?'Both players need an internet connection.':
   !online?(room.playing?'Waiting for your rival to reconnect…':'Waiting for a friend…'):
   playing?'Room '+room.code+' · '+(room.roster[1]==='relay'?'Encrypted relay':'Direct connection'):
   match.ready[me]?'Waiting for your rival…':match.ready[them]?'Your rival is ready!':'Both players must be ready.')
  $('leave').textContent=confirmLeave?'Confirm leave':room.active?'Leave room':'Back to solo'
  open()
 }
 function hud(event,force=false){
  const me=seat(),them=1-me
  const view=boardState()
  const mine=view.players[me],other=match.players[them]
  const lead=mine.score-other.score
  $('matchTitle').textContent=titles[match.mode].toUpperCase()
  $('myLabel').textContent=mine.out?'OUT':'YOU'
  $('theirLabel').textContent=other.out?'OUT':'RIVAL'
  $('myScore').value=mine.score
  $('theirScore').value=other.score
  $('gap').value=lead===0?'Tied':(lead>0?'+':'')+lead
  $('wins').textContent=match.goal===2?'Wins '+match.wins[me]+'–'+match.wins[them]:'Gap'
  mini.forEach((tile,i)=>{if(+tile.dataset.c!==other.grid[i])tile.dataset.c=other.grid[i]})
  $('mini').classList.toggle('out',other.out)
  // A rival's ordinary move must never interrupt the current drag.
  const stamp=[match.round,mine.moves,mine.mask,mine.score,mine.out,mine.grid.join('')].join(':')
  const sent=event?.seat===me
  if(force||stamp!==drawn){
   display(mine,handFor(view,me),sent?event.result:null,sent?[]:event?.added||[])
   drawn=stamp
  }
  if(event?.added.length&&(!sent||!guest.view)){
   const number=event.added.length
   tip.textContent=(sent?'Sent ':'Received ')+number+' blocker'+(number===1?'':'s')+(sent?' · +'+event.result.earned+' points':'')
  }
  if(match.phase!=='playing')return
  if(guest.view&&mine.out||confirmingWin())tip.textContent='Confirming score…'
  else if(mine.out)tip.textContent='Score frozen · Watching your rival'
  else if(other.out)tip.textContent='Beat '+other.score+' to win · '+(other.score-mine.score+1)+' to go'
 }
 function update(event,force=false){
  if(!connected()){
   stopClock()
   lobby()
   return
  }
  if(match.phase==='waiting')return lobby()
  setBoard(true)
  hud(event,force)
  if(match.phase==='countdown'){
   dialog.close()
   countIn()
   return
  }
  const starting=!!countdown
  stopClock()
  if(match.phase==='result'){
   suspend()
   lobby()
  }else if(force||starting)dialog.close()
 }
 function changed(){
  confirmLeave=false
  if(!room.active){
   guest.clear()
   waitingSync=false
   stopClock()
   match=null
   drawn=''
   setBoard(false)
   restore()
   if(room.notice)lobby()
   else dialog.close()
   return
  }
  if(!room.ready){
   if(drawn)suspend()
   guest.clear()
   waitingSync=!host()
   update()
   return
  }
  // Reserve the other seat before exchanging match settings and ready flags.
  if(host()&&!room.playing){room.start();return}
  if(host()&&match.phase==='waiting')broadcast()
  update(null,true)
 }
 function broadcast(action,ack=false){
  room.send({type:'match',state:match,action,ack})
 }
 function submit(from,command){
  if(!connected())return
  if(command.type==='ready'){
   if(readyUp(match,from,command.round,seed())){
    broadcast()
    update()
   }
  }else if(command.type==='move'){
   const event=move(match,from,command)
   const action=event?{seat:from,round:command.round,turn:command.turn,slot:command.slot,anchor:command.anchor}:null
   broadcast(action,from===1)
   if(event)update(event)
  }
 }
 function receive(data,from){
  if(host()){
   if(from===2)submit(1,data)
   return
  }
  if(from!==1||data.type!=='match'||!validMatch(data.state))return
  // Derive attack effects from the last confirmed state. Do not run a
  // second placement animation when our own prediction is confirmed.
  const action=data.action
  const event=match&&action&&[0,1].includes(action.seat)?move(match,action.seat,action):null
  const force=waitingSync
  const predicted=guest.view?.players[1].moves
  guest.sync(data.state,data.ack)
  waitingSync=false
  match=data.state
  update(event,force)
  if(match.phase==='playing'&&predicted>boardState().players[1].moves){
   tip.textContent='Placement blocked · Try again'
  }
 }
 function play(slot,anchor){
  if(!canMove())return
  const command={type:'move',round:match.round,turn:boardState().players[seat()].moves,slot,anchor}
  if(host())submit(0,command)
  else{
   const event=guest.predict(match,command)
   if(!event)return
   hud(event)
   room.send(command)
  }
 }
 function info(){
  if(match?.phase==='countdown'&&connected())return
  suspend()
  confirmLeave=false
  lobby()
 }
 function join(){
  const code=normalise(field.value)
  if(!validCode(code)){
   $('status').textContent='Enter an eight-character code or paste an invitation link.'
   return
  }
  field.value=code
  room.join(code)
 }
 function back(){
  if(connected()&&match.phase==='playing'){
   confirmLeave=false
   dialog.close()
   hud()
  }else if(!room.active)dialog.close()
 }
 $('multiplayer').onclick=info
 $('classic').onclick=()=>choose('classic')
 $('battle').onclick=()=>choose('battle')
 $('host').onclick=()=>{
  match=createMatch(mode,$('series').checked)
  room.host()
 }
 $('join').onclick=join
 field.onkeydown=e=>{if(e.key==='Enter')join()}
 $('share').onclick=async()=>{
  const url=location.href.split('#')[0]+'#room='+room.code
  try{
   if(navigator.share)await navigator.share({title:'Join Block Bloom',url})
   else{
    await navigator.clipboard.writeText(url)
    $('status').textContent='Invite link copied'
   }
  }catch{$('status').textContent='Share the room code above.'}
 }
 $('ready').onclick=()=>{
  if(!connected()||match.ready[seat()])return
  const command={type:'ready',round:match.round}
  if(host())submit(0,command)
  else{
   $('ready').disabled=true
   room.send(command)
  }
 }
 $('leave').onclick=()=>{
  if(connected()&&match.phase==='playing'&&!confirmLeave){
   confirmLeave=true
   $('leave').textContent='Confirm leave'
   return
  }
  if(room.active)room.leave()
  else dialog.close()
  if(location.hash.startsWith('#room='))history.replaceState(null,'',location.pathname+location.search)
 }
 dialog.querySelector('a').onclick=()=>{if(room.active)room.leave()}
 $('view').onclick=back
 dialog.oncancel=e=>{e.preventDefault();back()}
 choose(mode)
 const invitation=new URLSearchParams(location.hash.slice(1)).get('room')
 if(invitation&&validCode(normalise(invitation))){
  field.value=normalise(invitation)
  lobby()
  $('status').textContent='Tap Join to enter your friend’s room.'
 }
 return {info,canMove,play}
}
