// The scenery is baked onto a separate canvas at each tee and on resize.
// The four photographic materials and nine overhead cutouts are local atlases.
const plants=new Image(), terrain=new Image();
plants.src='island.webp';
terrain.src='terrain.webp';
let textures;
export const loaded=Promise.all([plants.decode(),terrain.decode()]).then(()=>{
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=terrain.naturalWidth;
  const c=sheet.getContext('2d');
  c.drawImage(terrain,0,0);
  textures=c.getImageData(0,0,sheet.width,sheet.height).data;
});

export function material(c,id,x,y,w,h) {
  if (!terrain.naturalWidth) return;
  c.drawImage(terrain,6+(id%2)*627,6+Math.floor(id/2)*627,615,615,x,y,w,h);
}

export function sprite(c,id,x,y,size,angle=0) {
  if (!plants.naturalWidth) return;
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.drawImage(plants,id%3*300+3,Math.floor(id/3)*296+2,294,291,-size/2,-size/2,size,size);
  c.restore();
}

function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  };
}

export function boundary(h) {
  const path=new Path2D();
  for (const loop of h.outlines) {
    path.moveTo(loop[0],loop[1]);
    for (let i=2;i<loop.length;i+=2) path.lineTo(loop[i],loop[i+1]);
    path.closePath();
  }
  return path;
}

// Mirror the material at its seams rather than drawing a repeating grid.
const tile=n=>Math.abs(Math.floor(n)%1228-614)+6;
const clamp=t=>Math.max(0,Math.min(t,1));

