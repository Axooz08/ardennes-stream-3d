// Arènes 3D procédurales. Chacune renvoie { group, update(t), light }.
import * as THREE from '../lib/three.module.min.js';
import { toon, merge, tint, place, outlineMat, INK, rbox } from './models.js';
import { ardennes } from './ardennes.js';
import { decor } from './decor.js';
import { court } from './data.js';

const TAU = Math.PI * 2;
// boîte à arêtes vives pour les lointains : douze triangles au lieu de centaines
const bx = (x, y, z) => new THREE.BoxGeometry(x, y, z);
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const G = {
  sph: (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), cyl: (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), cone: (r, h, n = 8) => new THREE.ConeGeometry(r, h, n),
  box: (x, y, z, r = .08) => rbox(x, y, z, r, 2), ico: (r, d = 1) => new THREE.IcosahedronGeometry(r, d), tor: (R, r, a = TAU, n = 40) => new THREE.TorusGeometry(R, r, 8, n, a),
};
// Modelé cuit dans les couleurs : chaque pièce s'éclaire vers le haut et tire vers le bleu en bas. Gratuit à l'affichage.
function modele(g) {
  const P = g.attributes.position.array, C = g.attributes.color.array; let lo = 1e9, hi = -1e9, a = 1e9, b = -1e9; for (let i = 0; i < P.length; i += 3) { lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); a = Math.min(a, P[i]); b = Math.max(b, P[i]); }
  const h = hi - lo; if (h < .3 || b - a > 55) return; const k = Math.min(1, h / 1.6) * .3;
  for (let i = 0; i < P.length; i += 3) { const u = (P[i + 1] - lo) / h, f = 1 + k * (u - .72); C[i] *= f; C[i + 1] *= f; C[i + 2] *= 1 + k * .72 * (u - .72); }
}
class Kit { // accumule des pièces colorées puis les fusionne en un seul maillage
  constructor() { this.a = []; }
  add(g, c, p, r, s) { this.a.push(tint(place(g, p, r, s), c)); return this; }
  geo(g) { this.a.push(g); return this; }
  mesh(o = {}) { if (!o.basic) this.a.forEach(modele); const m = new THREE.Mesh(merge(this.a), o.basic ? new THREE.MeshBasicMaterial({ vertexColors: true, fog: o.fog !== false }) : toon({ vertexColors: true })); if (o.line) m.add(new THREE.Mesh(m.geometry, outlineMat(o.line))); m.receiveShadow = !!o.recv; return m; }
}
// Rocher à facettes : strates irrégulières, jamais une boîte
function roche(w, h, d, R, n = 8) {
  const L = Math.max(3, Math.round(h / 2.4)), V = [], pos = [], j = Array.from({ length: n }, () => .8 + R() * .34);
  for (let l = 0; l <= L; l++) { const y = l / L, t = (1.1 - .3 * y) * (.93 + R() * .14) * (l === L ? .82 : 1); V.push(Array.from({ length: n }, (_, i) => { const a = (i + .5 * (l % 2) * .35) / n * TAU, q = j[i] * t * (.95 + R() * .1); return [Math.cos(a) * w / 2 * q, (y - .5) * h + (l && l < L ? (R() - .5) * h / L * .5 : l ? (R() - .5) * .9 : 0), Math.sin(a) * d / 2 * q]; })); }
  const tri = (a, b, c) => pos.push(...a, ...b, ...c), top = [0, h / 2 + .3, 0]; for (let l = 0; l < L; l++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(V[l][i], V[l + 1][i], V[l][k]); tri(V[l][k], V[l + 1][i], V[l + 1][k]); } for (let i = 0; i < n; i++) tri(V[L][i], top, V[L][(i + 1) % n]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
// Touffe d'herbe : trois brins courbés, sans contour
const brin = (() => { const g = new THREE.BufferGeometry(), v = [[-.035, 0, 0], [.035, 0, 0], [-.02, .17, .02], [.03, .17, .02], [.05, .33, .07]], f = [0, 1, 2, 1, 3, 2, 2, 3, 4, 0, 2, 1, 1, 2, 3, 2, 4, 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(f.flatMap(() => [0, .8, .6]), 3)); return g; })();
function herbe(k, x, z, s, cols, R) { for (let i = 0; i < 5; i++) k.add(brin.clone(), cols[i % cols.length], [x + (i - 2) * .065 * s, 0, z + (R() - .5) * .1], [0, (i - 2) * 34 + R() * 30, (2 - i) * 9], s * (i === 2 ? 1.15 : .8 + R() * .25)); }
// Passant : jambes, veste, bras, tête et coiffure
function gens(k, x, y, z, R, o = {}) {
  const c = (l => l[R() * l.length | 0]), s = o.s || .92 + R() * .2, q = R() * 360 | 0, t = q / 57.3, C = Math.cos(t), S = Math.sin(t), haut = o.haut || c(['#d9574a', '#2f9fae', '#6f57b8', '#3f7a5c', '#e0963a', '#45649a', '#f0e6d2', '#33405e']), bas = o.bas || c(['#33405e', '#4a3a44', '#6a5a4e', '#2f3a4a']), peau = o.peau || c(['#f3c9a4', '#c98f6a', '#8a5a44', '#e8b48c']), chv = o.chv || c(['#3a2620', '#5a3a26', '#c99a4a', '#1f1a22', '#8a4a2a']);
  const A = (g, col, px, py, pz, r = [0, 0, 0], sc = 1) => k.add(g, col, [x + (px * C + pz * S) * s, y + py * s, z + (-px * S + pz * C) * s], [r[0], r[1] + q, r[2]], Array.isArray(sc) ? sc.map(v => v * s) : sc * s), L = o.buste, cap = (a, l) => new THREE.CapsuleGeometry(a, l, L ? 1 : 2, L ? 5 : 7);
  if (!o.buste) for (const e of [-1, 1]) A(cap(.13, .55), bas, e * .16, .38, 0).add(G.sph(.16, 6, 4), '#2a2230', [x + (e * .16 * C + .08 * S) * s, y + .08 * s, z + (-e * .16 * S + .08 * C) * s], [0, q, 0], [s, .6 * s, 1.5 * s]);
  A(G.cyl(.24, .34, .85, L ? 6 : 9), haut, 0, 1.08, 0, [0, 0, 0], [1.1, 1, .8]); A(G.sph(.27, L ? 6 : 9, L ? 4 : 6), haut, 0, 1.5, 0, [0, 0, 0], [1.15, .55, .8]);
  for (const e of [-1, 1]) if (o.bras) { A(cap(.09, .5), haut, e * .4, 1.72, 0, [0, 0, -e * 28]); A(G.sph(.1, 6, 4), peau, e * .56, 2.05, 0); } else if (!L) { A(cap(.095, .55), haut, e * .38, 1.16, .04, [-8, 0, e * 10]); A(G.sph(.1, 6, 4), peau, e * .45, .8, .09); }
  A(G.sph(.27, L ? 7 : 10, L ? 5 : 8), peau, 0, 1.94, 0, [0, 0, 0], [.95, 1.08, 1]); A(G.sph(.295, L ? 7 : 9, L ? 4 : 6), chv, 0, 2.03, -.05, [-14, 0, 0], [1, .92, 1]);
}
function sky(o) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(o.top) }, b: { value: new THREE.Color(o.mid) }, c: { value: new THREE.Color(o.low) }, sun: { value: new THREE.Vector3(...(o.sun || [0, .1, -1])).normalize() }, sc: { value: new THREE.Color(o.sunC || '#fff') }, sz: { value: o.sunS ?? .996 }, stars: { value: o.stars || 0 }, aur: { value: o.aurora || 0 }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position.z = gl_Position.w*.9999; }',
    fragmentShader: `varying vec3 d; uniform vec3 a,b,c,sun,sc; uniform float sz,stars,aur,t;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 n = normalize(d); float y = n.y*1.5;
        vec3 q = y>0. ? mix(b,a,smoothstep(-.06,.6,y)) : mix(mix(b,a,smoothstep(-.06,.6,0.)),c,smoothstep(0.,-.3,y));
        if(sz<1.5&&n.y>0.){ float ax=atan(n.x,-n.z); float v=vn(vec2(ax*5.+n.y*4.+t*.012,n.y*26.))*.6+vn(vec2(ax*13.-t*.01,n.y*60.))*.4; q=mix(q,mix(b,vec3(1.),.55),smoothstep(.5,.85,v)*smoothstep(.03,.16,n.y)*smoothstep(.75,.3,n.y)*(stars>0.?.22:.5)); // voiles d'altitude, puis rayons du soleil
          vec2 r=n.xy/max(.05,-n.z)-sun.xy/max(.05,-sun.z); float ar=atan(r.y,r.x); q=mix(q,sc,smoothstep(.1,.9,sin(ar*9.+t*.05)*.5+sin(ar*23.-t*.04)*.5)*exp(-length(r)*2.6)*step(n.z,0.)*.3); }
        float s = dot(n,sun); float e = max(s,0.); q = mix(q, sc, clamp(.2*pow(e,7.)+.34*pow(e,38.)+.3*pow(e,190.),0.,.9)); q = mix(q, sc, smoothstep(sz-.0009,sz,s)); q *= 1.+(h(gl_FragCoord.xy)-.5)*.018;
        if(stars>0.){ vec2 g = vec2(atan(n.x,-n.z)*46.,n.y*52.); vec2 i=floor(g); float r=h(i); if(r>.955){ vec2 f=fract(g)-.5; float tw=.6+.4*sin(t*2.+r*400.); q+= vec3(1.,.95,.9)*smoothstep(.16,.0,length(f))*tw*smoothstep(.0,.2,n.y+.1); } }
        if(aur>0.){ float x=atan(n.x,-n.z); for(int k=0;k<3;k++){ float fk=float(k); float w=.2+fk*.13+.07*sin(x*3.+t*.25+fk*2.)+.035*sin(x*8.-t*.4+fk); float e=n.y-w; float v=smoothstep(0.,.02,e)*exp(-e*7.5); v*=.55+.45*sin(x*42.+t*.9*(1.+fk*.3)+sin(x*13.)*2.); q+=mix(vec3(.15,.95,.62),vec3(.95,.3,.72),clamp(e*4.+fk*.25,0.,1.))*v*.75; } }
        gl_FragColor = vec4(q,1.);
#include <colorspace_fragment>

      }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(160, 32, 20), m); s.renderOrder = -10; s.frustumCulled = false; s.onBeforeRender = () => { m.uniforms.t.value = performance.now() / 1000 % 3600; }; return s;
}
function clouds(n, o) {
  const R = rng(o.seed || 3), k = new Kit(); for (let i = 0; i < 6; i++) k.add(G.sph(1, 10, 8), '#fff', [(i - 2.5) * .85, Math.sin(i * 1.7) * .22 - .1 + (i % 5 ? .1 : -.2), (R() - .5) * .5], [0, 0, 0], .62 + .5 * Math.sin((i + .5) / 6 * Math.PI));
  const cg = merge(k.a), P = cg.attributes.position.array, C = cg.attributes.color.array; for (let i = 0; i < P.length; i += 3) { const u = Math.max(0, Math.min(1, (P[i + 1] + .8) / 1.7)); C[i] *= .78 + .22 * u; C[i + 1] *= .8 + .2 * u; C[i + 2] *= .92 + .08 * u; }
  const m = new THREE.InstancedMesh(cg, toon({ vertexColors: true, color: o.color || '#fff', emissive: o.em || '#000', emissiveIntensity: 1 }), n), D = new THREE.Object3D(), L = [];
  for (let i = 0; i < n; i++) L.push({ x: (R() - .5) * o.w, y: o.y + (R() - .5) * o.dy, z: o.z + (R() - .5) * o.dz, s: o.s * (.6 + R() * .9), v: (.15 + R() * .3) * (o.v ?? 1) });
  m.frustumCulled = false; m.userData.update = dt => { L.forEach((c, i) => { c.x += c.v * dt; if (c.x > o.w / 2) c.x = -o.w / 2; D.position.set(c.x, c.y, c.z); D.scale.set(c.s * 1.35, c.s, c.s); D.updateMatrix(); m.setMatrixAt(i, D.matrix); }); m.instanceMatrix.needsUpdate = true; }; m.userData.update(0); return m;
}

const BUILD = {
  ducale(g, st, plats) { // la Place Ducale : pierre ocre, brique rouge, ardoise bleue, arcades et fontaine
    const up = [], R = rng(1606); g.add(sky({ top: '#4a8fd6', mid: '#ffdcae', low: '#f3c79a', sun: [-.55, .2, -1], sunC: '#fff2cf', sunS: .9935 }));
    const O = '#f0cf98', O2 = '#dfb676', B = '#cf7a62', SL = ['#4c5f86', '#566a93', '#455678'], F0 = -3.4, k = new Kit(), win = new Kit();
    // un pavillon : deux arcades, deux étages de brique et de pierre, comble d'ardoise très haut
    const pav = (x, z, ry, s, big) => {
      const a = ry * Math.PI / 180, C = Math.cos(a), N = Math.sin(a), A = (K, geo, c, p, r = [0, 0, 0], sc) => K.add(geo, c, [x + (p[0] * C + p[2] * N) * s, F0 + p[1] * s, z + (-p[0] * N + p[2] * C) * s], [r[0], r[1] + ry, r[2]], sc ? sc.map(v => v * s) : s), w = 7.4, h = big ? 9.4 : 7.4;
      A(k, bx(w, h, 5, .06), B, [0, 3.1 + h / 2, 0]); A(k, bx(w, 3.2, 5, .06), O, [0, 1.6, 0]); A(k, bx(w + .3, .32, 5.3, .06), O2, [0, 3.35, 0]); A(k, bx(w + .3, .3, 5.3, .06), O2, [0, 3.1 + h, 0]); A(k, bx(w + .1, .22, 5.2, .05), O, [0, 6.5, 0]);
      for (const i of [-1, 1]) { A(k, G.cyl(1.25, 1.25, .2, 20), '#4a2c3c', [i * 1.8, 1.75, 2.45], [90, 0, 0]); A(k, bx(2.5, 1.8, .2, .02), '#4a2c3c', [i * 1.8, .9, 2.45]); A(k, new THREE.TorusGeometry(1.34, .17, 4, 10, Math.PI), O2, [i * 1.8, 1.75, 2.55]); }
      for (const i of [-1, 0, 1]) { A(k, bx(.62, 3.2, .5, .05), O, [i * 3.55, 1.6, 2.6]); for (let j = 0; j < h * 1.1; j++) A(k, bx(j % 2 ? .86 : .56, .52, .3, .04), j % 2 ? O : O2, [i * 3.42, 3.9 + j * .84, 2.45]); }
      for (let l = 0; l < (big ? 3 : 2); l++) for (const i of [-1, 1]) { const y = 5 + l * 2.95; A(k, bx(1.5, 2.2, .25, .05), O, [i * 1.75, y, 2.5]); A(win, bx(1, 1.7, .1, .03), l === 0 && (i + x | 0) % 2 ? '#ffe9a8' : '#7fa9cf', [i * 1.75, y, 2.66]); A(k, bx(.08, 1.7, .08, .02), '#fff6e2', [i * 1.75, y, 2.74]); A(k, bx(1, .08, .08, .02), '#fff6e2', [i * 1.75, y + .2, 2.74]); }
      const top = 3.25 + h; A(k, new THREE.CylinderGeometry(.3, .72, 1, 4), SL[(x + 90 | 0) % 3], [0, top + (big ? 3 : 2.5), 0], [0, 45, 0], [w * 1.0, big ? 6 : 5, 5.2]);
      if (big) { A(k, G.cyl(1.2, 1.35, 1.8, 10), O, [0, top + 6.7, 0]); A(k, G.sph(1.45, 14, 9), SL[0], [0, top + 7.6, 0], [0, 0, 0], [1, .95, 1]); A(k, G.cyl(.08, .16, 2, 6), '#ffc52e', [0, top + 9.6, 0]); A(win, G.cyl(.72, .72, .1, 20), '#fff8e2', [0, top + 6.7, 1.34], [90, 0, 0]); A(k, bx(.08, .5, .1, .02), INK, [0, top + 6.9, 1.42]); A(k, bx(.36, .08, .1, .02), INK, [.14, top + 6.7, 1.42]); }
      for (const i of big ? [-1, 1] : [0]) { A(k, bx(1.5, 1.7, 1.4, .06), O, [i * 1.75, top + 1, 2.05]); A(win, bx(.8, 1, .1, .02), '#7fa9cf', [i * 1.75, top + .95, 2.78]); A(k, new THREE.CylinderGeometry(.01, 1.15, .9, 4), SL[1], [i * 1.75, top + 2.3, 2.05], [0, 45, 0]); }
      A(k, bx(.9, 3.4, .9, .06), B, [w / 2 - .3, top + 3.2, -1]); A(k, bx(1.1, .25, 1.1, .04), O2, [w / 2 - .3, top + 5, -1]);
    };
    for (let i = -4; i <= 4; i++) pav(i * 6.3, -31, 0, .84, i === 0); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pav(s * 32, -28 + i * 6.3, s * -90, .84, 0); g.add(k.mesh(), win.mesh({ basic: 1 }));
    // pavés en éventail et ombres d'arcades
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#d9bd94'; c.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = ['#cfae82', '#e2c8a0', '#c8a67c', '#dcc099'][R() * 4 | 0]; c.beginPath(); c.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 7); c.fill(); if (y % 2 && x === 7) { c.beginPath(); c.roundRect(-14, y * 32 + 2, 28, 28, 7); c.fill(); } }
    const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(26, 10); tx.colorSpace = THREE.SRGBColorSpace; const fl = new THREE.Mesh(new THREE.PlaneGeometry(120, 45), new THREE.MeshBasicMaterial({ map: tx })); fl.rotation.x = -Math.PI / 2; fl.position.set(0, F0, -28); g.add(fl);
    const wl = new Kit(); wl.add(bx(120, 9, 1, .05), '#d2a873', [0, F0 - 4.6, -6]).add(bx(120, .5, 1.6, .08), O, [0, F0, -5.7]); for (let y = 0; y < 5; y++) for (let i = 0; i < 26; i++) if ((i * 7 + y * 5) % 4 < 2) wl.add(bx(1.9, .8, .2, .05), ['#c39a66', '#dcb681', '#cba26d'][(i + y) % 3], [(i - 12.5 + (y % 2) * .5) * 2.3, F0 - 1.1 - y * 1.1, -5.5]); g.add(wl.mesh());
    // la fontaine
    const f = new Kit(), fy = F0; f.add(G.cyl(3.5, 3.7, 1, 24), O, [-10.5, fy + .5, -15]).add(G.cyl(3.1, 3.1, .1, 24), '#5fc0de', [-10.5, fy + 1.02, -15]).add(G.cyl(.6, .9, 3.4, 12), O2, [-10.5, fy + 2.3, -15]).add(G.cyl(1.9, .8, .6, 20), O, [-10.5, fy + 4, -15]).add(G.cyl(1.65, 1.65, .08, 20), '#8fdcf0', [-10.5, fy + 4.32, -15]).add(G.cyl(.25, .4, 1.6, 10), O2, [-10.5, fy + 5.1, -15]).add(G.sph(.45), O, [-10.5, fy + 6.1, -15]); g.add(f.mesh({ line: .05 }));
    const jt = new Kit(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (let j = 0; j < 5; j++) { const u = (j + .5) / 5; jt.add(G.sph(.14 + (j % 2) * .05, 7, 5), j % 2 ? '#e8fbff' : '#8fdcf0', [-10.5 + Math.cos(a) * (1.7 + u * .9), fy + 4.3 - u * u * 3.1, -15 + Math.sin(a) * (1.7 + u * .9)]); } } const jm = jt.mesh({ basic: 1 }); g.add(jm); up.push(t => { jm.position.y = -((t * 1.4) % .3); });
    // le manège
    const mg = new THREE.Group(), m0 = new Kit(), m1 = new Kit(); mg.position.set(12.5, F0, -14); m0.add(G.cyl(4.2, 4.4, .6, 26), '#a8475a', [0, .3, 0]).add(G.cyl(.7, .7, 5.4, 14), '#fff1cf', [0, 3, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; m1.add(new THREE.CylinderGeometry(.25, 4.7, 2.1, 3, 1, false, a, TAU / 12), i % 2 ? '#ff4b33' : '#fff3d8', [0, 6.5, 0]).add(bx(2.3, .8, .16, .06), i % 2 ? '#ffc52e' : '#2bb8c9', [Math.sin(a + .26) * 4.55, 5.3, Math.cos(a + .26) * 4.55], [0, (a + .26) * 57.3, 0]); } m1.add(G.sph(.4), '#ffc52e', [0, 7.8, 0]);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, X = Math.sin(a) * 3.2, Zz = Math.cos(a) * 3.2, d = a * 57.3 + 90, y = 1.9 + (i % 2) * .5, q = ['#fff6e6', '#8a5a3a', '#f0c987'][i % 3]; m1.add(G.cyl(.06, .06, 4.8, 6), '#ffc52e', [X, 3, Zz]).add(G.sph(.6, 12, 9), q, [X, y, Zz], [0, d, 0], [.62, .72, 1.3]).add(G.sph(.34, 10, 8), q, [X + Math.sin(a + 1.57) * .95, y + .72, Zz + Math.cos(a + 1.57) * .95], [30, d, 0], [.65, .8, 1.35]).add(bx(.7, .18, .7, .06), '#ff4b33', [X, y + .42, Zz], [0, d, 0]); for (const e of [-.5, .5]) m1.add(G.cyl(.1, .07, .9, 6), q, [X + Math.sin(a + 1.57) * e, y - .7, Zz + Math.cos(a + 1.57) * e]); }
    const mm = m1.mesh({ line: .035 }); mg.add(m0.mesh({ line: .04 }), mm); g.add(mg); up.push(t => { mm.rotation.y = t * .55; });
    // marché et badauds
    const mk = new Kit(); for (const [x, z, q] of [[-20, -11, '#2bb8c9'], [-22, -19, '#ff4b33'], [22, -10.5, '#ffc52e'], [2, -20, '#ff4b33'], [-3.5, -21, '#7f5fd0']]) { mk.add(bx(3.8, 1.2, 1.8, .06), '#8a5a3a', [x, F0 + .7, z]); for (const s of [-1, 1]) mk.add(G.cyl(.08, .08, 3.6, 6), '#fff3d8', [x + s * 1.8, F0 + 1.8, z + .9]); for (let i = 0; i < 6; i++) mk.add(bx(.7, .14, 2.8, .04), i % 2 ? '#fff8ea' : q, [x + (i - 2.5) * .7, F0 + 3.6, z + .2], [16, 0, 0]); for (let i = 0; i < 7; i++) mk.add(G.sph(.26, 6, 4), ['#ff7a2e', '#58b356', '#ff5d73', '#ffc52e'][i % 4], [x - 1.5 + i * .5, F0 + 1.45, z + .4]); }
    for (let i = 0; i < 30; i++) { const x = (R() - .5) * 46, z = -9 - R() * 14, q = ['#ff6a5c', '#2bb8c9', '#7f5fd0', '#3f7a5c', '#f0a53a', '#45649a'][i % 6]; if (Math.abs(x + 10.5) < 4.4 && z < -10 || Math.abs(x - 12.5) < 5.4) continue; gens(mk, x, F0, z, R, { haut: q }); } g.add(mk.mesh());
    // guirlandes de fanions du festival
    const gu = new Kit(); for (const [x1, y1, z1, x2, y2, z2] of [[-27, 7.5, -20, -2, 9.5, -27], [2, 9.5, -27, 27, 7.5, -20], [-27, 5, -10, -9, 9, -27], [27, 5, -10, 9, 9, -27]]) for (let i = 0; i <= 18; i++) { const u = i / 18, y = y1 + (y2 - y1) * u - Math.sin(u * Math.PI) * 2.6; gu.add(new THREE.CylinderGeometry(.42, .01, .9, 3), ['#ff4b33', '#ffc52e', '#2bb8c9', '#fff8ea'][i % 4], [x1 + (x2 - x1) * u, y, z1 + (z2 - z1) * u], [0, 30, 0], [1, 1, .25]); } g.add(gu.mesh());
    const cl = clouds(9, { w: 130, y: 25, dy: 9, z: -62, dz: 12, s: 3.4, seed: 21, color: '#fff6ea', v: 1.4 }); g.add(cl); up.push((t, dt) => cl.userData.update(dt));
    // l'estrade : perron de pierre porté par des arcades
    const e = new Kit(), W = st.x2 * 2; e.add(G.box(W + .3, .5, 5.2, .1), '#f0d3a0', [0, -.25, 0]).add(G.box(W, .5, 5, .05), O2, [0, -.72, 0]).add(G.box(W - .4, 2.6, 4.4, .05), B, [0, -2.2, 0]); for (let i = 0; i < 11; i++) e.add(G.box(W / 11 - .08, .06, 2.4, .02), i % 2 ? '#e4c48e' : '#f6dfb4', [(i - 5) * W / 11, .0, 1.2]).add(G.box(W / 11 - .08, .06, 2.4, .02), i % 2 ? '#f6dfb4' : '#e4c48e', [(i - 5) * W / 11, .0, -1.25]);
    e.add(G.box(W - .1, .4, 4.8, .05), O, [0, -3.5, 0]); for (let i = 0; i < 6; i++) { const x = (i - 2.5) * (W - 1) / 5; e.add(G.box(.9, 5.2, 4.2, .08), O, [x, -6.1, 0]).add(G.box(1.2, .4, 4.5, .06), O2, [x, -4, 0]); if (i < 5) { const q = x + (W - 1) / 10; e.add(G.tor(1.15, .2, Math.PI, 16), O2, [q, -5, 2.15]).add(G.box(2.4, .5, .4, .04), O, [q, -3.85, 2.1]); } }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 3; e.add(G.box(1.5, .9, .16, .04), O, [x, -2.1, 2.2]).add(new THREE.TorusGeometry(.26, .07, 6, 16), '#ffc52e', [x, -2.1, 2.32]); } g.add(e.mesh({ recv: 1, line: .05 }));
    const D = new Kit(); for (const s of [-1, 1]) { D.add(G.cyl(.09, .14, 2.8, 8), '#33405e', [s * 7.2, 1.4, -2.1]).add(G.box(.5, .6, .5, .08), '#ffe9a8', [s * 7.2, 3, -2.1]).add(G.cone(.42, .35, 4), '#33405e', [s * 7.2, 3.45, -2.1], [0, 45, 0]).add(G.cyl(.4, .3, .55, 10), '#a8475a', [s * 5.9, .28, -2.1]); for (let i = 0; i < 6; i++) D.add(G.sph(.2, 8, 6), i % 3 ? '#ff6a5c' : '#ffc52e', [s * 5.9 + Math.cos(i) * .24, .68 + (i % 2) * .12, -2.1 + Math.sin(i) * .2]); } g.add(D.mesh({ line: .03 }));
    // deux auvents de marché, et la grande croix d'attelle suspendue à ses fils
    plats.forEach((p, i) => { const q = new Kit(); if (i < 2) { for (let j = 0; j < 7; j++) q.add(G.box(p.w / 7, .22, 2.1, .05), j % 2 ? '#fff8ea' : ['#ff4b33', '#2bb8c9'][i], [-p.w / 2 + (j + .5) * p.w / 7, -.11, 0]).add(G.sph(p.w / 14, 9, 6), j % 2 ? '#fff8ea' : ['#ff4b33', '#2bb8c9'][i], [-p.w / 2 + (j + .5) * p.w / 7, -.26, 1], [0, 0, 0], [1, 1, .3]); for (const s of [-1, 1]) q.add(G.cyl(.06, .06, 2.5, 6), '#8a5a3a', [s * (p.w / 2 - .15), -1.4, -.95]); } else { q.add(G.box(p.w, .26, .9, .1), '#b9793f', [0, -.13, 0]).add(G.box(.7, .24, 2.3, .1), '#a3642f', [0, -.16, 0]).add(G.sph(.16), '#ffc52e', [0, .0, 1.05]); for (const s of [-1, 1]) q.add(G.cyl(.022, .022, 20, 4), '#fff8ea', [s * (p.w / 2 - .12), 9.9, 0]).add(G.sph(.11), '#ffc52e', [s * (p.w / 2 - .12), .02, 0]); } p.mesh = q.mesh({ recv: 1, line: .035 }); });
    return { up, amb: ['#fff3de', '#c79a86', 2.05], sun: ['#ffe9c0', 2.5, [-8, 13, 9]], fog: ['#f8dfc0', 24, 118] };
  },
  expo(g, st, plats) { // le Parc des expositions, un soir de concert
    const up = [], R = rng(1976); g.add(sky({ top: '#120a2c', mid: '#2a1450', low: '#0c0720', sun: [0, .05, -1], sunC: '#6a3fc0', sunS: 2 }));
    // la halle : charpente métallique et bardage
    const h = new Kit(); for (let i = 0; i < 16; i++) h.add(bx(5.6, 24, .6, .05), i % 2 ? '#37285e' : '#302354', [(i - 7.5) * 5.7, 2, -37]); for (let j = 0; j < 5; j++) { const z = -34 + j * 8; h.add(bx(94, .4, .4, .05), '#8f86b8', [0, 14.5, z]).add(bx(94, .4, .4, .05), '#8f86b8', [0, 12.4, z]); for (let i = 0; i < 32; i++) h.add(bx(.2, 3, .2, .03), '#7a70a6', [(i - 15.5) * 2.9, 13.45, z], [0, 0, i % 2 ? 44 : -44]); } for (const s of [-1, 1]) for (let j = 0; j < 4; j++) h.add(bx(1, 28, 1, .06), '#5a4d8a', [s * 32, 0, -34 + j * 9]); h.add(bx(110, .5, 60, .1), '#1c1438', [0, -9.2, -10]); h.add(bx(100, 7, 34, .1), '#1c1438', [0, -6.6, -23.5]).add(bx(100, .3, .3, .05), '#ff4b8a', [0, -3.2, -6.4]); g.add(h.mesh());
    // stands de la foire
    const b = new Kit(); for (const [x, z, q] of [[-24, -25, '#ff4b33'], [-28, -17, '#ffc52e'], [24, -25, '#2bb8c9'], [28, -17, '#58b356']]) { b.add(bx(6.4, 4, 4, .08), '#f4ecff', [x, -1.6, z]).add(bx(6.8, 1.1, 4.4, .1), q, [x, .8, z]).add(bx(5, .9, .5, .06), '#4a3a7a', [x, -2.6, z + 2.2]); for (let i = 0; i < 5; i++) b.add(G.sph(.3, 8, 6), ['#ff5d73', '#ffc52e', '#2bb8c9'][i % 3], [x - 2 + i, -1.9, z + 2.2]); } g.add(b.mesh());
    // scène, enceintes et portique
    const s0 = new Kit(); s0.add(bx(27, 2, 7, .1), '#2a1f4a', [0, -3, -25]).add(bx(27.3, .24, 7.3, .06), '#ffc52e', [0, -2, -25]); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { s0.add(bx(2.7, 1.5, 1.8, .1), '#1b1330', [s * 15.4, -1.4 + i * 1.6, -22.6], [i * 2.4 - 4, 0, 0]); for (const e of [-.65, .65]) s0.add(G.cyl(.5, .5, .1, 14), '#6a5fa0', [s * 15.4 + e, -1.4 + i * 1.6, -21.62], [90, 0, 0]); } for (const e of [-.45, .45]) s0.add(bx(.2, 19, .2, .03), '#b9b2dc', [s * 12.8 + e, 3.4, -23]); for (let i = 0; i < 13; i++) s0.add(bx(.12, 1.7, .12, .02), '#9a92c4', [s * 12.8, -5 + i * 1.4, -23], [0, 0, i % 2 ? 38 : -38]); } for (const e of [11.9, 12.9]) s0.add(bx(27, .22, .22, .03), '#b9b2dc', [0, e, -23]); for (let i = 0; i < 20; i++) s0.add(bx(.12, 1.5, .12, .02), '#9a92c4', [(i - 9.5) * 1.34, 12.4, -23], [0, 0, i % 2 ? 48 : -48]); g.add(s0.mesh());
    // écran géant : il suit le combat en direct
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 432; const c = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = THREE.LinearFilter; const scr = new THREE.Mesh(new THREE.PlaneGeometry(22, 12.4), new THREE.MeshBasicMaterial({ map: tx, fog: false })); scr.position.set(0, 4.8, -25.5); g.add(scr);
    let next = 0, ko = 0, koT = ''; const draw = (sim, t) => {
      const gr = c.createLinearGradient(0, 0, 768, 432); gr.addColorStop(0, '#3a1470'); gr.addColorStop(1, '#0f6f8a'); c.fillStyle = gr; c.fillRect(0, 0, 768, 432); for (let i = 0; i < 24; i++) { const v = 26 + Math.abs(Math.sin(t * (3 + i % 5) + i * 1.7)) * 95; c.fillStyle = i % 2 ? '#ff4b8a66' : '#ffc52e55'; c.fillRect(i * 32 + 4, 432 - v, 24, v); }
      c.textAlign = 'center'; const T = (s, x, y, z, col, w = 9) => { c.font = `400 ${z}px Dela, sans-serif`; c.lineWidth = w; c.lineJoin = 'round'; c.strokeStyle = '#1a0a2e'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
      if (ko > t) { T('K.-O. !', 384, 210, 128, '#ffc52e', 18); T(koT, 384, 300, 46, '#fff'); return; }
      const F = sim ? sim.f.filter(f => !f.log).slice(0, 4) : []; if (!F.length) { T('PARC DES EXPOSITIONS', 384, 160, 46, '#ffc52e'); T('Charleville-Mézières', 384, 235, 42, '#fff'); T('Ce soir : ça cogne', 384, 310, 36, '#8ff0ff'); return; }
      T('PARC DES EXPOSITIONS', 384, 62, 38, '#ffc52e'); F.forEach((f, i) => { const x = 768 / F.length * (i + .5), z = F.length > 2 ? 58 : 92; T(f.boss ? 'BOSS' : f.out ? '—' : `${Math.floor(f.dmg)} %`, x, 215, z, ['#ff6a5c', '#5fc4ff', '#ffd84d', '#7be08a'][f.i], 12); const n = F.length > 2 ? court(f.ch) : f.ch.name; T(n, x, 285, Math.min(F.length > 2 ? 32 : 40, (768 / F.length - 24) / n.length / .8), '#fff', 7); });
    }; draw(null, 0);
    // projecteurs
    const L = [], cols = ['#ff4b8a', '#2bd8ff', '#ffc52e', '#9b6bff']; const cg = new THREE.ConeGeometry(2.5, 26, 18, 1, true); cg.translate(0, -13, 0); for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: cols[i % 4], transparent: true, opacity: .17, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set((i - 2.5) * 5, 12.6, -21); g.add(m); L.push(m); } let beat = 0; up.push((t, dt) => { beat = Math.max(0, beat - dt * 1.4); L.forEach((m, i) => { m.rotation.set(.42 + Math.sin(t * .7 + i) * .3, 0, Math.sin(t * .9 + i * 1.3) * .55); m.material.opacity = .13 + .07 * Math.sin(t * 6.8 + i * 2) + beat * .18; }); });
    // la foule, qui saute
    const G0 = [0, 1].map(k => { const q = new Kit(); for (let i = 0; i < 75; i++) { const x = (R() - .5) * 52, z = -7.5 - R() * 12, y = -2.35 + (z + 8) * -.02, sk = ['#5a4390', '#4a3780', '#6d52a6'][i % 3]; gens(q, x, y - 1.05, z, R, { s: 1.12, buste: 1, bras: i % 3 === 0, haut: sk, peau: '#8a70c2', chv: ['#2c2050', '#3a2a66', '#231a44'][i % 3] }); if (i % 5 === 0) q.add(bx(.12, .9, .12), cols[i / 5 % 4 | 0], [x + .5, y + 2.1, z], [0, 0, -14]); } const m = q.mesh(); g.add(m); return m; }); up.push(t => G0.forEach((m, k) => { m.position.y = Math.abs(Math.sin(t * 4.2 + k * 1.57)) * (.24 + beat * .7); }));
    // le ring : praticable de scène sur vérins
    const e = new Kit(), W = st.x2 * 2; e.add(G.box(W + .2, .4, 5.2, .1), '#53467e', [0, -.2, 0]).add(G.box(W, .5, 5, .06), '#2c2150', [0, -.62, 0]).add(G.box(W - .8, .5, 4.4, .06), '#211840', [0, -1.7, 0]); for (let i = 0; i < 8; i++) e.add(G.box(W / 8 - .07, .05, 4.8, .02), i % 2 ? '#6d5fa0' : '#61549a', [(i - 3.5) * W / 8, .0, 0]); for (let i = 0; i < 15; i++) e.add(G.box(.12, 1.2, .12, .02), '#b9b2dc', [(i - 7) * 1.02, -1.2, 2.1], [0, 0, i % 2 ? 40 : -40]); for (let i = 0; i < 5; i++) { const x = (i - 2) * 3.4; for (const s of [-1, 1]) e.add(G.box(.26, 8, .26, .04), '#8f86b8', [x, -5.4, 0], [0, 0, s * 24]); } e.add(G.box(W - .6, .4, 4.6, .05), '#3a2d66', [0, -8.8, 0]); g.add(e.mesh({ recv: 1, line: .05 }));
    const ne = new Kit(); ne.add(G.box(W + .24, .12, .1, .03), '#ff4b8a', [0, -.42, 2.62]); for (let i = 0; i < 17; i++) ne.add(G.sph(.11, 7, 5), i % 2 ? '#ffe9a8' : '#8ff0ff', [(i - 8) * .92, -.7, 2.62]); g.add(ne.mesh({ basic: 1 }));
    const D = new Kit(); for (const s of [-1, 1]) D.add(G.box(1.3, .9, .9, .08), '#1b1330', [s * 6.9, .45, -2]).add(G.box(1.34, .1, .94, .03), '#b9b2dc', [s * 6.9, .62, -2]).add(G.box(.8, .55, .5, .1), '#1b1330', [s * 4.6, .28, -2.1], [-24, 0, 0]); g.add(D.mesh({ line: .03 }));
    // ponts lumière
    plats.forEach((p, i) => { const q = new Kit(), z = .5; for (const y of [-.08, -.62]) for (const s of [-1, 1]) q.add(G.box(p.w, .14, .14, .04), '#cfc8ee', [0, y, s * z]); q.add(G.box(p.w, .1, 1.3, .03), i === 2 ? '#ff4b8a' : '#8f86b8', [0, -.04, 0]); const n = Math.round(p.w / .5); for (let j = 0; j < n; j++) q.add(G.box(.09, .72, .09, .02), '#a49bd0', [-p.w / 2 + (j + .5) * p.w / n, -.35, z], [0, 0, j % 2 ? 42 : -42]); for (const s of [-1, 1]) q.add(G.cyl(.035, .035, 20, 5), '#cfc8ee', [s * (p.w / 2 - .2), 10, 0]); for (const s of [-.6, 0, .6]) q.add(G.cyl(.16, .24, .4, 10), '#1b1330', [s * p.w * .6, -.9, .2]).add(G.cyl(.2, .2, .05, 10), cols[(i + s * 2 + 4 | 0) % 4], [s * p.w * .6, -1.12, .2]); p.mesh = q.mesh({ recv: 1, line: .03 }); });
    return { up, amb: ['#e4d6ff', '#5a3a9a', 1.95], sun: ['#fff0dc', 2.4, [-6, 13, 9]], fog: ['#24123f', 40, 110], live(sim, t) { if (t < next) return; next = t + .12; draw(sim, t); tx.needsUpdate = true; }, cheer(f, t) { beat = 1; ko = t + 1.6; koT = f ? f.ch.name + ' est éjecté' : ''; } };
  },
};
Object.assign(BUILD, ardennes({ Kit, G, bx, rng, sky, clouds, TAU, herbe, gens, roche }));
const habille = decor({ Kit, G, bx, rng, TAU, gens });
export function buildStage(st) {
  const group = new THREE.Group(), plats = st.plats.map(p => ({ w: p.w })), o = BUILD[st.id](group, st, plats), deco = new THREE.Group(), upD = []; habille(st.id, deco, upD); group.add(deco); const traits = []; group.traverse(m => { if (m.isMesh && m.parent.isMesh) traits.push(m); });
  plats.forEach(p => group.add(p.mesh)); group.traverse(m => { if (m.isMesh) m.matrixAutoUpdate = true; });
  // du plus proche au plus loin, le ciel en dernier : la puce graphique ne peint plus ce qui sera caché. Même image, 16 à 42 % de travail en moins selon l’arène
  group.updateMatrixWorld(true); const B = new THREE.Box3(); group.traverse(m => { if (!m.isMesh || m.material.transparent) return; m.geometry.computeBoundingBox(); B.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); m.renderOrder = m.material.depthWrite ? 200 - Math.min(100, B.max.z) : 1000; });
  return { group, plats, ...o, allege(k) { deco.visible = k < 1; for (const m of traits) m.visible = k < 2; }, update(t, dt) { for (const u of o.up) u(t, dt); if (deco.visible) for (const u of upD) u(t, dt); }, dispose() { group.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); } };
}
void INK;
