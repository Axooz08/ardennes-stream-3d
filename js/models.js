// Combattants 3D : chargement, tenues, squelette, poses ; et petites briques de géométrie pour le reste du jeu.
import * as THREE from '../lib/three.module.min.js';
import { RoundedBoxGeometry } from '../lib/RoundedBoxGeometry.js';
import { charById } from './data.js';
import { RIGS } from './rigs.js';

const D = Math.PI / 180, V = THREE.Vector3;
export const INK = 0x2a1230;
const grad = new THREE.DataTexture(new Uint8Array([120, 190, 255, 255].flatMap(v => [v, v, v, 255])), 4, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
// dégradé doux pour les personnages : trois paliers fondus, sans cassure sur les plis
const soft = new THREE.DataTexture(new Uint8Array([112, 124, 176, 226, 248, 255, 255, 255].flatMap(v => [v, v, v, 255])), 8, 1); soft.minFilter = soft.magFilter = THREE.LinearFilter; soft.needsUpdate = true;
export const toon = o => new THREE.MeshToonMaterial({ gradientMap: grad, ...o });
// liseré lumineux : détache les combattants du décor
export function rim(m) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimF = 1. - max(0., dot(normalize(vViewPosition), normal)); outgoingLight += (diffuseColor.rgb * .42 + .06) * smoothstep(.6, .86, rimF) * step(-.1, normal.y);
#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'rim'; return m;
}

// — Petites briques —
const sph = (r, a = 18, b = 14) => new THREE.SphereGeometry(r, a, b);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
const box = (x, y, z, r = .06) => new RoundedBoxGeometry(x, y, z, 3, Math.min(r, x / 2, y / 2, z / 2));
const cyl = (a, b, h, n = 18) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n);
const tor = (R, r, arc = Math.PI * 2) => new THREE.TorusGeometry(R, r, 8, 24, arc);
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 24);
function crescent(R, r, off, depth) {
  const s = new THREE.Shape(); s.absarc(0, 0, R, -2.2, 2.2, false);
  const a = Math.atan2(R * Math.sin(2.2), R * Math.cos(2.2) - off), rr = Math.hypot(R * Math.sin(2.2), R * Math.cos(2.2) - off); void r;
  s.absarc(off, 0, rr, a, -a, true);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 20 }); g.translate(0, 0, -depth / 2); return g;
}
export function merge(list) {
  // fusionne des géométries (position, normale, couleur) en une seule ; seules les pièces sans index passent par la soudure
  let n = 0, t = 0; const gs = list.map(g => { const q = g.index ? g : weld(g); n += q.attributes.position.count; t += q.index.count; return q; });
  const out = new THREE.BufferGeometry(), ix = new (n > 65535 ? Uint32Array : Uint16Array)(t);
  for (const k of ['position', 'normal', 'color']) {
    const a = new Float32Array(n * 3); let o = 0; for (const g of gs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, 3));
  }
  let b = 0, o = 0; for (const g of gs) { const q = g.index.array; for (let i = 0; i < q.length; i++) ix[o++] = q[i] + b; b += g.attributes.position.count; }
  out.setIndex(new THREE.BufferAttribute(ix, 1)); return out;
}
// une boîte arrondie se calcule une fois par taille, puis se copie
const boites = new Map();
export function rbox(x, y, z, r, s) {
  const k = [x, y, z, r, s].map(v => v.toFixed(3)).join(); let g = boites.get(k); if (!g) { g = weld(tint(new RoundedBoxGeometry(x, y, z, s, r), '#fff')); if (boites.size > 400) boites.clear(); boites.set(k, g); } return g.clone();
}
// Soude les sommets identiques : trois à quatre fois moins de calculs pour la puce graphique
function weld(g, extra) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, n = P.length / 3, B = extra;
  let size = 1; while (size < n * 2) size <<= 1; const tab = new Int32Array(size).fill(-1), map = new Uint32Array(n), keep = new Uint32Array(n); let m = 0;
  const Q = new Int32Array(n * 9); for (let v = 0, i = 0, o = 0; v < n; v++, i += 3) for (let k = 0; k < 3; k++) { Q[o++] = Math.round(P[i + k] * 5000); Q[o++] = Math.round(N[i + k] * 60); Q[o++] = Math.round(C[i + k] * 250); }
  for (let v = 0; v < n; v++) {
    const i = v * 9; let h = 17; for (let k = 0; k < 9; k++) h = Math.imul(h, 31) + Q[i + k] | 0; if (B) h = Math.imul(h, 31) + B[v] | 0;
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; let s = h & size - 1;
    for (; ;) {
      const o = tab[s]; if (o < 0) { tab[s] = m; keep[m] = v; map[v] = m++; break; }
      const j = keep[o] * 9; let k = !B || B[keep[o]] === B[v] ? 0 : 99; while (k < 9 && Q[i + k] === Q[j + k]) k++;
      if (k === 9) { map[v] = o; break; } s = s + 1 & size - 1;
    }
  }
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { const a = g.attributes[k].array, b = new Float32Array(m * 3); for (let v = 0; v < m; v++) { const i = keep[v] * 3; b[v * 3] = a[i]; b[v * 3 + 1] = a[i + 1]; b[v * 3 + 2] = a[i + 2]; } out.setAttribute(k, new THREE.BufferAttribute(b, 3)); }
  if (B) { const a = new Uint16Array(m * 4), w = new Float32Array(m * 4); for (let v = 0; v < m; v++) { a[v * 4] = B[keep[v]]; w[v * 4] = 1; } out.setAttribute('skinIndex', new THREE.BufferAttribute(a, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); }
  // les triangles écrasés par la soudure disparaissent
  const ix = []; for (let v = 0; v < n; v += 3) { const a = map[v], b = map[v + 1], c = map[v + 2]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
  out.setIndex(new THREE.BufferAttribute(m > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); return out;
}
// Réunit les pièces de chaque articulation en un seul maillage à squelette rigide
export function rig(parts, names) {
  const gs = [], b = []; for (const j in parts) for (const g of parts[j]) { gs.push(g); const n = g.attributes.position.count, k = names.indexOf(j); for (let i = 0; i < n; i++) b.push(k); }
  let n = 0; for (const g of gs) n += g.attributes.position.count; const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(n * 3); let o = 0; for (const g of gs) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, 3)); }
  return weld(out, b);
}
export function tint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function place(g, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const S = Array.isArray(s) ? new V(...s) : new V(s, s, s);
  g.applyMatrix4(_m.compose(new V(...p), _q.setFromEuler(_e.set(r[0] * D, r[1] * D, r[2] * D)), S)); return g;
}
export function outlineMat(t = .03, back = 0) {
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position) + normal * ${t.toFixed(4)};`); };
  if (back) { const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
mvPosition.z -= ${back.toFixed(3)}; gl_Position = projectionMatrix * mvPosition;`); }; }
  m.customProgramCacheKey = () => 'ol' + t + '_' + back; return m;
}

