// Le Ballon : deux camps, chacun pousse le ballon hors de l'arène du côté adverse. Les coups gardent leur angle et leur force.
import { Math } from './calcul.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sgn = v => v < 0 ? -1 : 1, RAD = Math.PI / 180;
const HAUT = 9.5, MAX = .4, BORD = 1.7;

export function poser(S, but) {
  const A = S.f[0].team, L = [[], []]; for (const f of S.f) L[f.team === A ? 0 : 1].push(f);
  // chaque camp part de son côté : le premier à gauche
  L.forEach((C, c) => C.forEach((f, i) => { f.camp = c; f.buts = 0; f.x = f.px = f.spawnX = (c ? 1 : -1) * (3.4 + i * 1.7); f.face = c ? -1 : 1; }));
  S.ballon = { x: 0, y: 5, px: 0, py: 5, vx: 0, vy: 0, r: .62, rot: 0, wait: 50, lag: 0, der: null, but, pts: [0, 0], or: 0, vif: 0 }; S.subite = false;
}
export const sens = f => f.camp ? -1 : 1; // vers où ce combattant marque
function engager(b) { Object.assign(b, { x: 0, y: 6, px: 0, py: 6, vx: 0, vy: 0, wait: 80, lag: 0, der: null, vif: 0 }); }
function frappe(S, f, h, dir, x, y, mul = 1) {
  const b = S.ballon, d = h.d * mul, v = clamp(.11 + d * .0115, .13, MAX), a = clamp(h.a === undefined ? 40 : h.a > 180 ? -50 : h.a, -60, 86) * RAD;
  b.vx = Math.cos(a) * dir * v + (f.vx || 0) * .25; b.vy = Math.sin(a) * v * .82; if (b.y - b.r < .1 && b.vy < .05) b.vy = .05;
  b.der = f.env ? b.der : f; b.vif = d > 11 ? 40 : 0; b.lag = h.link ? 1 : Math.min(8, Math.round(d * .3 + 2)); if (f.st === 'attack') f.lag = Math.max(f.lag, b.lag);
  S.emit('balle', { f, x, y, d, big: d > 11 });
}
export function pas(S) {
  const b = S.ballon; b.px = b.x; b.py = b.y; if (S.over) return; if (b.vif > 0) b.vif--;
  if (b.wait > 0) { b.wait--; return; }
  const near = (x1, x2, y, r) => Math.hypot(clamp(b.x, Math.min(x1, x2), Math.max(x1, x2)) - b.x, b.y - y) < r + b.r;
  for (const f of S.f) {
    if (f.dead || f.out) continue; const g = f.giant, ys = f.ch.h / 1.8 * g;
    if (f.st === 'attack' && !f.charging && f.move.hits) f.move.hits.forEach((h, n) => {
      if (f.mf < h.s || f.mf > h.e) return; const key = 'b' + n + ':' + (h.rep ? Math.floor((f.mf - h.s) / h.rep) : 0); if (f.hitMap[key]) return;
      const x = f.x + f.face * h.x * g, x2 = h.x2 ? f.x + f.face * h.x2 * g : x, y = f.y + h.y * ys; if (!near(x, x2, y, h.r * g + .12)) return;
      f.hitMap[key] = 1; frappe(S, f, h, h.x < 0 ? -f.face : Math.abs(h.x) < .3 ? Math.abs(f.inp.x) > .25 ? sgn(f.inp.x) : sgn(b.x - f.x) : f.face, b.x, b.y, (1 + (f.charge || 0) / 60 * .4) * (f.force ? 1.2 : 1));
    });
    else if (b.lag <= 0 && S.overlap(f, b.x, b.x, b.y, b.r)) { // au contact : le ballon roule devant celui qui court
      const c = b.x - f.x, s = sgn(c || f.face), p = Math.max(.035, f.vx * s * 1.12); if (b.vx * s < p) b.vx = s * p; if (Math.abs(f.vx) > .05 && b.vy < .03 && b.y < f.y + 1) b.vy = .045; if (b.y > f.y + f.h * .8 && b.vy < 0) b.vy = -b.vy * .7 + .04;
    }
  }
  for (const p of S.proj) {
    if (p.life <= 0 || p.ball === (p.P.every ? Math.floor(p.age / p.P.every) : 0) || p.P.trap && p.age < 24) continue; if (!near(p.x, p.x, p.y, p.r)) continue;
    p.ball = p.P.every ? Math.floor(p.age / p.P.every) : 0; if (p.P.boom || p.P.trap) S.boom(p); frappe(S, p.own, p.P, p.vx ? sgn(p.vx) : sgn(b.x - p.x), b.x, b.y); if (!p.P.pierce && !p.P.keep) p.life = 0;
  }
  if (b.lag > 0) { b.lag--; return; }
  b.vy = Math.max(-.34, b.vy - .0075 * S.gm); b.vx *= .984; const oy = b.y; b.x += b.vx; b.y += b.vy; b.rot -= b.vx / b.r;
  if (b.y > HAUT) { b.y = HAUT; b.vy = -Math.abs(b.vy) * .6; }
  const X = S.main.x2; let sol = null;
  if (b.x > S.main.x1 && b.x < X && oy - b.r >= -.45 && b.y - b.r <= 0) sol = 0; // il traverse les passerelles : toujours à portée de tout le monde
  if (sol !== null && b.vy <= 0) { b.y = sol + b.r; const c = -b.vy; b.vy = c > .045 ? c * .66 : 0; b.vx *= S.glace ? .995 : .982; if (c > .1) S.emit('thud', { x: b.x, y: sol }); }
  else if (b.y - b.r < 0 && b.y > -S.stage.thick && Math.abs(b.x) < X + b.r * .8 && Math.abs(b.x) > X - 1) { b.x = sgn(b.x) * (X + b.r * .8); b.vx = Math.max(0, b.vx * sgn(b.x)) * sgn(b.x) * .5; }
  if (b.y < BORD && b.y > 0 && Math.abs(b.x) > X - .75 && Math.abs(b.x) < X + .3 && b.x * b.vx > 0 && Math.abs(b.vx) < .2) { b.vx *= -.55; b.x = sgn(b.x) * (X - .75); } // muret : il faut une vraie frappe
  if (b.y < -3 || Math.abs(b.x) > 15.5) marque(S, b.x > 0 ? 0 : 1);
}
function marque(S, c) {
  const b = S.ballon, d = b.der, csc = !!d && d.camp !== c, f = !csc && d || S.f.find(q => q.camp === c); b.pts[c]++; if (d && !csc) d.buts++;
  S.emit('but', { f, csc, der: d, c, x: clamp(b.x, -14, 14), y: Math.max(-3, b.y), pts: [...b.pts] });
  if (b.or || b.pts[c] >= b.but) return fin(S, false); engager(b);
}
function fin(S, timeUp) {
  const b = S.ballon, c = b.pts[0] === b.pts[1] ? (S.f.reduce((a, f) => a + (f.camp ? -1 : 1) * f.dealt, 0) >= 0 ? 0 : 1) : b.pts[0] > b.pts[1] ? 0 : 1;
  const rank = [...S.f].sort((p, q) => (p.camp !== c) - (q.camp !== c) || q.buts - p.buts || q.dealt - p.dealt); S.over = { t: 0, at: S.t, timeUp, winner: rank[0], rank }; S.emit('end', { timeUp, winner: rank[0] });
}
// fin du temps : à égalité, le prochain but gagne (une minute de plus au maximum)
export function temps(S) { const b = S.ballon; if (b.pts[0] === b.pts[1] && !b.or) { b.or = 1; S.time = 3600; S.emit('but', { or: 1 }); } else fin(S, true); }

