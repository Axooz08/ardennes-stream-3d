// Habillage des arènes : ambiance commune (brume, oiseaux, fumées) et détails propres à chaque lieu. Purement visuel : rien ici ne touche aux plateformes.
import * as THREE from '../lib/three.module.min.js';

const BRUIT = `float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }`;
const MONDE = 'varying vec2 u; varying vec3 w; void main(){ u=uv; vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }';
const FIN = '\n#include <colorspace_fragment>\n}';

// sol vivant : taches de couleur, touffes, lointain fondu dans la brume
export function terrain(g, o) {
  const m = new THREE.ShaderMaterial({ uniforms: { a: { value: new THREE.Color(o.a) }, b: { value: new THREE.Color(o.b) }, f: { value: new THREE.Color(o.f || o.a) } }, vertexShader: MONDE,
    fragmentShader: `varying vec2 u; varying vec3 w; uniform vec3 a,b,f; ${BRUIT}
    void main(){ float d=clamp(-w.z/75.,0.,1.); vec3 q=mix(b,a,smoothstep(.3,.62,n2(w.xz*vec2(.16,.3))*.65+n2(w.xz*vec2(.6,1.1))*.35)); q*=1.+step(.8,h2(floor(w.xz*vec2(2.2,1.5))))*.07*(1.-d); gl_FragColor=vec4(mix(q,f,d*d*.8),1.);${FIN}` });
  const e = new THREE.Mesh(new THREE.PlaneGeometry(o.w || 170, o.d || 90), m); e.rotation.x = -Math.PI / 2; e.position.set(0, o.y, o.z - (o.d || 90) / 2); g.add(e); return e;
}

