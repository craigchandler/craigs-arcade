// The static island is rasterised once per hole/resize. Coordinates here are
// in the low-resolution picture, so the palm trees stay upright as the camera turns.
const sprites = new Image();
sprites.src = 'island.webp';
export const loaded = sprites.decode();

function random(seed) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0;
    return seed/4294967296;
  };
}

export function island(canvas,hole,index,view) {
  const {x,y,zoom,portrait} = view;
  const pixels = Math.max(1,zoom*1.45,innerWidth/1050,innerHeight/1050);
  const s = zoom/pixels;
  const X = x/pixels, Y = y/pixels;
  const W = canvas.width = Math.ceil(innerWidth/pixels);
  const H = canvas.height = Math.ceil(innerHeight/pixels);
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  const rand = random(index+186);
  const point = (a,b)=>[X+s*(portrait?b:a), Y+s*(portrait?800-a:b)];
  const centre = point(400,220);

  // Generate a distance band around the fences, then break up its outline to
  // form an irregular shoreline, shallows and foam. No per-frame noise work.
  ctx.beginPath();
  for (const r of hole.rails) ctx.lineTo(...point(r.x,r.y));
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.lineJoin = 'round';
  for (let d=210;d>0;d-=3) {
    ctx.lineWidth = 2*s*d;
    ctx.strokeStyle = 'rgb('+(255-d)+',0,0)';
    ctx.stroke();
  }
  ctx.fill(); // Don't place beach decorations or glints inside the fence.
  const data = ctx.getImageData(0,0,W,H);
  const map = new Uint8Array(W*H);
  const waves = [];
  const dots = [];
  const palette = [
    [0x459638,0x509c30,0x4b9b31], [0x71bd37,0x7fca3a,0x81ce36], [0x91dd39,0x97e040,0xa0e63b],
    [0xc89c41], [0xf7c461], [0xffdf87,0xffdf87,0xffe390], [0xffecae],
    [0xfffce1,0xfffce1,0xbafcf6], [0x80f9ec,0x6bf7e6], [0x33e5da,0x38ecdb,0x4aeee1],
    [0x17d6d9,0x12d5da,0x20dcd8], [0x07c0d9,0x0bc8de,0x0dc3dc], [0x00a9d3,0x00acd5,0x00afd5]
  ];
  for (let j=0;j<H;j++) {
    const b = (j-Y)/s;
    const offset = 10*Math.sin(b*.033)+5*Math.sin(b*.094);
    for (let i=0;i<W;i++) {
      const a = (i-X)/s;
      const k = j*W+i;
      const raw = 255-data.data[4*k];
      const noise = offset+12*Math.sin(a*.035+b*.009)+6*Math.sin((a-b)*.078)+
        2*Math.sin(b*.28+a*.22)+rand()*4;
      const d = raw+noise;
      const edge = d+rand()*7;
      const depth = d+6*Math.sin(i*.15+j*.52)+rand()*6;
      const band = raw<8 ? 0 : edge<36 ? 1 : edge<50 ? 2 : edge<54 ? 3 :
        edge<59 ? 4 : d<115 ? 5 : d<123 ? 6 : d<130 ? 7 : depth<140 ? 8 :
        depth<161 ? 9 : depth<185 ? 10 : depth<211 ? 11 : 12;
      map[k] = band;
      const colours = palette[band];
      const c = colours[Math.floor(rand()*colours.length)];
      data.data[k*4] = c>>16;
      data.data[k*4+1] = c>>8&255;
      data.data[k*4+2] = c&255;
      data.data[k*4+3] = 255;
      if (band>=7 && rand()<.0034) waves.push([i,j,rand()*6,band===7]);
      if (raw>10 && rand()<(band<4?.032:.016)) dots.push([i,j,band]);
    }
  }
  ctx.putImageData(data,0,0);
  function box(x,y,w,h,c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.floor(x),Math.floor(y),Math.ceil(w),Math.ceil(h));
  }
  for (const [i,j,t] of dots) {
    if (t>=9) {
      const n = 2+rand()**2*13;
      const c = rand()<.65 ? '#9bfff44a' : '#017eb737';
      box(i,j,n,1,c);
      if (n>7) box(i+3,j-1,n/2,1,c);
    } else if (t>=6) {
      box(i,j,2+rand()*4,1,'#fffde2');
    } else if (t>=3) {
      box(i,j,1+rand()*2,1,rand()<.4?'#fff7bc':'#eeb35b');
      box(i+3,j-2,1,1,'#e6a653');
    } else {
      box(i,j,3,1,'#479837');
      box(i-1,j-1,1,1,'#479837');
      box(i+2,j-2,1,2,'#62ac30');
      box(i,j-2,1,1,'#cbee4c');
    }
  }

  // Decorate the outside rail at intervals, reserving the open coves for
  // larger features. The atlas cells are separate original transparent sprites.
  function sprite(id,i,j,size,shadow=true) {
    if (!sprites.naturalWidth) return;
    const n = Math.round(size*s);
    const u = Math.round(i-n/2), v = Math.round(j-n/2);
    if (shadow) {
      ctx.fillStyle = id===4?'#82383f61':'#12384e55';
      ctx.beginPath();
      ctx.ellipse(i+n*.06,j+n*.26,n*.42,n*.23,0,0,Math.PI*2);
      ctx.fill();
    }
    ctx.drawImage(sprites,(id%3)*209,Math.floor(id/3)*209,209,209,u,v,n,n);
  }
  const field = (i,j)=>map[Math.round(j)*W+Math.round(i)];
  const reserved = [];
  function place(id,i,j,n,space=n*.65) {
    if (reserved.some(([a,b,r])=>Math.hypot(a-i,b-j)<(r+space)*s*.68)) return false;
    reserved.push([i,j,space]);
    sprite(id,i,j,n,id!==8);
    return true;
  }
  // Seek the closest safe decorative spot to each anchor. Rounded margin
  // checks keep large fronds and the beach hut off the playable surface.
  function cluster(a,b,id,n) {
    const [i,j] = point(a,b);
    for (let k=0;k<160;k++) {
      const u = i+(rand()-.5)*k*s*1.8;
      const v = j+(rand()-.5)*k*s*1.8;
      const band = field(u,v);
      if (!(band>=2 && band<=5)) continue;
      if (id!==4 && field(u,v+n*s*.36)>5) continue;
      if ([0,1,2,3,4,5,6,7].some(t=>field(u+Math.cos(t*.785)*n*s*.46,
        v+Math.sin(t*.785)*n*s*.46)===0)) continue;
      if (reserved.some(([x,y])=>Math.hypot(x-u,y-v)<n*s*.83)) continue;
      const left = u<centre[0] ? -1:1;
      if (id!==4) {
        sprite(3,u+left*n*s*.32,v+n*s*.35,n*.46);
        sprite(5,u-left*n*s*.23,v+n*s*.37,n*.49);
      }
      place(id,u,v,n,n*.76);
      if (id!==4) sprite(1,u+left*n*s*.18,v+n*s*.46,n*.38);
      return;
    }
  }
  cluster(132,68,index%3===1?6:0,149);
  cluster(650,357,index%3===2?6:2,146);
  cluster(-36,274,2,118);
  cluster(861,168,0,121);
  cluster(387,421,4,84);
  cluster(360,4,index%2?0:3,86);
  for (let k=0;k<950;k++) {
    const i=rand()*W, j=rand()*H, t=field(i,j);
    if (t===5) {
      if (k<115) place(rand()<.21?7:8,i,j,20+rand()*11,62);
    } else if (t===1 || t===2) {
      const n = 22+rand()*33;
      if (field(i,j+7)===0 || field(i,j-7)===0) continue;
      place(rand()<.24?3:rand()<.5?5:1,i,j,n,n*.9);
    } else if (t>=10 && k<130 && Math.min(i,j,W-i,H-j)<20*s) {
      if (place(3,i,j,52+rand()*56,112)) {
        box(i-15,j+15,34,1,'#9ffef3');
        box(i-11,j+18,13,1,'#8bf8f4');
      }
    }
  }
  return {waves,pixels};
}

export function shimmer(c,sea,time) {
  c.save();
  c.scale(sea.pixels,sea.pixels);
  for (const [i,j,phase,foam] of sea.waves) {
    const t = Math.sin(time*1.7+phase+i*.1);
    if (t<.5) continue;
    c.fillStyle = foam ? '#ffffff' : '#ddffffbe';
    const x = i+Math.round(3*Math.cos(time*1.7+phase+i*.1));
    c.fillRect(x,j,Math.round(6*t),1);
    if (t>.92 && !foam) c.fillRect(x+2,j-2,1,5);
  }
  c.restore();
}
