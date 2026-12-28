// Entrées : tactile multi-doigts, clavier (AZERTY/QWERTY par position) et manettes.
import { E, pt, rect } from './ecran.js';
const Z = () => ({ x: 0, y: 0, a: 0, s: 0, j: 0, d: 0, g: 0, u: 0, t: 0 });
const K1 = { l: ['KeyA'], r: ['KeyD'], up: ['KeyW'], dn: ['KeyS'], a: ['KeyJ'], s: ['KeyK'], j: ['Space'], d: ['KeyL'], g: ['KeyI'], t: ['KeyT'], u: ['KeyU'], sm: ['ShiftLeft', 'ShiftRight'] };
const K2 = { l: ['ArrowLeft'], r: ['ArrowRight'], up: ['ArrowUp'], dn: ['ArrowDown'], a: ['Numpad1', 'Comma'], s: ['Numpad2', 'Period'], j: ['Numpad0', 'Enter'], d: ['Numpad3', 'Slash'], g: ['Numpad5'], t: ['Numpad4'], u: ['Numpad6'], sm: ['ControlRight'] };
// Un jeu de commandes tactiles : un stick et des boutons. Il y en a deux quand deux joueurs partagent le téléphone
class Doigts {
  constructor(root, opt) {
    this.opt = opt; this.root = root; this.stick = root.querySelector('#stick'); this.home = root.querySelector('#home0'); this.nub = root.querySelector('#nub'); this.zone = root.querySelector('#zone'); this.b = {}; this.mv = { x: 0, y: 0 }; this.pulse = {}; this.free = []; this.tomber = {};
    const z = this.zone; // iPhone : sans cela, partir du bord avec le stick déclenche le « retour » de Safari, et deux touches rapides zooment
    root.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    z.addEventListener('pointerdown', e => { if (this.sid !== undefined) return; e.preventDefault(); this.sid = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch { } const r = this.stick.offsetWidth / 2; this.cx = Math.max(r * .8, Math.min(E.W - r * .8, pt(e).x)); this.cy = Math.min(E.H - r * .7, pt(e).y); if (this.opt.fixed) { const q = rect(this.home); this.cx = q.x + q.width / 2; this.cy = q.y + q.height / 2; } this.stick.style.transform = `translate(${this.cx - r}px,${this.cy - r}px)`; this.stick.classList.add('on'); this.moveStick(e); });
    z.addEventListener('pointermove', e => { if (e.pointerId === this.sid) this.moveStick(e); }); const up = e => { if (e.pointerId !== this.sid) return; this.sid = undefined; this.mv.x = this.mv.y = 0; this.nub.style.transform = ''; this.rest(); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, up);
    root.querySelectorAll('[data-b]').forEach(el => {
      const k = el.dataset.b; let id, x0, y0, fired, t0 = 0; this.free.push(() => { id = undefined; el.classList.remove('on'); });
      const bas = (e, glisse) => { e.preventDefault(); if (id !== undefined) return; id = e.pointerId; try { el.setPointerCapture(id); } catch { } ({ x: x0, y: y0 } = pt(e)); fired = !!glisse; t0 = performance.now(); el.classList.add('on'); if (navigator.vibrate && this.opt.haptic) try { navigator.vibrate(8); } catch { } if (!glisse && (k === 'a' || k === 's')) this.pend = { k, t: 0, wait: k === 'a' ? 2 : 5 }; else this.press(k); this.b[k] = { h: 1 }; if (!glisse && (k === 'a' || k === 's')) this.b[k].h = 0; }; this.tomber[k] = { el, bas }; el.addEventListener('pointerdown', e => bas(e));
      const bouge = e => {
        if (e.pointerId !== id) return;
        // le pouce glisse de Saut, Garde ou Saisie vers un autre bouton : il l'enfonce sans se lever
        if (k !== 'a' && k !== 's') { for (const q in this.tomber) { const o = this.tomber[q]; if (q === k || !o.el.offsetWidth) continue; const r = o.el.getBoundingClientRect(); if (Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) < r.width * .42) { off(e); o.bas(e, true); break; } } return; }
        if (fired) return; const P = pt(e), dx = P.x - x0, dy = y0 - P.y, m = Math.hypot(dx, dy); if (m > 4 && this.pend?.k === k) this.pend.wait = 8; if (m > 14) { fired = true; const o = Math.abs(dx) > Math.abs(dy) ? { ax: Math.sign(dx), ay: 0 } : { ax: 0, ay: Math.sign(dy) }; const late = !this.pend || this.pend.k !== k; if (late && performance.now() - t0 > 320) return; this.pend = null; this.press(k, { ...o, sm: k === 'a' ? 1 : 0, late: late ? 1 : 0 }); } };
      // un glissé très rapide n'est parfois signalé qu'au lever du doigt
      el.addEventListener('pointermove', bouge); el.addEventListener('pointerup', e => { if (k === 'a' || k === 's') bouge(e); });
      const off = e => { if (e.pointerId !== id) return; id = undefined; el.classList.remove('on'); if (this.pend && this.pend.k === k) { this.press(k); this.pend = null; } if (this.b[k]) this.b[k].off = 1; }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, off);
    });
  }
  press(k, o = {}) { this.pulse[k] = { n: 3, o, gap: o.late }; if (this.b[k]) this.b[k].h = 1; else if (k === 'a' || k === 's') this.b[k] = { h: 1 }; }
  moveStick(e) { const R = this.stick.offsetWidth * .36; let { x, y } = pt(e); x -= this.cx; y -= this.cy; const m = Math.hypot(x, y); if (m > R) { if (m > R * 1.5 && !this.opt.fixed) { this.cx += x * (1 - R * 1.5 / m); this.cy += y * (1 - R * 1.5 / m); } x *= R / m; y *= R / m; } this.nub.style.transform = `translate(${x}px,${y}px)`; const u = x / R, v = -y / R, n = Math.hypot(u, v); if (n < .16) this.mv.x = this.mv.y = 0; else { const g = Math.min(1, (n - .1) / .72) / n; this.mv.x = u * g; this.mv.y = v * g; } }
  rest() { this.stick.classList.remove('on'); this.stick.style.transform = ''; }
  lache() { this.b = {}; this.pulse = {}; this.pend = null; this.mv.x = this.mv.y = 0; this.sid = undefined; for (const f of this.free) f(); this.rest(); this.nub.style.transform = ''; }
  touch() {
    const o = Z(); o.x = this.mv.x; o.y = this.mv.y;
    if (this.pend && ++this.pend.t > this.pend.wait) { const k = this.pend.k; this.pend = null; this.press(k); }
    for (const k of ['a', 's', 'j', 'd', 'g', 'u', 't']) { const b = this.b[k], p = this.pulse[k]; if (b && b.h) o[k] = 1; if (p && p.gap) { p.gap = 0; o[k] = 0; } else if (p && p.n > 0) { p.n--; o[k] = 1; if (p.o.ax !== undefined) { o.ax = p.o.ax; o.ay = p.o.ay; if (p.o.sm) o.sm = 1; } } if (b && b.off && !(p && p.n > 0) && !(this.pend && this.pend.k === k)) delete this.b[k]; }
    return o;
  }
}
export class Input extends Doigts {
  constructor(root, opt, root2) {
    super(root, opt); this.k = new Set(); this.t2 = new Doigts(root2, opt); this.deux = false; // deux : le second jeu de commandes sert au joueur 2
    // au doigt, on n'interroge les manettes qu'une fois l'une d'elles branchée : l'appel coûte cher sur Android
    this.vue = !matchMedia('(pointer:coarse)').matches; addEventListener('gamepadconnected', () => { this.vue = true; });
    addEventListener('keydown', e => { if (this.active && ['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash'].includes(e.code) && !document.querySelector('.modal:not([hidden])')) e.preventDefault(); if (e.repeat) return; this.k.add(e.code); });
    addEventListener('keyup', e => this.k.delete(e.code)); addEventListener('blur', () => this.reset()); addEventListener('gesturestart', e => e.preventDefault());
  }
  reset() { this.k.clear(); this.lache(); this.t2.lache(); }
  key(M) { const h = c => c.some(q => this.k.has(q)) ? 1 : 0, o = Z(); o.x = h(M.r) - h(M.l); o.y = h(M.up) - h(M.dn); for (const k of ['a', 's', 'j', 'd', 'g', 'u', 't']) o[k] = h(M[k]); if (h(M.sm)) o.sm = 1; return o; }
  pads() { if (!this.vue) return []; try { return [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected); } catch { return []; } }
  pad(p) { const o = Z(), J = this.opt.padA === 'j', b = i => { const v = p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > .4) ? 1 : 0, k = p.index + ':' + i; if (this.mask?.has(k)) { if (v) return 0; this.mask.delete(k); } return v; }; let x = p.axes[0] || 0, y = -(p.axes[1] || 0); if (Math.hypot(x, y) < .22) x = y = 0; o.x = x || b(15) - b(14); o.y = y || b(12) - b(13); o.a = b(J ? 2 : 0); o.s = b(1); o.j = b(J ? 0 : 2) || b(3); o.d = b(6) || b(7); o.g = b(5); o.u = b(4); o.t = b(8); const rx = p.axes[2] || 0, ry = -(p.axes[3] || 0); if (Math.hypot(rx, ry) > .6) { o.a = 1; o.sm = 1; if (Math.abs(rx) > Math.abs(ry)) { o.ax = Math.sign(rx); o.ay = 0; } else { o.ax = 0; o.ay = Math.sign(ry); } } return o; }
  mix(a, b) { const o = { ...a }; if (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y)) { o.x = b.x; o.y = b.y; } for (const k of ['a', 's', 'j', 'd', 'g', 'u', 't', 'sm']) o[k] = a[k] || b[k]; if (b.ax !== undefined) { o.ax = b.ax; o.ay = b.ay; } return o; }
  read(n, two) { // n = 0 : joueur 1, 1 : joueur 2
    const P = this.pads();
    if (n === 0) { let o = this.mix(this.touch(), this.key(K1)); if (!two) o = this.mix(o, this.key(K2)); const p = two && P.length < 2 ? null : P[0]; return p ? this.mix(o, this.pad(p)) : o; }
    let o = this.key(K2); if (this.deux) o = this.mix(this.t2.touch(), o); const q = P[1] || P[0]; return q ? this.mix(o, this.pad(q)) : o;
  }
}