const JN = ['hip', 'tor', 'head', 'aL', 'fL', 'aR', 'fR', 'lL', 'sL', 'lR', 'sR'];
const BN = JN, K = 1 / 20000;
// — Personnages : un maillage texturé par combattant, chargé à la demande —
const packs = new Map(), skinsT = new Map(), IDENT = new THREE.Matrix4();
// deux téléchargements à la fois : tout demander ensemble faisait tout arriver à la fin. Ce qui va être affiché passe devant ce qu'on prépare.
const attente = []; let encours = 0;
const suivant = () => { while (encours < 2 && attente.length) { const t = attente.shift(); let libre = 0; const fini = () => { if (!libre) { libre = 1; encours--; suivant(); } }; encours++; t.go().then(fini, fini); setTimeout(fini, 9000); /* un téléchargement bloqué ne retient pas les autres */ } };
const file = (id, go, vite) => new Promise((ok, ko) => { attente[vite ? 'unshift' : 'push']({ id, go: () => { const q = go(); q.then(ok, ko); return q; } }); suivant(); });
export function loadPerso(id, vite) {
  let p = packs.get(id); if (p) { const i = vite ? attente.findIndex(t => t.id === id) : -1; if (i > 0) attente.unshift(...attente.splice(i, 1)); return p; }
  const img = () => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(id)); i.src = `persos/${id}.webp`; });
  const get = () => Promise.all([fetch(`persos/${id}.json`).then(r => { if (!r.ok) throw new Error(id); return r.json(); }), img()]);
  p = file(id, () => get().catch(() => new Promise(r => setTimeout(r, 900)).then(get)), vite).then(([j, im]) => {
    const raw = atob(j.b), u = new Uint8Array(raw.length); for (let i = 0; i < u.length; i++) u[i] = raw.charCodeAt(i);
    const at = (k, T) => new T(u.buffer, j.parts[k][0], j.parts[k][1] / T.BYTES_PER_ELEMENT);
    const geo = (o, uv) => {
      const g = new THREE.BufferGeometry(), P = at(o + 'p', Int16Array), n = P.length / 3, F = new Float32Array(P.length), b2 = at(o + 'i', Uint8Array), w2 = at(o + 'w', Uint8Array), bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4);
      for (let i = 0; i < F.length; i++) F[i] = P[i] * K; for (let i = 0; i < n; i++) { bi[i * 4] = b2[i * 2]; bi[i * 4 + 1] = b2[i * 2 + 1]; bw[i * 4] = w2[i * 2]; bw[i * 4 + 1] = w2[i * 2 + 1]; }
      g.setAttribute('position', new THREE.BufferAttribute(F, 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(o + 'n', Int8Array), 3, true)); if (uv) g.setAttribute('uv', new THREE.BufferAttribute(at('u', Uint16Array), 2, true));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(bi, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(bw, 4, true)); g.setIndex(new THREE.BufferAttribute(at(o + 'f', Uint16Array), 1)); return g;
    };
    const G = { id, im, solid: geo('', 1), line: geo('o'), inv: BN.map((_, i) => new THREE.Matrix4().fromArray(j.inv, i * 16)) }; loaded.set(id, G); return G;
  }).catch(e => { packs.delete(id); throw e; });
  packs.set(id, p); return p;
}
const loaded = new Map(); export const ready = id => loaded.has(id);
// Tenues : on ne recolore que le vêtement (os choisis), jamais la peau ni le visage
function mask(G, bones) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }), g = G.solid, ix = g.index.array, uv = g.attributes.uv.array, bi = g.attributes.skinIndex.array, ok = new Set(bones.map(b => BN.indexOf(b)));
  x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.beginPath();
  for (let i = 0; i < ix.length; i += 3) { if (!ok.has(bi[ix[i] * 4]) || !ok.has(bi[ix[i + 1] * 4]) || !ok.has(bi[ix[i + 2] * 4])) continue; for (let k = 0; k < 3; k++) { const v = ix[i + k] * 2; x[k ? 'lineTo' : 'moveTo'](uv[v] / 65535 * 256, uv[v + 1] / 65535 * 256); } x.closePath(); }
  x.fill(); x.stroke(); return x.getImageData(0, 0, 256, 256).data;
}
const TX = 768;
function paint(G, look, col) {
  const c = document.createElement('canvas'); c.width = c.height = TX; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(G.im, 0, 0, TX, TX); if (!col) return c;
  G.mask ||= mask(G, look.on || ['tor', 'aL', 'aR', 'fL', 'fR']); const M = G.mask, D = x.getImageData(0, 0, TX, TX), d = D.data, t = new THREE.Color(col).convertLinearToSRGB(), R = t.r * 255, V_ = t.g * 255, B = t.b * 255, gain = look.gain || 1.35, lift = look.lift ?? .3;
  for (let i = 0; i < d.length; i += 4) {
    const px = i >> 2, m = M[((px / TX * 256 / TX | 0) * 256 + (px % TX * 256 / TX | 0)) * 4 + 3]; if (m < 90) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0;
    // peau : orangée, clarté moyenne
    if (!look.all && r > g && g >= b * .92 && r > 95 && sat > .18 && sat < .72 && (g - b) < (r - b) * .72) continue;
    if (look.dark && (hi > look.dark || sat > .75 && hi > 60)) continue; if (look.color && sat < look.color) continue;
    const L = Math.min(1.25, lift + (r * .3 + g * .59 + b * .11) / 255 * gain); d[i] = R * L; d[i + 1] = V_ * L; d[i + 2] = B * L;
  }
  x.putImageData(D, 0, 0); return c;
}
function skinTex(G, ch, skin) {
  const key = G.id + skin; let t = skinsT.get(key);
  if (t) { skinsT.delete(key); skinsT.set(key, t); } else {
    t = new THREE.CanvasTexture(paint(G, ch.look || {}, skin ? ch.skins[skin][0] : 0)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.users = 0; skinsT.set(key, t);
    for (const [k, o] of skinsT) { if (skinsT.size <= 10) break; if (!o.users && k !== key) { o.dispose(); skinsT.delete(k); } } // la mémoire du téléphone est comptée
  }
  return t;
}
export class Model {
  constructor(id, skin = 0, scale = 1) {
    const ch = charById(id); this.ch = ch; this.h = ch.h; this.id = id; const J0 = RIGS[id], s = this.k = ch.h * (ch.size || 1.06), S = v => Array.isArray(v) ? v.map(a => a * s) : v * s, J = this.J = {}; for (const k in J0) J[k] = S(J0[k]);
    this.mat = rim(toon({ side: THREE.DoubleSide, gradientMap: soft })); this.omat = outlineMat(.02 / s, .16);
    this.root = new THREE.Group(); this.yaw = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.yaw); this.yaw.add(this.body);
    this.root.scale.setScalar(scale); this.mid = ch.h * .5; this.body.position.y = this.mid;
    const inner = new THREE.Group(); inner.position.y = -this.mid; this.body.add(inner);
    const n = this.n = {}; for (const j of JN) n[j] = new THREE.Group();
    inner.add(n.hip); n.hip.position.set(...J.hip); n.hip.add(n.tor, n.lL, n.lR); n.tor.position.set(...J.tor); n.tor.add(n.head, n.aL, n.aR); n.head.position.set(...J.head);
    n.aL.position.set(...J.shL); n.aR.position.set(...J.shR); n.aL.add(n.fL); n.aR.add(n.fR); n.fL.position.y = n.fR.position.y = -J.ua;
    n.lL.position.set(...J.legL); n.lR.position.set(...J.legR); n.lL.add(n.sL); n.lR.add(n.sR); n.sL.position.y = n.sR.position.y = -J.ul;
    this.cur = {}; for (const j of JN) this.cur[j] = [0, 0, 0]; this.cur.root = [0, 0, 0]; this.cur.py = 0;
    this.sq = 0; this.sqv = 0; this.y = Math.PI / 2; this.time = Math.random() * 9; this.phase = 0; this.spin = 0; this.flashT = 0; this.stretch = 0;
    const G = loaded.get(id); if (G) this.dress(G, skin); else { this.wait = this.viens(id, skin); setTimeout(() => this.silhouette(skin), 12000); }
  }
  // réseau coupé : on réessaie sans fin, et une silhouette de sa couleur évite un combattant invisible
  viens(id, skin) { return loadPerso(id, 1).then(g => { if (!this.gone) this.dress(g, skin); }, () => { this.ko = 1; this.silhouette(skin); setTimeout(() => this.gone || this.viens(id, skin), 3000); }); }
  silhouette(skin) { if (this.gone || this.skin || this.prov) return; const h = this.ch.h, r = h * .2; this.prov = new THREE.Mesh(new THREE.CapsuleGeometry(r, h - r * 2, 4, 10), toon({ color: (this.ch.skins[skin] || this.ch.skins[0])[0] })); this.prov.castShadow = true; this.body.add(this.prov); }
  dress(G, skin) {
    if (this.prov) { this.body.remove(this.prov); this.prov.geometry.dispose(); this.prov.material.dispose(); this.prov = null; }
    // deux appels de dessin par combattant : corps et contour. Les os sont à l'échelle du monde, le maillage à la hauteur 1.
    this.tex = skinTex(G, this.ch, skin); this.tex.users++; this.mat.map = this.tex; this.mat.needsUpdate = true; const k = new THREE.Matrix4().makeScale(this.k, this.k, this.k);
    this.skel = new THREE.Skeleton(JN.map(j => this.n[j]), G.inv.map(m => k.clone().multiply(m)));
    [[G.solid, this.mat], [G.line, this.omat]].forEach(([g, mat], i) => { const m = new THREE.SkinnedMesh(g, mat); m.bind(this.skel, IDENT); m.frustumCulled = false; m.castShadow = i === 1; this.root.add(m); if (!i) this.skin = m; });
  }
  apply(p, rate) {
    for (const j of JN) { const c = this.cur[j], t = p[j] || Z; for (let i = 0; i < 3; i++) c[i] += ((t[i] || 0) - c[i]) * rate; this.n[j].rotation.set(c[0] * D, c[1] * D, c[2] * D); }
    this.cur.py += ((p.py || 0) - this.cur.py) * rate; const J = this.J; this.n.hip.position.y = J.foot + (J.ul + J.ll) * (1 + this.cur.py);
    const r = this.cur.root, t = p.root || Z; for (let i = 0; i < 3; i++) r[i] += ((t[i] || 0) - r[i]) * rate;
  }
  finish(dt, face, spinX = 0, spinY = 0) {
    const want = (face > 0 ? 1 : -1) * 62 * D; this.y += (want - this.y) * Math.min(1, dt * 22); this.yaw.rotation.y = this.y;
    const r = this.cur.root; this.body.rotation.set(r[0] * D + spinX, r[1] * D + spinY, r[2] * D);
    this.sqv += (-this.sq * 420 - this.sqv * 24) * Math.min(dt, .03); this.sq += this.sqv * Math.min(dt, .03);
    const s = Math.max(-.4, Math.min(.4, this.sq)) + this.stretch; this.body.scale.set(1 - s * .55, 1 + s, 1 - s * .55); this.body.position.y = this.mid * (1 + Math.min(0, s));
    this.flashT = Math.max(0, this.flashT - dt);
  }
  dispose() { this.gone = 1; this.prov?.geometry.dispose(); this.skel?.dispose(); this.mat.dispose(); this.omat.dispose(); if (this.tex) this.tex.users--; }
}
const Z = [0, 0, 0];

