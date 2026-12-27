// Simulation pure (aucun rendu) : physique, états, coups, projectiles, objets.
import { charById, PROJ, STAGES, BLAST } from './data.js';
import { Math } from './calcul.js';
import { EV, evenement } from './evenements.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sgn = v => v < 0 ? -1 : 1;
const RAD = Math.PI / 180, TAU60 = Math.PI * 2;
const FRICTION = .012, KB_DECAY = .0054, KB_SPEED = .00315;
const NEUTRAL = { x: 0, y: 0, a: 0, s: 0, j: 0, d: 0, g: 0, u: 0 };
// les derniers d'une ultime en vague frappent plus fort : sans cela, elle n'éjectait jamais personne
const fort = (type, k, n) => k < n ? {} : { P: { ...PROJ[type], d: PROJ[type].d + 5, b: 62, k: 88 } };
const GROUND_OK = { idle: 1, run: 1, crouch: 1 };

export function knockback(p, d, w, b, k) {
  return ((p / 10 + p * d / 20) * 200 / (w + 100) * 1.4 + 18) * k / 100 + b;
}

export class Fighter {
  constructor(i, o, sim) {
    const c = charById(o.ch);
    Object.assign(this, {
      i, ch: c, id: o.ch, skin: o.skin || 0, team: o.team ?? i, ctrl: o.ctrl, lvl: o.lvl || 0, label: o.label || c.name,
      giant: o.giant || 1, w: c.w * (o.giant && o.armor !== 0 && sim.mod !== 'geants' ? 1.45 : 1), h: c.h * (o.giant || 1), r: c.r * (o.giant || 1),
      stocks: sim.stocks, dmg: 0, meter: 0, x: 0, y: 0, vx: 0, vy: 0, kx: 0, ky: 0, face: 1, px: 0, py: 0,
      st: 'idle', sf: 0, ground: null, jumps: c.jumps, figeT: 0, soinT: 0, airdodge: 1, sideOk: 1, shield: 50, lag: 0, inv: 0, stun: 0,
      buf: {}, inp: { ...NEUTRAL }, prev: { ...NEUTRAL }, flick: 99, flickY: 99, dropT: 0, move: null, mf: 0, hitMap: {}, charge: 0,
      ledge: null, ledgeCd: 0, ledgeN: 0, fast: false, drop: 0, last: null, lastT: 0, dead: false, out: false, held: null, by: null, armorHit: 0,
      kos: 0, falls: 0, hype: 0, tech: 0, dealt: 0, combo: 0, comboT: 0, bomb: 0, launched: 0, best: 0,
    });
  }
}

const SOL = new Set(['idle', 'run', 'crouch', 'shield', 'land', 'taunt', 'down', 'roll', 'spot']);
export class Sim {
  constructor(o) {
    this.stage = STAGES.find(s => s.id === o.stage);
    this.stocks = o.stocks || 3;
    this.time = o.time ? o.time * 60 : 0;
    this.subite = !!o.subite && !o.goal && !o.survive && !o.mini && !o.hold && !o.fighters.some(f => f.ctrl === 'boss'); this.items = !!o.items || o.mod === 'festival'; this.training = !!o.training;
    this.t = 0; this.ev = []; this.proj = []; this.pick = []; this.nid = 1; this.freeze = 0; this.over = null;
    this.rand = o.rand || Math.random; if (o.graine) { this.gr = o.graine; this.rand = () => (this.gr = this.gr * 48271 % 2147483647) / 2147483647; } /* tirage commun aux deux joueurs en ligne */ this.mod = o.mod || 'normal'; this.gm = this.mod === 'lune' ? .55 : 1; this.survive = o.survive || null; this.wave = 0;
    if (this.mod === 'geants') o.fighters.forEach(f => f.giant = f.giant || 1.45);
    this.plats = this.stage.plats.map(p => { const [x, y] = p.at(0); return { x, y, w: p.w, vx: 0, vy: 0, at: p.at }; });
    this.main = { x1: this.stage.x1, x2: this.stage.x2, y: 0, main: 1, vx: 0, vy: 0 };
    this.f = o.fighters.map((f, i) => new Fighter(i, f, this));
    const n = this.f.length;
    if (this.survive) for (const f of this.f) if (f.team === 1) f.dmg = 75;
    this.f.forEach((f, i) => {
      f.x = f.px = n === 1 ? 0 : -5 + 10 * i / (n - 1); f.y = f.py = 0; f.face = f.x > 0 ? -1 : 1; f.ground = this.main;
      f.spawnX = f.x;
    });
    this.itemT = 420;
    // modes particuliers : boss, cibles, averse, rondin, objectifs de l'Aventure
    this.goal = o.goal || null; this.hold = o.hold || 0; this.mini = o.mini || null; this.warns = []; this.targets = [];
    this.env = { i: -1, team: 99, x: 0, y: 0, h: 1.8, r: .5, giant: 1, dealt: 0, combo: 0, comboT: 0, best: 0, meter: 0, kos: 0, ctrl: 'env', ch: this.f[0].ch, env: 1 };
    this.f.forEach((f, i) => { const q = o.fighters[i]; if (q.stocks) f.stocks = q.stocks; if (f.id === 'vouivre') { f.boss = 1; f.st = 'boss'; f.ground = null; f.hp = f.max = 260 + 34 * (f.lvl ?? 4); f.x = f.px = 10.5; f.y = f.py = -10; f.side = 1; f.act = 'arrive'; f.at = 0; f.stocks = 1; f.face = -1; } if (f.id === 'rondin') { f.log = 1; f.x = f.px = 0; f.st = 'log'; f.stocks = 1; } });
    if (this.mini === 'rondin') { this.f[0].x = this.f[0].px = -3; this.f[0].face = 1; this.left = 600; }
    if (this.mini === 'cibles') this.makeTargets(o.seed ?? STAGES.indexOf(this.stage) + 8);
    this.eau = 0; if (o.evts && !this.mini && EV[this.stage.id] && !this.f.some(f => f.boss)) { this.evT = 1000; this.lieu = { ...this.env, touch: {}, ch: { ...this.env.ch, looks: null, trace: null } }; }
    if (this.mini === 'averse') { this.f[0].x = this.f[0].px = 0; this.nx = 90; this.healT = 900; }
  }
  // le lieu lui-même, quand il s'en mêle
  get evOn() { return this.evT !== undefined; }
  emit(t, o) { this.ev.push({ t, ...o }); }
  set(f, st) { f.st = st; f.sf = 0; }

  step(inputs) {
    if (this.over) this.over.t++;
    if (this.freeze > 0) { this.freeze--; this.f.forEach((f, i) => this.readInput(f, inputs[i] || NEUTRAL)); return; }
    this.t++;
    for (const p of this.plats) {
      const [x, y] = p.at(this.t); p.vx = x - p.x; p.vy = y - p.y; p.x = x; p.y = y;
    }
    if (this.evOn) evenement(this);
    this.f.forEach((f, i) => { f.px = f.x; f.py = f.y; this.readInput(f, this.over ? NEUTRAL : inputs[i] || NEUTRAL); });
    for (const f of this.f) f.boss ? this.stepBoss(f) : f.log ? this.stepLog(f) : this.stepF(f);
    this.stepMini();
    this.pushApart();
    this.resolve();
    this.stepProj();
    this.stepItems();
    for (const f of this.f) if (!f.boss && !f.log) this.blast(f);
    if (this.fini && !this.over) { this.fini = 0; this.finish(false); } // après tout le monde : deux éjections le même instant font égalité
    if (this.time && !this.over && !this.training) { this.time--; if (this.time <= 0) { if (this.hold) this.win(this.f[0]); else this.finish(true); } }
    if (this.goal && !this.over && this.f[0].kos >= this.goal) this.win(this.f[0]);
  }

  readInput(f, n) {
    const p = f.prev = f.inp; f.inp = n;
    const dir = { x: n.ax ?? n.x, y: n.ay ?? n.y };
    f.flick = Math.abs(n.x) > .75 && Math.abs(p.x) <= .75 ? 0 : f.flick + 1;
    f.flickY = Math.abs(n.y) > .75 && Math.abs(p.y) <= .75 ? 0 : f.flickY + 1;
    for (const k of ['a', 's', 'j', 'g', 'u', 'd', 't']) {
      if (n[k] && !p[k]) f.buf[k] = { t: 8, ...dir, sm: n.sm || (k === 'a' && (f.flick < 5 && Math.abs(n.x) > .75 || f.flickY < 5 && Math.abs(n.y) > .75)) };
      else if (f.buf[k] && !(f.lag > 0 || this.freeze > 0) && --f.buf[k].t <= 0) f.buf[k] = null; // une touche pressée pendant l'arrêt sur impact n'est pas perdue
    }
  }
  take(f, k) { const b = f.buf[k]; f.buf[k] = null; return b; }

  startMove(f, id, dir) {
    const m = f.ch.moves[id]; if (!m) return;
    f.move = m; f.mf = 0; f.hitMap = {}; f.charge = 0; f.charging = false; f.moveDir = dir || { x: 0, y: 0 }; f.landed = false; f.plungeOn = 0;
    this.set(f, 'attack');
    if (m.airOnce && !f.ground) f.sideOk = 0;
    this.emit('move', { f, id });
  }

