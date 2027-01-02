const shapes=['1','11','111','1111','11111','11/11','11/11','11/11/11','10/11','10/10/11','100/100/111','111/010','110/011','011/110','111/111/111']
export function piece(code,c,turns=0){
 let rows=code.split('/')
 while(turns--)rows=Array.from(rows[0],(_,x)=>rows.map(row=>row[x]).reverse().join(''))
 const blocks=[]
 rows.forEach((row,y)=>Array.from(row,(b,x)=>{if(b==='1')blocks.push([x,y])}))
 return {blocks,c,w:rows[0].length,h:rows.length}
}

export function deal(random=Math.random){
 const roll=n=>Math.floor(random()*n)
 return Array.from({length:3},()=>piece(shapes[roll(shapes.length)],1+roll(5),roll(4)))
}
export function fit(grid,p,x,y){
 if(x<0||y<0||x+p.w>8||y+p.h>8)return null
 const ids=p.blocks.map(([a,b])=>x+a+8*(y+b))
 return ids.some(i=>grid[i])?null:ids
}
export function lines(cells){
 const clear=new Set()
 let count=0
 for(let k=0;k<16;k++){
  const line=Array.from({length:8},(_,i)=>k<8?k*8+i:k-8+8*i)
  if(line.every(i=>cells[i])){count++;line.forEach(i=>clear.add(i))}
 }
 return {clear,count}
}

export function stuck(grid,hand){
 return !hand.some(p=>p && grid.some((_,i)=>fit(grid,p,i%8,i>>3)))
}

// Capture each removed colour before clearing, including the crossing of two lines.
export function settle(grid,colour,ids){
 for(const i of ids)grid[i]=colour
 const {clear,count}=lines(grid)
 const linePoints=10*count
 const bonus=count>1?linePoints*(count-1):0
 const earned=ids.length+linePoints+bonus
 const removed=Array.from(clear,i=>[i,grid[i]])
 for(const i of clear)grid[i]=0
 return {removed,count,linePoints,bonus,earned,origin:ids[0]}
}
