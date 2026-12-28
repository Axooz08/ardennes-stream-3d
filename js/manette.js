// Manette dans les menus : déplacement du choix, validation, retour, pause, et masquage des commandes tactiles.
import { rect } from './ecran.js';
const MARK = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'gâchettes', 'Menu'], ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2 / R2', 'Options'], nin: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL / ZR', '+'] };
export class Manette {
  constructor(inp, opt, g) { // g : état du jeu et actions fournis par main.js
    this.inp = inp; this.opt = opt; this.g = g; this.was = {}; this.mem = {}; this.key = null; this.el = null; this.rep = 0; this.dir = null; this.on = false;
    addEventListener('gamepadconnected', e => { this.use(true); const n = this.names(e.gamepad); g.toast(`Manette connectée : ${n[0]} valide, ${n[1]} revient`); });
    addEventListener('gamepaddisconnected', () => { if (this.on && g.playing()) g.pause(true); if (!inp.pads().length) this.use(false); g.toast('Manette déconnectée'); });
    addEventListener('pointerdown', () => this.use(false), true);
    const loop = () => { requestAnimationFrame(loop); this.step(performance.now()); }; loop();
  }
  names(p = this.inp.pads()[0]) { const s = p ? p.id : ''; return MARK[/054c|sony|playstation|dualshock|dualsense|wireless controller/i.test(s) && !/xbox/i.test(s) ? 'ps' : /057e|nintendo|joy-?con|switch/i.test(s) ? 'nin' : 'xbox']; }
  label(k) { const n = this.names(), J = this.opt.padA === 'j'; return { a: J ? n[2] : n[0], s: n[1], j: J ? `${n[0]} ou ${n[3]}` : `${n[2]} ou ${n[3]}`, d: n[6], g: n[5], u: n[4], p: n[7] }[k]; }
  use(on) { if (this.on === on) return; this.on = on; if (!on && this.el) { this.el.blur(); this.el = null; this.key = null; } this.g.changed(); }
  layer() { if (document.body.classList.contains('placing')) return document.querySelector('#place'); const m = [...document.querySelectorAll('.modal')].filter(x => !x.hidden).pop(); if (m) return m; if (document.body.classList.contains('photo')) return document.querySelector('#photo'); const s = this.g.screen(); return this.g.playing() || s === 'load' || s === 'game' ? null : document.querySelector('#' + s); }
  list(L) { const A = [...L.querySelectorAll('button:not(:disabled)')]; if (L.id === 'home') A.push(...document.querySelectorAll('#set,#fs')); return A.filter(b => b.offsetParent !== null && b.offsetWidth && getComputedStyle(b).visibility !== 'hidden'); }
  first(L, A) { const big = A.find(b => b.matches('.big')); if (L.id === 'select') return A.find(b => b.matches('#grid [aria-pressed=true]')) || big; if (L.id === 'stages') return A.find(b => b.matches('#stgList [aria-pressed=true]')) || big; return big || A.find(b => !b.matches('[data-back],[data-close]')) || A[0]; }
  near(A, r) { let b = null, bd = 1e9; for (const e of A) { const q = rect(e), d = Math.hypot(q.x + q.width / 2 - r[0], q.y + q.height / 2 - r[1]); if (d < bd) { bd = d; b = e; } } return b; }
  focus(e, quiet) { if (!e) return; this.el = e; e.focus({ preventScroll: true }); if (!e.closest('#map')) e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (!quiet) this.g.tick(); if (!quiet && e.closest('#map') && !e.classList.contains('sel')) e.click(); this.note(); }
  note() { const q = rect(this.el); this.mem[this.key] = [q.x + q.width / 2, q.y + q.height / 2]; }
  move(L, A, dx, dy) {
    const r = rect(this.el); let b = null, bs = 1e9;
    for (const e of A) { if (e === this.el) continue; const q = rect(e), cx = q.x + q.width / 2 - r.x - r.width / 2, cy = q.y + q.height / 2 - r.y - r.height / 2; const go = dx ? cx * dx : cy * dy; if (go < 6 || (dx > 0 ? q.left < r.right - 9 : dx < 0 ? q.right > r.left + 9 : dy > 0 ? q.top < r.bottom - 9 : q.bottom > r.top + 9)) continue;
      const gap = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), edge = Math.max(0, dx ? (dx > 0 ? q.left - r.right : r.left - q.right) : dy > 0 ? q.top - r.bottom : r.top - q.bottom);
      const s = edge + gap * 3 + go * .1 + Math.abs(dx ? cy : cx) * .25; if (s < bs) { bs = s; b = e; } }
    if (b) this.focus(b); else if (dy) this.scroll(L, dy * 90);
  }
  scroll(L, d) { for (const e of [L, ...L.querySelectorAll('div,ol')]) if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return void (e.scrollTop += d); }
  step(now) {
    const P = this.inp.pads(); if (!P.length) return; const hit = new Set(), held = new Set(); let x = 0, y = 0, ry = 0;
    for (const p of P) { const w = this.was[p.index] ||= []; p.buttons.forEach((b, i) => { const v = b.pressed || b.value > .4; if (v) held.add(p.index + ':' + i); if (v && !w[i]) hit.add(i); w[i] = v; }); const d = i => p.buttons[i]?.pressed ? 1 : 0; const u = (Math.abs(p.axes[0]) > .55 ? Math.sign(p.axes[0]) : 0) || d(15) - d(14), v = (Math.abs(p.axes[1]) > .55 ? Math.sign(p.axes[1]) : 0) || d(13) - d(12); x ||= u; y ||= v; if (Math.abs(p.axes[3]) > .3) ry = p.axes[3]; }
    if (hit.size) this.g.son(); if (hit.size || x || y || ry) this.use(true); if (!this.on) return;
    if (this.g.replay()) { if (hit.size) this.g.skip(); this.inp.mask = held; return; }
    const L = this.layer(); if (!L) { this.key = null; this.el = null; if (hit.has(9)) this.g.pause(true); return; }
    this.inp.mask = held; const A = this.list(L); if (!A.length) return; // les boutons encore tenus ne déclenchent rien au retour en combat
    if (this.key !== L.id) { const from = this.key && document.getElementById(this.key)?.classList.contains('modal'); this.key = L.id; const m = this.mem[L.id]; this.focus(m && (from || L.id === 'home') ? this.near(A, m) : this.first(L, A), true); this.dir = x || y ? 'x' : null; this.rep = now + 400; }
    else if (!A.includes(this.el)) this.focus(this.near(A, this.mem[L.id] || [0, 0]), true); else if (document.activeElement !== this.el) this.el.focus({ preventScroll: true });
    if (y) x = 0; const k = x || y ? x + ',' + y : null; if (!k) this.dir = null; else if (this.dir !== 'x' || now > this.rep) { if (k !== this.dir) { this.dir = k; this.rep = now + 340; this.move(L, A, x, y); } else if (now > this.rep) { this.rep = now + 120; this.move(L, A, x, y); } }
    if (ry) this.scroll(L, ry * 14);
    if (L.id === 'adv' && (hit.has(4) || hit.has(5))) { const N = [...L.querySelectorAll('#map button:not(:disabled)')], i = N.findIndex(b => b.classList.contains('sel')), n = N[i + (hit.has(5) ? 1 : -1)]; if (n) n.click(); this.focus(L.querySelector('#advGo'), true); return; }
    if (hit.has(0)) this.el.click(); else if (hit.has(1)) { if (L.id === 'results') document.querySelector('#resHome').click(); else { this.g.back(); dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' })); } }
    else if (hit.has(9)) { if (L.id === 'pause') this.g.pause(false); else A.find(b => b.matches('.big'))?.click(); }
  }
  rumble(ms, force) { if (!this.on) return; const p = this.inp.pads()[0]; try { p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: Math.min(400, ms * 2), strongMagnitude: Math.min(1, force * .5), weakMagnitude: Math.min(1, force * .7) })?.catch?.(() => { }); } catch { } }
}