  // aide au doigt : bouton touché sans direction, le coup part vers l'adversaire proche. Une direction donnée est toujours respectée
  viser(f, b, coup, d = 3) {
    if (!f.vise || f.bomb || b.sm || Math.abs(b.x) > .3 || Math.abs(b.y) > .45) return b;
    let v = null; for (const q of this.foes(f)) { const k = Math.hypot(q.x - f.x, q.y - f.y); if (k < d) { d = k; v = q; } } if (!v) return b;
    const dx = v.x - f.x, dy = v.y - f.y; if (Math.abs(dx) > .35) f.face = sgn(dx);
    return coup && dy > 1.1 && Math.abs(dx) < 1.3 ? { ...b, x: 0, y: 1 } : b;
  }
  attackGround(f, b) {
    const ax = Math.abs(b.x), ay = Math.abs(b.y);
    if (f.bomb) return this.throwBomb(f, b);
    if (b.sm && Math.max(ax, ay) > .4) {
      if (ay > ax) return this.startMove(f, b.y > 0 ? 'usmash' : 'dsmash');
      f.face = sgn(b.x); return this.startMove(f, 'fsmash');
    }
    if (f.st === 'run' && f.runT > 7 && ax > .6 && sgn(b.x) === f.face && ay < .6) return this.startMove(f, 'dash');
    if (b.y > .5 && ay >= ax * .8) return this.startMove(f, 'utilt');
    if (b.y < -.45 && ay >= ax * .8) return this.startMove(f, 'dtilt');
    if (ax > .3) { f.face = sgn(b.x); return this.startMove(f, 'ftilt'); }
    this.startMove(f, f.chain && this.t < f.chainT ? f.chain : 'jab1');
  }
  attackAir(f, b) {
    const ax = Math.abs(b.x), ay = Math.abs(b.y);
    if (f.bomb) return this.throwBomb(f, b);
    if (ay > .45 && ay >= ax * .8) return this.startMove(f, b.y > 0 ? 'uair' : 'dair');
    if (ax > .3) return this.startMove(f, sgn(b.x) === f.face ? 'fair' : 'bair');
    this.startMove(f, 'nair');
  }
  special(f, b) {
    const ax = Math.abs(b.x), ay = Math.abs(b.y);
    if (b.y > .5 && ay >= ax * .7) { if (ax > .25) f.face = sgn(b.x); return this.startMove(f, 'uspc', b); }
    if (b.y < -.5 && ay >= ax * .8) return this.startMove(f, 'dspc', b);
    if (ax > .35) {
      f.face = sgn(b.x);
      return this.startMove(f, !f.ground && !f.sideOk ? 'nspc' : 'sspc', b);
    }
    this.startMove(f, 'nspc', b);
  }
  throwBomb(f, b) {
    f.bomb = 0;
    if (Math.abs(b.x) > .3) f.face = sgn(b.x);
    this.spawn(f, 'bomb', b.y > .5 ? { vx: f.face * .06, vy: .3 } : {});
    this.set(f, 'throwing'); f.wait = 16;
  }
  jump(f) {
    this.set(f, 'air'); f.fast = false;
    f.vy = f.ch.jump * (f.giant > 1 ? 1.08 : 1); f.ground = null; f.jumpHeld = 1; f.vx = clamp(f.vx, -f.ch.air * 1.25, f.ch.air * 1.25);
    this.emit('jump', { f });
  }
  airJump(f) {
    f.jumps--; f.vy = f.ch.dj; f.fast = false; f.jumpHeld = 0; f.kx = f.ky = 0;
    if (Math.abs(f.inp.x) > .3) f.vx = sgn(f.inp.x) * f.ch.air;
    this.set(f, 'air'); this.emit('djump', { f });
  }
  tryUlt(f) {
    if (f.meter < 100 || !f.buf.u) return false;
    this.viser(f, this.take(f, 'u'), 0, 9); f.meter = 0; this.startMove(f, 'ult');
    f.vx *= .2; f.vy = 0; this.freeze = 48;
    this.emit('ult', { f }); return true;
  }

  stepF(f) {
    if (f.out) return;
    if (f.ledgeCd > 0) f.ledgeCd--;
    if (f.inv > 0) f.inv--; if (f.tech > 0) f.tech--; if (f.techCd > 0) f.techCd--;
    if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
    if (f.lastT > 0 && --f.lastT === 0) f.last = null;
    if (f.dead) { if (--f.wait <= 0) { const foe = this.survive && f.team === 1; if (foe) this.reinforce(f); this.respawn(f); if (foe) f.dmg = Math.max(0, 75 - this.wave * 3); } return; }
    if (f.haste > 0) f.haste--; if (f.figeT > 0) f.figeT--; if (f.soinT > 0) f.soinT--;
    if (f.lag > 0) {
      f.lag--;
      if (f.lag === 0 && f.pend) this.launch(f);
      return;
    }
    f.sf++;
    if (f.st !== 'shield' && f.shield < 50) f.shield = Math.min(50, f.shield + .075);
    const fn = this['st_' + f.st]; fn.call(this, f, f.inp);
    if (f.st !== 'ledge' && f.st !== 'grabbed' && f.st !== 'spawn') this.physics(f);
    if (!f.ground && SOL.has(f.st)) this.set(f, 'air'); // aucun état au sol ne survit sans sol
  }

