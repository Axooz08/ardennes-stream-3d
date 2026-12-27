// La Vouivre : serpent ailé des légendes ardennaises et jurassiennes. Un seul maillage, vingt-deux articulations.
import * as THREE from '../lib/three.module.min.js';
import { rig, rim, toon, tint, place, outlineMat, INK } from './models.js';
import { charById } from './data.js';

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
// Le rondin du mini-jeu
export class LogModel {
  constructor(f, mesh) { this.id = 'rondin'; this.f = f; this.ch = charById('rondin'); this.h = 1.9; this.root = new THREE.Group(); this.m = mesh; this.mat = mesh.material = mesh.material.clone(); this.root.add(mesh); mesh.castShadow = true; this.flashT = 0; this.sq = this.sqv = 0; }
  update(f, dt) { this.flashT = Math.max(0, this.flashT - dt); const s = f.shakeT || 0; this.m.position.set(Math.sin(s * 2.2) * s * .012, 0, 0); this.m.rotation.z = (f.rot || 0) * -Math.sign(f.fx || 1) + Math.sin(s * 1.7) * s * .008; const d = Math.min(1, (f.dmg || 0) / 220); this.mat.color.setRGB(1, 1 - d * .35, 1 - d * .4); }
  dispose() { this.mat.dispose(); }
}