// — Poses (degrés). Négatif sur x : le membre part vers l'avant. —
const idle = { tor: [7, -14, 0], head: [-4, 12, 0], aL: [-48, 0, 14], fL: [-78, 0, 0], aR: [-22, 0, -16], fR: [-84, 0, 0], lL: [-20, 0, 5], sL: [22, 0, 0], lR: [14, 0, -5], sR: [20, 0, 0], py: -.04 };
const mk = (o, b = idle) => ({ ...b, ...o });
const P = {
  idle,
  jump: mk({ tor: [-6, 0, 0], head: [-14, 0, 0], aL: [-150, 0, 20], fL: [-20, 0, 0], aR: [30, 0, -24], fR: [-40, 0, 0], lL: [-70, 0, 4], sL: [80, 0, 0], lR: [12, 0, -4], sR: [24, 0, 0], py: 0 }),
  fall: mk({ tor: [10, 0, 0], head: [10, 0, 0], aL: [-70, 0, 70], fL: [-30, 0, 0], aR: [-60, 0, -70], fR: [-30, 0, 0], lL: [-34, 0, 8], sL: [46, 0, 0], lR: [-6, 0, -8], sR: [34, 0, 0], py: 0 }),
  crouch: mk({ tor: [34, 0, 0], head: [-26, 0, 0], aL: [-50, 0, 16], aR: [-40, 0, -16], lL: [-88, 0, 12], sL: [118, 0, 0], lR: [-64, 0, -12], sR: [118, 0, 0], py: -.42 }),
  land: mk({ tor: [28, 0, 0], head: [-16, 0, 0], aL: [-10, 0, 50], aR: [-10, 0, -50], fL: [-30, 0, 0], fR: [-30, 0, 0], lL: [-66, 0, 12], sL: [92, 0, 0], lR: [-50, 0, -12], sR: [92, 0, 0], py: -.28 }),
  shield: mk({ tor: [14, 0, 0], head: [6, 0, 0], aL: [-86, -30, 6], fL: [-100, 0, 0], aR: [-86, 30, -6], fR: [-100, 0, 0], lL: [-34, 0, 10], sL: [46, 0, 0], lR: [-6, 0, -10], sR: [36, 0, 0], py: -.12 }),
  hit: mk({ tor: [-34, 16, 0], head: [-30, 0, 10], aL: [-60, 0, 60], fL: [-20, 0, 0], aR: [-40, 0, -76], fR: [-20, 0, 0], lL: [-54, 0, 10], sL: [30, 0, 0], lR: [-20, 0, -14], sR: [50, 0, 0], root: [-14, 0, 0], py: 0 }),
  tumble: mk({ tor: [26, 0, 0], head: [20, 0, 0], aL: [-120, 0, 60], fL: [-20, 0, 0], aR: [-90, 0, -80], fR: [-20, 0, 0], lL: [-70, 0, 18], sL: [60, 0, 0], lR: [-30, 0, -18], sR: [80, 0, 0], py: 0 }),
  down: mk({ tor: [-4, 0, 0], head: [-10, 0, 0], aL: [-20, 0, 80], fL: [0, 0, 0], aR: [-20, 0, -80], fR: [0, 0, 0], lL: [-14, 0, 14], sL: [20, 0, 0], lR: [0, 0, -14], sR: [6, 0, 0], root: [-88, 0, 0], py: 0 }),
  ledge: mk({ tor: [-6, 0, 0], head: [-26, 0, 0], aL: [-172, 0, 6], fL: [-8, 0, 0], aR: [-172, 0, -6], fR: [-8, 0, 0], lL: [-26, 0, 4], sL: [40, 0, 0], lR: [8, 0, -4], sR: [22, 0, 0], py: 0 }),
  hold: mk({ tor: [8, 0, 0], aL: [-88, -10, 4], fL: [-12, 0, 0], aR: [-88, 10, -4], fR: [-12, 0, 0] }),
  dizzy: mk({ tor: [22, 0, 0], head: [26, 0, 18], aL: [-6, 0, 12], fL: [-14, 0, 0], aR: [-6, 0, -12], fR: [-14, 0, 0] }),
  win: mk({ tor: [-10, 0, 0], head: [-14, 0, 0], aL: [-168, 0, 22], fL: [-14, 0, 0], aR: [-40, 0, -46], fR: [-96, 0, 0], lL: [-4, 0, 10], sL: [4, 0, 0], lR: [6, 0, -10], sR: [4, 0, 0], py: 0 }),
  clap: mk({ tor: [6, 0, 0], head: [10, 0, 0], aL: [-62, -30, 0], fL: [-60, 0, 0], aR: [-62, 30, 0], fR: [-60, 0, 0], lL: [0, 0, 5], sL: [0, 0, 0], lR: [0, 0, -5], sR: [0, 0, 0], py: 0 }),
  lose: mk({ tor: [40, 0, 0], head: [34, 0, 0], aL: [-34, 0, 4], fL: [-6, 0, 0], aR: [-34, 0, -4], fR: [-6, 0, 0], lL: [-20, 0, 6], sL: [30, 0, 0], lR: [-14, 0, -6], sR: [30, 0, 0], py: -.06 }),
};
// Attaques : [préparation, impact, options]
const legsWide = { lL: [-46, 0, 8], sL: [40, 0, 0], lR: [36, 0, -8], sR: [10, 0, 0], py: -.1 };
const A = {
  jabR: [mk({ tor: [4, -44, 0], aR: [50, 0, -20], fR: [-120, 0, 0] }), mk({ tor: [12, 44, 0], head: [0, -36, 0], aR: [-92, 0, -4], fR: [0, 0, 0], aL: [-20, 0, 20], fL: [-110, 0, 0], ...legsWide })],
  jabL: [mk({ tor: [4, 44, 0], aL: [50, 0, 20], fL: [-120, 0, 0] }), mk({ tor: [12, -44, 0], head: [0, 36, 0], aL: [-92, 0, 4], fL: [0, 0, 0], aR: [-20, 0, -20], fR: [-110, 0, 0], ...legsWide })],
  punch: [mk({ tor: [-6, -66, 0], aR: [64, 0, -34], fR: [-110, 0, 0], py: -.16 }), mk({ tor: [22, 62, 0], head: [-6, -50, 0], aR: [-94, 0, 0], fR: [0, 0, 0], aL: [40, 0, 26], ...legsWide, py: -.16 })],
  airpunch: [mk({ tor: [-16, -50, 0], aR: [-190, 0, -20], fR: [-60, 0, 0], ...P.jump.lL && { lL: [-60, 0, 0], sL: [80, 0, 0] } }), mk({ tor: [30, 50, 0], aR: [-64, 0, 0], fR: [0, 0, 0], aL: [40, 0, 40], lL: [-20, 0, 0], sL: [70, 0, 0], lR: [40, 0, 0], sR: [40, 0, 0] })],
  kick: [mk({ tor: [-8, -30, 0], lR: [-70, 0, 0], sR: [120, 0, 0] }), mk({ tor: [-26, 30, 0], head: [10, 0, 0], lR: [-100, 0, 0], sR: [4, 0, 0], lL: [10, 0, 0], sL: [8, 0, 0], aL: [-30, 0, 60], aR: [20, 0, -60], py: 0 })],
  backkick: [mk({ tor: [26, 0, 0], lR: [-60, 0, 0], sR: [120, 0, 0] }), mk({ tor: [52, 0, 0], head: [-30, 0, 0], lR: [86, 0, 0], sR: [0, 0, 0], lL: [60, 0, 0], sL: [70, 0, 0], aL: [-60, 0, 30], aR: [-60, 0, -30], py: 0 })],
  low: [mk({ ...P.crouch, lR: [-60, 0, 0], sR: [130, 0, 0] }), mk({ ...P.crouch, tor: [8, 0, 0], head: [0, 0, 0], lR: [-98, 0, 0], sR: [6, 0, 0], aL: [30, 0, 30], aR: [30, 0, -30], py: -.5 })],
  upper: [mk({ tor: [26, -40, 0], aR: [30, 0, -10], fR: [-70, 0, 0], py: -.25, lL: [-60, 0, 0], sL: [80, 0, 0], lR: [-30, 0, 0], sR: [70, 0, 0] }), mk({ tor: [-16, 40, 0], head: [-24, 0, 0], aR: [-178, 0, -4], fR: [0, 0, 0], aL: [20, 0, 20], lL: [-8, 0, 0], sL: [6, 0, 0], lR: [10, 0, 0], sR: [4, 0, 0], py: .06 })],
  airup: [mk({ tor: [20, 0, 0], lL: [-60, 0, 0], sL: [90, 0, 0], lR: [-60, 0, 0], sR: [90, 0, 0] }), mk({ tor: [-20, 0, 0], head: [-30, 0, 0], aL: [-176, 0, 8], fL: [0, 0, 0], aR: [-176, 0, -8], fR: [0, 0, 0], lL: [20, 0, 6], sL: [30, 0, 0], lR: [30, 0, -6], sR: [40, 0, 0], py: 0 })],
  heavy: [mk({ tor: [-24, -70, 0], head: [10, 50, 0], aR: [70, 0, -60], fR: [-90, 0, 0], aL: [-70, 0, 20], lL: [-40, 0, 0], sL: [20, 0, 0], lR: [30, 0, 0], sR: [50, 0, 0], py: -.2 }), mk({ tor: [38, 76, 0], head: [-20, -60, 0], aR: [-96, 0, 6], fR: [0, 0, 0], aL: [60, 0, 40], fL: [-40, 0, 0], lL: [-64, 0, 6], sL: [60, 0, 0], lR: [54, 0, -6], sR: [4, 0, 0], py: -.24, root: [6, 0, 0] })],
  upheavy: [mk({ ...P.crouch, aL: [30, 0, 30], aR: [30, 0, -30], fL: [-20, 0, 0], fR: [-20, 0, 0] }), mk({ tor: [-18, 0, 0], head: [-26, 0, 0], aL: [-182, 0, 16], fL: [-6, 0, 0], aR: [-182, 0, -16], fR: [-6, 0, 0], lL: [-4, 0, 10], sL: [0, 0, 0], lR: [6, 0, -10], sR: [0, 0, 0], py: .1 })],
  split: [mk({ ...P.crouch, tor: [10, 0, 0] }), mk({ tor: [6, 0, 0], aL: [-40, 0, 80], fL: [0, 0, 0], aR: [-40, 0, -80], fR: [0, 0, 0], lL: [-88, 0, 0], sL: [0, 0, 0], lR: [84, 0, 0], sR: [0, 0, 0], py: -.66 })],
  spinair: [mk({ tor: [10, 0, 0], aL: [-40, 0, 60], aR: [-40, 0, -60], lL: [-50, 0, 0], sL: [90, 0, 0] }), mk({ tor: [6, 0, 0], aL: [0, 0, 92], fL: [0, 0, 0], aR: [0, 0, -92], fR: [0, 0, 0], lL: [-40, 0, 24], sL: [20, 0, 0], lR: [10, 0, -30], sR: [40, 0, 0], py: 0 }), { sy: 2 }],
  spinup: [mk({ ...P.crouch }), mk({ tor: [-4, 0, 0], head: [-20, 0, 0], aL: [-170, 0, 40], fL: [0, 0, 0], aR: [-170, 0, -40], fR: [0, 0, 0], lL: [4, 0, 4], sL: [10, 0, 0], lR: [8, 0, -4], sR: [20, 0, 0], py: 0 }), { sy: 4 }],
  stomp: [mk({ tor: [30, 0, 0], lL: [-100, 0, 8], sL: [120, 0, 0], lR: [-100, 0, -8], sR: [120, 0, 0], aL: [-150, 0, 40], aR: [-150, 0, -40] }), mk({ tor: [6, 0, 0], head: [20, 0, 0], lL: [-4, 0, 3], sL: [0, 0, 0], lR: [-4, 0, -3], sR: [0, 0, 0], aL: [-60, 0, 90], fL: [-10, 0, 0], aR: [-60, 0, -90], fR: [-10, 0, 0], py: .08 })],
  slam: [mk({ tor: [-20, 0, 0], aL: [-190, 0, 14], fL: [-20, 0, 0], aR: [-190, 0, -14], fR: [-20, 0, 0], lL: [-50, 0, 0], sL: [70, 0, 0], lR: [-20, 0, 0], sR: [60, 0, 0] }), mk({ tor: [52, 0, 0], head: [-30, 0, 0], aL: [-70, 0, 10], fL: [0, 0, 0], aR: [-70, 0, -10], fR: [0, 0, 0], lL: [-80, 0, 16], sL: [100, 0, 0], lR: [-50, 0, -16], sR: [100, 0, 0], py: -.38 })],
  shoulder: [mk({ tor: [-10, -30, 0], aR: [30, 0, -30], py: -.14 }), mk({ tor: [36, 66, 0], head: [-10, -50, 0], aR: [-30, 0, -26], fR: [-116, 0, 0], aL: [46, 0, 30], fL: [-40, 0, 0], lL: [-60, 0, 0], sL: [50, 0, 0], lR: [60, 0, 0], sR: [20, 0, 0], py: -.14, root: [12, 0, 0] })],
  headbutt: [mk({ tor: [-34, 0, 0], head: [-20, 0, 0], aL: [40, 0, 30], aR: [40, 0, -30], lL: [-30, 0, 0], sL: [30, 0, 0], lR: [20, 0, 0], sR: [40, 0, 0], py: -.16 }), mk({ tor: [64, 0, 0], head: [-10, 0, 0], aL: [70, 0, 30], fL: [-10, 0, 0], aR: [70, 0, -30], fR: [-10, 0, 0], ...legsWide, root: [14, 0, 0] })],
  headup: [mk({ ...P.crouch, tor: [44, 0, 0] }), mk({ tor: [-30, 0, 0], head: [-10, 0, 0], aL: [30, 0, 40], aR: [30, 0, -40], fL: [0, 0, 0], fR: [0, 0, 0], lL: [4, 0, 6], sL: [0, 0, 0], lR: [14, 0, -6], sR: [0, 0, 0], py: .14 })],
  spit: [mk({ tor: [-28, 0, 0], head: [-10, 0, 0], aL: [-30, 0, 60], aR: [-30, 0, -60], py: -.06 }), mk({ tor: [30, 0, 0], head: [-14, 0, 0], aL: [40, 0, 50], fL: [-20, 0, 0], aR: [40, 0, -50], fR: [-20, 0, 0], ...legsWide })],
  burst: [mk({ ...P.crouch, aL: [-80, -20, 0], fL: [-130, 0, 0], aR: [-80, 20, 0], fR: [-130, 0, 0] }), mk({ tor: [-14, 0, 0], head: [-20, 0, 0], aL: [-30, 0, 110], fL: [0, 0, 0], aR: [-30, 0, -110], fR: [0, 0, 0], lL: [-20, 0, 34], sL: [10, 0, 0], lR: [-10, 0, -34], sR: [10, 0, 0], py: 0 })],
  roar: [mk({ ...P.crouch }), mk({ tor: [-26, 0, 0], head: [-30, 0, 0], aL: [-150, 0, 50], fL: [-30, 0, 0], aR: [-150, 0, -50], fR: [-30, 0, 0], lL: [-20, 0, 16], sL: [20, 0, 0], lR: [6, 0, -16], sR: [14, 0, 0], py: -.04 })],
  roll: [mk({ ...P.crouch }), mk({ tor: [40, 0, 0], head: [40, 0, 0], aL: [-80, 0, 10], fL: [-100, 0, 0], aR: [-80, 0, -10], fR: [-100, 0, 0], lL: [-110, 0, 4], sL: [120, 0, 0], lR: [-110, 0, -4], sR: [120, 0, 0], py: 0 }), { sx: 3 }],
  grab: [mk({ tor: [-4, -20, 0], aL: [-30, 0, 40], aR: [-30, 0, -40] }), mk({ tor: [30, 0, 0], head: [-16, 0, 0], aL: [-92, -8, 10], fL: [0, 0, 0], aR: [-92, 8, -10], fR: [0, 0, 0], ...legsWide })],
  guard: [mk({ tor: [6, -30, 0], aR: [-110, 40, 0], fR: [-50, 0, 0], aL: [-70, -20, 0], fL: [-90, 0, 0], ...legsWide }), mk({ tor: [6, -34, 0], aR: [-116, 44, 0], fR: [-50, 0, 0], aL: [-74, -20, 0], fL: [-90, 0, 0], ...legsWide })],
  cannon: [mk({ tor: [-10, 0, 0], aL: [40, 0, 40], aR: [40, 0, -40], ...legsWide }), mk({ tor: [16, 0, 0], head: [-10, 0, 0], aL: [-92, -10, 2], fL: [0, 0, 0], aR: [-92, 10, -2], fR: [0, 0, 0], ...legsWide, py: -.2 })],
  barrage: [mk({ tor: [0, -30, 0] }), mk({ tor: [20, 0, 0], ...legsWide }), { flurry: 1 }],
  tail: [mk({ tor: [10, 60, 0] }), mk({ tor: [34, 0, 0], head: [-24, 0, 0], lL: [-40, 0, 0], sL: [50, 0, 0], lR: [10, 0, 0], sR: [20, 0, 0], aL: [-20, 0, 60], aR: [-20, 0, -60], py: -.1 }), { sy: .5 }],
  slide: [mk({ ...P.crouch }), mk({ root: [-62, 0, 0], tor: [26, 0, 0], head: [30, 0, 0], lL: [-20, 0, 6], sL: [0, 0, 0], lR: [-34, 0, -6], sR: [16, 0, 0], aL: [30, 0, 60], fL: [0, 0, 0], aR: [30, 0, -60], fR: [0, 0, 0], py: -.3 })],
  slashA: [mk({ tor: [-10, -60, 0], aR: [-170, 0, -50], fR: [-40, 0, 0] }), mk({ tor: [24, 50, 0], head: [0, -36, 0], aR: [-52, 20, 20], fR: [-6, 0, 0], aL: [30, 0, 40], ...legsWide })],
  slashB: [mk({ tor: [6, 60, 0], aR: [-80, 60, 40], fR: [-60, 0, 0] }), mk({ tor: [14, -30, 0], head: [0, 20, 0], aR: [-92, -20, -12], fR: [0, 0, 0], aL: [10, 0, 50], ...legsWide })],
  slashU: [mk({ tor: [30, -40, 0], aR: [10, 0, -20], fR: [-20, 0, 0], py: -.2 }), mk({ tor: [-20, 30, 0], head: [-26, 0, 0], aR: [-196, 0, -8], fR: [0, 0, 0], aL: [10, 0, 40], lL: [-10, 0, 0], sL: [10, 0, 0], lR: [20, 0, 0], sR: [10, 0, 0], py: .04 })],
  slashL: [mk({ ...P.crouch, aR: [10, 0, -60], fR: [-40, 0, 0] }), mk({ ...P.crouch, tor: [36, 40, 0], aR: [-66, 10, 0], fR: [0, 0, 0] })],
  slashH: [mk({ tor: [-24, -60, 0], aR: [-200, 0, -30], fR: [-70, 0, 0], aL: [-180, 0, 10], fL: [-60, 0, 0], lL: [-30, 0, 0], lR: [30, 0, 0], sR: [50, 0, 0], py: -.12 }), mk({ tor: [48, 40, 0], head: [-30, -20, 0], aR: [-62, 0, 6], fR: [0, 0, 0], aL: [-50, -20, 0], fL: [-20, 0, 0], lL: [-70, 0, 0], sL: [70, 0, 0], lR: [56, 0, 0], sR: [6, 0, 0], py: -.26 })],
  slashBk: [mk({ tor: [10, 50, 0], aR: [-80, 40, 0], fR: [-60, 0, 0] }), mk({ tor: [10, -90, 0], head: [0, 0, 0], aR: [40, 0, -70], fR: [0, 0, 0], lL: [-30, 0, 0], sL: [70, 0, 0] })],
  slashD: [mk({ tor: [0, 0, 0], aR: [-190, 0, -10], fR: [-20, 0, 0], lL: [-80, 0, 0], sL: [110, 0, 0], lR: [-80, 0, 0], sR: [110, 0, 0] }), mk({ tor: [30, 20, 0], head: [20, 0, 0], aR: [10, 0, 6], fR: [0, 0, 0], aL: [-130, 0, 50], lL: [-80, 0, 0], sL: [110, 0, 0], lR: [-50, 0, 0], sR: [100, 0, 0], py: 0 })],
};