  // ————— États —————
  groundActs(f, i) {
    if (this.tryUlt(f)) return true;
    let b;
    if (b = this.take(f, 'j')) { this.set(f, 'squat'); return true; }
    if (f.buf.g || (f.buf.a && i.d)) { b = this.viser(f, this.take(f, 'g') || this.take(f, 'a')); if (Math.abs(b.x) > .5) f.face = sgn(b.x); this.startMove(f, 'grab'); return true; }
    if (b = this.take(f, 's')) { this.special(f, this.viser(f, b, 0, 9)); return true; }
    if (b = this.take(f, 'a')) { this.attackGround(f, this.viser(f, b, 1)); return true; }
    if (f.buf.t && f.ground) { this.take(f, 't'); this.set(f, 'taunt'); this.emit('taunt', { f }); return true; }
    if (i.d) { this.set(f, 'shield'); this.emit('shield', { f }); return true; }
    return false;
  }
  airActs(f, i) {
    if (this.tryUlt(f)) return true;
    let b;
    if (f.buf.j && f.jumps > 0) { this.take(f, 'j'); this.airJump(f); return true; }
    if (b = this.take(f, 's')) { this.special(f, this.viser(f, b, 0, 9)); return true; }
    if (b = this.take(f, 'a') || this.take(f, 'g')) { this.attackAir(f, this.viser(f, b, 1)); return true; }
    if (f.airdodge && this.take(f, 'd')) {
      f.airdodge = 0; this.set(f, 'airdodge');
      const m = Math.hypot(i.x, i.y);
      if (m > .4) { f.vx = i.x / m * .2; f.vy = i.y / m * .2; f.kx = f.ky = 0; f.dirDodge = 1; } else f.dirDodge = 0;
      this.emit('dodge', { f }); return true;
    }
    return false;
  }
  st_idle(f, i) {
    if (this.groundActs(f, i)) return;
    if (i.y < -.55 && Math.abs(i.x) < .6) return this.set(f, 'crouch');
    if (Math.abs(i.x) > .2) { f.face = sgn(i.x); f.runT = 0; this.set(f, 'run'); if (Math.abs(i.x) > .8) this.emit('dash', { f }); return this.st_run(f, i); }
  }
  st_run(f, i) {
    if (this.groundActs(f, i)) return;
    if (Math.abs(i.x) < .2) return this.set(f, i.y < -.55 ? 'crouch' : 'idle');
    if (i.y < -.8) return this.set(f, 'crouch');
    const d = sgn(i.x);
    if (d !== f.face) { f.face = d; f.runT = 0; if (Math.abs(i.x) > .8) this.emit('dash', { f }); }
    f.runT = (Math.abs(i.x) > .65 ? f.runT + 1 : 0);
    const tgt = i.x * f.ch.run * (Math.abs(i.x) > .65 ? 1 : .7) * (f.haste > 0 ? 1.35 : 1);
    f.vx += clamp(tgt - f.vx, -.03, .03);
  }
  st_crouch(f, i) {
    if (this.groundActs(f, i)) return;
    if (i.y > -.45) return this.set(f, 'idle');
    if (f.sf > 7 && f.ground && !f.ground.main) { f.drop = 12; f.ground = null; f.vy = -.05; this.set(f, 'air'); }
  }
  st_squat(f, i) {
    if (f.buf.a && f.buf.a.sm && f.buf.a.y > .5) return this.attackGround(f, this.take(f, 'a'));
    if (f.buf.s && f.buf.s.y > .5) return this.special(f, this.take(f, 's'));
    if (f.sf >= 4) { this.jump(f); f.vx = clamp(f.vx + i.x * .05, -f.ch.air * 1.25, f.ch.air * 1.25); }
  }
  drift(f, i, mul = 1) {
    const max = f.ch.air * mul * (f.haste > 0 ? 1.2 : 1);
    if (Math.abs(i.x) > .2) {
      const t = i.x * max;
      if (Math.abs(f.vx) < Math.abs(t) || sgn(t) !== sgn(f.vx)) f.vx += clamp(t - f.vx, -f.ch.acc, f.ch.acc);
    } else f.vx -= clamp(f.vx, -.002, .002);
    if (f.vy < 0 && i.y < -.7 && f.flickY < 4 && !f.fast) { f.fast = true; this.emit('fast', { f }); }
  }
  st_air(f, i) {
    if (f.jumpHeld && !i.j && f.sf < 12 && f.vy > .1) { f.vy *= .62; f.jumpHeld = 0; }
    if (this.airActs(f, i)) return;
    this.drift(f, i);
  }
  st_land(f, i) { if (f.sf >= f.wait) { this.set(f, 'idle'); this.st_idle(f, i); } }
  st_taunt(f) { f.vx *= .8; if (f.sf === 44) this.emit('taunted', { f }); if (f.sf >= 52) this.set(f, 'idle'); }
  st_throwing(f) { if (f.sf >= f.wait) this.set(f, f.ground ? 'idle' : 'air'); }
  st_helpless(f, i) { this.drift(f, i, .8); }
  st_shield(f, i) {
    if (f.stun > 0) { f.stun--; return; }
    f.shield -= .13;
    if (f.shield <= 0) return this.breakShield(f);
    if (f.buf.j) { this.take(f, 'j'); return this.set(f, 'squat'); }
    if (f.buf.a || f.buf.g) { const b = this.take(f, 'g') || this.take(f, 'a'); if (Math.abs(b.x) > .5) f.face = sgn(b.x); return this.startMove(f, 'grab'); }
    if (Math.abs(i.x) > .75 && f.flick < 6) { f.rollDir = sgn(i.x); this.set(f, 'roll'); return this.emit('dodge', { f }); }
    if (i.y < -.75 && f.flickY < 6) { this.set(f, 'spot'); return this.emit('dodge', { f }); }
    if (!i.d && f.sf > 6) { this.set(f, 'land'); f.wait = 6; }
  }
  breakShield(f) { f.shield = 30; this.set(f, 'dizzy'); f.wait = 190; f.vy = .16; f.ground = null; this.emit('break', { f }); }
  st_dizzy(f) { if (f.sf >= f.wait && f.ground) this.set(f, 'idle'); }
  st_roll(f) {
    f.vx = f.sf < 20 ? f.rollDir * .165 : f.vx * .7;
    if (f.sf >= 28) { f.face = -f.rollDir; this.set(f, 'idle'); }
  }
  st_spot(f) { f.vx *= .8; if (f.sf >= 24) this.set(f, 'idle'); }
  st_airdodge(f, i) {
    if (f.dirDodge && f.sf < 14) { f.vx *= .95; f.vy *= .92; }
    else this.drift(f, i, .7);
    if (f.sf >= 40) this.set(f, 'air');
  }
  st_hitstun(f, i) {
    if (this.take(f, 'd') && !f.techCd) { f.tech = 14; f.techCd = 40; }
    if (--f.stun <= 0) { this.set(f, f.ground ? 'idle' : 'air'); f.launched = 0; f.vx += f.kx; f.kx = 0; f.vy += Math.min(f.ky, .12); f.ky = 0; f.vx = clamp(f.vx, -.16, .16); return; }
    if (Math.abs(i.x) > .3) f.vx += clamp(i.x * .045 - f.vx, -.002, .002);
  }
  st_down(f, i) {
    f.vx *= .85;
    if (f.sf > 16 && (Math.abs(i.x) > .5 || f.buf.j || f.buf.a || f.buf.d || f.sf > 46)) {
      this.take(f, 'a'); this.take(f, 'd'); this.take(f, 'j');
      if (Math.abs(i.x) > .5) { f.rollDir = sgn(i.x); return this.set(f, 'roll'); }
      this.set(f, 'land'); f.wait = 12; f.inv = Math.max(f.inv, 14);
    }
  }
  st_ledge(f, i) {
    const L = f.ledge; f.vx = f.vy = f.kx = f.ky = 0;
    f.x = L.x + L.s * (f.r * .75); f.y = L.y - f.h * .82; f.face = -L.s;
    if (f.sf < 12) return;
    const off = () => { f.ledge = null; f.ledgeCd = 32; };
    const up = () => { off(); f.x = L.x - L.s * .7; f.y = L.y; f.ground = this.main; f.vx = 0; };
    if (this.take(f, 'j')) { off(); f.x = L.x + L.s * .3; f.vy = f.ch.jump * .98; f.vx = -L.s * .05; f.inv = Math.max(f.inv, 8); this.set(f, 'air'); f.jumpHeld = 0; return this.emit('jump', { f }); }
    if (f.buf.a || f.buf.s) { this.take(f, 'a'); this.take(f, 's'); up(); return this.startMove(f, 'ledge'); }
    if (this.take(f, 'd')) { up(); f.rollDir = -L.s; return this.set(f, 'roll'); }
    if (i.y > .5 || i.x * -L.s > .6) { up(); f.inv = Math.max(f.inv, 18); this.set(f, 'land'); f.wait = 20; return; }
    if (i.y < -.6 || i.x * L.s > .7 || f.sf > 260) { off(); this.set(f, 'air'); f.vy = -.04; }
  }
  st_holding(f, i) {
    const v = f.held;
    if (!v || v.by !== f) { f.held = null; return this.set(f, 'idle'); }
    f.vx *= .7;
    const thr = id => { this.set(f, 'attack'); this.startMove(f, id); };
    if (f.sf > 6) {
      if (this.take(f, 'a')) { v.dmg += 1.3; f.dealt += 1.3; this.gain(f, 1); this.emit('pummel', { f, v }); }
      if (f.sf > 10 && Math.hypot(i.x, i.y) > .6 || f.sf > 58 + v.dmg * .4) {
        if (Math.abs(i.y) > Math.abs(i.x)) return thr(i.y > 0 ? 'throwU' : 'throwD');
        return thr(i.x * f.face < -.3 ? 'throwB' : 'throwF');
      }
    }
  }
  st_grabbed(f) {
    const g = f.by;
    if (!g || g.dead || g.out || (g.held !== f)) { f.by = null; f.ground = null; return this.set(f, 'air'); }
    f.x += (g.x + g.face * (g.r + f.r + .15) - f.x) * .5; f.y += (g.y + .1 - f.y) * .5; f.vx = f.vy = 0; f.face = -g.face;
  }
  st_spawn(f, i) {
    f.vx = f.vy = 0; f.y += (8.2 - f.y) * .08; f.inv = 2;
    if (f.sf > 40 && (Math.abs(i.x) > .4 || i.y < -.4 || i.a || i.s || i.j || i.d || f.sf > 200)) { this.set(f, 'air'); f.inv = 110; f.ground = null; }
  }
  st_attack(f, i) {
    const m = f.move; let mf = ++f.mf;
    if (m.ch && mf === m.ch && i.a && f.charge < 60) { f.mf--; f.charge++; f.vx *= .8; f.charging = true; if (f.charge % 12 === 1) this.emit('charge', { f }); return; }
    f.charging = false;
    if (!f.ground) { if (!m.mv && !m.noGrav && !m.plunge) this.drift(f, i); } else if (!m.mv) f.vx *= .84;
    f.antiG = !!(m.noGrav && mf >= m.noGrav[0] && mf <= m.noGrav[1]);
    if (f.antiG) { f.vy *= .7; f.vx *= .85; }
    if (m.mv) for (const v of m.mv) if (mf >= v.s && mf <= v.e) {
      if (v.vx !== undefined) f.vx = v.vx * f.face * (f.giant > 1 ? .8 : 1);
      if (v.vy !== undefined && (!f.ground || v.vy > .02)) { f.vy = v.vy; if (v.vy > .02) f.ground = null; f.antiG = true; }
      if (v.ax !== undefined) f.vx += clamp(i.x * v.ax - f.vx, -.012, .012);
      if (mf === v.e && v.vy) f.vy *= .55;
      if (mf === v.e && v.vx) f.vx *= .4;
    }
    if (m.plunge && !f.ground) {
      if (mf < m.plunge.s) { f.vy *= .8; f.vx *= .85; f.antiG = true; }
      else { f.vy = m.plunge.vy; f.vx = i.x * .04; f.antiG = true; f.plungeOn = 1; f.mf = Math.min(f.mf, m.hits[0].s - 1); }
    }
    if (m.tp && mf === m.tp.f) {
      let { x, y } = i; const n = Math.hypot(x, y); if (n < .3) { x = 0; y = 1; } else { x /= n; y /= n; }
      this.emit('tp', { f, x: f.x, y: f.y });
      f.x += x * m.tp.d; f.y += y * m.tp.d; f.px = f.x; f.py = f.y; f.ground = null; f.vx = x * .06; f.vy = Math.max(0, y * .08); if (Math.abs(x) > .2) f.face = sgn(x);
      const S = this.main; if (f.y < 0 && f.y > -this.stage.thick - f.h && f.x > S.x1 && f.x < S.x2) f.y = .01;
      this.emit('tp', { f, x: f.x, y: f.y });
    }
    if (m.proj && mf === m.proj.f) this.shoot(f, m.proj.type);
    if (m.rain && mf >= m.rain.s && mf <= m.rain.e && (mf - m.rain.s) % Math.max(1, Math.round((m.rain.e - m.rain.s) / m.rain.n)) === 0) {
      const n = Math.round((mf - m.rain.s) / ((m.rain.e - m.rain.s) / m.rain.n));
      if (m.rain.type === 'meteor') {
        const foes = this.foes(f), t = foes[n % Math.max(1, foes.length)];
        const tx = n % 2 && t ? t.x : -8 + this.rand() * 16;
        this.spawn(f, 'meteor', { x: tx - f.face * 2.4, y: 11 });
      } else this.spawn(f, 'hail', { x: f.x + (n - 2.5) * .5 * f.face, vx: f.face * (n - 2.5) * .02 });
    }
    if (m.herd && m.herd.includes(mf)) { const k = m.herd.indexOf(mf); this.spawn(f, 'boar', { x: f.x - f.face * (9 + k * .3), y: [.75, 3.3, .75, 1.2, 5, .75][k], vx: f.face * .34, face: f.face, ...fort('boar', k, 3) }); }
    if (m.manege && m.manege.includes(mf)) { const k = m.manege.indexOf(mf), s = k % 2 ? -1 : 1; this.spawn(f, 'cheval', { x: f.x - s * f.face * 11, y: [.8, .8, 3.2, 3.2, .8, 1.6, 5, .8][k], vx: s * f.face * .33, face: s * f.face, ...fort('cheval', k, 6) }); }
    if (m.flock && m.flock.includes(mf)) { const k = m.flock.indexOf(mf), a = (k + .5) / 6 * Math.PI; this.spawn(f, 'spectre', { x: f.x + Math.cos(a) * 1.4, y: f.y + 1 + Math.sin(a) * 1.4, vx: Math.cos(a) * .17, vy: Math.sin(a) * .17, face: Math.cos(a) < 0 ? -1 : 1 }); }
    if (m.pillars && m.pillars.includes(mf)) { const k = m.pillars.indexOf(mf); for (const s of [-1, 1]) this.spawn(f, 'colonne', { x: f.x + s * (1.2 + k * 2), y: f.y + 1.1, set: 1, face: s }); this.emit('fx', { f, k: 'brasier', d: 1.2 + k * 2 }); }
    if (m.smite && m.smite.includes(mf)) for (const v of this.foes(f)) this.zapAt(f, v, m.smite.indexOf(mf) === 2, m.water, m.fil, m.chute);
    if (m.fx && (mf === m.fx.f || m.fx.rep && mf > m.fx.f && mf <= (m.fx.e || 30) && (mf - m.fx.f) % m.fx.rep === 0)) this.emit('fx', { f, k: m.fx.t, o: m.fx.o, n: m.fx.n });
    if (m.soin && mf === m.soin.f && f.soinT <= 0) { f.soinT = 480; this.soigne(f, m.soin.n); }
    if (m.chute && m.smite.includes(mf + 12)) for (const v of this.foes(f)) this.emit('chute', { f, v, k: m.chute, last: m.smite.indexOf(mf + 12) === 2 });
    if (m.beam && mf === 24) this.emit('beam', { f });
    for (const h of m.hits || []) if (mf === h.s) this.emit('swing', { f, h, m });
    if (m.thr && mf === m.thr.f && f.held) {
      const v = f.held; f.held = null; v.by = null; v.ground = null; v.x = f.x + f.face * .7; v.y = f.y + .3;
      this.emit('throw', { f, v });
      this.hurt(v, f, { d: m.thr.d, a: m.thr.a, b: m.thr.b, k: m.thr.k }, f.face, v.x, v.y + v.h * .5);
    }
    // un glissé tardif transforme le coup neutre déjà lancé en coup orienté
    if (f.buf.a && f.buf.a.sm && mf <= 16 && f.ground && /^(jab|ftilt|utilt|dtilt)/.test(m.id)) return this.attackGround(f, this.take(f, 'a'));
    if (f.buf.a && f.buf.a.sm && mf <= 8 && !f.ground && m.id === 'nair') return this.attackAir(f, this.take(f, 'a'));
    if (f.buf.s && m.id === 'nspc' && mf <= 9 && Math.hypot(f.buf.s.x, f.buf.s.y) > .5) return this.special(f, this.take(f, 's'));
    if (m.next && mf >= 7 && f.buf.a && !(f.buf.a.sm)) { this.take(f, 'a'); return this.startMove(f, m.next); }
    if (f.mf >= m.dur) this.endMove(f);
  }
  endMove(f) {
    const m = f.move; f.move = null; f.antiG = false; f.charge = 0; f.chain = m.next; f.chainT = this.t + 16;
    if (f.ground) this.set(f, 'idle'); else this.set(f, m.helpless ? 'helpless' : 'air');
  }