// — Ce que fait l'ordinateur —. Renvoie faux quand il préfère se battre
export function jouer(ai, S, f, o, adv) {
  const b = S.ballon, k = ai.k, s = sens(f), X = S.main.x2, R = Math.random; if (b.wait > 0 && b.y > 5.5) { o.x = Math.abs(f.x + s * 1.6) > .5 && f.ground ? sgn(-s * 1.6 - f.x) : 0; return true; }
  if (ai.hesit > 0) { ai.hesit--; o.x = f.ground && Math.abs(f.x) < X - 1.5 ? ai.hd : 0; return true; } if (f.ground && R() < (1 - k) * (1 - k) * .03) { ai.hesit = 10 + R() * 34 * (1 - k); ai.hd = R() < .6 ? 0 : -s * .8; return true; } // les plus faibles perdent le fil
  const copains = S.f.filter(q => q.camp === f.camp && !q.dead && q !== f), devant = copains.some(q => Math.abs(q.x - b.x) < Math.abs(f.x - b.x) - .4);
  const T = 8 + k * 12, bx = clamp(b.x + b.vx * T, -X - 1, X + 1), dx = bx - f.x, ad = Math.abs(dx), dy = b.y - (f.y + .9), av = adv ? Math.hypot(adv.x - f.x, adv.y - f.y) : 99;
  if (av < 1.5 && ad > 1.6 && R() < .3 + k * .3) return false; if (devant && (av < 5 || b.x * s > 0)) { if (av < 5) return false; const g = -s * X * .5 - f.x; o.x = Math.abs(g) > .6 ? sgn(g) : 0; return true; } // le second garde le but ou se bat
  const bon = dx * s > -.15; // derrière le ballon, face au but adverse
  if (f.st !== 'idle' && f.st !== 'run' && f.st !== 'air' && f.st !== 'crouch' && f.st !== 'land') return true;
  const tir = ai.cool <= 0 && Math.abs(b.x - f.x) < 1.75 && R() < .08 + k * .6;
  if (tir && Math.abs(b.x) < X + 2) {
    if (bon && dy > -1.2 && dy < 1) { o.a = 1; o.x = s; if (f.ground && R() < .25 + k * .35) { o.sm = 1; ai.hold = R() * 12; } else o.x = f.ground ? s * .6 : s; ai.cool = ai.pause(16); return true; }
    if (dy >= 1 && dy < 2.7 && Math.abs(b.x - f.x) < 1.1) { o.a = 1; o.y = 1; o.x = s * .4; ai.cool = ai.pause(20); return true; }
    if (!bon && b.x * s < -X * .35 && dy < 1.2) { o.a = 1; o.y = 1; o.x = s * .4; ai.cool = ai.pause(20); return true; } // danger devant notre but : en l'air
  }
  if (bon && f.ground && ad > 2.2 && ad < 5 && Math.abs(dy) < .9 && f.face === s && ai.cool <= 0 && R() < .01 + k * .03) { o.s = 1; ai.cool = ai.pause(40); return true; }
  const g = clamp(bon ? b.x - s * .7 + b.vx * T : bx - s * 1.5, -X + .7, X - .7) - f.x; o.x = Math.abs(g) > .3 ? sgn(g) * (k < .15 ? .7 : 1) : f.ground && f.face !== s && ad > .4 ? s * .3 : 0;
  if (f.ground && !ai.jt && (!bon && ad < 1.8 && dy < 1.1 && R() < .2 + k * .4 || dy > 1.6 && ad < 2.4 && R() < .06 + k * .16)) { o.j = 1; ai.jt = 22; }
  if (f.ground && !f.ground.main && dy < -1.4) { o.x = 0; o.y = -1; } if (f.ground && !f.ground.main && Math.abs(g) < .3) o.x = 0; return true;
}
