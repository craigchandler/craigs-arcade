import {deal, fit, settle, stuck} from './rules.mjs'

// Each tray has its own stream so timing, attacks and other players' moves
// cannot advance the sequence. Mulberry32 is used only for gameplay.
function stream(seed){
 return ()=>{
  seed=(seed+0x6D2B79F5)>>>0
  let n=Math.imul(seed^(seed>>>15),1|seed)
  n^=n+Math.imul(n^(n>>>7),61|n)
  return ((n^(n>>>14))>>>0)/4294967296
 }
}

function player(){
 return {grid:Array(64).fill(0),moves:0,mask:7,score:0,out:false}
}
export function createMatch(mode,bestOfThree){
 return {mode,goal:bestOfThree?2:1,wins:[0,0],round:0,seed:0,phase:'waiting',
  ready:[false,false],players:[player(),player()],winner:null}
}
export function handFor(match,seat){
 const {moves,mask}=match.players[seat]
 const random=stream(match.seed+Math.imul(Math.floor(moves/3),0x9e3779b9))
 return deal(random).map((shape,i)=>mask&(1<<i)?shape:null)
}

export function readyUp(match,seat,round,seed){
 if(!['waiting','result'].includes(match.phase)||round!==match.round||match.ready[seat])return false
 match.ready[seat]=true
 if(match.ready.every(Boolean)){
  if(match.wins.includes(match.goal))match.wins=[0,0]
  match.round++
  match.players=[player(),player()]
  match.seed=seed
  match.phase='countdown'
  match.winner=null
  match.ready=[false,false]
 }
 return true
}

export function attackSize(count){
 return count<2?0:count===2?1:count===3?3:5
}

function attack(grid,amount,random){
 const spots=[]
 const rows=Array(8).fill(0),cols=Array(8).fill(0)
 grid.forEach((value,i)=>{
  if(value){rows[i>>3]++;cols[i%8]++}
  else spots.push(i)
 })
 const added=[]
 while(added.length<amount&&spots.length){
  const i=spots.splice(Math.floor(random()*spots.length),1)[0]
  // A blocker can be cleared like any tile, but never completes a line for free.
  if(rows[i>>3]>=7||cols[i%8]>=7)continue
  grid[i]=6
  rows[i>>3]++
  cols[i%8]++
  added.push(i)
 }
 return added
}

function finishIfNeeded(match){
 const [a,b]=match.players
 if(!a.out&&!b.out)return
 if(a.out&&b.out){
  match.winner=a.score===b.score?-1:a.score>b.score?0:1
 }else{
  const survivor=a.out?1:0
  if(match.mode==='classic'&&match.players[survivor].score<=match.players[1-survivor].score)return
  match.winner=survivor
 }
 match.phase='result'
 if(match.winner!==-1)match.wins[match.winner]++
}

// Both devices use identical legality, scoring and tray rules. Only the host
// resolves the effects on the other board and declares a round result.
function place(match,seat,{round,turn,slot,anchor}){
 const me=match.players[seat]
 if(match.phase!=='playing'||round!==match.round||!me||me.out||turn!==me.moves||
    !Number.isInteger(slot)||slot<0||slot>2||!Number.isInteger(anchor)||anchor<0||anchor>=64)return null
 const shape=handFor(match,seat)[slot]
 if(!shape)return null
 const [x,y]=shape.blocks[0]
 const ids=fit(me.grid,shape,anchor%8-x,(anchor>>3)-y)
 if(!ids)return null
 const result=settle(me.grid,shape.c,ids)
 me.score+=result.earned
 me.moves++
 me.mask=(me.mask&~(1<<slot))||7
 me.out=stuck(me.grid,handFor(match,seat))
 return result
}

export function move(match,seat,command){
 const result=place(match,seat,command)
 if(!result)return null
 const me=match.players[seat]
 const amount=match.mode==='battle'?attackSize(result.count):0
 const rival=match.players[1-seat]
 const added=amount?attack(rival.grid,amount,stream(match.seed^Math.imul(me.moves,0x85ebca6b)^seat)):[]
 if(added.length)rival.out=stuck(rival.grid,handFor(match,1-seat))
 finishIfNeeded(match)
 return {seat,result,added}
}

// Each guest move gets one ordered reply on both WebRTC and the relay.
// Host moves also send snapshots, but never acknowledge a guest move.
export class GuestMoves {
 pending=[]
 view=null

 clear(){
  this.pending.length=0
  this.view=null
 }

 copy(state){
  const guest=state.players[1]
  return {...state,players:[state.players[0],{...guest,grid:guest.grid.slice()}]}
 }

 predict(state,command){
  const view=this.view||this.copy(state)
  const result=place(view,1,command)
  if(!result)return null
  this.pending.push(command)
  this.view=view
  return {seat:1,result,added:[]}
 }

 sync(state,ack){
  if(state.phase!=='playing'||this.view?.round!==state.round){
   this.clear()
   return
  }
  if(ack)this.pending.shift()
  this.view=this.pending.length?this.copy(state):null
  // A blocker may invalidate a drop. Skip illegal moves, including dependent
  // turns, but keep their places in the queue until their replies arrive.
  for(const command of this.pending)place(this.view,1,command)
 }
}

export function validMatch(m){
 const pair=(list,test)=>Array.isArray(list)&&list.length===2&&list.every(test)
 const uint=n=>Number.isSafeInteger(n)&&n>=0
 return !!m&&['classic','battle'].includes(m.mode)&&[1,2].includes(m.goal)&&
  ['waiting','countdown','playing','result'].includes(m.phase)&&uint(m.seed)&&uint(m.round)&&
  [null,-1,0,1].includes(m.winner)&&pair(m.ready,v=>typeof v==='boolean')&&pair(m.wins,n=>uint(n)&&n<=m.goal)&&
  pair(m.players,p=>p&&uint(p.moves)&&uint(p.score)&&uint(p.mask)&&p.mask>0&&p.mask<8&&
   typeof p.out==='boolean'&&Array.isArray(p.grid)&&p.grid.length===64&&p.grid.every(n=>uint(n)&&n<=6))
}
