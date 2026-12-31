import { W, H, index, region, camp, WOOD, GRASS, PATH, RIVER, BRIDGE, FLOOD } from './world.mjs';
import { stamp } from './sprites.mjs';
import { paint, shadow } from './illustration.mjs';

export const T=24, chunk=T*8;
export function hash(x,y) {
  let a = Math.imul(x,716719)^Math.imul(y,174173);
  a = Math.imul(a ^ a >>> 16,2654435761);
  return (a ^ a >>> 15) >>> 0;
}
// Each scene has a ground wash, trail, deep shade and its own set of
// silhouettes. The lighter details also break up open ground.
const scenes = [
  {grass:[161,178,62], path:[240,186,114], shade:[22,62,61]},
  {grass:[64,161,132], path:[189,153,112], shade:[19,71,76],
    sheet:'bog', crowns:[0,1,1], rock:2, fringe:5, accents:[3,8,9]},
  {grass:[142,85,70], path:[226,139,80], shade:[59,40,56],
    sheet:'ridge', crowns:[0,1,0,3], rock:2, fringe:4, accents:[1,12]},
  {grass:[166,207,224], path:[102,151,193], shade:[36,71,107],
    sheet:'ridge', crowns:[5,5,4], rock:6, fringe:0, accents:[7,13]},
  {grass:[225,186,83], path:[199,117,57], shade:[117,68,46],
    sheet:'ridge', crowns:[8,9,8], rock:10, fringe:3, accents:[11,14,11,15]},
  {grass:[124,87,155], path:[204,142,182], shade:[42,30,81],
    sheet:'bog', crowns:[4,5,4], rock:6, fringe:2, accents:[7,10,11]}
];
const campProp = (x,y) => y===camp.y-1 && [-3,-2,2].includes(x-camp.x);
const water = t => t===RIVER || t===FLOOD || t===BRIDGE;
const clamp = v => Math.max(0,Math.min(1,v));

// Treat tile centres as paint samples. Blend the colours first, then use
// the texture to break up the edges of the trail, independent of chunk seams.
function floor(c,tile,zone,ox,oy,pigment) {
  const small = stamp(chunk,chunk,ctx=>{
    const image=ctx.createImageData(chunk,chunk), data=image.data;
    const samples=[];
    for(let j=0;j<=8;j++) for(let i=0;i<=8;i++) {
      const x=ox/T+i,y=oy/T+j,t=tile(x,y),z=zone(x,y);
      const {grass,path,shade}=scenes[z];
      const depth=t===WOOD && !campProp(x,y);
      const light=0.98 + Math.sin(x*1.26+y*0.8)*0.05 + Math.sin(y*0.95-x*0.36)*0.045;
      samples.push([...(depth ? shade : grass.map(v=>v*light)),...path,Number(t===PATH || campProp(x,y))]);
    }
    for(let j=0,k=0;j<chunk;j++) {
      const y=j/T,sy=y%1, row=Math.floor(y)*9;
      for(let i=0;i<chunk;i++) {
        const x=i/T,sx=x%1,u=ox+i,v=oy+j;
        const n=row+Math.floor(x);
        const a=samples[n],b=samples[n+1],d=samples[n+9],e=samples[n+10];
        const wa=(1-sx)*(1-sy), wb=sx*(1-sy), wd=(1-sx)*sy, we=sx*sy;
        const grain=pigment[((v&511)*512+(u&511))*4+1]-176;
        const path=a[6]*wa+b[6]*wb+d[6]*wd+e[6]*we;
        const jitter=hash(u,v)%17-8;
        const f=clamp((path-0.23)*1.9 + grain*0.012 + jitter*0.012);
        for(let ch=0;ch<3;ch++) {
          const g=a[ch]*wa+b[ch]*wb+d[ch]*wd+e[ch]*we;
          const p=a[ch+3]*wa+b[ch+3]*wb+d[ch+3]*wd+e[ch+3]*we;
          data[k++]=g+f*(p-g)+grain*(0.88-f*0.3)+jitter*0.46;
        }
        data[k++]=255;
      }
    }
    ctx.putImageData(image,0,0);
  });
  c.drawImage(small,0,0);
}

