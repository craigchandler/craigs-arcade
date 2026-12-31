// All sheets have square frames with the artwork centred in each cell.
// Share the decoded WebPs between scenery, animation, journal and HUD.
const sheets = {};
export async function loadArt() {
  const layouts = {kit:4,camp:3,scout:4,action:4,wildlife:4,patrol:4,fringe:3,canopy:4,meadow:1,gear:3,
    ridge:4,bog:4,natives:4,lords:4,finds:4,charms:4};
  await Promise.all(Object.entries(layouts).map(async ([name,columns]) => {
    const img = new Image();
    img.src = new URL('./art/' + name + '.webp',import.meta.url);
    await img.decode();
    sheets[name] = {img, columns, size:img.naturalWidth/columns};
  }));
}

export function paint(c,name,frame,x,y,width,flip=false) {
  const {img,columns,size} = sheets[name];
  if (flip) {
    c.save();
    c.translate(x,y);
    c.scale(-1,1);
    x=y=0;
  }
  c.drawImage(img,frame%columns*size,Math.floor(frame/columns)*size,size,size,
    x-width/2,y-width/2,width,width);
  if (flip) c.restore();
}

const kit = ['heart','bolt','pack','coin','map','book','tent','hammer',
  'amber','ore','jade','opal','ruby','spark','boots','shield'];
const props = ['camp','fire','lantern','shrine','briar','fruit','slime','bud','idol'];
const cells = new Map([
  ...['flask','glove','blade','rope','lock','lily','bridge','pebbles','flowers'].map((id,i)=>[id,['gear',i]]),
  ...['bell','lyre','horn','gold','antler','conch','plume','star','leaf','tide','sun','light','crown','moon','pearl','sand']
    .map((id,i)=>[id,['finds',i]]),
  ...['urchin','gecko','toad','mantis'].map((id,i)=>[id,['natives',i*4]]),
  ...['stag','crab','bird','oracle'].map((id,i)=>[id,['lords',i*4]]),
  ...['fireWard','frostWard','stormWard','venomWard'].map((id,i)=>[id,['charms',8+i]]),
  ['Fernwood',['canopy',0]], ['Mirewater',['bog',0]], ['Cinder Ridge',['ridge',0]],
  ['Frostpine',['ridge',5]], ['Sunfields',['ridge',8]], ['Duskwood',['bog',4]],
  ['cap',['charms',0]], ['shade',['charms',4]],
  ...kit.map((id,i) => [id,['kit',i]]),
  ...props.map((id,i) => [id,['camp',i]]),
  ['gem',['kit',10]], ['boar',['wildlife',0]], ['jackal',['wildlife',12]]
]);

export function symbol(c,id,x,y,size,flip,pose=0) {
  const cell = cells.get(id);
  if (!cell) return false;
  paint(c,cell[0],cell[1]+pose,x,y,size,flip);
  return true;
}

export function portrait(id) {
  if (!cells.has(id)) return;
  const el = document.createElement('canvas');
  el.className='illustration';
  el.width=el.height=112;
  symbol(el.getContext('2d'),id,56,56,112);
  return el;
}

export function shadow(c,x,y,rx,ry,fill='#15273555') {
  c.fillStyle=fill;
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  c.fill();
}

export function glint(c,x,y,size,tint='#fffbdc') {
  c.fillStyle=tint;
  c.beginPath();
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4, r=size*(i%2 ? 0.25 : 1);
    c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r*1.28);
  }
  c.closePath();
  c.fill();
}
