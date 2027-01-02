import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,GuestMoves,readyUp,handFor,move,validMatch,attackSize} from '../docs/block-bloom/match.mjs'
import {fit,lines,piece,settle} from '../docs/block-bloom/rules.mjs'

function start(m=createMatch('classic',false),seed=25){
 const round=m.round
 assert.equal(readyUp(m,0,round,100),true)
 assert.equal(readyUp(m,1,round,seed),true)
 assert.equal(m.phase,'countdown')
 m.phase='playing'
 return m
}

function play(m,seat,slot=0){
 const me=m.players[seat],shape=handFor(m,seat)[slot]
 for(let i=0;i<64;i++){
  const ids=fit(me.grid,shape,i%8,i>>3)
  if(ids)return move(m,seat,{slot,anchor:ids[0],round:m.round,turn:me.moves})
 }
 assert.fail('Fixture needs a legal move')
}

test('both players ready up before moves, and snapshots reject invalid shapes and scores',()=>{
 const m=createMatch('battle',false)
 assert.equal(readyUp(m,0,0,25),true)
 assert.equal(readyUp(m,0,0,25),false)
 assert.equal(m.phase,'waiting')
 assert.equal(readyUp(m,1,0,25),true)
 assert.equal(m.phase,'countdown')
 const request={slot:0,round:1,turn:0,anchor:0}
 assert.equal(move(m,0,request),null)
 assert.equal(readyUp(m,1,0,25),false)
 m.phase='playing'
 assert.ok(validMatch(m))
 for(const bad of [{slot:4},{slot:'0'},{round:0},{turn:2},{anchor:1.2},{anchor:-1},{anchor:64}])
  assert.equal(move(m,0,{...request,...bad}),null)
 assert.equal(m.players[0].score,0)
 play(m,0)
 const after=structuredClone(m)
 assert.equal(move(m,0,request),null)
 assert.equal(move(m,0,{...request,turn:1}),null)
 assert.deepEqual(m,after)
 after.players[1].score=-1
 assert.equal(validMatch(after),false)
 after.players[1].score=0
 after.players[0].grid[30]=7
 assert.equal(validMatch(after),false)
})

test('same seed gives the same trays even at different speeds and with different slot orders',()=>{
 const m=start()
 const first=handFor(m,0)
 for(const slot of [0,2,1])play(m,0,slot)
 assert.deepEqual(handFor(m,1),first)
 const second=handFor(m,0)
 assert.notDeepEqual(first,second)
 for(const slot of [2,0,1])play(m,1,slot)
 assert.deepEqual(handFor(m,1),second)
 assert.deepEqual(handFor(JSON.parse(JSON.stringify(m)),1),second)
 assert.notDeepEqual(handFor(start(createMatch('classic',false),264),0),first)
})

// Leave just enough room for one piece. No complete lines on the board.
function lastMove(m,seat){
 const p=m.players[seat]
 const slot=handFor(m,seat).findIndex(shape=>shape.blocks.length===1)
 assert.ok(slot>=0)
 p.grid=p.grid.map((_,i)=>(i%8===(i>>3)||i%8===((i>>3)+2)%8)?0:1)
 return play(m,seat,slot)
}
function endgame(mode,bestOfThree=false){
 const m=createMatch(mode,bestOfThree)
 for(let seed=0;seed<2000;seed++){
  m.seed=seed
  const shapes=handFor(m,0)
  if(shapes.filter(p=>p.blocks.length===1).length===1&&shapes.every(p=>p.blocks.length===1||p.blocks.length>=3))
   return start(m,seed)
 }
 assert.fail('No endgame fixture')
}

test('Classic Duel freezes a stuck leader, rejects further moves and allows the other player to pass',()=>{
 const m=endgame('classic')
 lastMove(m,0)
 assert.ok(m.players[0].out)
 assert.equal(m.phase,'playing')
 assert.equal(move(m,0,{round:1,turn:1,slot:1,anchor:0}),null)
 play(m,1,handFor(m,1).findIndex(p=>p.blocks.length>1))
 assert.equal(m.phase,'result')
 assert.equal(m.winner,1)
 assert.deepEqual(m.wins,[0,1])
})

test('a drawn duel gives neither player a win',()=>{
 const m=endgame('classic',true)
 lastMove(m,0)
 lastMove(m,1)
 assert.equal(m.phase,'result')
 assert.equal(m.winner,-1)
 assert.deepEqual(m.wins,[0,0])
})

test('Battle awards survival, carries round wins and resets the series on a rematch',()=>{
 const m=endgame('battle',true)
 const seed=m.seed
 for(let i=1;i<=2;i++){
  lastMove(m,0)
  assert.equal(m.phase,'result')
  assert.equal(m.winner,1)
  assert.deepEqual(m.wins,[0,i])
  start(m,seed)
  assert.equal(m.round,i+1)
  assert.equal(m.players[0].score,0)
  assert.ok(m.players.every(p=>p.grid.every(cell=>cell===0)))
 }
 assert.deepEqual(m.wins,[0,0])
})

