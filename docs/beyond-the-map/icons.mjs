import { box, pixels } from './sprites.mjs';

const palette = { k:'#100f24', r:'#f74344', R:'#b3253f', a:'#ff8982', w:'#fff8dc', y:'#ffde58', o:'#ff9f2d',
  b:'#9b4832', t:'#dd7939', g:'#69bd58', G:'#358471', c:'#63c9ee', C:'#3682b3', s:'#b9d2d7', d:'#5f7893', m:'#edba77' };
const art = {
  boots:['.kkkkkkk....','.kmmmmmk....','.kttttbk....','..kmyybk....','..kbbtbk....','..ktttbkkk..','..kmtttttmk.','..ktttttttbk','..kbbbbbbbbk','..kkkkkkkkkk'],
  flask:['....kkkk....','....kttk....','...kssssk...','....kcck....','..kkwccckk..','.kwcccccCCk.','kwcccccCCCCk','kwccyyccCCCk','kccyyyycCCCk','.kccyycCCdk.','..kkddddkk..','....kkkk....'],
  glove:['.kkk....kkk.','kwwwk..kwwwk','ksssk..ksssk','krrrk..krrrk','karrk..karrk','karrk..karrk','karrk..karrk','karrkkkkrrRk','.krrrrrrrRk.','..kRRRRRRk..','...kkkkkk...'],
  blade:['..........kk','.........kwk','........kwwk','.......kwwsk','......kwwsk.','.....kwwsk..','.kk.kwwsk...','..kkwwsk....','...kykk.....','..ktkkk.....','.ktk..kk....','kyk.........'],
  rope:['...kkkkkk...','..kyymmmyk..','.kykkkkkkmk.','kyk.yyyykok.','kmkkokkkkmk.','kokmyk.kkyk.','kmkkyykkkok.','.kykkmmmyymk','..kyyyyykkyk','...kkkkk.kyk','........kmk.','.......kyk..'],
  shield:['.....kk.....','...kkyykk...','.kkyywwyykk.','kyyccwwCCyyk','kycccwwCCCok','kywwwyywwwok','kycccwwCCCok','.kyccwwCCok.','.kyccwwCCok.','..kycwwCok..','...kyoook...','....kkkk....'],
  gem:['.....kk.....','....kwwk....','...kwgcck...','..kwgcccgk..','.kwgccccggk.','kwgccccggGGk','kggcggggGGGk','.kgggggGGGk.','..kgggGGGk..','...kgGGGk...','....kGGk....','.....kk.....'],
  lock:['...kkkkkk...','..kssssssk..','.kskkkkkksk.','.ksk....ksk.','.ksk....ksk.','kkkkkkkkkkkk','kmyyyyyyyymk','kmyyykkyyymk','kmyyykkyyymk','kmoookkooook','kmoooooooomk','kkkkkkkkkkkk'],
  heart:['.kkkk..kkkk.','kaaarkkaaark','kawrarrrarrk','krrrrrrrrrrk','krrrrrrrrrRk','.krrrrrrrRk.','..krrrrrRk..','...krrrRk...','....krRk....','.....kk.....'],
  bolt:['....yyyyy','...yyyyy.','..yyyyy..','.yyyyy...','yyyyyyyyy','oooyyyyy.','...yyyy..','..yyyy...','..yyo....','.yyo.....','.yo......'],
  coin:['...oooo...','.ooyyyyoo.','.oywwyyyo.','oywyooyyyo','oywyoyyyyo','oyyyoyyyyo','oyyyooyyyo','.oyyyyyyo.','.ooyyyyoo.','...oooo...'],
  pack:['....kkkkk....','...kbmmmbk...','..kkkkkkkkk..','.ktttttttttk.','.kmtttttttbk.','.kttbbbbbbbk.','kkbbbkykbbbkk','ktktkyyykkttk','kbkttkkkttkbk','kbkbbbbbbbkbk','kkkmtttttbkkk','..kkkkkkkkk..'],
  map:['....kk....kk...','..kkwwkkkkwwkk.','kkwwwymmmmywwwk','kwggwymmmmygwwk','kwgggymmmmgwcck','kwggwymrrmyccwk','kwwccymrrmycwwk','kwcccymmmmywwgk','kccwwyCmmmygggk','kwwgwymCCCyggwk','kwgggymmmmywwwk','kwwwkkkkkkwwkk.','kk.......kkk...'],
  book:['..kkkkkkkkkk..','.kmyyyyyyyybk.','kmywwwwwwwmyk.','kkkkkkkkkkkkk.','kCccCCCCCCcck.','kCcCcccyCccCk.','kCcCCcyyyCCCk.','kCcCcywywyCCk.','kCcCCcyyyCCCk.','kCcCcccyCccCk.','kCcCCCCCCCCck.','kkkkkkkkkkkkk.','kmmwwwrrwwwmk.','.kkkkkrrkkkk..','......r.......'],
  pause:['www...www','www...www','www...www','www...www','www...www','www...www','www...www','sss...sss'],
  hammer:['....kkkkk.....','...kwwwwwk....','....kwwsssk...','.....kwsssdk..','.....kkwsddkk.','....ktbkkddswk','...ktobk.kkssk','..ktobk....kk.','.ktobk........','ktobk.........','kbbk..........','.kk...........'],
  tent:['......r.......','......rrr.....','......b.......','.....oyyyy....','....oyyyyyy...','....yyyyyyo...','...oywoyyyoo..','..oywkoyyyooo.','..oykkkoyyooo.','.oykkkkkoyyooo','oyykkkkkoyoooo'],
  dash:['wwwww...wwwww.....','..wwwww...wwwww...','...wwwww...wwwww..','....wwwww...wwwww.','.....wwwww...wwwww','....yyyyy...yyyyy.','...yyyyy...yyyyy..','..yyyyy...yyyyy...','yyyyy...yyyyy.....']
};