function river(c,tile,x,y,i,j,h) {
  const bridge=tile(x,y)===BRIDGE;
  const g=c.createLinearGradient(i-12,j,i+12,j);
  g.addColorStop(0,'#158794'); g.addColorStop(0.52,'#27b2b7'); g.addColorStop(1,'#178a99');
  c.fillStyle=g;
  c.fillRect(i-12,j-12,24,24);
  if(bridge) {
    if(Math.abs(y-camp.y)<=1 && Math.abs(x-camp.x-8)<=1) return;
    paint(c,'gear',6,i,j,31);
  } else {
    for(const dir of [-1,1]) {
      if(water(tile(x+dir,y))) continue;
      shadow(c,i+dir*9,j,4,12,'#61ecdb80');
      if(h%3===0) paint(c,'fringe',5,i+dir*11,j-6,39+h%7,dir>0);
      else paint(c,'canopy',13,i+dir*12,j,13+h%13,dir>0);
    }
  }
}

function grove(c,tile,zone,x,y,i,j,h) {
  const z=zone(x,y);
  const west=tile(x-1,y)!==WOOD, east=tile(x+1,y)!==WOOD;
  const north=tile(x,y-1)!==WOOD, south=tile(x,y+1)!==WOOD;
  const edge=north||south||east||west;
  const dx=(h>>>4)%9-4, dy=(h>>>10)%7-3;
  const variant=(h>>>16)%100;
  const flip=!!(h&1);
  // Linked, overlapping crowns in the interior. Keep individual silhouettes
  // smaller on the path side so the foliage never hides a way through.
  const isolated=(west&&east)||(north&&south);
  if(z) {
    if(!edge && h%5<3) return;
    const {sheet,crowns,rock,fringe,accents}=scenes[z];
    const border=Number(west)-Number(east);
    const w=(isolated?31:north?39:south?67:edge?57:76)+h%11;
    const u=i+border*(w*0.43-12)+dx*0.55;
    const v=j+dy+13-w*0.43;
    const frame=isolated||variant<10 ? rock : crowns[(h>>>6)%crowns.length];
    if(!isolated && variant>77) paint(c,'fringe',fringe,u,v,w,flip);
    else paint(c,sheet,frame,u,v,w,flip);
    if(edge && !isolated && variant%3) {
      paint(c,sheet,accents[(h>>>13)%accents.length],i-border*9+dx,j+(north?-5:5)+dy,21+h%12,flip);
    }
    return;
  }
  if(!edge) {
    if(h%5<2) return;
    const crown=variant<60?0:variant<86?1:2;
    if(h%3===0) paint(c,'fringe',8,i+dx,j-12+dy,89,flip);
    else paint(c,'canopy',crown,i+dx,j-12+dy,71+h%29,flip);
    return;
  }
  const sign=Number(west)-Number(east);
  const size=isolated?32:north?40:south?74:61;
  const kind=isolated ? (variant<55?7:6)
    : north ? (variant<58?8:variant<78?10:11)
    : south ? (variant<54?4:variant<70?5:variant<82?6:0)
    : (variant<8?7:variant<18?6:variant<42?8:variant<75?0:1);
  const w=size+(h%9);
  const u=i+sign*(w*0.43-13)+dx*0.6;
  const v=j+dy+13-w*0.43;
  if(!isolated && variant>68) {
    paint(c,'fringe',north?6:variant>86?7:8,u,v,w,flip);
  } else paint(c,'canopy',kind,u,v,w,flip);
  if(variant%3===0 || isolated) return;
  const accent = [9,10,12,14,11,13][(h>>>7)%6];
  const ax=i-sign*9+dx,ay=j+(north?-6:5)+dy;
  paint(c,'canopy',accent,ax,ay,accent===12?18:25+h%14,flip);
}