test('battle sends 1, 3 or 5 removable blockers, while a duel sends none',()=>{
 assert.deepEqual([0,1,2,3,4,5,6].map(attackSize),[0,0,1,3,5,5,5])
 for(const mode of ['classic','battle']){
  for(const n of [1,2,3,4]){
   const m=createMatch(mode,false)
   let slot=-1
   for(let seed=1;slot<0&&seed<2000;seed++){
    m.seed=seed
    slot=handFor(m,0).findIndex(p=>p.w===1&&p.h===n)
   }
   assert.notEqual(slot,-1)
   start(m,m.seed)
   for(let y=0;y<n;y++)m.players[0].grid.fill(2,y*8,y*8+7)
   const grid=m.players[1].grid
   grid.fill(4,0,7)
   const event=move(m,0,{slot,turn:0,anchor:7,round:1})
   assert.equal(event.result.count,n)
   assert.equal(event.added.length,mode==='battle'?attackSize(n):0)
   assert.equal(grid.filter(c=>c===6).length,event.added.length)
   assert.ok(grid.slice(0,7).every(c=>c===4))
   assert.equal(lines(grid).count,0)
   assert.equal(m.players[0].score,n+10*n*n)
   assert.equal(m.players[1].score,0)
  }
 }
 const grid=Array(64).fill(0)
 grid.fill(6,0,7)
 settle(grid,piece('1',2).c,[7])
 assert.ok(grid.every(x=>!x))
})

test('a blocker can end the game on arrival, even against a higher-scoring opponent',()=>{
 const m=createMatch('battle',false)
 // A two by two shape fills two rows. The opponent can fit that same shape
 // only in the top left corner, with isolated gaps elsewhere.
 let slot=-1
 for(let seed=0;seed<2000&&slot<0;seed++){
  m.seed=seed
  slot=handFor(m,0).findIndex(p=>p.w===2&&p.h===2&&p.blocks.length===4)
 }
 assert.notEqual(slot,-1)
 start(m,m.seed)
 const [me,other]=m.players
 me.grid.fill(4,2,8)
 me.grid.fill(4,10,16)
 other.grid.fill(3)
 for(const i of [0,1,8,9,18,27,36,45,54,63])other.grid[i]=0
 other.moves=2
 other.mask=1<<slot
 other.score=70
 assert.ok(fit(other.grid,handFor(m,1)[slot],0,0))
 const event=move(m,0,{round:1,turn:0,slot,anchor:0})
 assert.equal(event.added.length,1)
 assert.equal(other.out,true)
 assert.equal(m.winner,0)
 assert.equal(m.phase,'result')
})

test('P2 can finish a tray before any replies without altering the host board',()=>{
 const host=start(createMatch('classic',false),31)
 const before=structuredClone(host)
 const guest=new GuestMoves()
 const commands=[{slot:1,anchor:0},{slot:2,anchor:1},{slot:0,anchor:3}].map((drop,turn)=>({...drop,turn,round:1}))
 for(const command of commands)assert.ok(guest.predict(host,command))
 assert.deepEqual(host,before)
 const expected=structuredClone(guest.view.players[1])
 assert.equal(expected.moves,3)
 assert.equal(expected.mask,7)
 const next=handFor(guest.view,1)
 play(host,0)
 guest.sync(host,false)
 assert.deepEqual(guest.view.players[1],expected)
 for(const command of commands){
  assert.ok(move(host,1,command))
  guest.sync(host,true)
  assert.deepEqual((guest.view||host).players[1],expected)
  assert.deepEqual(handFor(guest.view||host,1),next)
 }
 assert.equal(guest.view,null)
 assert.deepEqual(host.players[1],expected)
})

test('a predicted double clear scores once and sends blockers only after validation',()=>{
 const host=start(createMatch('battle',false),31)
 const guest=new GuestMoves()
 const grid=host.players[1].grid
 grid.fill(4,0,7)
 grid.fill(4,8,15)
 const command={round:1,turn:0,slot:2,anchor:7}
 const event=guest.predict(host,command)
 assert.equal(event.result.earned,42)
 assert.equal(guest.view.players[1].score,42)
 assert.deepEqual(event.added,[])
 assert.equal(host.players[1].score,0)
 assert.ok(host.players[0].grid.every(v=>!v))
 assert.equal(move(host,1,command).added.length,1)
 guest.sync(host,true)
 assert.equal(host.players[1].score,42)
 assert.equal(guest.view,null)
})

test('a simultaneous blocker cancels conflicting predictions, and late rejections spare the retry',()=>{
 const host=start(createMatch('battle',false),31)
 const guest=new GuestMoves()
 host.players[0].grid.fill(4,0,7)
 host.players[0].grid.fill(4,8,15)
 const attack={round:1,turn:0,slot:2,anchor:7}
 const target=move(structuredClone(host),0,attack).added[0]
 const first={round:1,turn:0,slot:1,anchor:target}
 const second={round:1,turn:1,slot:2,anchor:2}
 assert.ok(guest.predict(host,first))
 assert.ok(guest.predict(host,second))
 move(host,0,attack)
 guest.sync(host,false)
 assert.deepEqual(guest.view.players[1],host.players[1])
 assert.equal(guest.view.players[1].grid[target],6)
 const retry={round:1,turn:0,slot:1,anchor:3}
 assert.ok(guest.predict(host,retry))
 for(const command of [first,second]){
  assert.equal(move(host,1,command),null)
  guest.sync(host,true)
  assert.equal(guest.view.players[1].moves,1)
  assert.ok(guest.view.players[1].grid[3])
 }
 assert.ok(move(host,1,retry))
 guest.sync(host,true)
 assert.equal(guest.view,null)
 assert.equal(host.players[1].score,1)
})

test('reconnection, a new round and a confirmed result discard speculative moves',()=>{
 const host=start(createMatch('battle',false),31)
 const guest=new GuestMoves()
 const command={round:1,turn:0,slot:1,anchor:0}
 assert.ok(guest.predict(host,command))
 guest.clear()
 assert.equal(guest.view,null)
 assert.ok(guest.predict(host,command))
 guest.sync({...host,round:2},false)
 assert.equal(guest.view,null)
 assert.ok(guest.predict(host,command))
 guest.sync({...host,phase:'result',winner:0},false)
 assert.equal(guest.view,null)
 assert.equal(host.players[1].score,0)
})