  // ————— Physique —————
  physics(f) {
    const c = f.ch, g = f.ground;
    if (g) {
      f.x += g.vx; f.y = this.topOf(g);
      if (f.st !== 'run' && f.st !== 'roll' && !(f.st === 'attack' && f.move && f.move.mv)) f.vx -= clamp(f.vx, -FRICTION, FRICTION);
      f.vy = 0;
    } else if (!f.antiG || f.st !== 'attack') {
      const max = f.fast && f.st !== 'hitstun' ? c.fall * 1.55 : c.fall;
      if (f.fast && f.vy > -max) f.vy = -max; else f.vy = Math.max(-max, f.vy - c.grav * (f.st === 'hitstun' ? 1 : this.gm));
    }
    if (f.kx || f.ky) {
      const v = Math.hypot(f.kx, f.ky), n = Math.max(0, v - KB_DECAY) / v; f.kx *= n; f.ky *= n;
      if (g) f.kx *= .9;
    }
    const oy = f.y, ox = f.x;
    f.x += f.vx + f.kx; f.y += f.vy + f.ky;
    this.collide(f, ox, oy);
  }
  topOf(g) { return g.main ? 0 : g.y; }
  collide(f, ox, oy) {
    const S = this.main, th = this.stage.thick, vy = f.vy + f.ky;
    if (f.drop > 0) f.drop--;
    // aide au doigt : une attaque n'emporte pas son auteur dans le vide, et une course s'arrête un instant au bord
    if (f.aide && ox >= S.x1 && ox <= S.x2 && (f.x < S.x1 || f.x > S.x2)) {
      if (f.st === 'attack' && f.move.airOnce) { f.x = clamp(f.x, S.x1 + .05, S.x2 - .05); f.vx = 0; }
      else if (f.st === 'run' && f.ground?.main) { f.bordT = this.t - (f.bordV ?? -99) > 30 ? 0 : f.bordT + 1; f.bordV = this.t; if (f.bordT < 16) { f.x = clamp(f.x, S.x1, S.x2); f.vx = 0; } }
    }
    if (f.ground) {
      const g = f.ground, l = g.main ? g.x1 : g.x - g.w / 2, r = g.main ? g.x2 : g.x + g.w / 2;
      if (f.x < l || f.x > r) {
        // pas de chute involontaire pendant une attaque, un bouclier ou une roulade
        if (f.st === 'roll' || f.st === 'shield' || f.st === 'spot' || f.st === 'holding' || f.st === 'land' || (f.st === 'attack' && !f.move.airOnce) || f.st === 'idle' || f.st === 'crouch') { f.x = clamp(f.x, l, r); f.vx = 0; }
        else { f.ground = null; if (f.st === 'run' || f.st === 'squat') this.set(f, 'air'); }
      } else f.y = this.topOf(g);
      if (f.ground) return;
    }
    // sols
    if (vy <= 0.0001 || f.st === 'attack') {
      if (vy <= .0001 && oy >= -.02 && f.y <= 0 && f.x > S.x1 && f.x < S.x2) return this.land(f, S);
      if (vy <= .0001 && !f.drop && !(f.inp.y < -.6 && f.st === 'air' && f.fast)) for (const p of this.plats)
        if (oy >= p.y - p.vy - .03 && f.y <= p.y && Math.abs(f.x - p.x) <= p.w / 2) return this.land(f, p);
    }
    // flancs et dessous de l'île
    const R = f.r * .7;
    if (f.y < -.02 && f.y + f.h > -th && f.x > S.x1 - R && f.x < S.x2 + R) {
      if (oy + f.h <= -th + .05 && vy > 0) { f.y = -th - f.h; f.vy = Math.min(0, f.vy); f.ky = -Math.abs(f.ky) * .6; }
      else {
        const s = f.x < (S.x1 + S.x2) / 2 ? -1 : 1; f.x = s < 0 ? S.x1 - R : S.x2 + R;
        if (f.st === 'hitstun' && Math.abs(f.kx) > .15) { f.kx *= -.7; this.emit('wall', { f }); } else { f.kx = 0; f.vx = 0; }
      }
    }
    // corniches
    if (f.ledgeCd <= 0 && f.ledgeN < 5 && f.vy + f.ky < .06 && f.inp.y > -.5 && (f.st === 'air' || f.st === 'helpless' || (f.st === 'attack' && f.move.helpless && f.mf > 10))) {
      for (const s of [-1, 1]) {
        const lx = s < 0 ? S.x1 : S.x2, d = (f.x - lx) * s;
        if (d > -.1 && d < 1.15 && f.y + f.h * .3 < 0 && f.y + f.h + .75 > 0) {
          for (const o of this.f) if (o !== f && o.st === 'ledge' && o.ledge && o.ledge.s === s) { o.ledge = null; o.ledgeCd = 40; o.vx = s * .08; o.vy = .1; this.set(o, 'air'); }
          f.ledge = { x: lx, y: 0, s }; f.ground = null; f.move = null; f.antiG = false; f.fast = false;
          f.inv = f.ledgeN === 0 ? 48 : 8; f.ledgeN++; f.jumps = f.ch.jumps; f.airdodge = 1; f.sideOk = 1;
          this.set(f, 'ledge'); this.emit('ledge', { f }); return;
        }
      }
    }
  }
  land(f, g) {
    const v = f.vy + f.ky, was = f.st;
    f.ground = g; f.y = this.topOf(g); f.vy = 0; f.fast = false; f.jumps = f.ch.jumps; f.airdodge = 1; f.sideOk = 1; f.ledgeN = 0; f.jumpHeld = 0;
    this.emit('land', { f, v });
    if (was === 'hitstun') {
      if (f.launched && !f.tech && Math.hypot(f.kx, f.ky) > .12 && f.ky < -.09) { f.ground = null; f.ky = -f.ky * .7; f.vy = 0; f.y += .02; this.emit('wall', { f }); return; }
      f.ky = 0;
      if (f.launched && f.tech > 0) { // réception maîtrisée
        f.launched = 0; f.stun = 0; f.kx = 0; f.inv = Math.max(f.inv, 18); this.emit('tech', { f });
        if (Math.abs(f.inp.x) > .5) { f.rollDir = sgn(f.inp.x); this.set(f, 'roll'); } else { this.set(f, 'land'); f.wait = 8; } return;
      }
      if (f.launched) { f.kx *= .4; this.set(f, 'down'); f.launched = 0; f.stun = 0; }
      return;
    }
    f.ky = 0;
    if (was === 'attack') {
      const m = f.move;
      if (m.plunge) { if (f.plungeOn) { f.mf = m.hits[0].s - 1; } return; }
      if (m.lag) { f.move = null; const act = f.mf > 3 && f.mf < (m.hits[m.hits.length - 1].e + 6); this.set(f, 'land'); f.wait = act ? m.lag : 4; return; }
      if (m.helpless && f.mf > m.hits[0].s + 8) { f.move = null; f.antiG = false; this.set(f, 'land'); f.wait = 16; }
      return;
    }
    if (was === 'dizzy' || was === 'throwing') return;
    this.set(f, 'land'); f.wait = was === 'helpless' ? 18 : was === 'airdodge' ? 12 : v < -.17 ? 5 : 3;
  }
  pushApart() {
    const F = this.f;
    for (let a = 0; a < F.length; a++) for (let b = a + 1; b < F.length; b++) {
      const p = F[a], q = F[b];
      if (p.dead || q.dead || p.out || q.out || !p.ground || !q.ground || p.lag || q.lag || p.by || q.by || p.st === 'roll' || q.st === 'roll' || p.st === 'attack' && p.move.mv || q.st === 'attack' && q.move.mv) continue;
      const d = q.x - p.x, m = (p.r + q.r) * .8;
      if (Math.abs(p.y - q.y) < .5 && Math.abs(d) < m) { const s = (m - Math.abs(d)) * .12 * (d < 0 ? -1 : 1); if (this.onG(p, -s)) p.x -= s; if (this.onG(q, s)) q.x += s; }
    }
  }
  onG(f, dx) { const g = f.ground, x = f.x + dx; return g.main ? x > g.x1 && x < g.x2 : Math.abs(x - g.x) < g.w / 2; }