export function decor({ Kit, G, bx, rng, TAU, gens }) {
  // nappe de brume entre deux plans
  function brume(g, up, y, z, h, col, op = .5, v = .35) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(col) }, o: { value: op } }, vertexShader: MONDE,
      fragmentShader: `varying vec2 u; varying vec3 w; uniform float t,o; uniform vec3 c; ${BRUIT} void main(){ float n=n2(vec2(w.x*.09+t*.1,w.y*.28))*.6+n2(vec2(w.x*.21-t*.07,w.y*.5+3.))*.4; float k=smoothstep(0.,.3,u.y)*smoothstep(1.,.35,u.y); gl_FragColor=vec4(c,o*k*smoothstep(.18,.75,n));${FIN}` });
    const e = new THREE.Mesh(new THREE.PlaneGeometry(170, h), m); e.position.set(0, y, z); e.renderOrder = 1; g.add(e); up.push(t => { m.uniforms.t.value = t * v; });
  }
  // vol d'oiseaux : deux ailes qui battent
  function oiseaux(g, up, n, y, z, col, s = 1) {
    const R = rng(n * 97 + 5), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, .42, -.1, .3, .02, .3, 0, 0, 0, -.3, .02, .3, -1, .42, -.1], 3));
    const m = new THREE.InstancedMesh(q, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }), n), O = new THREE.Object3D(), L = Array.from({ length: n }, (_, i) => [(i % 2 ? 1 : -1) * i * .9 + R(), -i * .35 + R(), R() * 3, R() * 6]); m.frustumCulled = false; g.add(m);
    up.push(t => { L.forEach(([x, dy, dz, p], i) => { O.position.set((t * 1.7 + x + 400) % 80 - 40, y + dy + Math.sin(t * .5 + p) * .5, z - dz); O.scale.set(s, s * (.2 + Math.sin(t * 7 + p)), s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; });
  }
  // fumées de cheminée
  function fumees(g, up, L, col, s = 1) {
    const N = 6, m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5, 1), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, depthWrite: false }), L.length * N), O = new THREE.Object3D(); m.frustumCulled = false; g.add(m);
    up.push(t => { L.forEach(([x, y, z], i) => { for (let j = 0; j < N; j++) { const u = (t * .16 + j / N + i * .37) % 1; O.position.set(x + u * u * 2.4 * s + Math.sin(t + j) * .12, y + u * 4.2 * s, z); O.scale.setScalar(s * (.35 + u * 1.5) * Math.min(1, (1 - u) * 3)); O.updateMatrix(); m.setMatrixAt(i * N + j, O.matrix); } }); m.instanceMatrix.needsUpdate = true; });
  }
  // verdure qui déborde d'un mur : lierre, buissons, fleurs
  function lierre(k, R, x1, x2, y, z, cols, n, fl) {
    n = n * 1.7 | 0; for (let i = 0; i < n; i++) { const x = x1 + (i + R() * .8) * (x2 - x1) / n, l = R() < .45 ? 0 : 2 + R() * 5 | 0; k.add(G.ico(.6 + R() * .5, 1), cols[i % cols.length], [x, y + .15, z], [0, R() * 90, 0], [1.4, .7, .7]); for (let j = 0; j < l; j++) k.add(G.ico(.5 - j * .05, 0), cols[(i + j + 1) % cols.length], [x + (R() - .5) * .35, y - .3 - j * .42, z + .1], [R() * 90, R() * 90, 0], [1, 1.1, .5]); if (fl && i % 2) for (let j = 0; j < 3; j++) k.add(G.ico(.14, 0), fl[(i + j) % fl.length], [x + (j - 1) * .4, y + .4 + R() * .2, z + .45]); }
  }
  // roseaux au bord de l'eau
  function roseaux(k, R, x, y, z, n) { for (let i = 0; i < n; i++) { const h = 1.4 + R() * 1.5, a = (R() - .5) * 16, X = x + (R() - .5) * 2.4; k.add(new THREE.CylinderGeometry(.02, .06, h, 4), i % 2 ? '#7f9a4a' : '#9ab05a', [X, y + h / 2, z + R() * .6], [0, 0, a]); if (i % 3 === 0) k.add(G.cyl(.09, .09, .45, 6), '#7a4a30', [X - Math.sin(a / 57.3) * h * .5, y + h, z + .3], [0, 0, a]); } }
  const VERT = ['#5f9a4a', '#77b055', '#4f8743'], AUT = ['#c9702e', '#d9a035', '#8a8a42'];

  const PAR = {
    ducale(g, up) {
      oiseaux(g, up, 8, 13.5, -26, '#6a5a6a', .55); const R = rng(8), k = new Kit(), Y = -3.4;
      // tilleuls en bac, terrasse de café, pigeons, lierre du mur
      for (const x of [-15.6, -5.4, 6.2, 19.4]) { const z = -24.5; k.add(bx(1.5, 1, 1.5), '#a3642f', [x, Y + .5, z]).add(G.cyl(.12, .16, 1.6, 6), '#6b4a34', [x, Y + 1.7, z]).add(G.ico(1.25, 1), VERT[1], [x, Y + 3.2, z]).add(G.ico(.95, 1), VERT[0], [x + .4, Y + 4, z]); }
      for (const [x, z, c] of [[-15, -9.6, '#ff4b33'], [-26, -10.5, '#ffc52e'], [18.4, -8.6, '#2bb8c9'], [27, -12, '#ff4b33']]) { k.add(G.cyl(.05, .05, 3, 5), '#fff3d8', [x, Y + 1.5, z]).add(G.cone(1.7, .8, 8), c, [x, Y + 3.2, z]).add(G.cyl(.65, .65, .1, 12), '#fff8ea', [x, Y + 1.05, z]); for (const e of [-1, 1]) k.add(bx(.55, .1, .55), '#8a5a3a', [x + e * 1.15, Y + .6, z]).add(bx(.08, .8, .55), '#8a5a3a', [x + e * 1.42, Y + .9, z]).add(bx(.1, .6, .1), '#33405e', [x + e * 1.15, Y + .3, z]); }
      for (let i = 0; i < 12; i++) { const x = -15 + R() * 30, z = -7.4 - R() * 1.6; k.add(G.sph(.19, 7, 5), i % 3 ? '#8a90a4' : '#f0ece4', [x, Y + .22, z], [0, R() * 180, 0], [1.5, .9, .9]).add(G.sph(.1, 6, 4), '#6a7088', [x + .2, Y + .42, z]); }
      lierre(k, R, -28, 28, Y + .1, -5.2, VERT, 21, ['#ff6a8a', '#fff6e2', '#ffc52e']); for (const x of [-19.5, -12, 12, 19.5]) k.add(new THREE.TorusGeometry(1.6, .28, 5, 14, Math.PI), '#f0cf98', [x, Y - 5, -5.4]).add(G.cyl(1.5, 1.5, .1, 18), '#7a5648', [x, Y - 5, -5.46], [90, 0, 0]).add(bx(3, 4, .1), '#7a5648', [x, Y - 7, -5.46]); g.add(k.mesh());
    },
    expo(g, up) {
      const R = rng(2), k = new Kit(), l = new Kit(); brume(g, up, -1.6, -20.5, 6, '#c58bff', .45, .8); brume(g, up, -7.4, -5.2, 5, '#ff6ab0', .3, .7);
      // coulisses : barrières, caisses de matériel, câbles et rubans de lumière
      k.add(bx(96, 6, .3), '#2a1f52', [0, -6.4, -6.5]); for (let i = 0; i < 30; i++) { const x = (i - 14.5) * 2.4; k.add(bx(2.2, .1, .1), '#b9b2dc', [x, -2.1, -6.2]).add(bx(.1, 1.2, .1), '#b9b2dc', [x - 1.1, -2.7, -6.2]); for (let j = 0; j < 4; j++) k.add(bx(.05, 1, .05), '#8f86b8', [x - .7 + j * .47, -2.6, -6.2]); }
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, w = 1.8 + R() * 1.2, h = 1.2 + R() * .9, x = s * (10.5 + (i >> 1) * 2.7 + R()), n = i % 3 ? 1 : 2; for (let j = 0; j < n; j++) { const y = -8.9 + h * (j + .5); k.add(bx(w, h - .06, 1.6), ['#3f3270', '#4a3a7e', '#352a62'][(i + j) % 3], [x, y, -4.8]); for (const e of [-1, 1]) k.add(bx(.12, h, 1.64), '#a49bd0', [x + e * w * .47, y, -4.8]); k.add(bx(.4, .2, .06), '#ffc52e', [x, y, -3.96]); } }
      for (let i = 0; i < 26; i++) l.add(bx(1.5, .13, .08), ['#ff4b8a', '#2bd8ff', '#ffc52e'][i % 3], [(i - 12.5) * 2.3, -4.4, -6.3]); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) l.add(bx(.14, 1.7, .1), i % 2 ? '#2bd8ff' : '#ff4b8a', [s * (19.4 + i * .5), 3 + Math.sin(i) * 3, -30]); g.add(k.mesh(), l.mesh({ basic: 1, fog: false }));
      const N = 60, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .13), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), N), O = new THREE.Object3D(), L = Array.from({ length: N }, (_, i) => { m.setColorAt(i, new THREE.Color(['#ff4b8a', '#2bd8ff', '#ffc52e', '#ffffff'][i % 4])); return [(R() - .5) * 40, R() * 18, -5 - R() * 13, R() * 6, .7 + R() * .8]; }); m.frustumCulled = false; g.add(m); up.push(t => { L.forEach(([x, y, z, p, v], i) => { O.position.set(x + Math.sin(t + p) * .7, 13 - (y + t * v) % 18, z); O.rotation.set(t * 2.4 + p, t * 1.7, p); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.instanceMatrix.needsUpdate = true; });
    },
    sedan(g, up) {
      oiseaux(g, up, 8, 14, -30, '#4a5068', .6); const R = rng(6), k = new Kit(), Y = -5; lierre(k, R, -31, 31, Y - .1, -8.6, VERT, 20, ['#ffffff', '#ffd257', '#c9302c']); for (const x of [-22, -13.4, 13, 21.5]) roseaux(k, R, x, Y - 1.4, -7.6, 9);
      // lice de joute et cibles d'archers
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.add(bx(.2, 1.1, .2), '#8a5a3a', [s * (8 + i * 1.6), Y + .5, -9.6]).add(bx(1.7, .42, .1), i % 2 ? '#c9302c' : '#fff6e0', [s * (8 + i * 1.6), Y + .8, -9.5]); for (const x of [-10.6, 9.4]) for (let i = 0; i < 4; i++) k.add(G.cyl(1.05 - i * .26, 1.05 - i * .26, .2, 18), ['#e9c863', '#c9302c', '#fff6e0', '#c9302c'][i], [x, Y + 1.8, -16 + i * .06], [80, 0, 0]); lierre(k, R, -31, 31, Y + 10.6, -22.8, VERT, 9); g.add(k.mesh());
    },
    vieuxmoulin(g, up) {
      oiseaux(g, up, 7, 14, -34, '#5a6a80', .6); fumees(g, up, [[-26, 4.6, -27], [32, 4.6, -27]], '#ffffff', .8); brume(g, up, -2, -46, 10, '#fff2e0', .5); const R = rng(14), k = new Kit(), Y = -5; lierre(k, R, -30, 30, Y + .2, -4.6, VERT, 22, ['#ff6a5c', '#fff6e2', '#c0408a']); for (const x of [-20.5, -11.2, 11.6, 19]) roseaux(k, R, x, Y - .2, -6.4, 9);
      // cygnes
      g.add(k.mesh()); for (const [x, v] of [[-13, .1], [-15.5, .1], [14, -.12]]) { const q = new Kit(); q.add(G.sph(.6, 10, 7), '#ffffff', [0, .3, 0], [0, 0, 0], [1.6, .75, .85]).add(G.cone(.35, .8, 6), '#f0f2f8', [-.95, .6, 0], [0, 0, 60]).add(G.cyl(.1, .15, .9, 7), '#ffffff', [.85, .95, 0], [0, 0, -14]).add(G.sph(.19, 8, 6), '#ffffff', [1, 1.45, 0], [0, 0, 0], [1.3, 1, 1]).add(G.cone(.08, .35, 5), '#ff8a3d', [1.32, 1.4, 0], [0, 0, -95]); const m = q.mesh({ line: .03 }); m.rotation.y = v > 0 ? 0 : Math.PI; g.add(m); up.push(t => m.position.set(x + Math.sin(t * v) * 3, Y + Math.sin(t * 1.4 + x) * .06, -7.6)); }
    },
    woinic(g, up) {
      oiseaux(g, up, 9, 13, -38, '#5a4450', .7); brume(g, up, -1.5, -46, 9, '#ffdca8', .55); const R = rng(10), k = new Kit(), Y = -5; lierre(k, R, -31, 31, Y, -4.6, ['#8aa04a', '#a3b85a', '#6f8f42'], 24, ['#e0392f', '#ffd257', '#ffffff']);
      // éoliennes au loin
      const P = []; for (const [x, z, s] of [[-30, -56, 1.1], [-18, -62, 1], [27, -57, 1.15], [38, -62, 1]]) { k.add(G.cyl(.16, .36, 15, 7), '#fff6ea', [x, Y + 9 * s, z], [0, 0, 0], s).add(bx(.7, .6, 1.4), '#f0e6da', [x, Y + 16.6 * s, z], [0, 0, 0], s); P.push([x, Y + 16.6 * s, z + 1, s]); } g.add(k.mesh()); P.forEach(([x, y, z, s], i) => { const q = new Kit(); q.add(G.sph(.4, 8, 6), '#fff6ea'); for (let j = 0; j < 3; j++) { const a = j / 3 * TAU; q.add(new THREE.CylinderGeometry(.06, .3, 6, 4), '#fff6ea', [-Math.sin(a) * 3.1, Math.cos(a) * 3.1, 0], [0, 0, a * 57.3], [1, 1, .4]); } const m = q.mesh(); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); up.push(t => { m.rotation.z = -t * .8 - i; }); });
    },
    nichet(g, up) {
      const R = rng(27), k = new Kit(); // champignons, lanternes et brume du lac
      brume(g, up, -5, -20, 7, '#6fd0d8', .35, .6); brume(g, up, -1, -40, 14, '#a07fd0', .4); oiseaux(g, up, 9, 9, -24, '#3a2458', .55);
      for (let i = 0; i < 26; i++) { const x = (i % 2 ? 1 : -1) * (9.5 + R() * 18), z = -9 - R() * 6, s = .5 + R() * .7; k.add(G.cyl(.09, .13, .7, 6), '#f0e2d0', [x, -4.7 + .35 * s, z], [0, 0, 0], s).add(G.sph(.36, 9, 6), ['#5fe0d0', '#ff8ac0', '#ffd257'][i % 3], [x, -4.7 + .75 * s, z], [0, 0, 0], [s, s * .6, s]); }
      g.add(k.mesh());
    },
    rocroi(g, up) {
      oiseaux(g, up, 8, 14, -34, '#4a5a68', .65); const R = rng(16), k = new Kit(), Y = -5; lierre(k, R, -31, 31, Y - .9, -4.6, VERT, 24, ['#fff6e2', '#ffd257']); for (const x of [-21, -12, 12.5, 20]) roseaux(k, R, x, Y - 1.1, -6.2, 10);
      // garnison en bleu et tonneaux de poudre
      for (const x of [-26, -18.6, -12.8, 12.8, 18.4, 26.5]) { gens(k, x, Y + 2.5, -15.4, R, { haut: '#2f5fa8', bas: '#f0e6d2', chv: '#1f1a22' }); k.add(G.cyl(.5, .5, .12, 10), '#1f2440', [x, Y + 4.85, -15.4]).add(G.cyl(.05, .05, 2.2, 5), '#6b4028', [x + .5, Y + 3.9, -15.3]); } g.add(k.mesh());
    },
    bogny(g, up) {
      oiseaux(g, up, 9, 13, -36, '#4a3a50', .65); brume(g, up, -4, -26, 6, '#ffd8bc', .5); fumees(g, up, [[-13, -.2, -21], [18.6, -.2, -21]], '#ffe6d6', .7); const R = rng(18), k = new Kit(), Y = -6; lierre(k, R, -31, 31, Y + .2, -4.5, AUT, 24, ['#d9482e', '#ffd257']); for (const x of [-20, -11.6, 12, 20]) roseaux(k, R, x, Y, -6, 9);
      // barque de pêcheur
      g.add(k.mesh()); const q = new Kit(); q.add(G.sph(1, 12, 7), '#7a4a30', [0, 0, 0], [0, 0, 0], [2, .5, .7]).add(bx(2.6, .1, .9), '#a5683d', [0, .35, 0]); gens(q, -.4, .1, 0, R, { haut: '#3f7d4a', chv: '#c9a23a', s: .9 }); q.add(G.cyl(.03, .04, 3, 4), '#5a3a26', [1.1, 2, 0], [0, 0, -52]); const m = q.mesh({ line: .03 }); g.add(m); up.push(t => { m.position.set(-13.5 + Math.sin(t * .12) * 2.5, Y + .1 + Math.sin(t * 1.2) * .07, -9.5); m.rotation.z = Math.sin(t * .9) * .03; });
    },
  };
  return (id, g, up) => PAR[id]?.(g, up);
}