export function poseFighter(m, f, dt, frozen) {
  m.time += dt; const t = m.time; let p = P.idle, rate = 1 - Math.pow(.0000002, dt), sx = 0, sy = 0; m.stretch = 0; m.wide = false;
  const v = Math.abs(f.vx);
  switch (f.st) {
    case 'idle': case 'spawn': case 'throwing': p = f.st === 'throwing' ? A.airpunch[1] : { ...P.idle, tor: [7 + Math.sin(t * 5) * 2.4, -14, 0], py: -.05 + Math.sin(t * 5) * .03, aL: [-48 + Math.sin(t * 5 + 1) * 5, 0, 14], aR: [-22 + Math.sin(t * 5 + 1) * 5, 0, -16] }; break;
    case 'run': {
      m.phase += v * dt * 60 * 2.1 / (.5 + m.J.hip[1]); const s = Math.sin(m.phase), c = Math.cos(m.phase), k = Math.min(1, v / .12), w = 58 * k + 12;
      p = { tor: [10 + 16 * k, s * 14, 0], head: [-8 - 8 * k, -s * 10, 0], aL: [s * w - 16, 0, 16], fL: [-74, 0, 0], aR: [-s * w - 16, 0, -16], fR: [-74, 0, 0], lL: [-s * w - 12, 0, 2], sL: [30 + Math.max(0, c) * 70 * k, 0, 0], lR: [s * w - 12, 0, -2], sR: [30 + Math.max(0, -c) * 70 * k, 0, 0], py: -.05 + Math.abs(c) * .09 }; rate = Math.max(rate, .4); break;
    }
    case 'squat': case 'crouch': p = P.crouch; break;
    case 'land': p = P.land; break;
    case 'air': p = f.vy > .02 ? P.jump : P.fall; m.stretch = Math.min(.12, Math.abs(f.vy) * .35); if (f.jumps < f.ch.jumps + (f.saut || 0) && f.sf < 18 && f.vy > 0) sx = f.sf / 18 * Math.PI * 2; break;
    case 'helpless': p = P.fall; sy = t * 7; break;
    case 'shield': p = P.shield; break;
    case 'roll': p = A.roll[1]; sx = Math.min(1, f.sf / 22) * Math.PI * 2 * (f.rollDir * f.face); rate = .5; break;
    case 'spot': p = P.shield; sy = Math.sin(Math.min(1, f.sf / 22) * Math.PI) * 1.4; break;
    case 'airdodge': p = P.shield; sy = Math.min(1, f.sf / 26) * Math.PI * 2; break;
    case 'hitstun': m.wide = true; if (f.launched && !f.lag) { p = P.tumble; m.tum = (m.tum || 0) - dt * (6 + Math.hypot(f.kx, f.ky) * 34); sx = m.tum; } else { p = P.hit; m.tum = 0; } rate = .6; break;
    case 'grabbed': p = P.hit; break;
    case 'holding': p = P.hold; break;
    case 'dizzy': p = { ...P.dizzy, root: [0, 0, Math.sin(t * 4) * 9] }; break;
    case 'down': p = P.down; break;
    case 'ledge': p = P.ledge; break;
    case 'taunt': { const u = f.sf / 52 * Math.PI * 2; m.stretch = Math.sin(u * 3) * .07; p = { ...P.win, aR: [-168 + Math.sin(t * 16) * 14, 0, -26], fR: [-10, 0, 0], py: Math.abs(Math.sin(u * 1.5)) * .22 }; if (f.sf > 12 && f.sf < 34) sy = (f.sf - 12) / 22 * Math.PI * 2; break; }
    case 'win': p = { ...P.win, py: Math.abs(Math.sin(t * 6)) * .18, aL: [-168 + Math.sin(t * 12) * 10, 0, 22] }; break;
    case 'clap': p = { ...P.clap, aL: [-62, -30 + Math.sin(t * 16) * 16, 0], aR: [-62, 30 - Math.sin(t * 16) * 16, 0] }; break;
    case 'lose': p = P.lose; break;
    case 'attack': {
      const mv = f.move; if (!mv) break; const a = A[mv.anim] || A.punch, o = a[2] || {}, h = mv.hits && mv.hits[0], h2 = mv.hits && mv.hits[mv.hits.length - 1];
      const s = h ? h.s : mv.grab ? mv.grab[0] : mv.proj ? mv.proj.f : mv.thr ? mv.thr.f : mv.counter ? mv.counter[0] : mv.rain ? mv.rain.s : mv.smite ? mv.smite[0] : 8;
      const e = h2 ? h2.e : mv.counter ? mv.counter[1] : mv.rain ? mv.rain.e : mv.smite ? mv.smite[2] : s + 5;
      if (f.mf < s - 1) { p = a[0]; rate = Math.min(.6, 3 / s); if (f.charge) p = { ...p, root: [Math.sin(t * 60) * 2, 0, Math.sin(t * 47) * 2] }; }
      else if (f.mf <= e + 6) {
        p = a[1]; rate = .72;
        if (o.flurry) { const q = Math.floor(f.mf / 3) % 2; p = f.mf > e - 4 ? A.heavy[1] : (q ? A.jabR : A.jabL)[1]; rate = .8; }
        const u = Math.min(1, (f.mf - s) / Math.max(1, e - s)); if (o.sy) sy = u * Math.PI * 2 * o.sy * -1; if (o.sx) sx = u * Math.PI * 2 * o.sx;
      } else { p = f.ground ? P.idle : P.fall; rate = .16; }
      if (mv.plunge && !f.ground && f.mf >= s - 1) p = A.slam[0];
    }
  }
 
  if (frozen || f.lag > 0) rate = f.st === 'hitstun' ? .5 : f.st === 'attack' ? .4 : 0;
  m.apply(p, Math.min(1, rate)); m.finish(dt, f.face, sx, sy);
}
export { P as POSES };