  // ————— Coups —————
  foes(f) { return this.f.filter(v => v !== f && !v.gone && v.team !== f.team && !v.dead && !v.out); }
  overlap(v, x1, x2, y, r) {
    // capsule horizontale contre capsule verticale
    const low = v.st === 'crouch' || v.st === 'down' || (v.st === 'attack' && v.move.low && v.mf >= v.move.low[0] && v.mf <= v.move.low[1]), vr = v.r, h = v.h * (low ? .6 : 1);
    const cx = clamp(v.x, Math.min(x1, x2), Math.max(x1, x2)), cy = clamp(y, v.y + Math.min(vr, h / 2), v.y + Math.max(h - vr, h / 2));
    return Math.hypot(v.x - cx, y - cy) <= r + vr;
  }
  isInv(v) {
    if (v.inv > 0) return true;
    if (v.st === 'roll') return v.sf >= 3 && v.sf <= 18;
    if (v.st === 'spot') return v.sf >= 2 && v.sf <= 18;
    if (v.st === 'airdodge') return v.sf >= 2 && v.sf <= 27;
    if (v.st === 'attack' && v.move.inv) return v.mf >= v.move.inv[0] && v.mf <= v.move.inv[1];
    return false;
  }
  resolve() {
    for (const f of this.f) {
      if (f.st !== 'attack' || f.lag || f.dead || f.out || f.charging) continue;
      const m = f.move, gs = f.giant, ys = f.ch.h / 1.8 * gs;
      if (m.grab && f.mf >= m.grab[0] && f.mf <= m.grab[1]) {
        for (const v of this.foes(f)) if (!this.isInv(v) && v.ground && !v.by && !v.log && v.st !== 'holding' && this.overlap(v, f.x, f.x + f.face * m.grab[2] * gs, f.y + m.grab[3] * ys, m.grab[4])) {
          if (v.held) { v.held.by = null; v.held = null; } // saisi en pleine projection : il lâche sa prise
          f.held = v; v.by = f; v.move = null; v.charging = false; v.stun = 0; f.move = null; this.set(f, 'holding'); this.set(v, 'grabbed'); v.ground = null; this.emit('grab', { f, v }); break;
        }
        continue;
      }
      if (!m.hits) continue;
      for (let n = 0; n < m.hits.length; n++) {
        const h = m.hits[n]; if (f.mf < h.s || f.mf > h.e) continue;
        const key = n + ':' + (h.rep ? Math.floor((f.mf - h.s) / h.rep) : 0);
        const x = f.x + f.face * h.x * gs, x2 = h.x2 ? f.x + f.face * h.x2 * gs : x, y = f.y + h.y * ys;
        for (const v of this.foes(f)) {
          if (f.hitMap[key + v.i]) continue;
          if (h.only && !f.hitMap['m' + v.i]) continue;
          if (!this.overlap(v, x, x2, y, h.r * gs)) continue;
          f.hitMap[key + v.i] = 1;
          if (this.isInv(v)) continue;
          f.hitMap['m' + v.i] = 1;
          const dir = h.x < 0 ? -f.face : (h.x === 0 || Math.abs(h.x) < .3) ? sgn(v.x - f.x || f.face) : f.face;
          const cx = (v.x * 1.4 + clamp(v.x, Math.min(x, x2), Math.max(x, x2))) / 2.4, cy = clamp(y, v.y + .3, v.y + v.h);
          this.strike(f, v, h, dir, cx, cy);
        }
      }
    }
  }
  strike(f, v, h, dir, cx, cy) {
    const mul = (1 + (f.charge || 0) / 60 * .4) * (f.giant > 1 ? 1.12 : 1), d = h.d * mul;
    if (v.st === 'attack' && v.move.counter && v.mf >= v.move.counter[0] && v.mf <= v.move.counter[1]) {
      v.face = sgn(f.x - v.x); f.lag = 24; v.lag = 10; this.emit('counter', { f: v, v: f });
      v.move = null; this.set(v, 'land'); v.wait = 22; v.inv = 26;
      this.hurt(f, v, { d: Math.max(8, d * 1.3), a: 42, b: 46, k: 78 }, v.face, f.x, f.y + f.h * .55, 20); return;
    }
    if (v.st === 'shield' && v.ground) {
      const perfect = v.sf <= 4;
      if (!perfect) v.shield -= d * 1.05; v.stun = perfect ? 0 : Math.round(d * .75 + 2); v.vx += dir * Math.min(.12, d * .007);
      const lag = Math.min(9, Math.round(d * .35 + 3)); f.lag = Math.max(f.lag, lag); v.lag = lag;
      this.emit('block', { f, v, x: cx, y: cy, perfect, d });
      if (v.shield <= 0) { v.lag = 0; this.breakShield(v); }
      return;
    }
    const lag = h.link ? 2 : Math.min(15, Math.round(d * .52 + 3));
    f.lag = Math.max(f.lag, h.x2 ? 0 : lag);
    this.hurt(v, f, { ...h, d }, dir, cx, cy, lag);
  }
  gain(f, n) { f.meter = Math.min(100, f.meter + n * (this.mod === 'ultime' ? 3 : 1)); }
  soigne(f, n) { if (f.dmg <= 0) return; f.dmg = Math.max(0, f.dmg - n); this.emit('soin', { f, n }); }
  hurt(v, f, h, dir, cx, cy, lag) {
    if (h.heal && f && f !== v) this.soigne(f, h.heal);
    if (v.boss || v.log) return this.hurtBig(v, f, h, dir, cx, cy);
    if (h.fige) { if (v.figeT > 0) h = { ...h, fige: 0 }; else { v.figeT = 300; h = { ...h, stun: h.fige[0] }; this.emit('fige', { f: v, k: h.fige[1], t: h.fige[0] }); } }
    const d = h.d; v.dmg = Math.min(999, v.dmg + d); lag ??= Math.min(15, Math.round(d * .52 + 3));
    if (f && f !== v) {
      f.dealt += d; const ult = f.move && f.move.id === 'ult';
      if (!ult) this.gain(f, d * .36); this.gain(v, d * .26);
      if (f.comboT > 0 && f.comboV === v) f.combo++; else f.combo = 1;
      f.comboV = v; f.comboT = 55; f.best = Math.max(f.best, f.combo); if (!f.env || !v.last) v.last = f; v.lastT = 420; // un piège du décor laisse l'éjection à celui qui a frappé avant
    }
    const m = v.move;
    if (v.ecu && !h.link && d > 2) { v.ecu = 0; v.dmg = Math.max(0, v.dmg - d); v.lag = Math.max(v.lag, 5); this.emit('counter', { f: v }); return this.emit('hit', { f, v, x: cx, y: cy, d, kb: 10, armor: 1, dir }); }
    if (v.st === 'attack' && ((m.armor && v.mf >= m.armor[0] && v.mf <= m.armor[1])) || v.giant > 1 && this.mod !== 'geants' && d < 7 && !h.link) {
      v.lag = Math.max(v.lag, 4); return this.emit('hit', { f, v, x: cx, y: cy, d, kb: 10, armor: 1, dir });
    }
    if (v.held) { v.held.by = null; v.held = null; }
    if (v.by) { v.by.held = null; v.by = null; }
    if (v.ledge) { v.ledge = null; v.ledgeCd = 30; }
    v.move = null; v.antiG = false; v.charging = false; v.fast = false; v.charge = 0;
    v.lag = lag;
    if (h.stun) { this.set(v, 'hitstun'); v.stun = h.stun; v.kx = v.ky = 0; v.vx = v.vy = 0; v.pend = null; return this.emit('hit', { f, v, x: cx, y: cy, d, kb: 50, dir }); }
    if (h.link) {
      this.set(v, 'hitstun'); v.stun = 12; v.pend = null; v.kx = v.ky = 0;
      const tx = f.x + f.face * Math.max(.5, Math.abs(h.x) * .8) * (h.x === 0 ? 0 : 1);
      v.vx = f.vx + (h.x2 ? 0 : clamp((tx - v.x) * .12, -.12, .12)); v.vy = Math.max(f.vy, 0) + (h.x2 ? .012 : clamp((f.y + .1 - v.y) * .1, -.1, .1) + .02);
      if (v.vy > .03) v.ground = null;
      return this.emit('hit', { f, v, x: cx, y: cy, d, kb: 5, link: 1, dir });
    }
    let kb = knockback(v.dmg, d, v.w, h.b, h.k); if (v.st === 'crouch') kb *= .85; if (this.mod === 'explosif') kb *= 1.3;
    const a = h.a * RAD, sp = kb * KB_SPEED;
    this.set(v, 'hitstun');
    v.pend = { kb, x: Math.cos(a) * dir * sp, y: Math.sin(a) * sp }; v.stun = Math.max(8, Math.round(kb * .39)); v.kx = v.ky = v.vx = v.vy = 0;
    v.launched = kb > 78 ? 1 : 0;
    v.face = Math.abs(h.a - 90) > 60 && h.a < 180 && h.a > 90 ? dir : -dir || v.face;
    const near = !v.ground && 0; void near;
    this.emit('hit', { f, v, x: cx, y: cy, d, kb, a: h.a, dir, big: kb > 78, kill: this.willKill(v) });
  }
  willKill(v) { const p = v.pend, s = Math.hypot(p.x, p.y), D = s * s / (2 * KB_DECAY); return v.x + p.x / s * D > BLAST.x || v.x + p.x / s * D < -BLAST.x || v.y + p.y / s * D * .72 > BLAST.top || (p.y < -.12 && !v.ground && Math.abs(v.x) > this.main.x2); }
  launch(v) {
    const p = v.pend; v.pend = null;
    // influence directionnelle : la victime dévie sa trajectoire
    const s = Math.hypot(p.x, p.y), ux = p.x / s, uy = p.y / s, di = clamp(-uy * v.inp.x + ux * v.inp.y, -1, 1) * 16 * RAD;
    const c = Math.cos(di), n = Math.sin(di);
    v.kx = p.x * c - p.y * n; v.ky = p.x * n + p.y * c;
    if (v.ground && v.ky < 0) { v.ky = -v.ky * .75; }
    if (v.ky > .02 || !v.ground) v.ground = null;
    if (v.ground) v.ky = 0;
  }
  zapAt(f, v, last, water, fil, chute) {
    this.emit('smite', { x: v.x, y: v.y, last, water, fil, chute, c: f.ch.glow });
    if (this.isInv(v) || v.st === 'shield' && !last) return;
    this.hurt(v, f, last ? { d: 16, a: 80, b: 70, k: 76 } : { d: 7, a: 80, stun: 26, b: 0, k: 0 }, sgn(v.x - f.x), v.x, v.y + v.h * .6, 8);
    if (fil && !last && v.st === 'hitstun' && v.y < 5) { v.ground = null; v.y += .5; }
  }

