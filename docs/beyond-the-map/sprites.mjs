// Small canvas stamps, in whole pixels. No simulation state lives here.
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
export function pixels(rows, palette) {
  return stamp(Math.max(...rows.map(row => row.length)), rows.length, c => {
    rows.forEach((row, y) => [...row].forEach((id, x) => {
      if (palette[id]) box(c, x, y, 1, 1, palette[id]);
    }));
  });
}

const ink = '#172638';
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
