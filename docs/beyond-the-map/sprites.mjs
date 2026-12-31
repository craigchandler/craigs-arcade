// Small canvas stamps, in whole pixels. No simulation state lives here.
import { randomSource } from './world.mjs';
import { loot, monsters } from './data.mjs';

export function stamp(w, h, paint) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const c = el.getContext('2d');
  c.imageSmoothingEnabled = false;
  paint(c);
  return el;
}
export function box(c, x, y, w, h, colour) {
  c.fillStyle = colour;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function oval(c, x, y, w, h, colour) {
  for (let j = -h; j <= h; j++) {
    const i = Math.round(w * Math.sqrt(1 - (j * j) / ((h + 0.15) ** 2)));
    box(c, x - i, y + j, 2 * i + 1, 1, colour);
  }
}
function line(c, x, y, a, b, colour, size = 1) {
  const n = Math.max(Math.abs(x - a), Math.abs(y - b), 1);
  for (let i = 0; i <= n; i++) box(c, x + (a - x) * i / n, y + (b - y) * i / n, size, size, colour);
}
export function pixels(rows, palette) {
  return stamp(Math.max(...rows.map(row => row.length)), rows.length, c => {
    rows.forEach((row, y) => [...row].forEach((id, x) => {
      if (palette[id]) box(c, x, y, 1, 1, palette[id]);
    }));
  });
}

const ink = '#172638';
const heroPalette = { '#':ink, y:'#efac4b', w:'#fff1b1', o:'#bc642a', s:'#ffb077', f:'#ffdfa3',
  r:'#d8323f', R:'#ff6142', B:'#2371ac', b:'#46c3ed', k:'#643b34', l:'#98603c', g:'#ffd351' };
export function explorer(frame, back) {
  const rows = [
    '.........#######.........',
    '.......##wwwwwwy##.......',
    '......#wwwwwwwwyyy#......',
    '.....#wwwyywwwwyyyy#.....',
    '.....#wwyyyyyyyyyyy#.....',
    '.....#yyyyyyyyyyyyy#.....',
    '....##ooooooooyoooo##....',
    '..##w#rrRRRrrrrrrkr#y##..',
    '.#wwy###############yyy#.',
    '#wwyyyyyyyyyyyyyyyyyyyo#.',
    '#ywwwwwwwwwwwwyyyyyyyo#..',
    '.##yyyyyyyyyyyoooooo##...',
    '...##################....',
    '....#kkkssssssssskk#.....',
    '....#kksffffffffffk#.....',
    '....#sskff##fff##fs#.....',
    '.....#skff##fff##fs#.....',
    '......#ssfffsffffs#......',
    '..####k#ssssssss##.......',
    '.#RRrrR#########k##......',
    '.#r##r#RrrrrRrr#klk#.....',
    '...#r#l########l#ll#.....',
    '..#r#kbbyggybbbkB#l#.....',
    '..##k#BbbyggbbBB#s##.....',
    '.....#s#BBBBBBB#ss#......',
    '.....#############.......',
    '......#kkk###kkk#........',
    '......#lll#.#lll#........',
    '......#####.#####........'
  ];
  if (back) rows.splice(13, 13,
    '....#kkkllllllllkkk#.....','....#klklkkklklklkk#.....','....#skkkkkkkkkkkks#.....',
    '.....#kkkkkkkkkkkk#......','......##kkkkkkkk##.......','..####RR########rr#......',
    '.#Rrrrr##########r#......','..####kllyyyyyylk##......','...#r#klllllllllk#B#.....',
    '..#r#Bk#########k#B#.....','..###Bkllkkgkkllk#s#.....','....#skllkkgkkllk#s#.....',
    '....###############......');
  if (frame) {
    rows[27] = frame === 1 ? '.....#lll#.#####.........' : '......#####..#lll#.......';
    rows[28] = frame === 1 ? '.....#####...............' : '.............#####.......';
  }
  return pixels(rows, heroPalette);
}

const foliage = [
  ['#102f37','#16463b','#17604a','#228053','#36974d','#62b842','#8acb46','#b7dc52'],
  ['#132b40','#1d4250','#205961','#1a756b','#27947b','#4bad80','#72ca91','#b2e298'],
  ['#35263b','#573044','#723644','#934537','#b74f33','#db702d','#f09b43','#ffbd57'],
  ['#112947','#183557','#224975','#276394','#3d88bb','#78b6e5','#bde9ff','#ecffff'],
  ['#472f2b','#67402c','#895723','#b26c20','#d68d28','#f3b93b','#ffd966','#ffed9a'],
  ['#251637','#381c4d','#4e2469','#6b3183','#8d45a7','#ad60cf','#da86e8','#ffb7e4']
];

export function tree(zone, variant, bush = false) {
  const rand = randomSource(variant * 29 + zone + 227), p = foliage[zone];
  const n = m => Math.floor(rand() * m);
  return stamp(54, 60, c => {
    const x = 26, y = bush ? 47 : 25;
    if (!bush) {
      oval(c, x, 53, 13, 3, p[0]);
      for (let i = 0; i < 5; i++) {
        line(c, x - 4 + 2 * i, 39, x + i * 5 - 12, 53 - n(4), '#352a32', 4);
        line(c, x - 4 + 2 * i, 39, x + i * 5 - 12, 53 - n(4), i === 1 ? '#aa653c' : '#6b4836', 2);
      }
    }
    const size = bush ? 0.55 : 0.86 + 0.07 * n(4);
    const clusters = [[-12,7,0],[0,10,0],[13,6,0],[-10,0,1],[6,2,2],[13,-4,1],[-1,-7,2],[-8,-9,2],[2,-13,3]];
    for (const [dx, dy, shade] of clusters) {
      const a = Math.round(x + (dx + n(5) - 2) * size);
      const b = Math.round(y + (dy + n(5) - 2) * size);
      const r = Math.floor((9 + n(4)) * size);
      oval(c, a, b, r, r - 2, p[shade]);
      oval(c, a - 1, b - 2, r - 1, r - 3, p[shade + 1]);
      oval(c, a - 2, b - 3, r - 3, Math.max(1, r - 5), p[shade + 2]);
      for (let i = 0; i < 25; i++) {
        const u = n(2 * r - 2) - r, v = n(r + 2) - r + 2;
        if (u * u + v * v > r * r) continue;
        const tint = p[shade + (v > -1 ? n(2) : n(3) + 1)];
        box(c, a + u, b + v, 2 + n(4), 2, tint);
        box(c, a + u + 1, b + v - 1, 2, 1, tint);
      }
      if (shade >= 2) {
        for (let i = 0; i < 6; i++) box(c, a + n(r) - r + 1, b + n(r - 1) - r, 3, 2, p[shade + 4]);
      }
    }
  });
}

export function tent() {
  return stamp(106, 82, c => {
    const dark = '#482937', orange = '#ec6927', gold = '#ffad37';
    const rect = (...args) => box(c, ...args);
    const rope = (...args) => line(c, ...args);
    oval(c, 53, 73, 49, 7, '#573b2b66');
    // Pennant and guy lines
    rect(68, 1, 3, 45, dark);
    rect(69, 2, 1, 43, '#fcc472');
    for (let i = 0; i < 19; i++) {
      const y = 3 + Math.round(Math.sin(i * 0.31) * 1.7);
      rect(71 + i, y, 1, 11 - Math.floor(i / 4), '#9f313a');
      rect(71 + i, y, 1, 8 - Math.floor(i / 4), '#ff5141');
      rect(71 + i, y, 1, 2, '#ff9362');
    }
    for (const [a,b,x,y] of [[34,28,3,73],[69,22,102,70],[35,31,66,78]]) {
      rope(a,b,x,y,dark,2);
      rope(a,b,x,y,'#ffe5a0');
      rect(x - 1,y - 4,4,7,dark);
      rect(x,y - 4,2,5,'#ad6644');
    }
    for (let j = 0; j < 49; j++) {
      const x = 36 + Math.floor(j * 0.49);
      const l = 36 - Math.floor(j * 0.54);
      const y = 25 + j;
      // Side canvas
      for (let k = 0; k <= 35; k++) {
        const dy = y - Math.round(k * 0.14);
        const fold = k === 1 || k === 34 || k === 18;
        const tint = j < 2 || j > 46 || k === 35 ? dark : j < 6 ? '#ffda65' :
          fold ? '#ffcf49' : k === 19 || j >= 43 ? '#bb4925' : j > 34 ? orange : j < 16 ? gold : '#fc8822';
        rect(x + k, dy, 1, 1, tint);
      }
      rect(l, y, x - l + 2, 1, dark);
      if (j > 2 && j < 47) rect(l + 2, y, Math.max(1,x - l - 2), 1, '#ffca57');
      if (j > 10) {
        const opening = Math.floor((j - 10) * 0.39);
        rect(36 - opening, y, opening * 2 + 1, 1, dark);
        if (j > 16) rect(38 - opening, y, opening * 2 - 3, 1, '#202331');
      }
      if (j > 8 && j < 47) {
        rect(l + 2,y,3,1,'#fff185');
        rect(x - 4,y,3,1,orange);
      }
    }
    rope(36,25,9,72,'#ffeb86',2);
    rope(36,25,60,72,'#ffe65b',2);
    rect(33,23,6,5,dark);
    rect(34,23,4,3,'#ffe88f');
    rect(18,73,36,3,dark);
    rect(20,73,31,2,'#ad5033');
    rect(8,70,4,5,dark);
    rect(59,70,4,5,dark);
    // Rolled blanket
    rect(66,60,21,14,dark);
    rect(67,61,19,10,'#367261');
    rect(68,61,17,3,'#79b77b');
    for (const x of [70,81]) rect(x,61,3,12,'#81402a');
  });
}

export function fire(frame) {
  return stamp(40, 43, c => {
    const rand = randomSource(285 + frame);
    oval(c,20,34,18,6,'#764e37');
    for (let i = 0; i < 11; i++) {
      const t = i * 6.28 / 11, x = 20 + Math.cos(t) * 15, y = 33 + Math.sin(t) * 6;
      oval(c,x,y,4,3,ink);
      oval(c,x,y - 1,3,2,'#807471');
      box(c,x - 2,y - 3,4,2,'#cbc0a1');
    }
    for (const dir of [-1,1]) {
      line(c,17 - 9 * dir,26,17 + 8 * dir,34,'#542b25',6);
      line(c,17 - 9 * dir,26,17 + 8 * dir,34,'#9d4a26',3);
      oval(c,19 + 8 * dir,36,2,2,'#e3974f');
    }
    for (const [width, tint] of [[9,'#ec4020'],[7,'#ff9217'],[4,'#ffea48'],[2,'#fffbb7']]) {
      for (let i = -width; i <= width; i++) {
        const h = Math.floor((width - Math.abs(i) * 0.6) * 2.1 + rand() * width);
        box(c,20 + i,34 - h,2,h,tint);
      }
    }
    for (let i = 0; i < 6; i++) box(c,11 + rand() * 18,2 + rand() * 15,1,2,'#fff88c');
  });
}

export const signs = () => pixels([
  '.........###.........','.........#l#.........','.################....',
  '.#yyyyyyyyyyyyyy##...','.#llllllwllllllll##..','.#lllllwwwllllllll##.',
  '.#llllwwwwwllllll##..','.#oooooowooooooo##...','.################....',
  '.........#l#.........','.........#o#.........','...###############...',
  '..##yyyyyyyyyyyyy#...','.##llllwlllllllll#...','##lllwwwwwwwwllll#...',
  '.##llllwlllllllll#...','..##ooooooooooooo#...','...###############...',
  '.........#l#.........','.........#l#.........','.........#o#.........',
  '.........#o#.........','........#####........'
],heroPalette);

export function treasure(id) {
  const info = loot[id];
  const pal = { '#': '#403047', w:'#fffddc', a:'#fff592', g:'#ffb12c', o:'#ce5526', t:info.colour,
    r:'#ff393c', l:'#65d03c', d:'#277350', b:'#367799', p:'#73508e' };
  if (id === 'fruit') return pixels([
    '..####...###..','..#lll###ld#..','...#dl#lld#...','..###d#dd###..',
    '.#wrr###wrrr#.','#wrrr#rrrrrr#.','#rrr#wrrr#ro#.','.#oo#rrrrro#..','..###orroo#...','.....#####....'
  ],pal);
  if (id === 'shrine') return pixels([
    '........ww.......','.......wttw......','......wtwwtw.....','.....wtwttwtw....',
    '....wtwttttwtw...','.....wtwttwtw....','......wtwwtw.....','.......wttw......',
    '........ww.......','.................','....#########....','...#wwwwwwwww#...',
    '..#bbbbbbbbbbb#..','..#############..','...#wbpbwbpbp#...','...#wbbwtwbbp#...',
    '...#wbwtbtwbp#...','...#wbbwtwbbp#...','...#wbpbwbpbp#...','..#############..',
    '.#wwwwwwwwwwwbb#.','#bbbbbbbbbbbbbbp#','#################'
  ],{...pal,t:'#3effe8'});
  if (info.curse) return pixels([
    '......###......','.....#waw#.....','......#a#......','....##www##....','...#wtwtttt#...',
    '..#wtwwttttt#..','..#wttt##ttt#..','..#wtt#rr#tt#..','..#tttt##ttt#..','..#ttttttttt#..',
    '.#wwaaaaaaaaa#.','#ggggggggggggg#','.#############.','......#g#......','.......#.......'
  ],pal);
  if (info.trophy) return pixels([
    '........#........','.......#w#.......','......#www#......','......#wtw#......','.....#wwttw#.....',
    '...##wwttttw##...','###wwttgaagttw###','#wwtttgawwagtttw#','##ttttgawwagttt##',
    '..##wttgaagtt##..','....#wtttttw#....','.....#wtttw#.....','.....#ttttt#.....',
    '......#ttt#......','.......#t#.......','........#........'
  ],pal);
  if (info.relic) return pixels([
    '.......###.......','......#waw#......','....##waoaw##....','..##waagogaaw##..',
    '..#waogggggoaw#..','..#aog#####goa#..','.#wag#wwttt#gaw#.','.#ag#wwttttt#ga#.',
    '#wog#wtttttt#gog#','.#ag#ttttttt#ga#.','.#wag#ttttt#gaw#.','..#aog#####goa#..',
    '..#waogggggoaw#..','..##gaagogaag##..','....##gaoag##....','......#gag#......','.......###.......'
  ],pal);
  return pixels(['.....##.....','....#ww#....','...#wttt#...','..#wwtttt#..','.#wwtttttt#.',
    '#wwtttttttt#','#tttttttttt#','.#tttttttt#.','..#tttttt#..','...#tttt#...','....#tt#....','.....##.....'],pal);
}

export function monster(id) {
  const palette = { '#':ink, w:'#fffeda', f:'#fff563', r:'#ed3850', a:'#ff806b', p:'#ab2860',
    l:'#90d352', g:'#1b8258', b:'#795093', s:'#bb91ce', t:'#555b79', c:'#b9cec2', o:'#f59249' };
  const sprites = {
    jackal:['..##............##..','..#o##........##o#..','..#oaa########aao#..',
    '...#aaooooooooaa#...','..#ooottoooottooo#..','..#oo##oooooo##oo#..',
    '..#oofw##oo##wfoo#..','..#awww######wwwa#..','...#twwww##wwwwt#...','..#ootw######wtoo#..',
    '.#oo##ttwwwwtt##oo#.','..##..########..##..'],
    urchin:['........##........','...#...#ww#...#...','..#w###wssw###w#..','..#ws#ssbbss#sw#..',
    '...#ssbbbbbbss#...','###sbb######bbs###','#wwsb#rffffr#bsww#','.##sb#rr##rr#bs##.',
    '..#ssb######bss#..','.#ws#bbbbbbbb#sw#.','.#w#.#ssbbss#.#w#.','..#...##ww##...#..','........##........'],
    gecko:['...##........##....','..#fo########of#...','..#faooooroooaf#...','..#fo##oooo##of#...',
    '...#ow#oooo#wo#....','##.#oo######oo#.##.','#o##rroorroorr##o#.','.##.#rrroorrr#.##..',
    '...#o#rrrrrr#o#....','..#oo##rrro##oo#...','...##..#ao#..##....','........##.........'],
    shade:['.......####.......','.....##wssb##.....','....#wssssbbb#....','...#wsbbbbbbbt#...',
    '...#sb#######b#...','...#b##rr#rr##t#..','..#sb########bt#..','..#sbb##ww##bbbt#.',
    '..#bbbbb##bbbbtt#.','.#sbtbbbtbbbbtbt#.','.#bt##bbtbbt#t#b#.','.#t#..#ttbt#.#..#.','.#....#tbt#.......','.......##.........'],
    slime:['.......#####......','.....##aarrr##....','....#awwaaarrr#...','...#awaaarrrrrr#..',
      '..#aaarrrrrrrrr#..','..#arr##rrrr##rr#.','.#arr#ww#rr#ww#r#.','.#rrr####rr####r#.',
      '#rrprrrrrrrrrrrpr#','#rprrr######rrrrp#','#ppprrrraarrrrppp#','.##pppppppppppp##.','...############...'],
    bud:['..........##........','...##....#gl#...##..','..#ll#...#lg#..#ll#.','..#gll###glg###lg#..',
      '...#gg#oofffoo#g#...','..##ooffooffoof##...','.#foofff##offffoo#..',
      '.#of###r##r####fo#..','..###frf##frf####...','...#g########gg#....','..#llg#goog#gllg#...','.####gg####gg####...','.....######.........'],
    boar:['..###...........###..','..#ss##.#####.##ss#..','..#bbs##sssss##sbb#..',
      '...#bbssssssssbbb#...','...#bsssbbbbbsbbb#...','..#bb##bbbbbbb##bb#..',
      '..#bbb##bbbbb##bbb#..','.#wbbbf##bbb##fbbbw#.','.#wwbbbb#####bbbbww#.',
      '.#cwwbb#aaaaa#bbwwc#.','..#ccw#a##a##a#wcc#..','..#bbt#o##o##o#tbb#..',
      '...#ttt#######ttt#...','....###ttttttt###....','....#tt#######tt#....','....###.......###....'],
    cap:['.......######.......','.....##wssssb##.....','...##wwsppssbbb##...','..#wssppsssspppbb#..',
      '.#sssppsssspppsbbb#.','#wsssssppssssssbbbb#','#bbbbbbbbbbbbbbbbbb#','.####tttttttttt####.',
      '....#cc##tt##ct#....','....#ccff##ffct#....','....#ccttbbttct#....','...#cccb#pp#bctt#...','..#cccttbbbbttttt#..','..################..'],
    mantis:['..#....#....#....#..','.#g#...##..##...#g#.','#wl#..#ll##ll#..#lw#','#ll#.#llllllll#.#ll#',
      '#lg#.#g##ll##g#.#gl#','#lg#.#glf##flg#.#gl#','#lg#..#ggwwgg#..#gl#','#wg##..##ll##..##gw#',
      '.#ll###gggggg###ll#.','..####gg#ll#gg####..','.....#gl#gg#lg#.....','....#g###gg###g#....',
      '....#g#..##..#g#....','...#gg#......#gg#...','...####......####...'],
    toad:['...####......####...','..#wwff######ffww#..','..#wf##f#tt#f##fw#..','..#ff##ftcctf##ff#..',
      '.#ttttccwwwwcctttt#.','.#tccttttttttttcct#.','..#tt##########tt#..','..##toorrrrrroot##..',
      '.#ct#ooffffffoo#tc#.','#cct#oofwwfffoo#tcc#','#ttt#roooooooor#ttt#','.#ctt#rrrrrrrr#ttc#.',
      '#ccttt########tttcc#','######........######'],
    idol:['...####..###..####...','...#cc###wcw###cc#...','..##ct#wcccccw#tc##..',
      '.#cctt#########ttcc#.','.#ct##oorrrrroo##tc#.','.#t#oorffwfffroo#tt#.',
      '.#t#orfww##fffro#tt#.','.#t#orrff##ffrro#tt#.','..#t#orrfffrroo#tt#..','...#tt#########tt#...',
      '...#ccttttfttttcc#...','....##ctt#f#ttc##....','...#cc###ttt###cc#...','..#ctttttttttttttc#..','..#################..']
  };
  const base = { pursue:'slime', ambush:'bud', patrol:'boar', guard:'idol' };
  const def = monsters[id];
  return pixels(sprites[def.sprite || id] || sprites[base[def.behaviour]],palette);
}