  // ————— Projectiles et objets —————
  shoot(f, type) {
    const P = PROJ[type];
    if (P.max) { const mine = this.proj.filter(p => p.type === type && p.own === f); if (mine.length >= P.max) mine[0].life = 0; }
    if (P.both) { this.spawn(f, type, { x: f.x - 1, vx: P.vx }); this.spawn(f, type, { x: f.x + 1, vx: -P.vx, face: -1 }); return; }
    for (let n = 0; n < (P.n || 1); n++) this.spawn(f, type, P.n ? { vy: P.vy + (n - 1) * P.spread, vx: (P.vx + (P.stag ? (n - 1) * P.stag : 0)) * f.face } : {});
  }
  spawn(f, type, o = {}) {
    const P = PROJ[type], face = o.face || (o.vx ? sgn(o.vx) : f.face);
    const p = { id: this.nid++, type, own: f, P, x: f.x + face * f.r * 1.5, y: f.y + P.dy * (f.h / 1.8), vx: P.vx * face, vy: P.vy, face, life: P.life, age: 0, hit: {}, r: P.r * (f.giant > 1 ? 1.35 : 1), ...o };
    p.px = p.x; p.py = p.y; this.proj.push(p); this.emit('proj', { p, f }); return p;
  }
  boom(p) {
    this.emit('boom', { x: p.x, y: p.y, big: p.type !== 'sugar' && !p.P.small, glow: p.P.small, p });
    for (const v of this.f) if (!v.dead && !v.out && (v.team !== p.own.team) && !this.isInv(v) && Math.hypot(v.x - p.x, v.y + v.h / 2 - p.y) < 1.7 + v.r) this.hitP(p, v);
    p.life = 0;
  }
  hitP(p, v) {
    const P = p.P;
    if (v.st === 'attack' && v.move.counter && v.mf >= v.move.counter[0] && v.mf <= v.move.counter[1]) { p.own = v; p.vx *= -1.3; p.face *= -1; p.hit = {}; p.age = 0; return this.emit('counter', { f: v }); }
    if (v.st === 'shield' && v.ground) {
      const perfect = v.sf <= 4; if (!perfect) { v.shield -= P.d; v.stun = Math.round(P.d * .5 + 2); } this.emit('block', { f: p.own, v, x: p.x, y: p.y, d: P.d, perfect });
      if (v.shield <= 0) this.breakShield(v); return;
    }
    this.hurt(v, p.own, P, p.vx ? sgn(p.vx) : sgn(v.x - p.x), p.x, p.y);
  }
  stepProj() {
    for (const p of this.proj) {
      p.px = p.x; p.py = p.y; p.age++; p.life--;
      p.vy -= p.P.g;
      if (p.P.ret) { p.vx -= p.face * .0078; if (p.age === 40) p.hit = {}; if (p.age > 40 && Math.hypot(p.own.x - p.x, p.own.y + 1 - p.y) < .9) p.life = 0; if (p.age > 38) p.y += clamp(p.own.y + 1 - p.y, -.05, .05); }
      if (p.P.back) { const o = p.vx; p.vx -= p.face * p.P.back; if (o * p.vx <= 0) p.hit = {}; if (p.age > 60 && Math.hypot(p.own.x - p.x, p.own.y + 1 - p.y) < 1) p.life = 0; }
      if (p.P.every && p.age % p.P.every === 0) p.hit = {};
      if (p.set) continue;
      if (p.P.home) { let b = null, bd = 99; for (const v of this.f) if (v.team !== p.own.team && !v.dead && !v.out) { const d = Math.hypot(v.x - p.x, v.y + v.h / 2 - p.y); if (d < bd) { bd = d; b = v; } } if (b && p.age > 14) { p.vx += (b.x - p.x) / bd * p.P.home; p.vy += (b.y + b.h / 2 - p.y) / bd * p.P.home; const s = Math.hypot(p.vx, p.vy), m = .235; if (s > m) { p.vx *= m / s; p.vy *= m / s; } } }
      const oy = p.y; p.x += p.vx; p.y += p.vy;
      const b = p.r * .7, over = p.x > this.main.x1 && p.x < this.main.x2;
      let gy = over && oy - b >= -.4 && p.y - b <= 0 && p.vy <= 0 ? 0 : null;
      if (gy === null && p.vy <= 0 && p.type !== 'meteor' && p.type !== 'ardoise') for (const q of this.plats) if (oy - b >= q.y - .3 && p.y - b <= q.y && Math.abs(p.x - q.x) < q.w / 2) gy = q.y;
      if (gy !== null && !p.P.pierce && (p.P.g || p.type === 'meteor')) {
        if (p.P.boom) { p.y = gy + .3; this.boom(p); }
        else if (p.P.walk) { p.y = gy + b; p.vy = 0; }
        else if (p.P.trap) { p.y = gy + .32; p.vx = p.vy = 0; p.set = gy === 0 ? 1 : 0; }
        else if (p.P.lit) { p.life = 0; this.spawn(p.own, p.P.lit, { x: p.x, y: gy + .4, set: 1, plat: gy }); }
        else if (p.P.bounce && (p.b = (p.b || 0) + 1) < p.P.bounce) { p.y = gy + b; p.vy = Math.abs(p.vy) * .78; p.hit = {}; this.emit('thud', { x: p.x, y: gy }); }
        else if (p.P.roll) { p.y = gy + b; p.vy = Math.abs(p.vy) * .42; p.vx *= .82; if (Math.abs(p.vx) < .05) p.life = Math.min(p.life, 8); this.emit('thud', { x: p.x, y: gy }); }
        else p.life = 0;
      }
      if (over && p.y < -.1 && p.y > -this.stage.thick && !p.P.pierce) p.life = 0;
    }
    for (const p of this.proj) {
      if (p.life <= 0 || (p.P.trap && p.age < 24)) continue;
      for (const v of this.f) {
        if (v.dead || v.out || v.team === p.own.team || p.hit[v.i] || this.isInv(v)) continue;
        if (this.overlap(v, p.x, p.x, p.y, p.r)) {
          p.hit[v.i] = 1;
          if (p.P.boom || p.P.trap) { this.boom(p); break; }
          this.hitP(p, v); if (!p.P.pierce && !p.P.keep && p.own !== v) { p.life = 0; break; }
        }
      }
    }
    this.proj = this.proj.filter(p => { const ok = p.life > 0 && Math.abs(p.x) < 21 && p.y > -10; if (!ok) this.emit('pend', { p }); return ok; });
  }
  stepItems() {
    if (this.items && !this.over && --this.itemT <= 0) {
      const fe = this.mod === 'festival'; this.itemT = fe ? 70 + this.rand() * 60 : 540 + this.rand() * 480;
      if (this.pick.length < (fe ? 6 : 2)) { const r = this.rand(); const p = { id: this.nid++, kind: r < .27 ? 'soin' : r < .56 ? 'bombe' : r < .75 ? 'galette' : r < .92 ? 'ecu' : 'etoile', x: -6 + this.rand() * 12, y: 9, vy: 0, life: 900 }; this.pick.push(p); this.emit('itemIn', { p }); }
    }
    for (const p of this.pick) {
      p.life--; let gy = Math.abs(p.x) < this.main.x2 ? 0 : -99;
      for (const q of this.plats) if (Math.abs(p.x - q.x) < q.w / 2 && p.y >= q.y - .1) gy = Math.max(gy, q.y);
      p.vy = Math.max(-.07, p.vy - .004); p.y = Math.max(gy, p.y + p.vy);
      for (const f of this.f) if (!f.dead && !f.out && !f.boss && !f.log && f.st !== 'spawn' && p.life > 0 && this.overlap(f, p.x, p.x, p.y + .4, .45)) {
        if (p.kind === 'bombe' && f.bomb) continue;
        p.life = 0;
        if (p.kind === 'soin') f.dmg = Math.max(0, f.dmg - 35);
        if (p.kind === 'etoile') f.meter = 100;
        if (p.kind === 'bombe') f.bomb = 1;
        if (p.kind === 'galette') f.haste = 480;
        if (p.kind === 'ecu') f.ecu = 1;
        this.emit('item', { f, p });
      }
    }
    this.pick = this.pick.filter(p => p.life > 0 && p.y > -12);
  }