export function decorate(root = document) {
  for (const el of root.querySelectorAll('[data-icon]:empty')) {
    el.append(pixels(art[el.dataset.icon],palette));
    el.setAttribute('aria-hidden','true');
  }
}

const font = {
  B:'11110/11001/11001/11110/11001/11001/11110',
  E:'11111/11000/11000/11110/11000/11000/11111',
  Y:'110011/110011/011110/001100/001100/001100/001100',
  O:'011110/110011/110011/110011/110011/110011/011110',
  N:'110011/111011/111011/111111/110111/110111/110011',
  D:'111110/110011/110011/110011/110011/110011/111110',
  T:'111/010/010/010/010',
  H:'101/101/111/101/101',
  e:'111/100/110/100/111',
  M:'1100011/1110111/1111111/1101011/1100011/1100011/1100011',
  A:'011110/110011/110011/111111/110011/110011/110011',
  P:'111110/110011/110011/111110/110000/110000/110000'
};
export function logo(canvas) {
  const c = canvas.getContext('2d'), dots = [];
  let x = 6;
  for (const word of ['BEYOND','THe','MAP']) {
    for (const letter of word) {
      const rows = font[letter].split('/');
      rows.forEach((s,j) => [...s].forEach((ch,i) => {
        if (ch !== '1') return;
        const fill = word === 'MAP' ? ['#ffef8c','#ffcf43','#ff992e'] : ['#fffefa','#fff0bf','#ffc376'];
        dots.push([x+i*3,3+j*3+(rows.length<7 ? 3 : 0),fill[j<2 ? 0 : j<5 ? 1 : 2]]);
      }));
      x += 3*rows[0].length+3;
    }
    x += 5;
  }
  canvas.width = x-2;
  canvas.height = 32;
  for (const [a,b] of dots) box(c,a-3,b-2,9,12,'#101a29');
  for (const [a,b] of dots) box(c,a-2,b-1,7,9,'#422837');
  for (const [a,b] of dots) box(c,a,b+2,3,3,'#ab5426');
  for (const [a,b,colour] of dots) box(c,a,b,3,3,colour);
}
