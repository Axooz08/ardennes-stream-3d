// Événements d'arène : chaque lieu se mêle du combat. Simulation pure, aucun rendu ici.
// S : la simulation ; e : { t, s (côté), touch, x[] }. Toujours annoncé avant de frapper, toujours évitable.
import { Math } from './calcul.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const vise = S => { const L = S.f.filter(f => !f.dead && !f.out && !f.env); return L.length ? clamp(L[Math.floor(S.rand() * L.length)].x, -6.8, 6.8) : 0; };
const tir = (S, type, o) => S.spawn(S.lieu, type, o);

export const EV = {
  ducale: { n: 'Le manège s’emballe !', d: 330, f(S, e, t) {
    // cinq chevaux de bois, chacun à sa hauteur ; l'anneau au bord annonce la hauteur du suivant
    if (t < 60 || (t - 60) % 46) return; const i = (t - 60) / 46, y = [.95, 3.5, .95, 5.9, 3.5][i]; if (y === undefined) return;
    S.warn(-e.s * 7.2, y - .9, 50, 'zone', 1.1); tir(S, 'cheval', { x: -e.s * 19, y, vx: e.s * .22, vy: 0, life: 190 });
  } },
  expo: { n: 'Feux de scène !', d: 330, f(S, e, t) {
    const k = t % 90; if (t >= 270) return; if (k === 20) { const a = vise(S); e.x = [a, clamp(a + 4.6, -99, 99), a - 4.6].filter(x => Math.abs(x) < 7.4); for (const x of e.x) S.warn(x, 0, 58, 'zone', 1.25); }
    if (k === 78) { for (const x of e.x || []) tir(S, 'jetfeu', { x, y: 1.3, vx: 0, vy: 0, set: 1, face: 1 }); S.emit('evs', { s: 'boom' }); }
  } },
  sedan: { n: 'La herse tombe !', d: 250, f(S, e, t) {
    const p = S.plats[2], y0 = p.y - p.vy, u = t < 62 ? 0 : t < 74 ? (t - 62) / 12 : t < 150 ? 1 : Math.max(0, 1 - (t - 150) / 90), y = p.y + (1.78 - p.y) * u * u + (t < 62 ? Math.sin(t * 1.4) * .04 : 0); p.vy = y - y0; p.y = y;
    if (t === 2) S.warn(0, 0, 62, 'zone', 1.8); if (t > 62 && t < 76) for (const x of [-.7, .7]) S.bossHit(S.lieu, x, y - 1, .85, { d: 15, a: 36, b: 54, k: 60 }); if (t === 74) S.emit('evs', { s: 'quake' });
  } },
  vieuxmoulin: { n: 'La péniche accoste !', d: 820, f(S, e, t) {
    // un quai mobile à côté du pont, et un cadeau à bord
    const p = S.plats[3], y0 = p.y - p.vy, x0 = p.x - p.vx, q = u => u * u * (3 - 2 * u), a = q(clamp(t / 150, 0, 1)), b = q(clamp((t - 660) / 150, 0, 1)), x = e.s * (34 - a * 22 + b * 22);
    p.x = x; p.vx = t < 2 ? 0 : x - x0; p.y = -1.45 + Math.sin(t * .05) * .07; p.vy = t < 2 ? 0 : p.y - y0; if (t === 150) { const g = { id: S.nid++, kind: S.rand() < .5 ? 'soin' : 'galette', x: e.s * 12, y: 6, vy: 0, life: 480 }; S.pick.push(g); S.emit('itemIn', { p: g }); } if (t === 610) S.emit('evs', { s: 'corne' }); if (t >= 819) p.x = 60;
  } },
  woinic: { n: 'Le Woinic charge !', d: 230, f(S, e, t) {
    if (t === 10) for (const x of [-6.4, -3.2, 0, 3.2, 6.4]) S.warn(x, 0, 84, 'long', 1.5); if (t === 20) S.emit('evs', { s: 'roar' });
    if (t === 62) tir(S, 'woinic', { x: -e.s * 20, y: 1.15, vx: e.s * .3, vy: 0 }); if (t > 90 && t < 160 && t % 14 === 0) S.emit('evs', { s: 'land', q: .1 });
  } },
  rocroi: { n: 'Les canons tirent !', d: 330, f(S, e, t) {
    if (t < 30 || (t - 30) % 40) return; const i = (t - 30) / 40; if (i > 5) return; const x = i % 2 ? -6.8 + S.rand() * 13.6 : vise(S), s = i % 2 ? e.s : -e.s;
    S.warn(x, 0, 64, 'zone', 1.4); S.emit('evs', { s: 'boom', q: .12 }); tir(S, 'boulet', { x: x - s * 10.2, y: 13.1, vx: s * 10.2 / 64, vy: -.2, face: s });
  } },
  bogny: { n: 'Bayard frappe le rocher !', d: 260, f(S, e, t) {
    if (t === 5 || t === 115) S.warn(0, 0, 70, 'zone', 2); if (t !== 75 && t !== 185) return;
    for (const s of [-1, 1]) tir(S, 'onde', { x: s * .9, y: .5, vx: s * .15, vy: 0, face: s }); S.emit('evs', { s: 'quake', q: .5 });
  } },
  dames: { n: 'Le chant des Dames de Meuse…', d: 330, f(S, e, t) {
    const k = t % 100; if (t >= 300) return; if (k === 12) { e.x = [vise(S), -6.6 + S.rand() * 13.2]; for (const x of e.x) S.warn(x, 0, 76, 'zone', 1.6); }
    if (k === 88) { for (const x of e.x || []) tir(S, 'chant', { x, y: 1.2, vx: 0, vy: 0, set: 1, face: 1 }); S.emit('evs', { s: 'dodo' }); }
  } },
  vieillesforges: { n: 'Coup de vent sur le lac !', d: 330, f(S, e, t) {
    S.vent = t > 50 && t < 300 ? e.s * Math.min(1, (t - 50) / 40, (300 - t) / 40) : 0; if (t === 45 || t === 170) S.emit('evs', { s: 'vent' });
    if (S.vent) for (const f of S.f) if (!f.dead && !f.out && !f.boss && !f.ledge && f.st !== 'spawn' && !f.lag) { if (!f.ground) f.x += S.vent * .036; else if (f.st !== 'crouch' && f.st !== 'shield' && S.onG(f, S.vent * .3)) f.x += S.vent * .02; }
  } },
  nichet: { n: 'Les chauves-souris s’envolent !', d: 400, f(S, e, t) {
    // trois nuées, un côté puis l'autre ; l'anneau au bord annonce le côté et la hauteur
    const B = S.proj.filter(p => p.type === 'chauve' && p.own === S.lieu); for (const p of B) p.vy = Math.cos(p.age * .085 + p.rang * .5) * .052;
    for (const p of B) for (const q of B) if (q.nue === p.nue) for (const n in p.hit) q.hit[n] = 1; // une nuée ne touche qu'une fois
    for (const p of B) e['h' + p.nue] = p.hit; const k = t % 100, i = (t - k) / 100; if (i > 2) return; const s = i % 2 ? -e.s : e.s, y = [1.5, 4.7, 1.7][i];
    if (k === 2) S.warn(-s * 7, y - .9, 66, 'zone', 1.2); if (k === 6) S.emit('evs', { s: 'chauves' });
    if (k > 11 && k < 48 && k % 7 === 5) { const r = (k - 12) / 7; tir(S, 'chauve', { x: -s * 19, y: y + (r % 2 ? .35 : -.25), vx: s * .2, vy: 0, rang: r, nue: i, hit: { ...e['h' + i] } }); }
  } },
  fonderie: { n: 'La coulée !', d: 420, f(S, e, t) {
    // la poche de fonte traverse les trois quarts de l'arène en versant : il faut courir de l'autre côté. Puis elle revient par là.
    const C = S.proj.filter(p => p.own === S.lieu && (p.type === 'coulee' || p.type === 'poche')); for (const p of C) for (const q of C) if (q.nue === p.nue) for (const n in p.hit) q.hit[n] = 1; // une coulée ne touche qu'une fois
    const k = t % 210, i = (t - k) / 210, s = i ? -e.s : e.s, x = s * 8.6; if (i > 1) return; if (k === 4) { S.warn(x - s * .9, 0, 66, 'zone', 1.3); S.warn(x - s * 4, 0, 66, 'zone', .8); S.emit('evs', { s: 'poche' }); }
    if (k === 70) { for (let j = 0; j < 5; j++) tir(S, j === 4 ? 'poche' : 'coulee', { x, y: .7 + j * 1.6, vx: -s * .085, vy: 0, nue: i, bas: !j, hit: {} }); S.emit('evs', { s: 'coule' }); }
  } },
  mezieres: { n: 'Les cloches se décrochent !', d: 340, f(S, e, t) {
    if (t < 30 || (t - 30) % 44) return; const i = (t - 30) / 44; if (i > 5) return; const x = i % 2 ? -7 + S.rand() * 14 : vise(S); S.warn(x, 0, 62, 'zone', 1.4); S.emit('evs', { s: 'cloche' }); tir(S, 'cloche', { x, y: 13.4, vx: 0, vy: -.2, face: 1 });
  } },
};

export function evenement(S) {
  const E = EV[S.stage.id]; if (!S.eve) { if (S.over || --S.evT > 0) return; S.eve = { t: 0, s: S.rand() < .5 ? -1 : 1 }; S.lieu.touch = {}; S.emit('evt', { n: E.n }); }
  const e = S.eve; E.f(S, e, e.t++); if (e.t > E.d) { S.eve = null; S.vent = 0; S.evT = 1250 + S.rand() * 500; }
}