  // ————— Boss, mini-jeux —————
  warn(x, y, t, kind = 'sol', s = 1) { this.warns.push({ id: this.nid++, type: 'warn', kind, x, y, s, life: t, L: t }); }
  hurtBig(v, f, h, dir, cx, cy) {
    let d = h.d; if (v.boss && v.act === 'mort' || v.gone) return;
    if (f && f.env === undefined) { f.dealt += d; if (!(f.move && f.move.id === 'ult')) this.gain(f, d * .36); if (f.comboT > 0) f.combo++; else f.combo = 1; f.comboV = v; f.comboT = 55; f.best = Math.max(f.best, f.combo); }
    if (v.log) {
      v.dmg = Math.min(999, v.dmg + d); v.shakeT = 12; v.lag = 0;
      if (this.left > 0 || h.link || h.stun) return this.emit('hit', { f, v, x: cx, y: cy, d, kb: 20, dir, link: h.link });
      const kb = knockback(v.dmg, d, v.w, h.b, h.k), a = clamp(h.a === 270 ? 20 : h.a, 12, 88) * RAD; v.gone = 1; v.fx = Math.cos(a) * dir * kb * .0026 ; v.fy = Math.sin(a) * kb * .0026 + .05; v.last = f;
      // distance : portée balistique du rondin, en mètres
      let x = 0, y = 1, vx = Math.abs(v.fx) , vy = v.fy; while (y > -9) { x += vx; y += vy; vy -= .0052; } this.score = Math.round(x * 20) / 10; this.outT = 130;
      return this.emit('hit', { f, v, x: cx, y: cy, d, kb, a: h.a, dir, big: 1, kill: 1 });
    }
    if (v.act === 'sonnee') d *= 1.5; v.hp -= d; v.recoil = Math.min(1, (v.recoil || 0) + d * .05);
    this.emit('hit', { f, v, x: cx, y: cy, d, kb: 30, dir, link: h.link, big: d > 16 });
    if (v.hp <= 0) { v.hp = 0; v.act = 'mort'; v.at = 0; this.proj = this.proj.filter(p => p.own !== v); this.warns = []; this.emit('phase', { f: v, dead: 1 }); }
    else if (!v.rage && v.hp < v.max / 2) { v.rage = 1; v.act = 'cri'; v.at = 0; this.emit('phase', { f: v }); }
  }
  bossHit(f, x, y, r, h) { // contact du corps : passe par les mêmes règles que les projectiles (garde, contre, invulnérabilité)
    for (const v of this.foes(f)) if (!f.touch[v.i] && !this.isInv(v) && this.overlap(v, x, x, y, r)) { f.touch[v.i] = 1; this.hitP({ own: f, P: h, vx: h.vx || sgn(v.x - x), x: v.x, y: v.y + v.h * .5, hit: {} }, v); }
  }
  stepBoss(f) {
    if (f.out) return; f.dead = false; f.st = 'boss'; f.lag = 0; f.vx = f.vy = f.kx = f.ky = 0; f.recoil = Math.max(0, (f.recoil || 0) - .06); if (f.comboT > 0 && --f.comboT === 0) f.combo = 0;
    const t = ++f.at, k = (f.rage ? .74 : 1) * (1.16 - (f.lvl ?? 4) * .035), me = this.foes(f)[0], to = (x, y, r) => { f.x += (x - f.x) * r; f.y += (y - f.y) * r; }, go = a => { f.act = a; f.at = 0; f.touch = {}; f.open = 0; }, T = n => Math.round(n * k);
    if (this.over && f.act !== 'mort') return to(f.side * 7, 4 + Math.sin(this.t * .04), .05);
    const px = me ? clamp(me.x, -6.8, 6.8) : 0, bob = Math.sin(this.t * .05) * .4;
    if (f.act !== 'crue') this.eau = Math.max(0, this.eau - .05);
    switch (f.act) {
      case 'arrive': // elle jaillit de la Meuse, plane au-dessus de l'arène, puis prend place
        f.face = -1; f.open = t > 78 && t < 120 ? 1 : 0; if (t < 40) { if (t % 9 === 0) this.emit('boss', { f, k: 'bulle' }); break; } if (t === 40) this.emit('boss', { f, k: 'eau' });
        t < 80 ? to(8.6, 7.4, .1) : to(7.2, 2 + bob, .035); if (t === 84) this.emit('phase', { f, hello: 1 }); if (t > 150) go('garde'); break;
      case 'garde': // plane au bord de l'arène : c'est le moment de l'attaquer
        to(f.side * 7, 1.2 + bob, .06); f.face = -f.side;
        if (t > T(f.rage ? 66 : 92)) { const L = ['souffle', 'plonge', 'queue', 'pluie', 'onde', ...f.hp < f.max * .75 ? ['crue'] : []].filter(a => a !== f.was); f.was = L[Math.floor(this.rand() * L.length)]; go(f.was); this.emit('boss', { f, k: f.was }); } break;
      case 'souffle': {
        const n = f.rage ? 8 : 5, S = T(42), gap = T(15); to(f.side * 7.4, 2.6 + bob * .5, .08); f.face = -f.side; f.open = t > S * .4 ? 1 : 0;
        if (t >= S && (t - S) % gap === 0) { const i = (t - S) / gap; if (i < n) { const hx = f.x + f.face * 1.4, hy = f.y + .8, a = Math.atan2(clamp((me ? me.y + .8 : 1) - hy + (i % 3 - 1) * 1.1, -4, 5), Math.abs((me ? me.x : 0) - hx) + 2); this.spawn(f, 'venin', { x: hx, y: hy, vx: f.face * Math.cos(a) * .17, vy: Math.sin(a) * .17, face: f.face }); } else if (i > n + 1) go('garde'); } break;
      }
      case 'plonge': {
        const A = T(56), D = T(50); f.open = 1;
        if (t < A) { to(f.side * 9.5, 8, .1); f.face = -f.side; if (t === T(18)) { f.tx = px; this.warn(px, 0, A - T(18), 'zone', 1.8); } }
        else { const u = Math.min(1, (t - A) / D), q = 1 - u, sx = f.side * 9.5, ox = f.x; f.x = q * q * sx + 4 * q * u * f.tx + u * u * -sx; f.y = q * q * 8 + 2 * q * u * -8.4 + u * u * 6.4; f.y = Math.max(f.y, -.3); f.vx = f.x - ox; this.bossHit(f, f.x, f.y + 1, 1.25, { d: 14, a: 52, b: 56, k: 58, vx: -f.side }); if (t === A) this.emit('boss', { f, k: 'swoop' }); if (u >= 1) { f.side = -f.side; if (f.rage && !f.again) { f.again = 1; go('plonge'); } else { f.again = 0; go('garde'); } } }
        break;
      }
      case 'queue': {
        const n = f.rage ? 6 : 4, gap = T(34); to(f.side * 6.2, 5.4 + bob, .06); f.face = -f.side; f.tail = 1;
        for (let i = 0; i < n; i++) { if (t === 12 + i * gap) { f.spot = px; this.warn(px, 0, gap + 6); if (f.rage) { f.spot2 = clamp(px + (i % 2 ? 3 : -3), -6.8, 6.8); this.warn(f.spot2, 0, gap + 6); } f['s' + i] = [f.spot, f.spot2]; } if (t === 18 + (i + 1) * gap) { for (const x of f['s' + i].slice(0, f.rage ? 2 : 1)) this.spawn(f, 'pilier', { x, y: .9, set: 1, face: 1 }); this.emit('boss', { f, k: 'pic' }); } }
        if (t > 40 + (n + 1) * gap) go('garde'); break;
      }
      case 'pluie': {
        const n = f.rage ? 15 : 9, gap = T(13); to(0, 6 + bob, .06); f.face = px < 0 ? -1 : 1; f.open = 1;
        if (t > 30 && (t - 30) % gap === 0) { const i = (t - 30) / gap; if (i <= n) { const x = i % 3 === 0 ? px : -7 + this.rand() * 14; this.warn(x, 0, 48); this.spawn(f, 'cristal', { x, y: 12.5, vx: 0, face: 1 }); } else if (i > n + 4) go('garde'); } break;
      }
      case 'onde': {
        const A = T(48); if (t < A) { to(f.side * 5.6, 5.5, .12); f.face = -f.side; if (t === 10) this.warn(f.side * 5.6, 0, A, 'zone', 1.6); }
        else if (t < A + 9) { f.y += (0 - f.y) * .45; this.bossHit(f, f.x, f.y + .9, 1.4, { d: 15, a: 66, b: 60, k: 56, vx: -f.side }); }
        else { f.y = 0; f.side = f.x > 0 ? 1 : -1; if (t === A + 9) { this.freeze = 0; for (const s of f.rage ? [-1, 1, -1] : [-1, 1]) this.spawn(f, 'onde', { x: f.x + s * 1.6, y: .5, vx: s * .19, face: s }); this.emit('boss', { f, k: 'choc' }); } if (f.rage && t === A + 34) for (const s of [-1, 1]) this.spawn(f, 'onde', { x: f.x + s * 1.6, y: .5, vx: s * .15, face: s }); if (t > A + 36) go('sonnee'); }
        break;
      }
      case 'crue': { // la Meuse recouvre l'arène : il faut monter sur les passerelles
        const A = T(92), D = 120; to(f.side * 8.2, 4.8 + bob, .07); f.face = -f.side; f.open = t < A ? 1 : 0; if (t === 2) for (const x of [-6, -3, 0, 3, 6]) this.warn(x, 0, A, 'long', 1.5);
        this.eau = t < A ? 0 : clamp(Math.min((t - A) / 20, (A + D + 20 - t) / 20), 0, 1); if (t === A) this.emit('boss', { f, k: 'maree' });
        if (this.eau > .7) { if ((t - A) % 40 === 15) f.touch = {}; for (const v of this.foes(f)) if (!f.touch[v.i] && !this.isInv(v) && v.y > -.3 && v.y < .8 && Math.abs(v.x) < this.main.x2) { f.touch[v.i] = 1; this.hitP({ own: f, P: { d: 7, a: 84, b: 58, k: 16 }, vx: 0, x: v.x, y: v.y + .5, hit: {} }, v); } }
        if (t > A + D + 30) go('garde'); break;
      }
      case 'sonnee': to(f.side * 5.6, -.1, .2); f.sonne = 1; if (t > T(150)) { f.sonne = 0; go('garde'); } break;
      case 'cri': to(f.side * 6, 4.4, .08); f.open = 1; f.sonne = 0; if (t === 30) { for (const v of this.foes(f)) if (!this.isInv(v)) this.hurt(v, f, { d: 1, a: 50, b: 62, k: 10 }, sgn(v.x - f.x), v.x, v.y + 1); } if (t > 80) go('plonge'); break;
      case 'mort': f.open = 1; f.y -= t > 50 ? .05 + (t - 50) * .0024 : 0; f.x += Math.sin(t * .9) * .05; if (t % 14 === 0 && t < 120) this.emit('boom', { x: f.x + (this.rand() - .5) * 3, y: f.y + 1 + (this.rand() - .5) * 2, big: 0 }); if (t > 130) { f.out = true; f.rankT = this.t; if (!this.over) this.win(this.f[0]); } break;
    }
  }
  stepLog(f) {
    if (f.gone) { f.fy -= .0052; f.x += f.fx * 1.6; f.y += f.fy * 1.6; f.rot = (f.rot || 0) + .3; }
    else if (this.left > 0 && !this.over) { this.left--; if (this.left === 0) { this.emit('final', {}); this.lastT = 420; } }
    else if (!this.over && this.lastT > 0 && --this.lastT === 0) { this.score = 0; this.win(this.f[0], true); }
    if (f.shakeT > 0) f.shakeT--; if (this.outT > 0 && --this.outT === 0) this.win(this.f[0]);
  }
  makeTargets(seed) {
    let s = 91 + seed * 7919; const R = () => (s = s * 16807 % 2147483647) / 2147483647; R(); R();
    const spots = [[-10.4, 2.2], [10.4, 3.4], [-9.6, 6.6], [9.4, 7], [0, 8.4], [-3.4, 6.6], [3.8, 5.6], [-6.4, 4.6], [6.6, 1.2], [0, 1.6], [-9.4, -1.6], [9.6, -1.2]].sort(() => R() - .5).slice(0, 10);
    this.targets = spots.map(([x, y], i) => { const ax = i % 3 === 0 ? 1 + R() * 1.2 : 0, ay = i % 4 === 1 ? .8 + R() : 0, w = TAU60 / (150 + R() * 150), ph = R() * 6; x += R() - .5; y += R() - .5; return { id: this.nid++, type: 'cible', x, y, r: .62, at: t => [x + Math.sin(t * w + ph) * ax, y + Math.sin(t * w + ph) * ay] }; });
  }
  stepMini() {
    if (this.warns.length) { for (const w of this.warns) w.life--; this.warns = this.warns.filter(w => w.life > 0); }
    if (this.over) return; const me = this.f[0];
    if (this.mini === 'cibles') {
      const near = (x1, x2, y, r) => { for (const c of this.targets) if (!c.dead && Math.hypot(clamp(c.x, Math.min(x1, x2), Math.max(x1, x2)) - c.x, c.y - y) < r + c.r) { c.dead = 1; this.emit('cible', { x: c.x, y: c.y, n: this.targets.filter(q => !q.dead).length }); } };
      for (const c of this.targets) [c.x, c.y] = c.at(this.t);
      if (me.st === 'attack' && !me.charging && me.move.hits) for (const h of me.move.hits) if (me.mf >= h.s && me.mf <= h.e) { const x = me.x + me.face * h.x; near(x, h.x2 ? me.x + me.face * h.x2 : x, me.y + h.y * me.ch.h / 1.8, h.r); }
      for (const p of this.proj) if (!(p.P.trap && p.age < 24)) near(p.x, p.x, p.y, p.r);
      this.targets = this.targets.filter(c => !c.dead); if (!this.targets.length) { this.score = Math.round(this.t / 6) / 10; this.win(me); }
    }
    if (this.mini === 'averse' && --this.nx <= 0) {
      const s = this.t / 60, n = s > 45 && this.rand() < .4 ? 2 : 1; this.nx = Math.max(11, 46 - s * .62); for (let i = 0; i < n; i++) { const x = this.rand() < .42 ? clamp(me.x + (this.rand() - .5) * 2, -7.4, 7.4) : -7.4 + this.rand() * 14.8; this.warn(x, 0, 60); this.spawn(this.env, 'ardoise', { x, y: 13, vx: 0, vy: -.09 - Math.min(.09, s * .0012), face: 1 }); }
      if (this.t > this.healT) { this.healT = this.t + 1200; const p = { id: this.nid++, kind: 'soin', x: -5 + this.rand() * 10, y: 9, vy: 0, life: 700 }; this.pick.push(p); this.emit('itemIn', { p }); }
    }
  }