export function island(canvas,h,index,view) {
  const {x,y,zoom,portrait}=view;
  const pixels=Math.max(1/Math.min(2,devicePixelRatio),innerWidth/2048,innerHeight/2048);
  const W=canvas.width=Math.round(innerWidth/pixels);
  const H=canvas.height=Math.round(innerHeight/pixels);
  const c=canvas.getContext('2d');
  const rand=random(index+186);
  const waves=[];
  const sea={waves,pixels};
  if (!textures) return sea;

  // A stepped distance field follows every stretch of rail, including
  // separate islands and the planted cutout in the middle of the atoll.
  const shore=document.createElement('canvas');
  const scale=Math.min(1,1200/Math.max(W,H));
  const w=shore.width=Math.round(W*scale), height=shore.height=Math.round(H*scale);
  const map=shore.getContext('2d',{willReadFrequently:true});
  const s=zoom*scale/pixels;
  map.save();
  map.translate(x*scale/pixels,y*scale/pixels);
  map.scale(s,s);
  if (portrait) { map.translate(0,800); map.rotate(-Math.PI/2); }
  const fence=boundary(h);
  map.lineJoin='round';
  const width=h.islands?.length===2 ? .23 : h.islands ? .55 : 1;
  for (let d=214;d>0;d-=2) {
    map.lineWidth=2*smoothWidth(d);
    map.strokeStyle='rgb('+(255-d)+',0,0)';
    map.stroke(fence);
  }
  function smoothWidth(d) { return d*width+13; }
  map.fillStyle='white';
  map.fill(fence);
  map.restore();

  const photo=map.getImageData(0,0,w,height);
  const rgba=photo.data;
  const field=new Uint8Array(w*height);
  const twilight=h.region===2, jungle=h.region===1;
  const foamLine=jungle?93:113;
  const ocean=627*(terrain.naturalWidth+1)*4;
  const offset=627*4;
  for (let j=0;j<height;j++) {
    const v=j/s;
    const row=tile(v*.74)*terrain.naturalWidth*4;
    const ripple=7*Math.sin(v*.041)+4*Math.sin(v*.092);
    const reflection=twilight?clamp(1-Math.abs(j/height-.32)*2.3):0;
    for (let i=0;i<w;i++) {
      const n=j*w+i, p=n*4;
      const u=i/s;
      const raw=255-rgba[p];
      const d=raw+ripple+10*Math.sin(u*.042+v*.009)+6*Math.sin((u-v)*.094)+
        2*Math.sin(v*.32+u*.22)+rand()*3;
      field[n]=raw;
      const k=row+tile(u*.74)*4;
      const turf=clamp(((jungle?67:39)-d+rand()*7)/7);
      const foam=clamp(1-Math.abs(d-foamLine+rand()*5)/7);
      const wet=clamp((d-foamLine+16)/17);
      const deep=clamp((d-foamLine-14+(textures[ocean+k+1]-93)*.17)/80);
      const land=clamp((foamLine-d+1)/4);
      const gleam=reflection*deep*(.5+textures[ocean+k+1]/270);
      for (let channel=0;channel<3;channel++) {
        const idx=k+channel;
        const sand=textures[idx+offset]*(1-.21*wet);
        const lawn=textures[idx]*(jungle?.71:.84);
        const water=textures[idx+ocean-offset]*(1-deep)+textures[idx+ocean]*deep;
        let colour=(sand*(1-turf)+lawn*turf)*land+water*(1-land);
        colour+=(255-colour)*foam*(.45+rand()*.55);
        if (twilight) colour=channel===0?colour*1.08+gleam*144+deep*39:
          channel===1?colour*.87+gleam*24:colour*.8+deep*44;
        else if (jungle && channel===0) colour*=.82;
        rgba[p+channel]=colour;
      }
      rgba[p+3]=255;
      if (d>foamLine+10 && rand()<.0011) waves.push([i/scale,j/scale,rand()*6]);
    }
  }
  map.putImageData(photo,0,0);
  c.drawImage(shore,0,0,W,H);

  // Trees cast longer shadows than the rocks and low plants. Check distance
  // to the rails before placing anything so foliage never conceals a putt.
  const unit=zoom/pixels;
  const placed=[];
  function distance(i,j) {
    const a=Math.round(i*scale), b=Math.round(j*scale);
    return a<0||b<0||a>=w||b>=height?255:field[a+b*w];
  }
  function plant(id,i,j,n) {
    const tall=id===0||id===2;
    const shadow=(tall?.18:id===4||id===6?.12:.05)*n;
    c.shadowColor=tall?'#0c210ebb':'#181a13a8';
    c.shadowOffsetX=shadow*(twilight?1.65:.8);
    c.shadowOffsetY=shadow;
    c.shadowBlur=shadow*.43;
    sprite(c,id,i,j,n,rand()*Math.PI*2);
  }
  function populate(id,n,low,high,attempts) {
    for(let k=0;k<attempts;k++) {
      const i=rand()*W,j=rand()*H;
      const raw=distance(i,j);
      if (raw<low || raw>high) continue;
      const size=n*unit*(.72+rand()*.46);
      const room=smoothWidth(raw)*unit;
      if (room<size*.46+12*unit || placed.some(([a,b,r])=>Math.hypot(a-i,b-j)<(r+size)*.45)) continue;
      placed.push([i,j,size]);
      plant(id,i,j,size);
      if ([0,2,6].includes(id) && room>size*.54) {
        plant(5,i-size*.28,j+size*.17,size*.47);
        plant(jungle?8:1,i-size*.18,j+size*.32,size*.36);
      }
      return;
    }
  }
  c.save();
  if (h.garden) {
    const centreX=W/2, centreY=H/2;
    for(const side of [-1,1]) {
      plant(5,centreX+(portrait?0:74*side*unit),centreY+(portrait?74*side*unit:0),77*unit);
    }
    plant(8,centreX,centreY,89*unit);
  }
  for(let i=0;i<(jungle?8:5);i++) populate(i%2?0:2,152,52,91,280);
  if(!h.islands) populate(index%2?6:4,87,63,90,150);
  for(let i=0;i<6;i++) populate(3,42+rand()*37,106,178,36);
  for(let i=0;i<(jungle?58:32);i++) populate([1,5,3,5,8][i%5],31+rand()*40,8,jungle?67:42,48);
  c.restore();
  return sea;
}

export function shimmer(c,sea,time) {
  c.save();
  c.scale(sea.pixels,sea.pixels);
  for (const [i,j,phase] of sea.waves) {
    const t=Math.sin(time*2.1+phase);
    if (t<.78) continue;
    c.globalAlpha=(t-.78)*2.8;
    c.fillStyle='#fffef3';
    c.fillRect(i+3*Math.cos(time*2.1+phase),j,4*t,1.2);
  }
  c.restore();
}