export function terrain() {
  // Sample the source once. No per-frame canvas readback.
  const source=stamp(512,512,ctx=>paint(ctx,'meadow',0,256,256,512));
  const pigment=source.getContext('2d').getImageData(0,0,512,512).data;
  const shade=stamp(192,192,c=>{
    paint(c,'fringe',8,96,96,192);
    c.globalCompositeOperation='source-in';
    const g=c.createRadialGradient(96,96,0,96,96,105);
    g.addColorStop(0,'#0c344584');g.addColorStop(1,'#0c344520');
    c.fillStyle=g;c.fillRect(0,0,192,192);
  });
  // Fine tooth of the painted surface. Tile once per chunk at full detail.
  const paper=stamp(576,576,ctx=>{
    paint(ctx,'meadow',0,288,288,576);
    const pixels=ctx.getImageData(0,0,576,576);
    for(let i=0;i<pixels.data.length;i+=4) {
      const grey=128+(pixels.data[i+1]-176)*1.55+(hash(i,12)%17-8)*1.7;
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=grey;
      pixels.data[i+3]=60;
    }
    ctx.putImageData(pixels,0,0);
  });
  const cache=new Map();
  let previous,revision;
  function bake(r,cx,cy) {
    const ox=cx*chunk,oy=cy*chunk;
    const tile=(x,y)=>x<0||x>=W||y<0||y>=H?WOOD:r.ground[index(x,y)];
    // Give the whole camp a continuous green treeline, including the
    // crowns visible behind the departure controls. Keep trail zones intact.
    const zone=(x,y)=>tile(x,y)===WOOD && Math.abs(x-camp.x)<=10 && Math.abs(y-camp.y)<=11
      ?0:region(r,x,y);
    // Include the footprint of neighbours whose crowns cross this chunk.
    return stamp(chunk*3,chunk*3,c=>{
      c.scale(3,3);
      c.imageSmoothingEnabled=true;
      floor(c,tile,zone,ox,oy,pigment);
      c.globalCompositeOperation='soft-light';
      c.drawImage(paper,0,0,chunk,chunk);
      c.globalCompositeOperation='source-over';
      const wood=[];
      for(let y=cy*8-2;y<=cy*8+11;y++) for(let x=cx*8-3;x<=cx*8+11;x++) {
        const i=x*T-ox,j=y*T-oy,t=tile(x,y),h=hash(x+r.seed,y);
        if(t===WOOD && !campProp(x,y)) {
          if(h%3) c.drawImage(shade,i-26,j-19,63+h%22,40+h%18);
          wood.push([x,y,i,j,h]);
        } else if(water(t)) river(c,tile,x,y,i,j,h);
        else if(t===PATH && h%9===0) {
          c.globalAlpha=0.55;
          paint(c,'gear',7,i+h%15-7,j+(h>>>7)%15-7,6+h%4,!!(h%2));
          c.globalAlpha=1;
        } else if(t===GRASS && h%6===0) {
          const {sheet,accents}=scenes[zone(x,y)];
          if(sheet) paint(c,sheet,accents[(h>>>11)%accents.length],i+(h>>>4)%9-4,j+h%9-4,9+(h>>>5)%8,h%5<2);
          else if(h%24===0) paint(c,'gear',8,i,j,16);
          else paint(c,'canopy',14,i+(h>>>9)%13-6,j+h%11-5,7+(h>>>5)%7);
        }
      }
      const bx=(camp.x+8)*T-ox, by=camp.y*T-oy;
      if(bx>=-46 && by>=-46 && bx<=chunk+46 && by<=chunk+46) paint(c,'gear',6,bx,by,91);
      for(const [x,y,i,j,h] of wood) grove(c,tile,zone,x,y,i,j,h);
    });
  }
  function get(r,i,j) {
    const id=i+j*100;
    if(!cache.has(id)) {
      if(cache.size>=24) cache.delete(cache.keys().next().value);
      cache.set(id,bake(r,i,j));
    }
    return cache.get(id);
  }
  let pending=false;
  return (ctx,r,w,h,ox,oy)=>{
    if(r!==previous || revision!==r.revision) {
      previous=r; revision=r.revision;
      cache.clear();
    }
    for(let j=Math.floor(oy/chunk);j<=Math.floor((oy+h)/chunk);j++) {
      for(let i=Math.floor(ox/chunk);i<=Math.floor((ox+w)/chunk);i++) {
        ctx.drawImage(get(r,i,j),i*chunk-ox,j*chunk-oy,chunk,chunk);
      }
    }
    // Prepare one chunk ahead of a moving camera in spare browser time.
    // A rapid turn or a browser without idle callbacks simply draws on demand.
    const p=r.player;
    if(!p.moving || pending || !window.requestIdleCallback) return;
    const x=ox+p.dx*T*3,y=oy+p.dy*T*3;
    for(let j=Math.floor(y/chunk);j<=Math.floor((y+h)/chunk);j++) {
      for(let i=Math.floor(x/chunk);i<=Math.floor((x+w)/chunk);i++) {
        if(cache.has(i+j*100)) continue;
        pending=true;
        window.requestIdleCallback(deadline=>{
          pending=false;
          if(previous===r && deadline.timeRemaining()>6) get(r,i,j);
        });
        return;
      }
    }
  };
}
