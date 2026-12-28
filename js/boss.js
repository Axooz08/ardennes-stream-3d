// La Vouivre : serpent ailé des légendes ardennaises et jurassiennes. Un seul maillage, vingt-deux articulations.
import * as THREE from '../lib/three.module.min.js';
import { rig, rim, toon, tint, place, outlineMat, INK } from './models.js';
import { charById } from './data.js';
import { sanglier } from './sanglier.js';
import { bayard } from './bayard.js';

const D = Math.PI / 180, NS = 14, BN = ['head', 'jaw', ...Array.from({ length: NS }, (_, i) => 's' + i), 'wL', 'vL', 'wR', 'vR', 'gem', 'lid'], UNIT = BN.map(() => new THREE.Matrix4());
const sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
let geo = null;
function build(c) {
  const solid = {}, glow = {}, P = (j, g, col, p, r, s, gl) => { g = tint(place(g.index ? g.toNonIndexed() : g, p, r, s), col); ((gl ? glow : solid)[j] ??= []).push(g); };
  const d = '#1f6468', l = c[1], bone = '#fff3d8', fin = '#ff8a5c';
  // tête (regarde vers +z)
  P('head', sph(.78, 20, 16), c[0], [0, .05, -.1], [0, 0, 0], [1, .86, 1.12]); P('head', sph(.52, 18, 14), c[0], [0, .02, .78], [0, 0, 0], [.92, .62, 1.35]); P('head', sph(.2, 10, 8), d, [0, .22, 1.3], [0, 0, 0], [1.5, .6, 1]);
  for (const s of [-1, 1]) {
    P('head', sph(.06, 8, 6), INK, [s * .16, .25, 1.42]); P('head', sph(.27, 12, 9), d, [s * .5, .42, .28], [-14, 0, s * -22], [.7, .42, 1.25]);
    P('head', sph(.2, 14, 10), '#fff27a', [s * .56, .2, .42], [0, s * 44, 0], [1, .85, .5], 1); P('head', sph(.09, 8, 6), INK, [s * .64, .2, .5], [0, s * 44, 0], [.55, 1.5, .5], 1);
    for (let i = 0; i < 3; i++) P('head', cone(.13 - i * .02, .95 - i * .2, 7), i ? d : bone, [s * (.42 + i * .16), .62 - i * .22, -.55 - i * .1], [-62 - i * 8, 0, s * (-16 - i * 18)]);
    P('head', cone(.34, .9, 5), fin, [s * .92, -.02, -.42], [-70, 0, s * -48], [1, 1, .22]);
    for (let i = 0; i < 5; i++) P('head', cone(.055, i ? .2 : .32, 6), bone, [s * (.4 - i * .055), -.22, .62 + i * .17], [180, 0, 0]); P('head', cyl(.025, .008, 1.1, 5), l, [s * .5, -.02, 1.2], [70, 0, s * 52]);
  }
  P('gem', new THREE.OctahedronGeometry(.27, 0), c[2], [0, .62, .42], [-20, 0, 0], [1, 1.25, .7], 1); P('gem', new THREE.OctahedronGeometry(.12, 0), '#ffe3ee', [.05, .7, .55], [-20, 0, 0], 1, 1); P('head', new THREE.TorusGeometry(.27, .06, 8, 20), '#ffc52e', [0, .58, .36], [-24, 0, 0]);
  P('jaw', sph(.46, 16, 12), l, [0, -.02, .62], [0, 0, 0], [.92, .4, 1.4]); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P('jaw', cone(.05, .18, 6), bone, [s * (.34 - i * .06), .14, .75 + i * .18]); P('jaw', sph(.2, 10, 8), '#ff6b7f', [0, .1, .7], [0, 0, 0], [.9, .4, 2]);
  // corps
  for (let i = 0; i < NS; i++) { const u = i / (NS - 1), r = .56 + Math.sin(Math.min(1, u * 1.5) * Math.PI * .5) * .52; P('s' + i, sph(r, 16, 12), i % 2 ? c[0] : '#287c78', [0, 0, 0], [0, 0, 0], [1, .96, 1.18]); P('s' + i, sph(r * .82, 14, 10), l, [0, -r * .34, .02], [0, 0, 0], [.92, .85, 1.2]); P('s' + i, cone(.2 + r * .1, .75, 5), i % 2 ? fin : '#ffb07a', [0, r * .98, -.1], [-34, 0, 0], [.45, 1, 1]); for (const s of [-1, 1]) P('s' + i, sph(.13, 8, 6), '#8fe0c0', [s * r * .88, r * .3, .1], [0, 0, 0], [.4, 1, 1.4]); }
  // ailes : doigts osseux et membrane
  for (const [k, w, v] of [[1, 'wL', 'vL'], [-1, 'wR', 'vR']]) {
    P(w, cyl(.17, .13, 2.6, 10), d, [k * 1.3, 0, 0], [0, 0, 90]); P(w, sph(.22, 10, 8), d, [k * 2.6, 0, 0]);
    const mem = (pts, col) => { const s = new THREE.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](p[0] * k, p[1])); return new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }); };
    P(w, mem([[0, 0], [2.6, 0], [2.3, -2.1], [1.5, -1.7], [.8, -2.2], [0, -1.3]]), fin, [0, 0, 0]);
    P(v, mem([[0, 0], [2.9, .7], [2.6, -.9], [1.9, -.75], [1.5, -1.9], [.8, -1.5], [-.3, -2.1]]), '#ff9f6e', [0, 0, 0]);
    P(v, cyl(.1, .03, 3, 8), d, [k * 1.45, .35, 0], [0, 0, k * -76.5]); P(v, cyl(.08, .03, 2.3, 8), d, [k * .75, -.93, .03], [0, 0, k * 38]); P(v, cone(.09, .5, 6), bone, [0, .3, 0]);
  }
  return { solid: rig(solid, BN), glow: rig(glow, BN) };
}
export class BossModel {
  constructor(f) {
    this.id = 'vouivre'; this.ch = charById('vouivre'); this.f = f; this.h = 2.1; geo ||= build(this.ch.skins[0]);
    this.mat = rim(toon({ vertexColors: true })); this.gmat = new THREE.MeshBasicMaterial({ vertexColors: true }); this.omat = outlineMat(.05);
    this.root = new THREE.Group(); const n = this.n = {}; for (const j of BN) { n[j] = new THREE.Group(); n[j].rotation.order = 'YXZ'; }
    this.root.add(n.head); n.head.add(n.jaw, n.gem); n.jaw.position.set(0, -.26, .1); for (let i = 0; i < NS; i++) this.root.add(n['s' + i]);
    n.s3.add(n.wL, n.wR); n.wL.add(n.vL); n.wR.add(n.vR); n.wL.position.set(.6, .5, 0); n.wR.position.set(-.6, .5, 0); n.vL.position.x = 2.6; n.vR.position.x = -2.6;
    this.skel = new THREE.Skeleton(BN.map(j => n[j]), UNIT); const I = new THREE.Matrix4();
    [[geo.solid, this.mat], [geo.solid, this.omat], [geo.glow, this.gmat]].forEach(([g, m], i) => { const q = new THREE.SkinnedMesh(g, m); q.bind(this.skel, I); q.frustumCulled = false; q.castShadow = i === 0; this.root.add(q); });
    this.t = 0; this.yaw = -1; this.pitch = 0; this.jaw = 0; this.ax = 0; this.flap = 0; this.flashT = 0; this.sq = this.sqv = 0; this.shut = 0;
  }
  update(f, dt) {
    if (f.dur) this.mat.color.setRGB(.62, .5, .66); // féroce : robe sombre
    this.t += dt; const t = this.t, n = this.n, k = Math.min(1, dt * 9), a = f.act || 'garde', low = a === 'sonnee' || a === 'mort';
    this.flashT = Math.max(0, this.flashT - dt); this.sq *= .9;
    this.yaw += ((f.face || 1) - this.yaw) * Math.min(1, dt * 7); let vy = 0; if (this.ly !== undefined && dt) vy = (f.y - this.ly) / dt; this.ly = f.y;
    const tp = low ? .5 : a === 'pluie' || a === 'cri' ? -.75 : Math.max(-.7, Math.min(.9, -vy * .06)); this.pitch += (tp - this.pitch) * k; this.jaw += (((f.open ? .62 : .06) + (a === 'garde' ? Math.sin(t * 3) * .05 : 0)) - this.jaw) * k;
    n.head.position.set(-(f.recoil || 0) * (f.face || 1) * .4, 1.05 + Math.sin(t * 2.1) * .06, 0); n.head.rotation.set(this.pitch + (low ? Math.sin(t * 5) * .05 : 0), this.yaw * 74 * D, low ? Math.sin(t * 3) * .22 : Math.sin(t * 1.7) * .05); n.jaw.rotation.x = this.jaw; n.gem.scale.setScalar(1 + Math.sin(t * 6) * .06);
    // colonne vertébrale : courbe de la nuque jusqu'aux profondeurs, derrière l'arène
    const X = f.x, Y = f.y; this.ax += ((f.side || 1) * 4.5 - this.ax) * Math.min(1, dt * 1.6); const p0 = [0, 1, -.5], c1 = [this.yaw * -2.6, 2.1 + Math.sin(t * 1.4) * .3, -3.4], c2 = [this.ax - X, 1 - Y, -9], p3 = [this.ax * .4 - X, -9 - Y, -8.5]; let lx = 0, ly = 1, lz = .4;
    for (let i = 0; i < NS; i++) {
      const u = Math.pow((i + .9) / NS, 1.05), q = 1 - u, b0 = q * q * q, b1 = 3 * q * q * u, b2 = 3 * q * u * u, b3 = u * u * u, w = Math.sin(t * 2.4 - i * .55) * .32 * Math.min(1, i / 3), S = n['s' + i];
      const x = b0 * p0[0] + b1 * c1[0] + b2 * c2[0] + b3 * p3[0] + w, y = b0 * p0[1] + b1 * c1[1] + b2 * c2[1] + b3 * p3[1] + Math.cos(t * 1.9 - i * .5) * .14, z = b0 * p0[2] + b1 * c1[2] + b2 * c2[2] + b3 * p3[2];
      S.position.set(x, y, z); const dx = lx - x, dy = ly - y, dz = lz - z, h = Math.hypot(dx, dz) || .01; S.rotation.set(-Math.atan2(dy, h), Math.atan2(dx, dz), 0); S.scale.z = Math.max(.8, Math.min(1.7, Math.hypot(h, dy) / 1.05)); lx = x; ly = y; lz = z;
    }
    this.flap += dt * (a === 'plonge' ? 3 : low ? 1.5 : a === 'garde' ? 5 : 6.5); const fl = Math.sin(this.flap) * (a === 'plonge' ? .15 : .5), up = low ? -.55 : a === 'plonge' ? .3 : .42; n.wL.rotation.set(-.2, -.35, up + fl); n.wR.rotation.set(-.2, .35, -up - fl); n.vL.rotation.set(0, -.2, fl * .8 - .2); n.vR.rotation.set(0, .2, -fl * .8 + .2);
  }
  dispose() { this.skel.dispose(); this.mat.dispose(); this.gmat.dispose(); this.omat.dispose(); }
}
// Le Woinic descendu de son socle : la même tôle que la statue de l'A34, animée d'un bloc
let geoW = null;
export class WoinicModel {
  constructor(f) {
    if (!geoW) { const P = sanglier(); geoW = new THREE.BufferGeometry(); geoW.setAttribute('position', new THREE.BufferAttribute(P, 3)); geoW.scale(2.3, 2.3, 2.3); geoW.rotateY(-Math.PI / 2); geoW.translate(0, .574 * 2.3, 0); geoW.computeVertexNormals();
      const ac = ['#9094a4', '#868a9c', '#a4a8b8', '#80849a', '#a39a98'].map(c => new THREE.Color(c)), col = new Float32Array(P.length); for (let i = 0; i < P.length / 9; i++) { const c = ac[i * 7919 % 5]; for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], i * 9 + j * 3); } geoW.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    this.id = 'sanglier'; this.ch = charById('sanglier'); this.f = f; this.h = 2.6; this.root = new THREE.Group(); this.g = new THREE.Group(); this.root.add(this.g); this.mat = rim(toon({ vertexColors: true, side: THREE.DoubleSide })); this.omat = outlineMat(.045);
    const m = new THREE.Mesh(geoW, this.mat); m.castShadow = true; this.g.add(m, new THREE.Mesh(geoW, this.omat)); this.g.rotation.order = 'YXZ'; this.t = 0; this.yaw = Math.PI; this.p = this.r = 0; this.flashT = 0; this.sq = this.sqv = 0;
  }
  update(f, dt) {
    this.t += dt; const t = this.t, a = f.act || 'garde', k = Math.min(1, dt * 10), g = this.g; this.flashT = Math.max(0, this.flashT - dt); this.sq *= .9;
    const court = a === 'charge' && f.vx, bouge = this.lx !== undefined && Math.abs(f.x - this.lx) > .004; this.lx = f.x; this.yaw += ((f.face < 0 ? Math.PI : 0) - this.yaw) * Math.min(1, dt * 8);
    let p = Math.sin(t * 1.8) * .015, r = 0, y = 0, x = 0; // p : tangage (nez en l'air si positif), r : roulis
    if (court) { p = Math.sin(t * 26) * .12; y = Math.abs(Math.sin(t * 26)) * .22; } else if (a === 'charge') { p = -.16 + Math.max(0, Math.sin(t * 15)) * .1; x = Math.sin(t * 40) * .03; } else if (a === 'mottes') p = Math.sin(t * 14) * .2; else if (a === 'boulons') { r = Math.sin(t * 34) * .09; p = .12; } else if (a === 'cri') { p = .3; x = Math.sin(t * 50) * .05; } else if (a === 'sonnee') { r = Math.sin(t * 3) * .13; p = -.1; } else if (a === 'mort') { const u = Math.min(1, f.at / 110); r = u * u * 1.35 + Math.sin(t * 40) * .04 * (1 - u); y = u * .35; } else if (f.y > .05) p = a === 'pas' ? .22 : .1; else if (bouge) { p = Math.sin(t * 13) * .05; y = Math.abs(Math.sin(t * 13)) * .08; }
    this.p += (p - this.p) * Math.min(1, dt * 22); this.r += (r - this.r) * k; g.rotation.set(this.r, this.yaw, this.p); const s = this.sq || 0; g.scale.set(1 + s * .4, 1 - s * .6, 1 + s * .4); g.position.set(x - (f.recoil || 0) * f.face * .3, y, 0);
    const R = f.rage && a !== 'mort' ? .5 + Math.sin(t * 7) * .5 : 0; if (f.blanc) this.mat.color.setRGB(1.75, 1.95 - R * .9, 2.1 - R * 1.1); else { const N = f.dur && a !== 'mort' ? .56 : 1; this.mat.color.setRGB(N + (1 - N) * R, N * (1 - R * .28), N * (1 - R * .34)); } // couvert de givre, ou robe sombre pour le féroce
  }
  dispose() { this.mat.dispose(); this.omat.dispose(); }
}
// Bayard descendu de son rocher, les quatre frères en selle. Le modèle est cabré : au sol, on le remet d'aplomb
let geoB = null;
export class BayardModel {
  constructor(f) {
    if (!geoB) { geoB = bayard(['#8a5a3c', '#4a3028', '#9aa0b0', '#c9ced8', '#c23a3a', '#3a6fb8', '#4a9458', '#dd9a2a', '#e6b444', '#5a2f3a', '#e0ac84']); geoB.rotateY(Math.PI); geoB.translate(-1.6, 0, 0); geoB.scale(.4, .4, .4); geoB.computeVertexNormals(); }
    this.id = 'bayard'; this.ch = charById('bayard'); this.f = f; this.h = 2.7; this.root = new THREE.Group(); this.g = new THREE.Group(); this.root.add(this.g); this.mat = rim(toon({ vertexColors: true })); this.omat = outlineMat(.035);
    const m = new THREE.Mesh(geoB, this.mat); m.castShadow = true; this.g.add(m, new THREE.Mesh(geoB, this.omat)); this.oeil = new THREE.MeshBasicMaterial({ color: '#1d1420' }); const og = new THREE.SphereGeometry(.045, 8, 6); for (const s of [-1, 1]) { const e = new THREE.Mesh(og, this.oeil); e.position.set((3.98 - 1.6) * .4, 6.98 * .4, s * .285 * .4); this.g.add(e); }
    this.og = og; this.g.rotation.order = 'YXZ'; this.t = 0; this.yaw = Math.PI; this.p = -.3; this.r = 0; this.flashT = 0; this.sq = this.sqv = 0;
  }
  update(f, dt) {
    this.t += dt; const t = this.t, a = f.act || 'garde', g = this.g, bouge = this.lx !== undefined && Math.abs(f.x - this.lx) > .004, vy = this.ly === undefined || !dt ? 0 : (f.y - this.ly) / dt; this.lx = f.x; this.ly = f.y; this.flashT = Math.max(0, this.flashT - dt); this.sq *= .9; this.yaw += ((f.face < 0 ? Math.PI : 0) - this.yaw) * Math.min(1, dt * 8);
    const AP = -.3; let p = AP + Math.sin(t * 1.8) * .02, r = 0, y = 0, x = 0; // AP : assiette au sol
    if (f.y > .05) p = AP + Math.max(-.35, Math.min(.4, vy * .035)); else if (a === 'galop') { p = AP - .08 + Math.max(0, Math.sin(t * 16)) * .12; x = Math.sin(t * 40) * .03; } else if (f.cabre > 0) p = AP + f.cabre * .55; else if (a === 'lances') r = Math.sin(t * 12) * .05; else if (a === 'sonnee') { p = AP - .1 + Math.sin(t * 5) * .03; r = Math.sin(t * 3) * .1; } else if (a === 'mort') { const u = Math.min(1, f.at / 110); r = u * u * 1.35 + Math.sin(t * 40) * .04 * (1 - u); y = u * .5; } else if (bouge) { p = AP + Math.sin(t * 15) * .07; y = Math.abs(Math.sin(t * 15)) * .1; }
    this.p += (p - this.p) * Math.min(1, dt * 20); this.r += (r - this.r) * Math.min(1, dt * 10); g.rotation.set(this.r, this.yaw, this.p); const s = this.sq || 0; g.scale.set(1 + s * .4, 1 - s * .6, 1 + s * .4); g.position.set(x - (f.recoil || 0) * f.face * .3, y, 0);
    const R = f.rage && a !== 'mort' ? .5 + Math.sin(t * 7) * .5 : 0, N = f.dur && a !== 'mort' ? .6 : 1; this.mat.color.setRGB(N + (1.25 - N) * R, N * (1 - R * .24), N * (1 - R * .34));
  }
  dispose() { this.mat.dispose(); this.omat.dispose(); this.oeil.dispose(); this.og.dispose(); }
}
// Le Cubilot : le vieux four de la fonderie, debout. Un marteau-pilon à droite, une poche de coulée à gauche
let geoC = null; const CN = ['corps', 'porte', 'bD', 'bG', 'jD', 'jG'];
function four() {
  const solid = {}, glow = {}, P = (j, g, col, p, r, s, gl) => { g = tint(place(g.index ? g.toNonIndexed() : g, p, r, s), col); ((gl ? glow : solid)[j] ??= []).push(g); }, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), tor = (r, t) => new THREE.TorusGeometry(r, t, 8, 22);
  const T0 = '#5b6274', T1 = '#454b5c', T2 = '#8a92a6', J = '#ffc52e', B = '#b5553c';
  // cuve : tôle, briques et cercles rivetés ; elle regarde vers +z
  P('corps', cyl(.98, 1.16, 1.5, 20), T0, [0, 1.35, 0]); P('corps', cyl(1.16, .9, .4, 20), T1, [0, .42, 0]); P('corps', cyl(.6, .98, .42, 20), B, [0, 2.3, 0]);
  for (const [y, r] of [[.66, 1.17], [1.98, 1.01]]) { P('corps', tor(r, .075), J, [0, y, 0], [90, 0, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P('corps', sph(.06, 6, 5), T1, [Math.sin(a) * (r + .06), y, Math.cos(a) * (r + .06)]); } }
  P('corps', cyl(.36, .42, .75, 14), T1, [0, 2.8, 0]); P('corps', tor(.38, .08), J, [0, 3.14, 0], [90, 0, 0]); P('corps', cyl(.31, .31, .06, 14), '#ff8a2e', [0, 3.17, 0], [0, 0, 0], 1, 1); P('corps', cyl(.12, .12, 1.3, 8), T2, [.62, 2.45, -.5]); P('corps', cyl(.17, .12, .2, 8), T2, [.62, 3.15, -.5]);
  // yeux de chauffe et gueule
  for (const s of [-1, 1]) { P('corps', tor(.2, .06), T2, [s * .42, 1.74, .93], [-8, s * 22, 0]); P('corps', sph(.17, 12, 9), '#fff0a0', [s * .42, 1.74, .9], [0, 0, 0], [1, 1, .5], 1); P('corps', sph(.07, 8, 6), INK, [s * .39, 1.72, 1.02], [0, 0, 0], [.8, 1.4, .5], 1); P('corps', box(.44, .12, .16), T1, [s * .42, 1.99, .98], [0, s * 22, s * -17]); }
  P('corps', box(1.16, .68, .2), T1, [0, 1.12, 1]); P('corps', box(.98, .52, .06), '#ff6a1f', [0, 1.12, 1.1], [0, 0, 0], 1, 1); P('corps', box(.7, .3, .07), '#ffd257', [0, 1.05, 1.11], [0, 0, 0], 1, 1); for (let i = -1; i < 2; i++) P('corps', cone(.1, .2, 4), T2, [i * .3, 1.33, 1.15], [180, 45, 0]);
  P('porte', box(1.1, .58, .12), T2, [0, -.29, .04]); for (let i = -1; i < 2; i++) P('porte', box(.09, .34, .05), '#ff8a2e', [i * .28, -.3, .1], [0, 0, 0], 1, 1); P('porte', box(1.16, .12, .18), J, [0, 0, .04]);
  // bras : épaules, tuyaux, marteau et poche
  for (const [j, s] of [['bD', 1], ['bG', -1]]) { P(j, sph(.33, 14, 10), J, [0, 0, 0]); P(j, cyl(.17, .15, 1, 10), T2, [s * .16, -.45, .12], [-14, 0, s * 16]); P(j, tor(.18, .05), T1, [s * .2, -.62, .16], [90, 0, 0]); }
  P('bD', cyl(.12, .12, 1.5, 8), '#8a5a3a', [.3, -1, .62], [90, 0, 0]); P('bD', box(.72, .86, .62), T1, [.3, -1, 1.35]); P('bD', box(.8, .16, .7), J, [.3, -.66, 1.35]); P('bD', box(.8, .16, .7), T2, [.3, -1.38, 1.35]);
  P('bG', cyl(.52, .38, .7, 14), T1, [-.3, -1.05, .35]); P('bG', tor(.52, .07), J, [-.3, -.72, .35], [90, 0, 0]); P('bG', cyl(.44, .44, .06, 14), '#ffb02e', [-.3, -.74, .35], [0, 0, 0], 1, 1); P('bG', cone(.16, .3, 4), T1, [-.3, -.74, .9], [90, 0, 0]);
  for (const [j, s] of [['jD', 1], ['jG', -1]]) { P(j, cyl(.24, .28, .42, 10), T2, [0, -.12, 0]); P(j, box(.62, .26, .9), T1, [0, -.3, .12]); P(j, box(.66, .1, .3), J, [0, -.26, .5]); }
  return { solid: rig(solid, CN), glow: rig(glow, CN) };
}
export class CubilotModel {
  constructor(f) {
    geoC ||= four(); this.id = 'cubilot'; this.ch = charById('cubilot'); this.f = f; this.h = 2.7; this.mat = rim(toon({ vertexColors: true })); this.gmat = new THREE.MeshBasicMaterial({ vertexColors: true }); this.omat = outlineMat(.04);
    this.root = new THREE.Group(); const n = this.n = {}; for (const j of CN) { n[j] = new THREE.Group(); n[j].rotation.order = 'YXZ'; } this.root.add(n.corps, n.jD, n.jG); n.corps.add(n.porte, n.bD, n.bG); n.porte.position.set(0, 1.42, 1.12); n.bD.position.set(1.18, 1.75, .05); n.bG.position.set(-1.18, 1.75, .05);
    this.skel = new THREE.Skeleton(CN.map(j => n[j]), CN.map(() => new THREE.Matrix4())); [[geoC.solid, this.mat], [geoC.solid, this.omat], [geoC.glow, this.gmat]].forEach(([g, m], i) => { const q = new THREE.SkinnedMesh(g, m); q.bind(this.skel, new THREE.Matrix4()); q.frustumCulled = false; q.castShadow = i === 0; this.root.add(q); });
    this.t = 0; this.yaw = -1; this.pas = 0; this.o = this.b = this.v = this.p = this.r = 0; this.flashT = 0; this.sq = this.sqv = 0;
  }
  update(f, dt) {
    this.t += dt; const t = this.t, n = this.n, a = f.act || 'garde', k = Math.min(1, dt * 12), bouge = this.lx === undefined ? 0 : Math.abs(f.x - this.lx); this.lx = f.x; this.flashT = Math.max(0, this.flashT - dt); this.sq *= .9; this.yaw += ((f.face || 1) - this.yaw) * Math.min(1, dt * 8);
    const low = a === 'sonnee' || a === 'mort', air = f.y > .3, Y = this.yaw * 52 * D, c = Math.cos(Y), s = Math.sin(Y); this.pas += bouge > .004 ? dt * 11 : 0; const m = bouge > .004 && !air ? Math.sin(this.pas) : 0;
    this.o += ((f.open || 0) - this.o) * k; this.b += ((f.bras || 0) - this.b) * Math.min(1, dt * ((f.bras || 0) < this.b ? 40 : 14)); this.v += ((f.verse || 0) - this.v) * k;
    const tir = a === 'tirage' && f.open ? 1 : 0; this.p += ((low ? .26 : tir ? -.12 : a === 'braises' ? Math.sin(t * 22) * .07 : this.b * -.16) - this.p) * k; this.r += ((low ? Math.sin(t * 3) * .1 : m * .07) - this.r) * k;
    n.corps.rotation.set(this.p, Y, this.r); n.corps.position.set((tir ? Math.sin(t * 46) * .035 : 0) - (f.recoil || 0) * (f.face || 1) * .3, .34 + Math.abs(m) * .07 + (low ? -.12 : Math.sin(t * 2) * .025), 0); const q = this.sq || 0, G = 1 + tir * Math.sin(t * 9) * .04 + (a === 'braises' ? Math.sin(t * 22) * .03 : 0); n.corps.scale.set(G + q * .4, 1 - q * .5, G + q * .4);
    n.porte.rotation.x = -this.o * 1.9 - (low ? .5 + Math.sin(t * 8) * .1 : 0);
    n.bD.rotation.set(low ? .5 : -this.b * 2.3 + Math.sin(t * 2) * .05 - m * .15, 0, low ? .2 : 0); n.bG.rotation.set(low ? .3 : -this.v * 1.1 + Math.sin(t * 2 + 1) * .05 + m * .15, 0, -this.v * .5); n.bG.position.z = .05 + this.v * .3;
    for (const [j, e, w] of [['jD', 1, m], ['jG', -1, -m]]) { const x = e * .5, z = air ? -.1 : w * .3; n[j].position.set(x * c + z * s, .42 + Math.max(0, w) * .16, z * c - x * s); n[j].rotation.set(air ? .5 : 0, Y, 0); }
    const R = f.rage && a !== 'mort' ? .5 + Math.sin(t * 7) * .5 : 0, N = f.dur && a !== 'mort' ? .62 : 1, L = a === 'mort' ? Math.max(.25, 1 - (f.at || 0) / 90) : low ? .55 : .88 + Math.sin(t * 5) * .08 + this.o * .2; this.mat.color.setRGB(N + (1.25 - N) * R, N * (1 - R * .28), N * (1 - R * .4)); this.gmat.color.setScalar(L);
  }
  dispose() { this.skel.dispose(); this.mat.dispose(); this.gmat.dispose(); this.omat.dispose(); }
}
// Le rondin du mini-jeu
export class LogModel {
  constructor(f, mesh) { this.id = 'rondin'; this.f = f; this.ch = charById('rondin'); this.h = 1.9; this.root = new THREE.Group(); this.m = mesh; this.mat = mesh.material = mesh.material.clone(); this.root.add(mesh); mesh.castShadow = true; this.flashT = 0; this.sq = this.sqv = 0; }
  update(f, dt) { this.flashT = Math.max(0, this.flashT - dt); const s = f.shakeT || 0; this.m.position.set(Math.sin(s * 2.2) * s * .012, 0, 0); this.m.rotation.z = (f.rot || 0) * -Math.sign(f.fx || 1) + Math.sin(s * 1.7) * s * .008; const d = Math.min(1, (f.dmg || 0) / 220); this.mat.color.setRGB(1, 1 - d * .35, 1 - d * .4); }
  dispose() { this.mat.dispose(); }
}
