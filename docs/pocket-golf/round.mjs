import {holes, inside, nearest, radius} from './course.mjs';

export const key = 'pocket-golf.v1';
export const total = scores => scores.reduce((sum,n)=>sum+n,0);
export const finished = round => round.players.every(p=>p.scores[round.index]);
export const complete = round => round.index===holes.length-1 && finished(round);

export function start(count, index=0) {
  const players = Array.from({length:count},()=>({scores:[]}));
  return teeOff({players}, index);
}

export function teeOff(round, index) {
  round.index = index;
  round.turn = 0;
  for (const p of round.players) {
    [p.x,p.y] = holes[index].tee;
    p.strokes = 0;
  }
  return round;
}

export function fresh() {
  return {round:start(1), practice:null, best:holes.map(()=>null), course:null, mute:false};
}

// A stroke is committed as one transaction after the animation. If the tab
// closes mid-roll, the previous lie and the previous stroke count survive.
export function settle(save, ball) {
  const r = save.practice || save.round;
  const {players,index} = r;
  const p = players[r.turn];
  p.strokes++;
  if (ball.result !== 'water') {
    p.x = ball.x;
    p.y = ball.y;
  }
  if (ball.result==='cup') {
    p.scores[index] = p.strokes;
    save.best[index] = Math.min(p.strokes,save.best[index] ?? Infinity);
    if (!save.practice && complete(r))
      save.course = Math.min(save.course ?? Infinity,...players.map(p=>total(p.scores)));
  }
  if (!finished(r)) {
    do { r.turn = (r.turn+1)%players.length; } while (players[r.turn].scores[index]);
  }
}

function validLie(p,h) {
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || h.water.some(w=>inside(p,w))) return false;
  let insideFence = false;
  for (const w of h.rails) {
    if ((w.y>p.y)!==(w.v>p.y) && p.x < w.x+(p.y-w.y)*(w.u-w.x)/(w.v-w.y)) insideFence = !insideFence;
    if (Math.hypot(...nearest(p,w)) < radius-0.1) return false;
  }
  return insideFence && h.walls.every(w=>Math.hypot(...nearest(p,w))>=radius+8.9);
}

const score = n => Number.isSafeInteger(n) && n>0;
function validRound(r, practice) {
  if (!r || !Number.isInteger(r.index) || !holes[r.index] || !Array.isArray(r.players) ||
      !r.players.length || r.players.length>4 || !Number.isInteger(r.turn) || !r.players[r.turn]) return false;
  return r.players.every(p=>p && validLie(p,holes[r.index]) && Number.isSafeInteger(p.strokes) && p.strokes>=0 &&
    Array.isArray(p.scores) && p.scores.length<=r.index+1 &&
    (practice ? p.scores.slice(0,r.index).every(v=>v===null) :
      p.scores.length>=r.index && p.scores.every(score)) &&
    (p.scores.length<=r.index || (score(p.strokes) && p.strokes===p.scores[r.index]))) &&
    (finished(r) || !r.players[r.turn].scores[r.index]);
}

export function restore(data) {
  const save = fresh();
  if (!data) return save;
  if (validRound(data.round,false)) save.round = data.round;
  if (validRound(data.practice,true)) save.practice = data.practice;
  save.best = save.best.map((_,i)=>score(data.best?.[i]) ? data.best[i] : null);
  if (score(data.course) && data.course>=holes.length) save.course = data.course;
  save.mute = data.mute===true;
  return save;
}