  // ————— K.-O. et fin de match —————
  blast(f) {
    if (f.dead || f.out || f.lag > 0) return;
    const cy = f.y + f.h / 2;
    let side = null;
    if (f.x > BLAST.x) side = 'r'; else if (f.x < -BLAST.x) side = 'l'; else if (cy < BLAST.bot) side = 'b'; else if (cy > BLAST.top && (f.st === 'hitstun' || cy > BLAST.top + 4)) side = 't';
    if (!side) return;
    if (f.held) { f.held.by = null; f.held = null; } if (f.by) { f.by.held = null; f.by = null; }
    f.dead = true; f.wait = this.mini === 'cibles' ? 30 : 75; if (!this.over) f.falls++; f.move = null; f.st = 'air'; f.pend = null; f.bomb = 0;
    if (f.last && !this.over) f.last.kos++; // une fois le match fini, plus rien ne compte
    if (!this.training && !this.over && !(this.survive && f.team === 1) && this.mini !== 'cibles' && this.mini !== 'rondin') f.stocks--;
    this.emit('ko', { f, side, x: clamp(f.x, -BLAST.x, BLAST.x), y: clamp(cy, BLAST.bot, BLAST.top), by: f.last });
    f.combo = 0; f.last = null;
    if (f.stocks <= 0) { f.out = true; if (this.mini === 'averse') this.score = Math.round(this.t / 6) / 10; f.rankT = this.t; const alive = new Set(this.f.filter(o => !o.out).map(o => o.team)); if (alive.size <= 1 && !this.over) this.fini = 1; }
  }
  reinforce(f) {
    const q = this.survive(++this.wave), c = charById(q.ch); f.wait = 0;
    // chaque adversaire vaincu rend des forces au joueur ; une vie de plus tous les huit
    const me = this.f[0]; me.dmg = Math.max(0, me.dmg - 30); if (me.kos && me.kos % 8 === 0 && me.bonus !== me.kos) { me.bonus = me.kos; me.stocks = Math.min(5, me.stocks + 1); this.emit('bonus', { f: me }); }
    Object.assign(f, { ch: c, id: q.ch, skin: q.skin || 0, lvl: q.lvl, label: q.label || c.name, giant: q.giant || 1, w: c.w * (q.giant ? 1.2 : 1), h: c.h * (q.giant || 1), r: c.r * (q.giant || 1), meter: q.meter || 0, move: null });
    this.emit('swap', { f });
  }
  respawn(f) {
    Object.assign(f, { dead: false, haste: 0, ecu: 0, x: f.spawnX * .5, y: 13, vx: 0, vy: 0, kx: 0, ky: 0, dmg: 0, shield: 50, lag: 0, stun: 0, tech: 0, move: null, jumps: f.ch.jumps, airdodge: 1, sideOk: 1, ground: null, fast: false, ledgeN: 0, by: null, held: null, antiG: false, launched: 0, buf: {}, pend: null, charging: false, charge: 0, ledge: null, ledgeCd: 0, drop: 0, techCd: 0, bomb: 0 });
    f.px = f.x; f.py = f.y; f.face = f.x > 0 ? -1 : 1; this.set(f, 'spawn'); this.emit('respawn', { f });
  }
  // victoire décidée par un objectif : le joueur passe en tête quoi qu'il arrive
  win(me, timeUp) { const rank = [me, ...this.f.filter(f => f !== me && f.team === me.team), ...this.f.filter(f => f.team !== me.team)]; this.over = { t: 0, at: this.t, timeUp, winner: me, rank, goal: 1 }; this.emit('end', { winner: me, goal: 1 }); }
  // les équipes à égalité de vies, ou sorties au même instant ; vide s'il y a un vainqueur
  exaequo() {
    const vies = {}, enJeu = this.f.some(f => !f.out), L = this.f.filter(f => enJeu ? !f.out : f.rankT === this.t); for (const f of L) vies[f.team] = (vies[f.team] || 0) + f.stocks;
    const max = Math.max(...Object.values(vies)), T = Object.keys(vies).filter(t => vies[t] === max); return T.length > 1 ? L.filter(f => vies[f.team] === max) : [];
  }
  finish(timeUp) {
    const eg = this.subite ? this.exaequo() : [];
    if (eg.length) { // mort subite : une vie, 120 %, vingt secondes ; ensuite, le moins abîmé gagne
      this.subite = false; this.time = 20 * 60; this.proj = []; this.warns = [];
      for (const f of this.f) if (eg.includes(f)) { f.out = false; f.stocks = 1; f.last = null; if (f.held) f.held.by = null; if (f.by) f.by.held = null; this.respawn(f); f.dmg = 120; } else if (!f.out) { f.out = f.dead = true; f.stocks = 0; f.rankT = this.t; }
      this.emit('subite', {}); return;
    }
    if (timeUp && (this.goal || this.f.some(f => f.boss))) { const foe = this.f.find(f => f.team !== this.f[0].team) || this.f[0]; return this.win(foe, true); }
    const rank = [...this.f].sort((a, b) => (b.stocks - a.stocks) || (a.out && b.out ? b.rankT - a.rankT : a.dmg - b.dmg));
    if (new Set(this.f.map(f => f.team)).size < this.f.length) {
      const sc = {}; for (const f of this.f) { sc[f.team] = (sc[f.team] || 0) + f.stocks * 1000 - (f.out ? 0 : f.dmg); }
      rank.sort((a, b) => sc[b.team] - sc[a.team]);
    }
    this.over = { t: 0, at: this.t, timeUp, winner: rank[0], rank }; this.emit('end', { timeUp, winner: rank[0] });
  }
}
