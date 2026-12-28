// Adversaire géré par l'ordinateur : produit les mêmes entrées qu'un joueur.
const sgn = v => v < 0 ? -1 : 1;
const clamp1 = v => Math.max(-1, Math.min(1, v));
const N = () => ({ x: 0, y: 0, a: 0, s: 0, j: 0, d: 0, g: 0, u: 0 });

import { jouer } from './ballon.js';
export class AI {
  constructor(level) { this.L = level; this.k = (level - 1) / 8; this.plan = null; this.t = 0; this.cool = 0; this.jt = 0; this.out = N(); this.hold = 0; }
  think(sim, f) {
    const o = this.out = N(), S = sim.main, R = Math.random;
    this.t++; if (this.cool > 0) this.cool--; if (this.jt > 0) { this.jt--; }
    if (f.dead || f.out) return o;
    const foes = sim.foes(f); if (!foes.length) return o;
    let v = foes[0]; for (const q of foes) if (Math.hypot(q.x - f.x, q.y - f.y) + (q.ctrl === 'cpu' ? 1 : 0) < Math.hypot(v.x - f.x, v.y - f.y)) v = q;
    if (this.id !== f.id + f.lvl) { this.id = f.id + f.lvl; this.L = f.lvl ?? this.L; this.k = (this.L - 1) / 8; }
    const K = sim.cour, libre = K && !K.own ? K : null; if (K?.own && K.own.team !== f.team && !K.own.dead) v = K.own; // la Couronne : tout le monde sur le porteur
    const k = this.k, dx = v.x - f.x, dy = v.y - f.y, ad = Math.abs(dx), dir = sgn(dx);
    if (f.st === 'spawn') { o.x = f.sf > 60 ? dir : 0; return o; }
    if (f.st === 'hitstun') { if (k > .4 && f.launched && f.vy + f.ky < -.05 && f.y < 1.2 && R() < k * .12) o.d = 1; o.x = -sgn(f.kx || f.x) * (k > .3 ? 1 : 0); o.y = k > .6 ? .4 : 0; return o; }
    if (f.st === 'down') { if (f.sf > 40 - k * 24) o.x = R() < .5 ? 1 : -1; return o; }
    if (f.st === 'grabbed') return o;
    if (f.st === 'holding') { if (f.sf < 14 + k * 16) o.a = this.t % 8 < 2 ? 1 : 0; else { const out = f.x > 0 ? 1 : -1; if (v.dmg < 50 && k > .4) o.y = -1; else o.x = out; } return o; }
    if (f.st === 'ledge') {
      if (f.sf > 38 - k * 22 + R() * 30) { const r = R(); if (r < .35) o.j = 1; else if (r < .55) o.a = 1; else if (r < .75) o.d = 1; else o.x = -f.ledge.s; } return o;
    }
    // — Retour sur le terrain —
    const off = f.x < S.x1 - .1 || f.x > S.x2 + .1;
    if (off && !f.ground) {
      const gap = Math.min(Math.abs(f.x - S.x1), Math.abs(f.x - S.x2)), sous = f.y < -1.4 && gap < .9; // collé sous le bord : s'écarter pour remonter, sinon on glisse sous l'île
      this.plan = null; const home = sous ? sgn(f.x) : -sgn(f.x);
      o.x = home;
      const edge = !v.ground && k > .65 && Math.abs(v.x) > S.x2 && f.y > -1 && f.jumps > 0 && gap < 3;
      if (edge && ad < 1.8 && Math.abs(dy) < 1.4 && f.st === 'air') { o.a = this.t % 3 === 0; o.x = dir; return o; }
      if (f.st === 'attack' || f.st === 'helpless') { o.y = f.move && f.move.tp ? .75 : .2; if (f.move && f.move.tp) o.x = home * (gap > 1 ? .8 : .3); return o; }
      if (f.vy < .02 && !this.jt) {
        const low = f.y < -1.1 - k * .8;
        if (f.jumps > 0 && (f.y < .8 || gap > 5)) { o.j = 1; this.jt = 16; }
        else if (f.sideOk && gap > 4.2 && f.y > .2 && !f.ch.moves.sspc.hits?.[0].x2 && R() < .1 + k * .2) { o.s = 1; o.x = home; this.jt = 14; }
        else if ((low || gap > 6) && f.y < 1 && (R() < .25 + k)) { o.s = 1; o.y = 1; o.x = home * .6; this.jt = 14; }
      }
      return o;
    }
    // sous l'île : ressortir par le bord le plus proche avant de remonter
    if (!f.ground && f.y < -.6) { this.plan = null; o.x = sgn(f.x || 1); return o; }
    // — Attaque en cours —
    if (f.st === 'attack') {
      if (f.move.ch && f.mf <= f.move.ch) o.a = f.charge < this.hold ? 1 : 0;
      else if (f.move.next && f.mf > 5 && ad < 1.9 && R() < .2 + k * .5) o.a = this.t % 2;
      if (!f.ground) o.x = this.safe(S, f, dir) ? dir * .8 : -sgn(f.x); if (sim.ballon) o.x = f.camp ? -.6 : .6;
      return o;
    }
    // — Défense —
    const threat = v.st === 'attack' && !v.charging && v.move.hits && v.mf < v.move.hits[0].e && ad < 2.6 && Math.abs(dy) < 2.2;
    let pr = null; for (const p of sim.proj) if (p.own.team !== f.team && Math.abs(p.x - f.x) < 2.6 && Math.abs(p.y - f.y - .9) < 1.6 && (p.vx * (f.x - p.x) > 0 || p.vy < -.1) && !(p.P.nuton && (p.re || k > .5))) pr = p;
    // s'écarter de ce que l'arène annonce au sol
    const w = f.ground && sim.warns.find(w => w.life < 46 && Math.abs(w.x - f.x) < w.s + .35 && Math.abs(w.y - f.y) < 1.1);
    if (w && f.st !== 'shield' && R() < .05 + k * .4) { if (w.kind === 'long') { const p = sim.plats.reduce((a, b) => Math.abs(a.x - f.x) + a.y < Math.abs(b.x - f.x) + b.y ? a : b); o.x = clamp1(p.x - f.x); if (Math.abs(p.x - f.x) < p.w / 2 + .6 && !this.jt || w.life < 12) { o.j = 1; this.jt = 14; } } else { const d = sgn(f.x - w.x); o.x = this.safe(S, f, d, 1.2) ? d : -d; } return o; }
    if (f.st === 'shield') { o.d = threat || pr || f.sf < 12 ? 1 : 0; if (!threat && ad < 1.6 && R() < .1 + k * .3) o.g = 1; else if (threat && f.sf > 5 && R() < .04 * k) o.x = -dir; return o; }
    if (f.ground && (threat || pr) && this.cool < 12 && R() < (.015 + k * k * .3)) { if (f.ch.moves.dspc.counter && threat && R() < .25) { o.s = 1; o.y = -1; } else if (pr && R() < .4) o.j = 1; else o.d = 1; return o; }
    if (!f.ground && threat && f.airdodge && R() < .1 * k) { o.d = 1; return o; }
    // un nuton adverse vient cogner : on le chasse d'un coup
    const nu = k > .1 && f.ground && this.cool < 12 && sim.proj.find(p => p.P.nuton && p.own.team !== f.team && !(p.re > 20) && Math.abs(p.x - f.x) < 1.7 && Math.abs(p.y - f.y - .6) < 1.1); if (nu && R() < .03 + k * .14) { o.x = sgn(nu.x - f.x); o.a = 1; this.cool = this.pause(14); return o; }
    // — Ultime —
    if (f.meter >= 100 && R() < .02 + k * .1) {
      const q = f.ch.moves.ult, ok = q.beam ? dir === f.face && Math.abs(dy) < 1.2 : q.pillars ? f.ground && ad < 7 : q.anim === 'barrage' ? ad < 4 && Math.abs(dy) < 1.4 && dir === f.face : q.anim === 'slashH' || q.anim === 'punch' ? ad < 6.5 && Math.abs(dy) < 1.4 && dir === f.face : true;
      if (ok) { o.u = 1; return o; }
    }
    if (f.ground && v.dead && k > .3 && ad > 3 && f.st === 'idle' && R() < .01) { o.t = 1; return o; }
    if (sim.ballon && jouer(this, sim, f, o, v)) return o;
    const canHit = v.inv < 10 && v.st !== 'spawn';
    // — Aérien —
    if (!f.ground) {
      o.x = this.safe(S, f, dir) ? dir * Math.min(1, ad) : -sgn(f.x); if (libre && Math.abs(libre.x - f.x) > .3) o.x = sgn(libre.x - f.x);
      if (f.st === 'air' && this.cool <= 0 && canHit && ad < 1.7 && Math.abs(dy) < 2.6 && R() < .1 + k * .5) {
        if (dy > 1.1) o.y = 1, o.x = 0; else if (dy < -1 && ad < .8) o.y = -1, o.x = 0; else o.x = ad < .5 ? 0 : dir;
        o.a = 1; this.cool = this.pause(18); return o;
      }
      if (dy > 2.2 && f.vy < 0 && f.jumps > 0 && !this.jt && R() < .06 + k * .1) { o.j = 1; this.jt = 20; }
      if (f.vy < 0 && dy < -1.5 && R() < .06 * k) o.y = -1;
      return o;
    }
    // — Sol —
    if (this.cool <= 0 && canHit) {
      const reach = 1.55 * (f.ch.stats['Portée'] / 5 * .55 + .75) * f.giant, r = R();
      if (ad < reach && Math.abs(dy) < 1.1 && r < .12 + k * .6) {
        const kill = v.dmg > 85 - k * 15, q = R(); this.cool = this.pause(26);
        if (v.st === 'shield' && k > .3 || q < .1 + k * .06) { o.g = 1; o.x = dir; }
        else if (v.st === 'dizzy' || (kill && q < .62) || q > .97 - k * .02) { o.a = 1; o.sm = 1; o.x = dir; if (q < .12) { o.x = 0; o.y = -1; } this.hold = v.st === 'dizzy' ? 50 : R() * 14; }
        else if (q < .45) { o.a = 1; o.x = 0; if (f.face !== dir) o.x = dir * .5; }
        else if (q < .62) { o.a = 1; o.x = dir * .5; }
        else if (q < .76) { o.a = 1; o.y = -.7; }
        else if (q < .88) { o.s = 1; o.y = -1; }
        else { o.a = 1; o.y = .7; }
        return o;
      }
      if (f.bomb && ad > 2 && ad < 7 && Math.abs(dy) < 1.6 && r < .02 + k * .08) { o.a = 1; o.x = dir * .5; this.cool = this.pause(24); return o; }
      if (ad < 1.4 && dy > 1 && dy < 3 && r < .1 + k * .5) { o.a = 1; o.y = 1; o.sm = v.dmg > 90; this.cool = this.pause(24); return o; }
      if (ad > 3.4 && ad < 9 && Math.abs(dy) < 1.4 && r < .012 + k * .02) { o.s = 1; o.x = f.face === dir ? 0 : dir * .3; if (f.face !== dir) { o.s = 0; o.x = dir * .3; } else this.cool = this.pause(30); return o; }
      if (ad > 2 && ad < 4.2 && Math.abs(dy) < 1 && r < .01 + k * .028 && this.safe(S, f, dir, 3.4)) { o.s = 1; o.x = dir; this.cool = this.pause(36); return o; }
      if (f.ch.moves.dspc.proj && r < .003) { o.s = 1; o.y = -1; this.cool = 30; return o; }
    }
    if (libre) { // elle traîne : on court la ramasser
      const gx = libre.x - f.x, gy = libre.y - f.y; o.x = Math.abs(gx) > .3 ? sgn(gx) * (k < .15 ? .7 : 1) : 0; if (gy > 1.2 && Math.abs(gx) < 2.6 && !this.jt && R() < .1 + k * .3) { o.j = 1; this.jt = 22; } if (gy < -1.2 && !f.ground.main) { o.x = 0; o.y = -1; } return o;
    }
    if (K?.own === f && ad < 3.6 && R() < .35 + k * .5) { const d = this.safe(S, f, -dir, 1.6) ? -dir : dir; o.x = d; if ((d === dir || ad < 1.6) && !this.jt && R() < .2) { o.j = 1; this.jt = 24; } return o; } // il la garde en s'écartant
    if (this.hesit > 0) { this.hesit--; o.x = this.hd; if (!this.safe(S, f, sgn(o.x || 1), 1.6)) o.x = 0; return o; }
    if (R() < .012 + (1 - k) * .022) { this.hesit = 8 + R() * (34 - k * 18); this.hd = R() < .5 ? 0 : -dir * .9; }
    const pick = sim.pick.find(p => !((p.kind === 'bombe' || p.kind === 'neige') && f.bomb) && Math.abs(p.x - f.x) < 4 && Math.abs(p.y - f.y) < 1);
    const goal = pick && k > .2 ? pick.x : (v.dead || Math.abs(v.x) > S.x2 + .3 ? sgn(v.x) * (S.x2 - 1.6) : v.x);
    const g = goal - f.x;
    if (Math.abs(g) > .75) o.x = sgn(g) * (k < .15 ? .62 : 1); else if (f.face !== dir) o.x = dir * .3;
    if (!this.safe(S, f, sgn(o.x || 1), .9) && f.ground.main) o.x = 0;
    if (!this.jt && ((dy > 1.4 && ad < 4 && R() < .05 + k * .1) || (ad > 1.5 && ad < 3.6 && R() < .008 + k * .02))) { o.j = 1; this.jt = 26; }
    if (dy < -1.5 && !f.ground.main && ad < 3) { o.x = 0; o.y = -1; }
    return o;
  }
  pause(n) { return Math.round(n + (1 - this.k) * (30 + Math.random() * 46)); }
  safe(S, f, d, m = 1) { const x = f.x + d * m; return x > S.x1 && x < S.x2; }
}
