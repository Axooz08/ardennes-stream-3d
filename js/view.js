// Vue 3D du combat : caméra, effets, projectiles, réactions aux événements de la simulation.
import { E } from './ecran.js';
import * as THREE from '../lib/three.module.min.js';
import { Model, poseFighter, toon, tint, place, merge, outlineMat, INK } from './models.js';
import { buildStage } from './stages.js';
import { BayardModel, CubilotModel, WoinicModel, BossModel, LogModel } from './boss.js';
import { charById } from './data.js';
import { sanglier } from './sanglier.js';
import { ajouterObjets, ECLATS, TAILLE, CHUTE } from './objets.js';
import { RoundedBoxGeometry } from '../lib/RoundedBoxGeometry.js';

const TAU = Math.PI * 2, C = c => new THREE.Color(c), R = Math.random;
export const TEAM = ['#ff4b33', '#2aa7ff', '#ffc52e', '#35c46a'];

// — Particules : un seul nuage de points recyclé —
class Particles {
  constructor(n = 700) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ l: 0 }));
    const g = this.g = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 4); this.dat = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('dt', new THREE.BufferAttribute(this.dat, 3));
    this.m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 1 } },
      vertexShader: 'attribute vec4 c; attribute vec3 dt; uniform float k; varying vec4 vc; varying vec2 vd; void main(){ vc=c; vd=dt.yz; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=dt.x*k/-p.z; }',
      fragmentShader: `varying vec4 vc; varying vec2 vd; void main(){ vec2 p=(gl_PointCoord-.5)*2.; float s=sin(vd.y),q=cos(vd.y); p=mat2(q,-s,s,q)*p; float r=length(p),a=0.,add=0.;
        if(vd.x<.5){ a=smoothstep(1.,.86,r); }                                   // bouffée
        else if(vd.x<1.5){ a=pow(max(0.,1.-r),1.6); add=1.; }                     // lueur
        else if(vd.x<2.5){ float w=atan(p.y,p.x); a=step(r,.42+.5*pow(abs(cos(w*2.5)),2.4)); } // étoile
        else { a=step(abs(p.x)+abs(p.y)*.28,.28); add=.6; }                        // étincelle
        vec3 col=vc.rgb; if(vd.x<.5) col*=mix(.8,1.,step(p.y,.25)); a*=vc.a; gl_FragColor=vec4(col*a,a*(1.-add));
#include <colorspace_fragment>

      }`,
    });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.renderOrder = 5;
  }
  add(x, y, z, vx, vy, o) { if (this.stop) return {}; const p = this.p[this.i = (this.i + 1) % this.n]; Object.assign(p, { x, y, z, vx, vy, vz: 0, g: 0, drag: .9, l: .5, L: o.l || .5, s: .4, s2: 0, k: 0, rot: R() * TAU, vr: 0, a: 1 }, o); p.c = C(o.c || '#fff'); return p; }
  burst(n, x, y, o) { if (n > 2) n = Math.ceil(n * (this.k ?? 1)); for (let i = 0; i < n; i++) { const a = o.dir !== undefined ? o.dir + (R() - .5) * (o.arc ?? 1) : R() * TAU, v = o.v * (.35 + R() * .75), cs = Array.isArray(o.c) ? o.c[i % o.c.length] : o.c; this.add(x + (o.r || 0) * (R() - .5), y + (o.r || 0) * (R() - .5), (o.z ?? .6) + (R() - .5) * .6, Math.cos(a) * v, Math.sin(a) * v, { ...o, c: cs, s: o.s * (.6 + R() * .7), l: o.l * (.6 + R() * .6), L: o.l, rot: o.align ? -a + Math.PI / 2 : R() * TAU }); } }
  update(dt, k) {
    this.m.uniforms.k.value = k; const f = dt * 60;
    for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.l <= 0) { this.dat[i * 3] = 0; continue; } p.l -= dt; const d = Math.pow(p.drag, f); p.vx *= d; p.vy = p.vy * d - p.g * f; p.x += p.vx * f; p.y += p.vy * f; p.rot += p.vr * f; const u = Math.max(0, p.l / p.L), j = i * 3; this.pos[j] = p.x; this.pos[j + 1] = p.y; this.pos[j + 2] = p.z; this.dat[j] = p.s2 ? p.s2 + (p.s - p.s2) * u : p.s * Math.min(1, u * 1.6); this.dat[j + 1] = p.k; this.dat[j + 2] = p.rot; const q = i * 4; this.col[q] = p.c.r; this.col[q + 1] = p.c.g; this.col[q + 2] = p.c.b; this.col[q + 3] = p.a * (p.k === 0 ? Math.min(1, u * 2.5) : Math.min(1, u * 2)); }
    for (const a in this.g.attributes) this.g.attributes[a].needsUpdate = true;
  }
}
// — Arcs, anneaux et éclats : quads avec shader, recyclés —
const FXV = 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FXF = `varying vec2 u; uniform float t,kind; uniform vec3 col; void main(){ float r=length(u),w=atan(u.y,u.x),a=0.; vec3 c=col;
  if(kind<.5){ float head=1.9-3.8*smoothstep(0.,.45,t); float tail=(w-head); float th=mix(.52,.8,clamp(tail/2.6,0.,1.)); a=step(0.,tail)*step(tail,2.7)*smoothstep(th,th+.05,r)*smoothstep(.99,.95,r)*(1.-smoothstep(.45,1.,t)); a*=1.-tail/3.4; c=mix(vec3(1.),col,smoothstep(.15,1.1,tail)*.9+smoothstep(.93,.75,r)*.35); }
  else if(kind<1.5){ float R=mix(.25,.95,1.-pow(1.-t,3.)), b=.24*(1.-t); a=smoothstep(R-b,R-b+.03,r)*smoothstep(R+.02,R,r)*(1.-t*t); c=mix(vec3(1.),col,t+.2); }
  else if(kind<2.5){ float n=9.; float s=pow(abs(cos(w*n*.5)),5.)*.62+.28; float R=s*mix(.45,1.,1.-pow(1.-min(1.,t*2.4),3.)); float in1=step(r,R)*step(R*smoothstep(.35,1.,t),r); a=in1; c=mix(vec3(1.),col,step(R*.62,r)); }
  else { float e=1.-abs(u.x); a=smoothstep(0.,.25,e)*(1.-t)*smoothstep(1.,.2,abs(u.y)); c=mix(col,vec3(1.),smoothstep(.45,.9,e)); }
  if(a<.01) discard; gl_FragColor=vec4(c,a);
#include <colorspace_fragment>

}`;
class Quads {
  constructor(n, scene) { const g = new THREE.PlaneGeometry(2, 2); this.i = 0; this.q = Array.from({ length: n }, () => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, kind: { value: 0 }, col: { value: new THREE.Color() } }, vertexShader: FXV, fragmentShader: FXF, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.renderOrder = 4; scene.add(m); return { m, t: 1, d: 1 }; }); }
  add(kind, x, y, z, s, c, d, o = {}) { const q = this.q[this.i = (this.i + 1) % this.q.length]; q.t = 0; q.d = d; q.follow = o.follow; q.ox = o.follow ? x - o.follow.x : 0; q.oy = o.follow ? y - o.follow.y : 0; q.m.visible = true; q.m.position.set(x, y, z); q.m.scale.set(s * (o.fx || 1), s * (o.sy || 1), 1); q.m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); q.m.material.uniforms.kind.value = kind; q.m.material.uniforms.col.value.set(c); q.m.material.uniforms.t.value = 0; return q; }
  update(dt) { for (const q of this.q) if (q.m.visible) { q.t += dt / q.d; if (q.t >= 1) { q.m.visible = false; continue; } q.m.material.uniforms.t.value = q.t; if (q.follow) { q.m.position.x = q.follow.x + q.ox; q.m.position.y = q.follow.y + q.oy; } } }
}

// — Projectiles et objets —
const kit = list => { const g = merge(list.map(([q, c, p, r, s]) => tint(place(q.index ? q.toNonIndexed() : q, p, r, s), c))); const m = new THREE.Mesh(g, toon({ vertexColors: true })); m.add(new THREE.Mesh(g, outlineMat(.035))); return m; };
const S = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
const MAKE = {
  // colères des arènes
  woinic: () => { const P = sanglier(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.scale(2.7, 2.7, 2.7); g.rotateY(-Math.PI / 2); g.computeVertexNormals(); g.computeBoundingBox(); g.translate(0, -1.1 - g.boundingBox.min.y, 0); const m = new THREE.Mesh(g, toon({ color: '#a4a8b8' })); m.castShadow = true; const n = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#4a4c5e' })); n.scale.setScalar(.975); m.add(n); return m; },
  motte: () => kit([[new THREE.IcosahedronGeometry(.46, 0), '#7a4f2e'], [S(.3, 8, 6), '#8fae4c', [.05, .3, .05], [0, 0, 0], [1.2, .5, 1.1]]]),
  boulon: () => kit([[new THREE.CylinderGeometry(.42, .42, .3, 6), '#8a8fa3', [0, .5, 0]], [new THREE.CylinderGeometry(.17, .17, .9, 8), '#b9bdcc', [0, -.05, 0]]]),
  boulet: () => kit([[S(.42), '#3a3846'], [S(.13, 8, 6), '#8a8898', [-.14, .2, .28]]]),
  cloche: () => kit([[new THREE.LatheGeometry([[0, .9], [.3, .88], [.42, .6], [.48, .1], [.62, -.35], [.86, -.62], [.8, -.7], [0, -.62]].map(p => new THREE.Vector2(...p)).reverse(), 16), '#d99a3a'], [S(.18), '#7a4f26', [0, -.74, 0]], [new THREE.TorusGeometry(.2, .07, 6, 12), '#8a5f2c', [0, 1.02, 0]]]),
  chant: () => { const g = new THREE.Group(); for (const [r, o] of [[1.35, .2], [.95, .3], [.5, .45]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .7, r, 5, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#a8c4ff', transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide })); m.position.y = 1.3; g.add(m); } return g; },
  coulee: () => { const m = new THREE.Group(), g = (r, c, z) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.62, 12, 1), new THREE.MeshBasicMaterial({ color: c })); q.position.z = z; m.add(q); }; g(.52, '#ff6a1f', 0); g(.36, '#ffb02e', .22); g(.17, '#fff3b0', .46); return m; },
  poche: () => kit([[new THREE.CylinderGeometry(1.15, .85, 1.7, 14), '#5b6274', [0, .5, 0]], [new THREE.TorusGeometry(1.15, .12, 6, 18), '#ffc52e', [0, 1.3, 0], [90, 0, 0]], [new THREE.CylinderGeometry(1, 1, .1, 14), '#ffb02e', [0, 1.36, 0]], [RB(.16, 1.9, .16, .03), '#ffc52e', [-1.2, 1.8, 0]], [RB(.16, 1.9, .16, .03), '#ffc52e', [1.2, 1.8, 0]], [RB(2.7, .22, .26, .05), '#ffc52e', [0, 2.75, 0]], [RB(.1, 7, .1, .02), '#3a3346', [0, 6.3, 0]], [new THREE.CylinderGeometry(.5, .5, .9, 12), '#ff6a1f', [0, -.55, 0]]]),
  jetfeu: () => kit([[new THREE.ConeGeometry(.75, 4.2, 8), '#ff6a2e', [0, .7, 0]], [new THREE.ConeGeometry(.48, 3.2, 8), '#ffc52e', [0, .3, .3]], [new THREE.ConeGeometry(.24, 2, 7), '#fff6cf', [0, -.2, .55]]]),
  needle: () => kit([[new THREE.ConeGeometry(.1, .75, 7), '#fff6cf', [0, 0, 0], [0, 0, -90]], [new THREE.ConeGeometry(.13, .3, 7), '#ff5d73', [-.36, 0, 0], [0, 0, 90]]]),
  rock: () => kit([[new THREE.IcosahedronGeometry(.52, 1), '#8d8a99'], [S(.3), '#6fd3a8', [.1, .34, .1], [0, 0, 0], [1.2, .55, 1]]]),
  bolt: () => { const s = new THREE.Shape(); [[-.62, .06], [.02, .2], [-.06, .04], [.62, -.02], [0, -.2], [.06, -.05]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); return kit([[new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }), '#fff27a']]); },
  moon: () => { const s = new THREE.Shape(); s.absarc(0, 0, .55, -2.1, 2.1, false); s.absarc(-.24, 0, .482, 1.77, -1.77, true); return kit([[new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }), '#f7e9b0']]); },
  bubble: () => kit([[S(.56, 18, 14), '#c8783a'], [S(.13), '#fff', [-.2, .24, .44]], [S(.07), '#fff', [-.02, .36, .42]]]),
  sugar: () => kit([[new RoundedBoxGeometry(.62, .62, .62, 2, .09), '#ffffff'], [new RoundedBoxGeometry(.64, .12, .64, 2, .04), '#2456c7'], [new THREE.CylinderGeometry(.03, .03, .22, 6), '#7a3b2e', [0, .4, 0]], [S(.07), '#ff4b33', [0, .53, 0]]]),
  gust: () => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(.62 - i * .15, .07, 6, 26), new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: .85 - i * .2 })); m.rotation.y = Math.PI / 2; m.position.x = -i * .34; g.add(m); } return g; },
  hail: () => kit([[new THREE.OctahedronGeometry(.3, 0), '#b9efff']]),
  meteor: () => kit([[new THREE.IcosahedronGeometry(1.05, 1), '#5a3546'], [new THREE.IcosahedronGeometry(.8, 1), '#ff7a2e', [.22, -.42, .2]], [new THREE.IcosahedronGeometry(.5, 1), '#ffe07a', [.36, -.72, .34]]]),
  tea: () => { const a = []; for (let i = 0; i < 9; i++) a.push([S(1.25, 14, 10), i % 2 ? '#c8783a' : '#b3632c', [-i * .42, -1.4 + Math.sin(i * .5 + .9) * 1.7, (i % 3 - 1) * .8]]); for (let i = 0; i < 9; i++) a.push([S(.42 + (i % 3) * .14), '#fff1dc', [.55 + Math.sin(i) * .4, 1.3 + Math.cos(i * 1.7) * .7, (i - 4) * .32]]); return kit(a); },
  shoe: () => kit([[new THREE.TorusGeometry(.3, .09, 8, 18, Math.PI * 1.45), '#9aa6bd', [0, 0, 0], [0, 0, -40]], [S(.06, 8, 6), '#ffc247', [.3, .02, .06]], [S(.06, 8, 6), '#ffc247', [-.3, .02, .06]], [S(.06, 8, 6), '#ffc247', [0, .3, .06]]]),
  jet: () => kit([[S(.26), '#57c8ea', [0, 0, 0], [0, 0, 0], [1.5, .85, .85]], [S(.1), '#ffffff', [.12, .1, .16]]]),
  pantin: () => kit([[new THREE.CylinderGeometry(.13, .22, .42, 10), '#d8433f', [0, 0, 0]], [S(.21), '#f0b27a', [0, .4, 0]], [new THREE.ConeGeometry(.16, .26, 10), '#ffc52e', [0, .66, 0]], [new THREE.CylinderGeometry(.02, .04, .18, 6), '#b97a4a', [.24, .38, 0], [0, 0, -90]], [S(.04, 7, 5), '#2a1230', [.15, .46, .13]], [S(.04, 7, 5), '#2a1230', [.15, .46, -.13]], [new THREE.CapsuleGeometry(.05, .24, 3, 6), '#f0b27a', [.18, .06, .16], [0, 0, 62]], [new THREE.CapsuleGeometry(.05, .24, 3, 6), '#f0b27a', [.18, .06, -.16], [0, 0, 62]], [new RoundedBoxGeometry(.24, .1, .14, 1, .03), '#7a4a34', [.08, -.29, .1]], [new RoundedBoxGeometry(.24, .1, .14, 1, .03), '#7a4a34', [-.04, -.29, -.1]]]),
  cerceau: () => kit([[new THREE.TorusGeometry(.52, .09, 8, 26), '#e0465a'], ...[0, 1, 2, 3, 4, 5].map(i => [new THREE.TorusGeometry(.52, .105, 8, 5, .5), '#fff8ea', [0, 0, 0], [0, 0, i * 60]])]),
  cheval: () => kit([[S(.62, 14, 10), '#fbf1e2', [0, 0, 0], [0, 0, 0], [1.45, .85, .75]], [new THREE.CapsuleGeometry(.26, .5, 4, 10), '#fbf1e2', [.82, .5, 0], [0, 0, -34]], [new THREE.CapsuleGeometry(.2, .34, 4, 10), '#efdcc2', [1.2, .82, 0], [0, 0, -112]], [new THREE.ConeGeometry(.08, .26, 6), '#fbf1e2', [.98, 1.18, .1]], [new THREE.ConeGeometry(.08, .26, 6), '#fbf1e2', [.98, 1.18, -.1]], [S(.05, 7, 5), '#2a1230', [1.2, .95, .19]], [S(.2), '#e0465a', [.62, .98, 0]], [S(.2), '#e0465a', [.46, .74, 0]], [S(.24), '#e0465a', [-.98, .12, 0], [0, 0, 40], [1.5, .8, .8]], [new RoundedBoxGeometry(.66, .3, .98, 2, .1), '#2bb8c9', [-.08, .42, 0]], [new THREE.CylinderGeometry(.055, .055, 3, 8), '#ffc52e', [-.08, .7, 0]], ...[[.6, .2, 50], [.5, -.2, 20], [-.62, .2, -46], [-.52, -.2, -16]].map(([x, z, r]) => [new THREE.CylinderGeometry(.11, .09, .72, 8), '#fbf1e2', [x + r * .004, -.6, z], [0, 0, r]])]),
  boar: () => kit([[S(.7, 14, 10), '#6b4436', [0, 0, 0], [0, 0, 0], [1.3, .95, .8]], [S(.45, 12, 9), '#7a5040', [.85, .06, 0], [0, 0, 0], [1.1, .95, .85]], [new THREE.CylinderGeometry(.18, .24, .34, 12), '#c99a80', [1.3, -.04, 0], [0, 0, -90]], ...[-1, 1].flatMap(z => [[new THREE.ConeGeometry(.07, .34, 6), '#fff3d8', [1.24, .1, z * .24], [0, 0, -14]], [S(.07, 8, 6), '#ffd24a', [1.12, .24, z * .26]], [new THREE.CylinderGeometry(.13, .1, .6, 8), '#4a2e28', [.55, -.62, z * .3], [0, 0, 30]], [new THREE.CylinderGeometry(.13, .1, .6, 8), '#4a2e28', [-.6, -.62, z * .3], [0, 0, -34]]]), ...[0, 1, 2, 3, 4].map(i => [new THREE.ConeGeometry(.14, .42, 5), '#33232a', [.6 - i * .34, .72 - i * i * .02, 0], [0, 0, 24]])]),
  lueur: () => { const g = new THREE.Group(); for (const [r, c, o] of [[.46, '#ffb52e', .4], [.3, '#ffe28a', .85], [.16, '#ffffff', 1]]) g.add(new THREE.Mesh(S(r), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }))); return g; },
  spectre: () => { const m = kit([[S(.38), '#bfe6ff', [0, 0, 0], [0, 0, 0], [1, .92, .8]], [new THREE.ConeGeometry(.09, .26, 5), '#8fc4f0', [.22, .36, 0], [0, 0, -24]], [new THREE.ConeGeometry(.09, .26, 5), '#8fc4f0', [-.22, .36, 0], [0, 0, 24]], [S(.1), '#fff27a', [.14, .06, .28]], [S(.1), '#fff27a', [-.14, .06, .28]], [S(.045), '#2a1230', [.14, .06, .37]], [S(.045), '#2a1230', [-.14, .06, .37]], [new THREE.ConeGeometry(.05, .14, 5), '#ffb03d', [0, -.06, .34], [160, 0, 0]], [S(.2), '#dff2ff', [.46, .02, -.04], [0, 0, 24], [1.7, .4, .8]], [S(.2), '#dff2ff', [-.46, .02, -.04], [0, 0, -24], [1.7, .4, .8]]]); return m; },
  tison: () => kit([[new THREE.IcosahedronGeometry(.27, 0), '#4a3436'], [new THREE.IcosahedronGeometry(.2, 0), '#ff6a2e', [.06, -.08, .1]], [S(.1), '#ffe07a', [.12, -.1, .2]]]),
  scorie: () => { const g = MAKE.tison(); g.scale.setScalar(1.5); return g; },
  fonte: () => { const g = new THREE.Group(); for (const [r, h, c] of [[.86, .1, '#ff6a1f'], [.66, .15, '#ffb02e'], [.36, .19, '#fff3b0']]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 14), new THREE.MeshBasicMaterial({ color: c })); m.position.y = h / 2 - .25; g.add(m); } return g; },
  feu: () => { const g = new THREE.Group(); for (const [r, h, c, z] of [[.42, 1.1, '#ff6a2e', 0], [.28, .8, '#ffc52e', .16], [.15, .5, '#fff6d8', .3]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, h / 2 - .4, z); g.add(m); } return g; },
  colonne: () => { const g = new THREE.Group(); for (const [r, h, c, z] of [[.95, 5, '#ff6a2e', 0], [.62, 4, '#ffc52e', .4], [.32, 2.8, '#fff6d8', .8]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 11), new THREE.MeshBasicMaterial({ color: c })); m.position.set(0, h / 2 - 1.2, z); g.add(m); } return g; },
  chauve: () => kit([[S(.3), '#8a5fd0', [0, 0, 0], [0, 0, 0], [1.1, .95, .9]], [S(.23), '#a57be6', [.24, .16, 0]], ...[-1, 1].flatMap(z => [[new THREE.ConeGeometry(.09, .28, 4), '#8a5fd0', [.22, .44, z * .13]], [S(.07), '#fff27a', [.4, .22, z * .11]]])]).add(...[-1, 1].map(z => { const s = new THREE.Shape(); s.moveTo(0, .16); s.lineTo(.42, .5); s.lineTo(1.05, .3); s.lineTo(.86, -.12); s.lineTo(.62, .02); s.lineTo(.44, -.26); s.lineTo(.22, -.04); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#6a42b4', side: THREE.DoubleSide })); m.scale.x = z; m.position.set(0, .05, .1); return m; })),
  ballon: () => { // cuir cousu à l'ancienne : douze pastilles rouges sur fond crème
    const p = new THREE.IcosahedronGeometry(1, 0).attributes.position, vu = [], L = [[S(.62, 26, 18), '#fff3dc']]; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(); if (vu.some(q => q.distanceTo(v) < .1)) continue; vu.push(v); const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); L.push([new THREE.CylinderGeometry(.17, .2, .05, 5), '#d3402f', [v.x * .6, v.y * .6, v.z * .6], [e.x * 180 / Math.PI, e.y * 180 / Math.PI, e.z * 180 / Math.PI]]); } return kit(L); },
  lance: () => { const g = kit([[new THREE.CylinderGeometry(.045, .045, 1.5, 6), '#a5683d', [0, 0, 0], [0, 0, -90]], [new THREE.ConeGeometry(.12, .42, 6), '#eef2fa', [.92, 0, 0], [0, 0, -90]]]); const s = new THREE.Shape(); s.moveTo(.55, .03); s.lineTo(-.1, .03); s.lineTo(.05, .22); s.lineTo(-.1, .42); s.lineTo(.55, .42); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: '#c23a3a', side: THREE.DoubleSide })); m.name = 'fanion'; g.add(m); return g; },
  venin: () => kit([[S(.36), '#7be08a', [0, 0, 0], [0, 0, 0], [1.4, .9, .9]], [S(.2), '#e8ffd9', [.16, .08, .22]]]),
  onde: () => kit([0, 1, 2, 3].map(i => [new THREE.ConeGeometry(.3 - i * .04, 1.25 - i * .25, 5), i % 2 ? '#5d6a7e' : '#7b8898', [.3 - i * .34, .1 - i * .1, (i % 2) * .3 - .15], [0, i * 40, -12]])),
  cristal: () => kit([[new THREE.OctahedronGeometry(.42, 0), '#ff5d8a', [0, 0, 0], [0, 0, 0], [.7, 1.5, .7]], [new THREE.OctahedronGeometry(.2, 0), '#ffd0e0', [.08, .16, .2], [0, 0, 0], [.6, 1.5, .6]]]),
  pilier: () => kit([[new THREE.ConeGeometry(.8, 4.4, 6), '#66738a', [0, .8, 0]], [new THREE.ConeGeometry(.42, 2.6, 5), '#8a96a6', [.6, 0, .3], [0, 0, -14]], [new THREE.ConeGeometry(.4, 2.4, 5), '#525e74', [-.6, 0, .2], [0, 0, 16]]]),
  ardoise: () => kit([[new RoundedBoxGeometry(1, .26, .8, 1, .05), '#66738a', [0, 0, 0], [0, 0, 8]], [new RoundedBoxGeometry(.8, .2, .66, 1, .05), '#8a96a6', [.06, .2, .04], [0, 20, -6]]]),
  cible: () => { const a = []; [[.62, '#ff4b33'], [.46, '#fff8ea'], [.3, '#ff4b33'], [.14, '#ffc52e']].forEach(([r, c], i) => a.push([new THREE.CylinderGeometry(r, r, .12, 26), c, [0, 0, i * .05], [90, 0, 0]])); return kit(a); },
  rondin: () => kit([[new THREE.CylinderGeometry(.6, .66, 1.9, 16), '#8a5a3a', [0, .95, 0]], [new THREE.CylinderGeometry(.54, .54, .06, 16), '#f0cf9a', [0, 1.92, 0]], [new THREE.CylinderGeometry(.34, .34, .07, 16), '#d9a868', [0, 1.93, 0]], [new THREE.CylinderGeometry(.14, .14, .08, 12), '#f0cf9a', [0, 1.94, 0]], [new THREE.CylinderGeometry(.14, .2, .55, 8), '#7a4a34', [.7, 1.3, .1], [0, 0, -52]], [S(.2), '#7f9a45', [-.35, 1.86, .3], [0, 0, 0], [1.3, .5, 1]], [S(.11), '#fffdf5', [.2, 1.15, .58], [0, 0, 0], [1, 1.3, .5]], [S(.11), '#fffdf5', [-.2, 1.15, .58], [0, 0, 0], [1, 1.3, .5]], [S(.055), '#2a1230', [.19, 1.13, .64]], [S(.055), '#2a1230', [-.19, 1.13, .64]]]),
  bomb: () => kit([[S(.4, 16, 12), '#33304a'], [new THREE.CylinderGeometry(.12, .14, .14, 12), '#ffc52e', [0, .42, 0]], [new THREE.CylinderGeometry(.03, .03, .26, 6), '#c98145', [.05, .56, 0], [0, 0, -24]], [S(.08), '#ff4b33', [.11, .7, 0]]]),
  soin: () => kit([[S(.34, 16, 12), '#ff5d73', [-.13, .4, 0]], [S(.34, 16, 12), '#ff5d73', [.13, .4, 0]], [new THREE.CylinderGeometry(.03, .04, .26, 6), '#7a4326', [0, .74, 0]], [S(.16), '#58b356', [.16, .8, 0], [0, 0, 24], [1.3, .35, .8]], [S(.08), '#fff', [-.24, .54, .26]]]),
  galette: () => kit([[new THREE.CylinderGeometry(.46, .42, .18, 22), '#e8a94f', [0, .3, 0], [62, 0, 0]], [new THREE.CylinderGeometry(.34, .34, .2, 20), '#fff1c4', [0, .31, .02], [62, 0, 0]], ...[0, 1, 2, 3, 4, 5].map(i => [S(.05, 6, 5), '#ffffff', [Math.cos(i * 1.05) * .2, .38 + Math.sin(i * 1.05) * .17, .16 - Math.sin(i * 1.05) * .09]])]),
  ecu: () => { const s = new THREE.Shape(); s.moveTo(-.4, .42); s.lineTo(.4, .42); s.lineTo(.4, 0); s.quadraticCurveTo(.34, -.32, 0, -.5); s.quadraticCurveTo(-.34, -.32, -.4, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .05, bevelThickness: .04, bevelSegments: 1 }); return kit([[g, '#2bb8c9', [0, .4, -.07]], [new THREE.OctahedronGeometry(.2, 0), '#ffc52e', [0, .42, .1], [0, 0, 0], [1, 1.3, .6]], [new THREE.OctahedronGeometry(.2, 0), '#ffc52e', [0, .42, -.1], [0, 0, 0], [1, 1.3, .6]]]); },
  etoile: () => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .24 : .5; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }); g.translate(0, .5, -.07); return kit([[g, '#ffd23f']]); },
};
// — Objets propres à certains combattants —
const D2 = Math.PI / 180, disc = (r, h) => new THREE.CylinderGeometry(r, r, h, 24), RB = (x, y, z, r = .05) => new RoundedBoxGeometry(x, y, z, 2, r), ext = (s, d = .12, b = .03) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1 });
Object.assign(MAKE, {
  coeur: () => { const s = new THREE.Shape(); s.moveTo(0, -.3); s.bezierCurveTo(-.62, .1, -.3, .5, 0, .2); s.bezierCurveTo(.3, .5, .62, .1, 0, -.3); return kit([[ext(s), '#ff3f5e', [0, 0, -.06], [0, 0, -90]]]); },
  rose: () => kit([[new THREE.OctahedronGeometry(.27, 0), '#ff6ab8', [0, 0, 0], [0, 0, 0], [1.7, .75, .75]], [S(.08), '#fff', [.12, .1, .14]]]),
  flechette: () => kit([[new THREE.ConeGeometry(.035, .3, 6), '#cfd6e2', [.44, 0, 0], [0, 0, -90]], [new THREE.CylinderGeometry(.06, .06, .34, 8), '#e8b24a', [.14, 0, 0], [0, 0, 90]], [new THREE.CylinderGeometry(.025, .025, .3, 6), '#2a2a30', [-.16, 0, 0], [0, 0, 90]], [RB(.3, .32, .03, .01), '#2f6fff', [-.36, 0, 0]], [RB(.3, .03, .32, .01), '#2f6fff', [-.36, 0, 0]]]),
  livre: () => kit([[RB(.62, .74, .2, .04), '#8a3f6b'], [RB(.56, .66, .15, .02), '#fff6df', [.05, 0, 0]], [RB(.3, .06, .21, .02), '#ffd23f', [-.04, .16, .01]], [RB(.22, .05, .21, .02), '#ffd23f', [-.04, .04, .01]]]),
  note: () => kit([[S(.2), '#2a1230', [-.2, -.26, 0], [0, 0, 20], [1.25, .85, .7]], [S(.2), '#2a1230', [.3, -.18, 0], [0, 0, 20], [1.25, .85, .7]], [RB(.06, .72, .06, .02), '#2a1230', [.0, .08, 0]], [RB(.06, .72, .06, .02), '#2a1230', [.5, .16, 0]], [RB(.56, .16, .07, .02), '#2a1230', [.25, .46, 0], [0, 0, 9]]]),
  vinyle: () => kit([[disc(.36, .05), '#1b1b22', [0, 0, 0], [90, 0, 0]], [disc(.13, .07), '#ff5ac8', [0, 0, 0], [90, 0, 0]], [disc(.03, .09), '#fff', [0, 0, 0], [90, 0, 0]]]),
  bulle: () => kit([[S(.56, 18, 14), '#5f8fe8'], [S(.13), '#fff', [-.2, .24, .44]], [S(.07), '#fff', [-.02, .36, .42]]]),
  urne: () => kit([[RB(.66, .62, .62), '#cfe4f7'], [RB(.7, .1, .66, .03), '#2d58a8', [0, .32, 0]], [RB(.34, .03, .1, .01), '#1d1b30', [0, .38, 0]], [RB(.24, .3, .03, .01), '#ffffff', [.02, .5, 0], [0, 0, 8]], [RB(.12, .3, .64, .01), '#2f5fd0', [-.18, -.04, .01]], [RB(.12, .3, .64, .01), '#e23b3b', [.18, -.04, .01]]]),
  vague: () => { const a = []; for (let i = 0; i < 9; i++) a.push([S(1.25, 14, 10), i % 2 ? '#3f9fd0' : '#2f86bd', [-i * .42, -1.4 + Math.sin(i * .5 + .9) * 1.7, (i % 3 - 1) * .8]]); for (let i = 0; i < 9; i++) a.push([S(.42 + (i % 3) * .14), '#f2fbff', [.55 + Math.sin(i) * .4, 1.3 + Math.cos(i * 1.7) * .7, (i - 4) * .32]]); return kit(a); },
  medaille: () => kit([[disc(.3, .09), '#ffc52e', [0, 0, 0], [90, 0, 0]], [disc(.19, .11), '#ffe28a', [0, 0, 0], [90, 0, 0]], [RB(.12, .34, .04, .01), '#e23b3b', [-.12, .4, 0], [0, 0, 18]], [RB(.12, .34, .04, .01), '#2f5fd0', [.12, .4, 0], [0, 0, -18]]]),
  crane: () => kit([[S(.32), '#f7efdc', [0, .05, 0]], [RB(.3, .2, .3, .05), '#f7efdc', [.06, -.22, 0]], ...[-1, 1].map(z => [S(.09, 8, 6), '#1d1424', [.24, .05, z * .13]]), [S(.04, 6, 5), '#1d1424', [.31, -.08, 0]]]),
  piece: () => kit([[disc(.56, .14), '#ffb52e', [0, 0, 0], [90, 0, 0]], [disc(.42, .17), '#ffe07a', [0, 0, 0], [90, 0, 0]], [RB(.13, .46, .2, .03), '#e08a1f']]),
  bloc: () => kit([[RB(.72, .72, .72), '#ffb52e'], [RB(.74, .13, .74, .03), '#c9761f', [0, -.26, 0]], ...[0, 90, 180, 270].map(r => [RB(.13, .3, .05, .02), '#fff6df', [Math.sin(r * D2) * .36, .06, Math.cos(r * D2) * .36], [0, r, 0]])]),
  nunchaku: () => kit([[new THREE.CylinderGeometry(.07, .08, .6, 10), '#1d1d22', [-.28, .1, 0], [0, 0, 38]], [new THREE.CylinderGeometry(.07, .08, .6, 10), '#1d1d22', [.28, .1, 0], [0, 0, -38]], [new THREE.CylinderGeometry(.085, .085, .1, 10), '#d8232f', [-.36, .0, 0], [0, 0, 38]], [new THREE.CylinderGeometry(.085, .085, .1, 10), '#d8232f', [.36, 0, 0], [0, 0, -38]], ...[-.08, 0, .08].map(x => [new THREE.TorusGeometry(.045, .016, 5, 10), '#c9d2e4', [x, .36, 0]])]),
  pave: () => kit([[RB(.86, .72, .8, .14), '#b8a07a'], [RB(.5, .5, .84, .1), '#cdb68e', [.1, .06, 0], [0, 0, 8]]]),
  plume: () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.2, .35, .12, .95); s.quadraticCurveTo(0, 1.2, -.05, .95); s.quadraticCurveTo(-.2, .35, 0, 0); return kit([[ext(s, .02, .012), '#f7f3e6', [0, .2, 0]], [new THREE.CylinderGeometry(.018, .012, 1.15, 6), '#c9a46a', [0, .45, .02]], [new THREE.ConeGeometry(.025, .14, 6), '#1d1424', [0, -.16, .02], [180, 0, 0]]]); },
});
MAKE.bombe = MAKE.bomb;
Object.assign(MAKE, {
  neige: () => kit([[S(.42, 14, 10), '#eaf7ff'], [S(.2, 8, 6), '#fff', [-.2, .2, .22]], [S(.13, 8, 6), '#bfe3f5', [.2, -.18, .28]], [S(.1, 8, 6), '#bfe3f5', [.02, .3, .24]]]),
  boudin: () => kit([...[-3, -2, -1, 0, 1, 2, 3].map(i => [S(.24, 12, 9), '#f7e2c0', [i * .17, .5 + i * i * .022, 0]]), ...[-2, 0, 2].map(i => [new THREE.TorusGeometry(.235, .03, 6, 16), '#b8733a', [i * .17, .5 + i * i * .022, 0], [0, 90, 0]]), ...[-1, 1].map(q => [new THREE.ConeGeometry(.09, .22, 8), '#c98a4a', [q * .8, .78, 0], [0, 0, -q * 60]]), [disc(.5, .07), '#fff', [0, .12, 0]], [disc(.36, .09), '#57c8ea', [0, .12, 0]]]),
  sifflet: () => kit([[new THREE.CylinderGeometry(.3, .3, .3, 18), '#a8693a', [-.12, .4, 0], [90, 0, 0]], [RB(.6, .22, .28, .06), '#a8693a', [.3, .56, 0]], [RB(.14, .1, .3, .02), '#2a1230', [.12, .66, 0]], [RB(.1, .24, .3, .03), '#ffc52e', [.54, .56, 0]], [new THREE.TorusGeometry(.12, .035, 6, 14), '#ff4b33', [-.46, .4, 0]]]),
  grelot: () => kit([[S(.34, 16, 12), '#ffc52e', [0, .42, 0]], [new THREE.TorusGeometry(.345, .035, 6, 22), '#c98a1f', [0, .42, 0], [90, 0, 0]], [RB(.1, .3, .72, .03), '#2a1230', [0, .2, 0]], [S(.07, 8, 6), '#2a1230', [0, .3, .3]], [new THREE.TorusGeometry(.12, .04, 6, 14), '#c98a1f', [0, .84, 0]], [RB(.4, .12, .08, .03), '#d9482e', [-.2, .96, 0], [0, 0, 24]], [RB(.4, .12, .08, .03), '#d9482e', [.2, .96, 0], [0, 0, -24]]]),
  nuton: () => { const g = kit([[S(.3, 12, 9), '#7a5236', [0, -.12, 0], [0, 0, 0], [1, 1.1, .9]], [new THREE.TorusGeometry(.27, .045, 6, 16), '#2a1230', [0, -.16, 0], [90, 0, 0]], [S(.27, 12, 9), '#f0b98a', [.04, .28, 0]], [S(.075, 8, 6), '#e2875e', [.32, .27, 0]], [new THREE.ConeGeometry(.23, .5, 9), '#f6f2e6', [.12, .02, 0], [0, 0, 168]], [S(.04, 6, 5), '#1d1424', [.26, .37, .1]], [S(.04, 6, 5), '#1d1424', [.26, .37, -.1]], [RB(.26, .14, .17, .05), '#4a3020', [.05, -.44, .13]], [RB(.26, .14, .17, .05), '#4a3020', [.05, -.44, -.13]], [new THREE.CylinderGeometry(.035, .035, .75, 6), '#a5683d', [.3, .02, .27], [0, 0, -35]], [RB(.34, .2, .2, .04), '#8a96a6', [.52, .33, .27], [0, 0, -35]]]); const m = new THREE.Mesh(new THREE.ConeGeometry(.3, .72, 10), toon({ color: '#d9482e' })); m.name = 'bonnet'; m.position.set(-.03, .7, 0); m.rotation.z = .22; g.add(m); return g; },
  marcassin: () => kit([[S(.5, 14, 10), '#a8693f', [0, 0, 0], [0, 0, 0], [1.35, .95, .85]], [S(.34, 12, 9), '#b87a4c', [.68, .08, 0], [0, 0, 0], [1.1, .95, .9]], [new THREE.CylinderGeometry(.13, .17, .22, 10), '#e0b08c', [1.04, .0, 0], [0, 0, -90]], ...[-1, 1].flatMap(z => [[RB(1.05, .08, .06, .02), '#f0d9a8', [-.05, .28, z * .3], [z * 24, 0, 0]], [RB(.95, .08, .06, .02), '#f0d9a8', [-.05, .06, z * .42]], [new THREE.ConeGeometry(.1, .22, 6), '#8a5230', [.55, .42, z * .18]], [S(.05, 6, 5), '#1d1424', [.88, .2, z * .22]], [new THREE.CylinderGeometry(.08, .07, .36, 7), '#6b4436', [.34, -.5, z * .22]], [new THREE.CylinderGeometry(.08, .07, .36, 7), '#6b4436', [-.36, -.5, z * .22]]])]),
});
ajouterObjets(MAKE, { kit, S, RB, disc, ext, RBG: (x, y, z) => new THREE.BoxGeometry(x, y, z) });
const auSort = k => Array.isArray(k) ? k[Math.floor(R() * k.length)] : k;
// un seul modèle par type, puis des copies qui partagent géométrie et matériau
const made = {}, spawnMesh = k => (made[k] ??= MAKE[k]()).clone();
const SHIELD_G = S(1, 24, 16), RING_G = new THREE.RingGeometry(.8, 1, 30);

export const NUITS = ['ducale', 'sedan', 'vieuxmoulin', 'woinic', 'rocroi', 'bogny', 'dames', 'vieillesforges'];
const LUCI = ['vieuxmoulin', 'woinic', 'rocroi', 'bogny', 'dames', 'vieillesforges'], LUNE = new THREE.Color('#5a6cb0'); // où volent des lucioles ; teinte de l'eau la nuit
// deux lampions par passerelle et leur halo
function lampions(w) {
  const g = new THREE.Group(), corps = kit([-1, 1].flatMap(s => { const x = s * (w / 2 - .3); return [[new THREE.CylinderGeometry(.015, .015, .5, 5), INK, [x, -.62, .9]], [new THREE.CylinderGeometry(.09, .09, .07, 10), '#5a2f3a', [x, -.86, .9]], [new THREE.CylinderGeometry(.09, .09, .07, 10), '#5a2f3a', [x, -1.28, .9]]]; })); g.add(corps);
  const feu = new THREE.MeshBasicMaterial({ color: '#ffd27a', fog: false }), halo = new THREE.SpriteMaterial({ map: halT(), color: '#ffb04a', transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  for (const s of [-1, 1]) { const x = s * (w / 2 - .3), b = new THREE.Mesh(S(.21, 12, 9), feu); b.position.set(x, -1.07, .9); const h = new THREE.Sprite(halo); h.position.set(x, -1.07, 1); h.scale.setScalar(2.6); g.add(b, h); } return g;
}
let _hal = null; const halT = () => { if (_hal) return _hal; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.35, 'rgba(255,255,255,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return _hal = new THREE.CanvasTexture(c); };

export class View {
  constructor(canvas, opt) {
    this.opt = opt; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, .5, 400);
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 2); this.sun = new THREE.DirectionalLight('#fff', 2); const s = this.sun.shadow; s.mapSize.set(1024, 1024); s.camera.left = -13; s.camera.right = 13; s.camera.top = 12; s.camera.bottom = -8; s.camera.near = 1; s.camera.far = 50; s.bias = -.002; s.normalBias = .05; this.sun.castShadow = true;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.fx = new Particles(); this.scene.add(this.fx.o); this.q = new Quads(56, this.scene);
    this.models = []; this.pm = new Map(); this.minis = []; this.chutes = []; this.c = new THREE.Vector3(0, 3, 20); this.look = new THREE.Vector3(0, 2, 0); this.trauma = 0; this.time = 0; this.punch = 0; this.tier = 0; this.dim = 0; this.focus = null;
    const bg = new THREE.CircleGeometry(1, 24); this.blobM = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: .34, depthWrite: false });
    this.wm = []; this.wg = new THREE.RingGeometry(.62, 1, 28); this.wg.rotateX(-Math.PI / 2); this.blobG = bg; this.veil = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), new THREE.MeshBasicMaterial({ color: '#1a0a24', transparent: true, opacity: 0, depthWrite: false })); this.veil.position.z = -4; this.veil.visible = false; this.scene.add(this.veil);
    const beam = this.beam = new THREE.Group(); this.crue = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 5.4), new THREE.MeshBasicMaterial({ color: '#3fa6c4', transparent: true, opacity: .62, depthWrite: false })); this.crue.visible = false; this.crue.renderOrder = 2; this.scene.add(this.crue); for (const [q, c, o] of [[1.05, '#2bb8c9', .5], [.72, '#ffe14a', .8], [.36, '#ffffff', 1]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(q, q, 40, 18, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.rotation.z = Math.PI / 2; m.position.x = 20; beam.add(m); } beam.visible = false; this.scene.add(beam);
    this.resize();
  }
  resize() {
    const w = this.w = E.W, h = this.hh = E.H, q = this.opt.quality, T = q === 'auto' ? this.tier : 0; let dpr = Math.min(devicePixelRatio || 1, q === 'basse' ? 1 : q === 'haute' ? 2.5 : 2);
    if (q !== 'haute') dpr = Math.min(dpr, Math.sqrt((q === 'basse' ? .7e6 : 1.9e6) / (w * h)) / E.k); dpr = Math.max(Math.min(.6, dpr), dpr * [1, .85, .72, .6, .5][T]); // plafond de pixels : protège les écrans très denses
    dpr *= E.k; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.portrait = h > w; this.cam.fov = this.portrait ? 48 : 36; this.cam.updateProjectionMatrix(); this.px = h * dpr / (2 * Math.tan(this.cam.fov * Math.PI / 360));
    this.sun.castShadow = q !== 'basse' && T < 2; /* l'ombre coûte un quart de l'image : elle part avant le décor (il reste le rond au sol) */ const z = T > 0 ? 512 : q === 'haute' ? 2048 : 1024, sh = this.sun.shadow; if (sh.mapSize.x !== z) { sh.mapSize.set(z, z); if (sh.map) { sh.map.dispose(); sh.map = null; } } this.fx.k = q === 'basse' || T > 2 ? .55 : 1; this.stage?.allege(this.leger());
  }
  leger() { const q = this.opt.quality; return q === 'basse' ? 2 : q === 'haute' ? 0 : this.tier > 2 ? 2 : this.tier > 1 ? 1 : 0; } // 1 : sans l'habillage du décor, 2 : sans les contours
  setStage(st) {
    if (this.stage && this.stage.id === st.id) { if (this.estNuit() !== !!this.stage.noir) this.hiver(this.hiv); return; } if (this.stage) this.scene.remove(this.stage.group);
    // les trois dernières arènes restent prêtes : en construire une fige l'image sur un téléphone
    const L = this.lieux ||= new Map(); let s = L.get(st.id); if (s) L.delete(st.id); else { s = buildStage(st); s.id = st.id; s.def = st; } L.set(st.id, s); if (L.size > 3) { const [k, o] = L.entries().next().value; L.delete(k); o.dispose(); }
    this.hiv = false; if (this.givre) this.givre.visible = false; this.stage = s; this.scene.add(s.group); s.allege(this.leger()); this.sun.position.set(...s.sun[2]); this.lumiere();
    s.plats.forEach((p, i) => { const [x, y] = st.plats[i].at(0); p.mesh.position.set(x, y, 0); });
  }
  clear() { if (this.kr) this.scene.remove(this.kr); if (this.ba) { this.scene.remove(this.ba.o, this.ba.g); for (const m of this.ba.c) { m.geometry.dispose(); m.material.dispose(); } this.ba = null; } for (const m of [...this.minis, ...this.chutes]) this.scene.remove(m.o); this.minis = []; this.chutes = []; for (const o of this.wm) o.visible = false; for (const m of this.models) this.dropM(m); this.models = []; for (const o of this.pm.values()) this.scene.remove(o); this.pm.clear(); this.beam.visible = false; this.focus = null; this.beamF = null; }
  // Jour ou nuit, dans les arènes à ciel ouvert (NUITS) : lune, étoiles, lampions sous les passerelles. Rien que de l'image, les règles ne changent pas
  estNuit() { const h = this.opt.heure, H = new Date().getHours(); return !!this.stage && NUITS.includes(this.stage.id) && (h === 'nuit' || h === 'vraie' && (H >= 20 || H < 7)); }
  lumiere() {
    const s = this.stage, n = this.estNuit(); if (!s) return; if (!!s.noir !== n) this.nuit(s, n);
    if (n) { this.hemi.color.set('#9db2f2'); this.hemi.groundColor.set('#4a4f8c'); this.hemi.intensity = 1.3; this.sun.color.set('#c9d8ff'); this.sun.intensity = 1.5; this.scene.fog = new THREE.Fog('#1f2b5c', s.fog[1] * .5, s.fog[2] * .8); }
    else { this.hemi.color.set(s.amb[0]); this.hemi.groundColor.set(s.amb[1]); this.hemi.intensity = s.amb[2]; this.sun.color.set(s.sun[0]); this.sun.intensity = s.sun[1]; this.scene.fog = new THREE.Fog(...s.fog); }
  }
  nuit(s, on) {
    s.noir = on; let ciel = null; s.group.traverse(o => { const m = o.material, U = m?.uniforms; if (!U) return; if (U.aur) { ciel = U; return; } m.userData.jour ??= ['a', 'b', 'c'].filter(k => U[k]?.value?.isColor).map(k => [k, U[k].value.clone()]); for (const [k, c] of m.userData.jour) { U[k].value.copy(c); if (on) U[k].value.multiply(LUNE); } }); // eau et bannières ne reçoivent pas la lumière : on les teinte
    if (ciel) { s.jour ??= { a: ciel.a.value.clone(), b: ciel.b.value.clone(), c: ciel.c.value.clone(), sun: ciel.sun.value.clone(), sc: ciel.sc.value.clone(), sz: ciel.sz.value, stars: ciel.stars.value }; const N = on ? { a: new THREE.Color('#0b1233'), b: new THREE.Color('#33437f'), c: new THREE.Color('#1a2450'), sun: new THREE.Vector3(Math.sign(s.jour.sun.x || 1) * .3, .3, -1).normalize(), sc: new THREE.Color('#fdf6d8'), sz: .9982, stars: 1 } : s.jour; for (const k in N) if (N[k].copy) ciel[k].value.copy(N[k]); else ciel[k].value = N[k]; }
    if (on && !s.lampions) s.lampions = s.plats.map((p, i) => { const g = lampions(s.def.plats[i].w); p.mesh.add(g); return g; });
    if (on && !s.lucioles && LUCI.includes(s.id)) { const n = 26, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([-13 + R() * 26, .3 + R() * 4.5, -6 + R() * 8], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); s.lucioles = new THREE.Points(g, new THREE.PointsMaterial({ map: halT(), color: '#e4ff8a', size: .34, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.lucioles.frustumCulled = false; s.lucioles.userData.p = p.slice(); s.group.add(s.lucioles); }
    for (const g of [...s.lampions || [], ...s.lucioles ? [s.lucioles] : []]) g.visible = on;
  }
  // Règle « Neige » : lumière froide, manteau blanc sur le sol et les passerelles
  hiver(on) {
    this.hiv = on; const st = this.stage; if (!st) return; if (st.lucioles) st.lucioles.visible = !!st.noir && !on; if (this.givre) { this.scene.remove(this.givre); this.givre.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); this.givre = null; }
    this.lumiere(); if (!on) return;
    const F = new THREE.Color(st.noir ? '#6f86c4' : '#cfe2f2'), f = this.scene.fog; this.hemi.color.lerp(F, .7); this.hemi.groundColor.lerp(F, .5); this.sun.color.lerp(F, .6); f.color.lerp(F, .75); f.near *= .7; f.far *= .85;
    const g = this.givre = new THREE.Group(), nappe = (w, d) => { const n = Math.max(3, Math.round(w / .62)), L = [[new RoundedBoxGeometry(w, .12, d, 1, .05), '#f6fbff', [0, -.01, 0]]]; for (let i = 0; i < n; i++) L.push([S(.3 + (i * 7 % 5) * .035, 9, 6), i % 3 ? '#ffffff' : '#e3f0f8', [-w / 2 + (i + .5) * w / n, -.03, d / 2 - .02], [0, 0, 0], [1.25, .55 + (i * 3 % 4) * .14, .5]]); const m = new THREE.Mesh(merge(L.map(([q, c, p, r, s]) => tint(place(q.index ? q.toNonIndexed() : q, p, r, s), c))), toon({ vertexColors: true })); m.receiveShadow = true; return m; };
    const m = nappe(st.def.x2 - st.def.x1 + .3, 5.4); g.add(m); st.plats.forEach((p, i) => g.add(nappe(st.def.plats[i].w + .06, 2.2))); this.scene.add(g);
  }
  setFighters(fs) {
    this.clear(); fs.forEach((f, i) => this.models.push(this.makeM(f, i))); const st = this.stage?.group.getObjectByName('statue'); if (st) st.visible = !fs.some(f => f.id === 'sanglier'); const sb = this.stage?.group.getObjectByName('bayard'); if (sb) sb.visible = !fs.some(f => f.id === 'bayard'); // descendu de son socle
  }
  makeM(f, i) {
    const m = f.id === 'vouivre' ? new BossModel(f) : f.id === 'sanglier' ? new WoinicModel(f) : f.id === 'bayard' ? new BayardModel(f) : f.id === 'cubilot' ? new CubilotModel(f) : f.id === 'rondin' ? new LogModel(f, spawnMesh('rondin')) : new Model(f.id, f.skin, f.giant || 1); if (f.ch.arme) { const a = spawnMesh(f.ch.arme); a.position.set(0, -m.J.fa * .95, .04); a.rotation.set(1.75, 1.2, 0); m.n.fR.add(a); } m.f = f; m.col = f.col || f.color || TEAM[i % 4]; this.scene.add(m.root);
    m.blob = new THREE.Mesh(this.blobG, this.blobM); m.blob.rotation.x = -Math.PI / 2; m.blob.scale.set(f.r * 1.5 || .7, f.r * 1.1 || .5, 1);
    m.shield = new THREE.Mesh(SHIELD_G, new THREE.MeshBasicMaterial({ color: m.col, transparent: true, opacity: .42, depthWrite: false })); m.shield.visible = false;
    m.ring = new THREE.Mesh(RING_G, new THREE.MeshBasicMaterial({ color: m.col, transparent: true, opacity: .9, depthWrite: false })); m.ring.rotation.x = -Math.PI / 2;
    this.scene.add(m.blob, m.shield, m.ring); return m;
  }
  dropM(m) { if (m.prop) { this.scene.remove(m.prop.o); m.prop = null; } this.scene.remove(m.root, m.blob, m.shield, m.ring); m.shield.material.dispose(); m.ring.material.dispose(); m.dispose(); }
  swap(f) { const i = this.models.findIndex(m => m.f === f); if (i < 0) return; this.dropM(this.models[i]); this.models[i] = this.makeM(f, i); }
  // prépare les projectiles un par un pendant les menus : sinon le premier combat fige l'écran d'un téléphone
  prepare() { const L = Object.keys(MAKE).filter(k => !made[k]); const un = () => { const k = L.pop(); if (!k) return; made[k] ??= MAKE[k](); setTimeout(un, 40); }; setTimeout(un, 1200); }
  // précompile tous les effets et projectiles : évite les à-coups au premier usage
  warm(done) {
    const g = new THREE.Group(); for (const k in MAKE) g.add(spawnMesh(k)); this.scene.add(g); const vis = this.q.q.slice(0, 1); vis.forEach(q => q.m.visible = true); this.beam.visible = this.veil.visible = true;
    this.r.compile(this.scene, this.cam); this.scene.remove(g); vis.forEach(q => q.m.visible = false); this.beam.visible = this.veil.visible = false; done && done();
  }
  shake(n) { if (this.fx.stop) return; this.trauma = Math.min(1, this.trauma + n * this.opt.shake); }

  event(e, sim) {
    const { fx, q } = this, f = e.f, foot = f && f.y;
    switch (e.t) {
      case 'plouf': q.add(1, e.x, e.y + .1, .6, 4.5, '#e8fbff', .7, { rx: -1.2 }); fx.burst(46, e.x, e.y, { c: ['#57c8ea', '#e8fbff', '#2aa7c9', '#ffffff'], v: .34, s: .9, l: .9, k: 1, g: .012, dir: Math.PI / 2, arc: 1.7 }); this.shake(.45); break;
      case 'craque': fx.burst(12, e.x, e.y - .2, { c: ['#a5683d', '#d9b98a', '#6b4028'], v: .12, s: .5, l: .6, g: .008 }); break;
      case 'cible': q.add(2, e.x, e.y, 1, 1.8, '#ffc52e', .26, { rz: R() * TAU }); q.add(1, e.x, e.y, .9, 2.2, '#ff4b33', .4); fx.burst(16, e.x, e.y, { c: ['#ff4b33', '#fff8ea', '#ffc52e'], v: .26, s: .6, l: .6, k: 3, g: .006 }); this.shake(.2); break;
      case 'phase': if (e.hello || e.dead || f.rage) { q.add(1, f.x, f.y + 1, .8, 6, e.dead ? '#fff' : '#ff3f6b', .7); q.add(1, f.x, f.y + 1, .7, 4, '#ffc52e', .5); fx.burst(30, f.x, f.y + 1, { c: ['#ff3f6b', '#ffc52e', '#c9f2d0'], v: .4, s: .7, l: .8, k: 2 }); this.shake(.8); if (e.dead) { this.dim = .8; this.punch = 1; } } break;
      case 'evs': if (e.s === 'quake' || e.s === 'boom') this.shake(e.q || .4); if (e.s === 'quake') fx.burst(18, 0, .3, { c: ['#c9b79a', '#fff', '#8a7a66'], v: .26, s: .9, l: .6, dir: Math.PI / 2, arc: 3.2, g: .006, r: 2.4 }); break;
      case 'boss': if (e.k === 'eau' || e.k === 'maree') { const y = e.k === 'eau' ? -5 : 0; for (const x of e.k === 'eau' ? [f.x] : [-6, 0, 6]) { q.add(1, x, y + .3, .6, 5, '#e8fbff', .7, { rx: -1.2 }); fx.burst(e.k === 'eau' ? 60 : 16, x, y, { c: ['#57c8ea', '#e8fbff', '#2aa7c9', '#ffffff'], v: e.k === 'eau' ? .62 : .36, s: 1.2, l: 1.1, dir: Math.PI / 2, arc: 1.5, g: .011 }); } this.shake(.9); } else if (e.k === 'bulle') { fx.burst(10, f.x, -5, { c: ['#e8fbff', '#57c8ea'], v: .2, s: .8, l: .6, dir: Math.PI / 2, arc: 2, g: .006, r: 1.6 }); this.shake(.25); } else if (e.k === 'choc' || e.k === 'pose') { q.add(1, f.x, .2, .5, 5, '#ffb347', .5, { rx: -1.3 }); fx.burst(26, f.x, .3, { c: ['#8a96a6', '#c9d2dc', '#f2e2c6'], v: .3, s: 1.1, l: .6, dir: Math.PI / 2, arc: 3.4, g: .006 }); this.shake(.8); } else if (e.k === 'pic' || e.k === 'groin' || e.k === 'fonce' || e.k === 'gratte') { this.shake(e.k === 'pic' ? .4 : .2); const s = f.face || 1; if (f.id !== 'vouivre') fx.burst(12, f.x + (e.k === 'groin' || e.k === 'pic' ? s * 1.8 : -s * 1.4), .2, { c: ['#d8c8a8', '#a39a98', '#8a5a3a'], v: .16, s: .9, l: .55, dir: Math.PI / 2, arc: 2.4, g: .006 }); } else if (e.k === 'aspire') { const s = f.face, x0 = f.x + s * 1.3; for (let i = 0; i < 4; i++) { const d = 2.5 + R() * 6, x = x0 + s * d; fx.burst(1, x, .4 + R() * 2.6, { c: ['#fff6d8', '#ffc52e', '#d8c8a8'], v: .3, s: .3, l: .5, dir: s > 0 ? Math.PI : 0, arc: .15 }); } } else if (e.k === 'flamme') { const x = f.x + f.face * 2; q.add(1, x, 1.2, .6, 4.2, '#ffc52e', .4); fx.burst(46, x, 1.1, { c: ['#ff6a2e', '#ffc52e', '#fff6d8', '#5e5866'], v: .42, s: 1.4, l: .6, dir: f.face > 0 ? 0 : Math.PI, arc: 2.2, g: -.002, r: .8 }); this.shake(.9); } else if (e.k === 'braises' || e.k === 'verse') { fx.burst(18, f.x + (e.k === 'verse' ? f.face * 1.4 : 0), e.k === 'verse' ? .8 : f.y + 3.3, { c: ['#ff6a2e', '#ffc52e', '#5e5866'], v: .26, s: 1, l: .7, dir: Math.PI / 2, arc: 1.2, g: .005 }); this.shake(.35); } else if (e.k !== 'swoop') { this.flash(f, '#ff3f6b', .25); q.add(1, f.x + f.face * .4, f.y + 1.6, 1.3, 1.6, '#ff3f6b', .35); } break;
      case 'jump': fx.burst(6, f.x, foot + .1, { c: '#fff', v: .08, s: .5, l: .35, dir: Math.PI / 2, arc: 4 }); this.sq(f, .3); break;
      case 'djump': q.add(1, f.x, foot, 0, .95, '#fff', .3, { rx: -1.25 }); this.sq(f, .26); break;
      case 'land': if (e.v < -.05) { fx.burst(e.v < -.17 ? 8 : 5, f.x, foot + .12, { c: '#fff4e0', v: .09, s: .45, l: .32, dir: Math.PI / 2, arc: 5 }); this.sq(f, Math.max(-.34, e.v * 1.6)); } break;
      case 'dash': fx.burst(5, f.x - f.face * .3, foot + .15, { c: '#fff', v: .07, s: .5, l: .3, dir: f.face > 0 ? Math.PI * .85 : .15 * Math.PI, arc: .7 }); break;
      case 'fast': fx.burst(3, f.x, f.y + f.h, { c: '#fff', v: .02, s: .5, l: .2, k: 2 }); break;
      case 'dodge': this.flash(f, '#ffffff', .1); break;
      case 'swing': this.swing(e); break;
      case 'charge': fx.burst(4, f.x, f.y + f.h * .5, { c: ['#fff27a', '#ff9a3d'], v: .1, s: .34, l: .3, k: 2 }); this.flash(f, '#ffb03d', .1); break;
      case 'hit': {
        const p = Math.min(1, e.d / 18), big = e.big, col = e.armor ? '#cfd6e6' : big ? '#ff8a1f' : '#ffd23f'; this.flash(e.v, '#ffffff', e.link ? .05 : .11);
        if (e.link) { q.add(2, e.x, e.y, 1, .42 + R() * .25, col, .14, { rz: R() * TAU }); fx.burst(3, e.x, e.y, { c: ['#fff', col], v: .2, s: .3, l: .22, k: 3, align: 1 }); this.shake(.05); break; }
        q.add(2, e.x, e.y, 1, .65 + p * 1.5, col, .18 + p * .12, { rz: R() * TAU }); fx.burst(6 + p * 16 | 0, e.x, e.y, { c: ['#fff', '#ffd23f', col], v: .2 + p * .26, s: .4 + p * .2, l: .34, k: 3, align: 1, dir: e.dir > 0 ? .4 : Math.PI - .4, arc: big ? 3 : 4.4 });
        if (big) { q.add(1, e.x, e.y, .9, 1.7 + p * 1.6, '#ff4b33', .34); fx.burst(7, e.x, e.y, { c: ['#ffd23f', '#ff4b33'], v: .2, s: .5, l: .5, k: 2, g: .004 }); } this.shake(big ? .3 + p * .5 : .08 + p * .3); this.sq(e.v, .2);
        if (e.kill && !sim.over) { this.punch = 1; this.dim = .5; q.add(1, e.x, e.y, .9, 5, '#ff4b33', .5); this.shake(.6); } break;
      }
      case 'block': q.add(1, e.x, e.y, 1, .8, e.perfect ? '#ffffff' : '#8fd8ff', .22); fx.burst(6, e.x, e.y, { c: ['#fff', '#8fd8ff'], v: .16, s: .3, l: .25, k: 3, align: 1 }); if (e.perfect) this.flash(e.v, '#ffffff', .16); break;
      case 'break': q.add(1, f.x, f.y + 1, .9, 3, '#ff5d9e', .5); fx.burst(24, f.x, f.y + 1, { c: ['#fff', (f.col || TEAM[f.i])], v: .3, s: .5, l: .7, k: 2, g: .005 }); this.shake(.5); break;
      case 'wall': fx.burst(8, f.x, f.y + .2, { c: '#fff4e0', v: .15, s: .6, l: .4 }); this.shake(.2); break;
      case 'grab': q.add(2, e.v.x, e.v.y + 1, 1, .5, '#fff', .15); break;
      case 'tech': q.add(1, f.x, f.y + .2, .9, 1.6, '#ffffff', .28, { rx: -1.2 }); this.flash(f, '#fff', .14); break;
      case 'taunted': fx.burst(16, f.x, f.y + f.h, { c: ['#ffd23f', '#fff', (f.col || TEAM[f.i])], v: .2, s: .5, l: .7, k: 2, g: .004 }); break;
      case 'taunt': break;
      case 'swap': this.swap(f); break;
      case 'pummel': q.add(2, e.v.x, e.v.y + 1, 1, .55, '#ffd23f', .14, { rz: R() * 6 }); this.flash(e.v, '#fff', .07); this.shake(.05); break;
      case 'counter': q.add(1, f.x, f.y + 1, 1, 2.6, '#f7e9b0', .45); fx.burst(14, f.x, f.y + 1, { c: ['#f7e9b0', '#ff7eb0'], v: .24, s: .5, l: .5, k: 2 }); this.shake(.35); this.dim = .4; break;
      case 'tp': fx.burst(14, e.x, e.y + .9, { c: ['#ffe14a', '#2bb8c9', '#fff'], v: .24, s: .4, l: .34, k: 3, align: 1 }); q.add(1, e.x, e.y + .9, .8, 1.3, '#2bb8c9', .28); break;
      case 'fx': this.kind(e.k, f); if (e.o) this.eclat(f.x, f.y + f.h * (e.n > 3 ? .7 : .5), e.o, e.n, e.n > 3 ? 0 : -f.face); break;
      case 'chute': { const o = spawnMesh(e.k), s = (CHUTE[e.k] || 1) * (e.last ? 1.25 : 1); o.scale.setScalar(s); this.scene.add(o); this.chutes.push({ o, v: e.v, t: 0, d: .2, k: e.k, spin: e.k === 'enceinte' ? 0 : 3 }); break; }
      case 'fige': f.figeK = e.k; f.figeA = e.t; q.add(1, f.x, f.y + f.h * .6, .9, 1.9, { flash: '#ffffff', coeur: '#ff5d9e', danse: '#c58aff', dodo: '#8fa8ff', gel: '#bfeaff' }[e.k], .4); break;
      case 'soin': q.add(1, f.x, f.y + .9, .9, 1.7, '#6ee08a', .5); fx.burst(e.n > 3 ? 14 : 6, f.x, f.y + .8, { c: ['#6ee08a', '#e6ffe0'], v: .1, s: .5, l: .7, k: 2, g: -.003, r: .9 }); break;
      case 'ult': this.focus = { f, t: 48 }; this.dim = 1.1; fx.burst(30, f.x, f.y + 1, { c: ['#ffd23f', '#fff', f.ch.skins[f.skin][1]], v: .34, s: .6, l: .9, k: 2 }); q.add(1, f.x, f.y + 1, .8, 4.5, '#ffd23f', .8); break;
      case 'beam': this.beamF = { f, t: 66 }; this.beam.children.forEach((m, i) => m.material.color.set((f.ch.faisceau || ['#2bb8c9', '#ffe14a', '#ffffff'])[i])); this.shake(.7); break;
      case 'smite': { if (e.chute) { q.add(1, e.x, e.y + .15, .8, e.last ? 3.4 : 2.1, e.c, .42, { rx: -1.2 }); q.add(2, e.x, e.y + .9, 1, e.last ? 2.6 : 1.6, '#fff', .2); fx.burst(e.last ? 24 : 12, e.x, e.y + .6, { c: [e.c, '#fff', '#ffd23f'], v: .3, s: .5, l: .5, k: 2, g: .006 }); if (e.last) this.eclat(e.x, e.y + 1, e.chute === 'enceinte' ? 'note' : e.chute === 'disque' ? 'note' : e.chute === 'like' ? 'like' : 'coeur', 6); this.shake(e.last ? .75 : .35); break; } if (e.fil) { for (let i = -1; i < 2; i++) q.add(3, e.x + i * .45, e.y + 6, .5, .16, '#fff8ea', .55, { sy: 46 }); q.add(1, e.x, e.y + 1, .8, e.last ? 2.6 : 1.5, '#ffd9a0', .4); fx.burst(e.last ? 20 : 8, e.x, e.y + 1.2, { c: ['#fff8ea', '#ffc52e', '#d8433f'], v: .24, s: .45, l: .5, k: 2 }); this.shake(e.last ? .7 : .25); break; } if (e.water) { for (let i = 0; i < 34; i++) fx.add(e.x + (R() - .5) * 1.5, e.y - .4 + R() * .6, .6 * (R() - .3), (R() - .5) * .07, .16 + R() * (e.last ? .5 : .3), { c: ['#57c8ea', '#e8fbff', '#2aa7c9'][i % 3], s: .7 + R() * .8, l: .7, L: .7, g: .012, drag: .985 }); q.add(1, e.x, e.y + .1, .8, e.last ? 3 : 2, '#57c8ea', .45, { rx: -1.2 }); q.add(3, e.x, e.y + 3, .4, e.last ? 1.3 : .8, '#57c8ea', .45, { sy: e.last ? 4.4 : 5 }); this.shake(e.last ? .7 : .35); break; } const h = 15; for (let i = 0; i < 6; i++) q.add(3, e.x + (R() - .5) * .5, e.y + i * h / 6 + 1.2, .8, e.last ? .7 : .4, '#8fd0ff', .3, { sy: h / 5 / (e.last ? .7 : .4) * .62, rz: (i % 2 ? 1 : -1) * .3 }); q.add(2, e.x, e.y + .8, 1, e.last ? 2.6 : 1.6, '#ffe14a', .25); fx.burst(16, e.x, e.y + .6, { c: ['#fff', '#ffe14a', '#8fd0ff'], v: .32, s: .5, l: .4, k: 3, align: 1 }); this.shake(e.last ? .7 : .35); break; }
      case 'boom': { const s = e.big ? 1.5 : 1, tc = e.p?.own?.ch?.trace; if (tc) { q.add(2, e.x, e.y, 1, 2.2 * s, tc[0], .28); q.add(1, e.x, e.y, .9, 2.8 * s, tc[1], .42); fx.burst(20, e.x, e.y, { c: tc, v: .24 * s, s: .8 * s, l: .6 }); const k = e.p.own.ch.looks?.[e.p.type]; if (e.p.type !== 'meteor' && typeof k === 'string') this.eclat(e.x, e.y, k === 'livre' ? 'page' : k === 'bloc' ? 'piece' : k === 'urne' ? 'page' : k, 4); else if (e.p.type === 'melodie') this.eclat(e.x, e.y, 'note', 4); this.shake(.45 * s); break; } q.add(2, e.x, e.y, 1, 2.4 * s, '#ff7a2e', .28); q.add(1, e.x, e.y, .9, 3 * s, '#ffd23f', .42); fx.burst(18, e.x, e.y, { c: ['#ff7a2e', '#ffd23f', '#5a3546', '#fff1dc'], v: .22 * s, s: 1.1 * s, l: .6 }); fx.burst(10, e.x, e.y, { c: '#fff', v: .4, s: .5, l: .35, k: 3, align: 1 }); this.shake(.45 * s); break; }
      case 'proj': fx.burst(5, e.p.x, e.p.y, { c: '#fff', v: .1, s: .4, l: .22 }); break;
      case 'chasse': q.add(2, e.p.x, e.p.y, 1, 1.3, '#ffd23f', .22); fx.burst(14, e.p.x, e.p.y, { c: ['#fff4e0', '#fff', '#d9482e'], v: .18, s: .7, l: .5 }); break;
      case 'thud': fx.burst(5, e.x, e.y + .1, { c: '#e8d9c4', v: .09, s: .5, l: .35 }); this.shake(.07); break;
      case 'pend': { const p = e.p, o = this.pm.get(p.id); if (o) { this.scene.remove(o); this.pm.delete(p.id); } if (p.type !== 'feu' && p.type !== 'fonte' && Math.abs(p.x) < 18 && p.type !== 'tea' && p.type !== 'marcassin' && p.type !== 'boar' && p.type !== 'cheval') fx.burst(p.type === 'bubble' ? 12 : 5, p.x, p.y, { c: p.own?.ch?.trace || { bubble: '#e0a066', rock: '#8d8a99', needle: '#fff6cf', bolt: '#fff27a', hail: '#b9efff', pantin: '#f0b27a', cerceau: '#e0465a', jet: '#a8ecff', neige: '#eaf7ff', shoe: '#c9d2e4' }[p.type] || '#fff', v: .12, s: .4, l: .3 }); break; }
      case 'balle': q.add(1, e.x, e.y, .4, e.big ? 2.6 : 1.6, '#fff3dc', .25); fx.burst(e.big ? 14 : 7, e.x, e.y, { c: ['#fff3dc', '#ffd23f'], v: e.big ? .3 : .18, s: .5, l: .35 }); if (e.big) this.shake(.25); break;
      case 'but': if (!e.or) { const c = this.mOf(e.f)?.col || '#ffd23f'; if (this.ba) { this.ba.eclat = 1.2; this.ba.k = e.c ? 0 : 1; } q.add(1, e.x, e.y + 1, 1, 7, c, .7); fx.burst(60, e.x, e.y + 1, { c: [c, '#fff', '#ffd23f'], v: .5, s: 1, l: 1.1, g: .007 }); this.shake(.7); } break;
      case 'couronne': if (e.k === 'prise') { q.add(1, f.x, f.y + 1.6, 1, 2.4, '#ffd23f', .5); fx.burst(18, f.x, f.y + 1.6, { c: ['#ffd23f', '#fff'], v: .18, s: .5, l: .6, k: 2 }); } break;
      case 'item': q.add(1, f.x, f.y + 1, 1, 1.8, e.p.kind === 'soin' ? '#6ee08a' : '#ffd23f', .45); fx.burst(12, f.x, f.y + 1, { c: e.p.kind === 'soin' ? ['#6ee08a', '#fff'] : ['#ffd23f', '#fff'], v: .15, s: .45, l: .5, k: 2, g: -.002 }); break;
      case 'ledge': fx.burst(4, f.ledge ? f.ledge.x : f.x, 0, { c: '#fff', v: .1, s: .35, l: .25, k: 2 }); this.flash(f, '#fff', .1); break;
      case 'respawn': q.add(3, f.x, 8, -1, 1.6, (f.col || TEAM[f.i]), .7, { sy: 6 }); break;
      case 'ko': { if (this.stage.cheer) this.stage.cheer(e.f, this.time);
        const a = { r: Math.PI, l: 0, b: Math.PI / 2, t: -Math.PI / 2 }[e.side], c = (f.col || TEAM[f.i]); const x = e.x * .94, y = e.y * .94;
        for (let i = 0; i < 3; i++) q.add(3, x + Math.cos(a) * 5, y + Math.sin(a) * 5, .5, 1.9 - i * .5, i === 2 ? '#fff' : i ? '#ffe28a' : c, .6 + i * .12, { sy: 5 / (1.9 - i * .5) * 1.6, rz: a - Math.PI / 2 });
        fx.burst(46, x, y, { c: [c, '#fff', '#ffd23f'], v: .75, s: .9, l: .9, k: 2, dir: a, arc: 1.5, drag: .94 }); fx.burst(20, x, y, { c: '#fff', v: .55, s: 1.6, l: .7, dir: a, arc: 1 }); q.add(1, x, y, .8, 6, c, .6); this.shake(1); break;
      }
    }
  }
  // petits objets projetés : quelques copies seulement, sans contour, pour rester fluide
  eclat(x, y, k, n = 3, dir = 0) {
    if (!k) return; k = ECLATS[k] || k; if ((this.fx.k ?? 1) < .7) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      if (this.minis.length > 10) this.scene.remove(this.minis.shift().o);
      const o = spawnMesh(auSort(k)); while (o.children.length) o.remove(o.children[0]); const a = dir ? (dir > 0 ? .5 : Math.PI - .5) + (R() - .5) * 1.2 : (i + .5) / n * TAU + R() * .5, v = .05 + R() * .07;
      this.scene.add(o); this.minis.push({ o, x: x + (R() - .5) * .5, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + .06, r: (R() - .5) * 9, l: .75, L: .75, s: .42 + R() * .16 });
    }
  }
  accessoire(m, f, x, y, dt, sim) {
    const P = sim && f.st === 'attack' && f.move && f.move.prop, on = P && f.mf >= P.s && f.mf <= P.e; let a = m.prop;
    if (on && (!a || a.P !== P)) { if (a) this.scene.remove(a.o); a = m.prop = { P, o: spawnMesh(P.k), t: 0, u: 0, x, y: f.y, face: f.face }; this.scene.add(a.o); }
    if (!a) return; const Q = a.P, o = a.o; a.t += dt; a.u = Math.max(0, Math.min(1, a.u + (on ? dt * 11 : -dt * 9)));
    if (!on && a.u <= 0) { this.scene.remove(o); m.prop = null; return; }
    if (on) { a.lx = x; a.ly = y; a.mf = f.mf; if (!Q.sol) a.face = f.face; }
    const g = f.giant > 1 ? f.giant : 1, s = (Q.sc || 1) * g, e = 1 + 1.7 * Math.pow(a.u - 1, 3) + .7 * Math.pow(a.u - 1, 2) * 1, k = Math.max(.01, s * e), F = a.face;
    o.position.set((Q.sol ? a.x : a.lx) + F * Q.x * g, (Q.sol ? a.y : a.ly) + Q.y * g, Q.z ?? .15); o.scale.set((Q.droit ? 1 : F) * (Q.grow ? s : k), k, Q.grow ? s : k);
    let rz = (Q.rz || 0) * Math.PI / 180, ry = 0;
    if (Q.spin) rz = -a.t * Q.spin; if (Q.helice) ry = a.t * 34; if (Q.tour) ry = a.t * 3.4; if (Q.vib) o.position.y += Math.sin(a.t * 60) * .03;
    if (Q.arc) { const w = Math.min(1, Math.max(0, (a.mf - 5) / 7)); rz = .9 - w * w * 2.5; }
    if (Q.bat) o.scale.y = k * (.75 + Math.sin(a.t * 26) * .45);
    o.rotation.set(0, ry * F, rz * F); const r = o.getObjectByName('rotor'); if (r) r.rotation.y = a.t * 40;
  }
  kind(k, f) {
    const { fx, q } = this;
    if (k === 'flash') { const x = f.x + f.face * .8, y = f.y + 1.2; q.add(2, x, y, 1.2, this.opt.flash ? 2.5 : 1.2, '#ffffff', .18); q.add(1, x, y, 1, 3.2, '#fff6c8', .34); fx.burst(12, x, y, { c: ['#fff', '#fff6c8'], v: .34, s: .4, l: .35, k: 3, align: 1 }); }
    if (k === 'voix') { const x = f.x + f.face * (1.1 + (f.mf % 12) * .16); q.add(1, x, f.y + 1.15, .5, .5 + (f.mf % 12) * .09, f.ch.trace?.[0] || '#fff', .3, { ry: 1.05 }); fx.burst(2, x, f.y + 1.15, { c: '#fff', v: .22, s: .35, l: .3, k: 3, align: 1, dir: f.face > 0 ? 0 : Math.PI, arc: .7 }); }
    if (k === 'disco') { const c = ['#ff5ac8', '#57e0ff', '#ffe14a', '#8dff6a']; for (let i = 0; i < 6; i++) q.add(3, f.x + (i - 2.5) * .62, f.y + 1.2, -.3, .28, c[i % 4], .55, { sy: 6, rz: (i - 2.5) * .2 }); q.add(1, f.x, f.y + 1, .6, 3.2, '#c58aff', .5); }
    if (k === 'encre') { fx.burst(26, f.x, f.y + .9, { c: ['#2a2350', '#1d1424', '#5b4bd0'], v: .3, s: .8, l: .6, g: .008 }); q.add(1, f.x, f.y + .9, .6, 2.4, '#5b4bd0', .35); this.shake(.2); }
    if (k === 'plumes') fx.burst(4, f.x - f.face * .3, f.y + .8, { c: ['#ffe9cf', f.ch.glow], v: .1, s: .5, l: .5, k: 3, g: .002, r: .7 });
    if (k === 'cri') { for (let i = 0; i < 3; i++) q.add(1, f.x, f.y + 1, .4 + i * .1, 1.7 + i * .9, i % 2 ? '#fff' : '#ffd98a', .3 + i * .1); this.shake(.25); }
    if (k === 'feu') fx.burst(4, f.x - f.face * .2, f.y + .5, { c: ['#ff6a2e', '#ffc52e', '#fff1b8'], v: .1, s: .9, l: .36, r: .7, g: -.003 });
    if (k === 'cendres') { fx.burst(20, f.x, f.y + .8, { c: ['#8a8494', '#5e5866', '#b8b0bd'], v: .2, s: 1.5, l: .6, r: .8 }); fx.burst(12, f.x, f.y + .8, { c: ['#ff6a2e', '#ffc52e'], v: .28, s: .4, l: .5, k: 3, align: 1 }); }
    if (k === 'brasier') this.shake(.3);
    if (k === 'lasso') for (let i = 1; i < 11; i++) { const u = i / 10; fx.add(f.x + f.face * (.4 + u * 2.9), f.y + 1.1 + Math.sin(u * 9 + f.mf) * .12 * (1 - u), .5, 0, 0, { c: i > 8 ? '#ffc52e' : '#fff8ea', s: i > 8 ? .42 : .24, l: .1, L: .1 }); }
    if (k === 'fils') { for (const s of [-.35, .35]) q.add(3, f.x + s, f.y + 7, .3, .12, '#fff8ea', .22, { sy: 60 }); fx.burst(2, f.x, f.y + .3, { c: ['#fff8ea', '#ffc52e'], v: .08, s: .35, l: .4 }); }
    if (k === 'copeaux') { fx.burst(18, f.x, f.y + .7, { c: ['#f0b27a', '#b97a4a', '#ffe0b0'], v: .26, s: .45, l: .55, k: 3, g: .008, align: 1 }); q.add(1, f.x, f.y + .8, .6, 1.9, '#ffd9a0', .3); }
    if (k === 'galop') fx.burst(5, f.x - f.face * .3, f.y + .15, { c: ['#ffe9b8', '#ffc52e'], v: .12, s: .6, l: .4, dir: f.face > 0 ? Math.PI : 0, arc: 1.4 });
    if (k === 'barre') { q.add(3, f.x, f.y + 1, .4, .3, '#ffc52e', .16, { sy: 14 }); fx.burst(2, f.x, f.y + .2, { c: ['#ffc52e', '#fff'], v: .1, s: .4, l: .35, k: 2 }); }
    if (k === 'spikes') { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; fx.add(f.x, f.y + .95, .4, Math.cos(a) * .3, Math.sin(a) * .3, { c: i % 2 ? '#fff6cf' : f.ch.glow, s: .8, l: .26, L: .26, k: 3, rot: -a + Math.PI / 2, drag: .84 }); } q.add(1, f.x, f.y + .95, .6, 2, '#ff5d73', .3); }
    if (k === 'anvil') { q.add(1, f.x + f.face, f.y + .15, .5, 2.4, '#ff9a3d', .36, { rx: -1.3 }); fx.burst(22, f.x + f.face, f.y + .4, { c: ['#ffd24a', '#ff7a2e', '#fff'], v: .34, s: .42, l: .5, k: 3, align: 1, dir: Math.PI / 2, arc: 2.4, g: .008 }); this.shake(.4); }
    if (k === 'splash') { fx.burst(5, f.x - f.face * .2, f.y + .2, { c: ['#57c8ea', '#e8fbff', '#2aa7c9'], v: .2, s: .46, l: .4, dir: f.move && f.move.id === 'uspc' ? -Math.PI / 2 : Math.PI / 2, arc: 2.6, g: .007 }); }
    if (k === 'quake') { q.add(1, f.x, f.y + .1, .4, 2.8, '#ffb347', .4, { rx: -1.3 }); for (let i = -4; i < 5; i++) if (i) fx.add(f.x + i * .5, f.y + .1, .5, i * .015, .16 + R() * .1, { c: i % 2 ? '#8d8a99' : '#c9a27a', s: .55, l: .6, L: .6, g: .011, drag: .98, vr: .2 }); fx.burst(10, f.x, f.y + .2, { c: '#f2e2c6', v: .2, s: .9, l: .5, dir: Math.PI / 2, arc: 4 }); this.shake(.45); }
    if (k === 'zap') { fx.burst(8, f.x, f.y + f.h * .5, { c: ['#ffe14a', '#fff', '#2bb8c9'], v: .3, s: .5, l: .22, k: 3, align: 1 }); q.add(2, f.x, f.y + f.h * .5, .8, 1.3 + R() * .4, '#ffe14a', .12, { rz: R() * 6 }); }
    if (k === 'steam') { if (f.move && f.move.id === 'uspc') fx.burst(4, f.x, f.y, { c: '#fff', v: .14, s: 1, l: .4, dir: -Math.PI / 2, arc: .7 }); else fx.burst(5, f.x + f.face * .9, f.y + 1.1, { c: ['#fff', '#e6f4ff'], v: .3, s: 1.1, l: .36, dir: f.face > 0 ? 0 : Math.PI, arc: .5 }); }
  }
  swing({ f, h, m }) {
    const g = f.giant, x = f.x + f.face * h.x * g * .55, y = f.y + h.y * f.ch.h / 1.8 * g, r = h.r * g, sword = f.ch.blade, c = m.id === 'ult' ? '#ffd23f' : f.ch.glow;
    if (h.x2 || h.only || !f.move) return; const big = r > 1.2, d = m.ch ? .3 : .2, z = .7;
    if (h.link || h.x === 0 || ['spinair', 'spinup', 'burst', 'roll'].includes(m.anim)) return void this.q.add(m.anim === 'burst' ? 1 : 0, f.x, y, .1, r * (m.anim === 'burst' ? 1.3 : 1.35), c, .3, { rx: m.anim === 'burst' ? 0 : -1.15, follow: f });
    const s = (r + Math.abs(h.x) * g * .5) * (sword ? 1.05 : .98), dir = Math.sign(h.x) * f.face; if (h.a === 270) return void this.q.add(0, f.x, f.y + .4, z, s * 1.35, c, d, { rz: -1.57, follow: f });
    if (h.y > 1.7) return void this.q.add(0, f.x, y - r * .5, z, s * 1.25, c, d, { rz: 1.57, fx: f.face, follow: f });
    this.q.add(0, x - dir * .15, y, z, s * (big ? .8 : 1), c, d, { fx: dir || f.face, follow: f });
  }
  mOf(f) { return this.models.find(m => m.f === f); }
  sq(f, v) { const m = this.mOf(f); if (m) { m.sq = v; m.sqv = 0; } }
  flash(f, c, t) { const m = this.mOf(f); if (m) { m.flashT = t; m.flashC = c; } }

  frame(sim, al, dt, ui) {
    this.fx.stop = !dt; // en pause, on redessine la même image : ni particules ni secousses, sinon elles s'entassent
    this.time += dt; const T = this.time, st = this.stage; if (st) { st.update(T, dt); if (st.live) st.live(sim, T); }
    const CR = sim?.mini === 'crue' ? sim : null, fond = CR ? 15 * (1 - Math.exp(-CR.mont / 50)) : 0; if (st && (CR || st.crue)) this.planches(CR, fond);
    if (sim) sim.plats.forEach((p, i) => st.plats[i].mesh.position.set(p.x - p.vx * (1 - al), p.y - p.vy * (1 - al) + fond, 0));
    for (const m of this.models) {
      const f = m.f, show = !f.dead && !f.out; m.root.visible = m.blob.visible = m.ring.visible = show; m.shield.visible = false; if (!show) continue;
      const x = f.px + (f.x - f.px) * al, y = f.py + (f.y - f.py) * al; m.update ? m.update(f, sim && sim.freeze > 0 ? 0 : dt) : poseFighter(m, f, dt, sim && sim.freeze > 0 && !(this.focus && this.focus.f === f));
      if (f.haste > 0 && R() < .5) this.fx.burst(1, x - f.face * .3, y + .3 + R() * 1.1, { c: ['#fff1c4', '#e8a94f'], v: .03, s: .4, l: .35, k: 2 }); if (f.force > 0 && (f.force > 90 || f.force % 12 < 6) && R() < .6) this.fx.burst(1, x + (R() - .5) * .5, y + R() * f.h, { c: ['#ff7a2e', '#ffd23f'], v: .04, s: .5, l: .4, g: -.004 }); if (f.ecu) for (const s of [0, Math.PI]) this.fx.add(x + Math.cos(T * 5 + s) * .85, y + f.h * .5, Math.sin(T * 5 + s) * .7, 0, 0, { c: '#2bb8c9', s: .34, l: .14, L: .14, k: 2 });
      let jx = 0; if (f.lag > 0 && f.st === 'hitstun') jx = Math.sin(f.lag * 2.6) * Math.min(.16, .03 + f.lag * .01);
      let jy = 0; if (f.figeA && f.st === 'hitstun' && f.figeT > 299 - f.figeA && sim) { const K = f.figeK; if (K === 'gel') { m.gel = 1; if (R() < dt * 12) this.fx.burst(1, x, y + R() * f.h, { c: ['#fff', '#bfeaff'], v: .03, s: .35, l: .5, k: 2, r: .5 }); } else if (K === 'danse') { jx += Math.sin(T * 12) * .16; jy = Math.abs(Math.sin(T * 12)) * .2; } if (K !== 'gel' && R() < dt * 5) { const k = { dodo: 'lZ', danse: 'note', coeur: 'coeur', flash: 'etoile' }[K]; this.eclat(x, y + f.h, k, 1); } } else if (f.figeA && f.figeT < 200) f.figeA = 0;
      m.root.position.set(x + jx, y + jy, m.zoff || 0); m.root.updateMatrixWorld(); this.accessoire(m, f, x, y, sim && sim.freeze > 0 ? 0 : dt, sim);
      const fl = m.flashT > 0; m.mat.emissive.set(fl ? m.flashC : '#000'); m.mat.emissiveIntensity = fl ? (this.opt.flash ? .85 : .25) : 0;
      if (f.inv > 0 && f.st !== 'ledge' && !fl) { const b = .25 + .25 * Math.sin(T * 22); m.mat.emissive.set('#fff'); m.mat.emissiveIntensity = b; }
      if (f.meter >= 100 && !fl && sim) { m.mat.emissive.set('#ffb52e'); m.mat.emissiveIntensity = .22 + .2 * Math.sin(T * 9); if (R() < dt * 20) this.fx.burst(1, f.x, f.y + R() * f.h, { c: ['#ffd23f', '#fff'], v: .05, s: .4, l: .5, k: 2, g: -.002, r: .9 }); }
      if (m.gel) { m.gel = 0; m.mat.emissive.set('#5fc4ff'); m.mat.emissiveIntensity = .55; } // pris dans la glace
      if (f.charging && sim) m.root.position.x += Math.sin(T * 70) * .035;
      let gy = -99; if (st && x > st.def.x1 && x < st.def.x2 && y > -.1) gy = 0; if (sim) for (const p of sim.plats) if (Math.abs(x - p.x) < p.w / 2 && y > p.y - .1) gy = Math.max(gy, p.y); if (sim?.mini === 'crue') gy = Math.max(gy, sim.W); 
      m.blob.visible = gy > -50; m.blob.position.set(x, gy + .055, m.zoff || 0); const bs = Math.max(.35, 1 - (y - gy) * .09) * (f.r || .5); m.blob.scale.set(bs * 1.5, bs, 1);
      m.ring.visible = m.blob.visible && !!sim && !sim.over && !m.update && !this.photo; m.ring.position.set(x, gy + .06, 0); m.ring.scale.set(bs * 1.75, bs * 1.2, 1);
      if (f.st === 'shield') { m.shield.visible = true; m.shield.position.set(x, y + f.h * .5, .1); const s = f.h * .42 + f.h * .3 * f.shield / 50; m.shield.scale.setScalar(s + Math.sin(T * 30) * .012); m.shield.material.opacity = f.stun > 0 ? .7 : .4; }
      if (f.st === 'spawn' && sim) { m.ring.visible = true; m.ring.position.set(x, y - .06, 0); m.ring.scale.set(1.3, .8, 1); }
      if (sim && f.st === 'hitstun' && f.launched && !f.lag && !sim.freeze) { const v = Math.hypot(f.kx, f.ky); if (v > .08) this.fx.add(x + (R() - .5) * .3, y + f.h * .5, -.4, 0, .01, { c: v > .3 ? (R() < .5 ? '#ff8a1f' : '#ffd23f') : '#fff', s: .5 + v * 2.2, l: .45, L: .45 }); }
      if (f.st === 'dizzy') { if (R() < dt * 9) this.fx.add(x + Math.cos(T * 6) * .5, y + f.h + .2, .3 * Math.sin(T * 6), 0, .01, { c: '#ffd23f', s: .4, l: .5, L: .5, k: 2 }); }
      if (sim && f.bomb) { if (m.bomb && m.bombK !== f.bomb) { m.root.remove(m.bomb); m.bomb = null; } if (!m.bomb) { m.bombK = f.bomb; m.bomb = spawnMesh(f.bomb === 2 ? 'neige' : 'bomb'); m.root.add(m.bomb); } m.bomb.position.set(0, f.ch.h + .35, 0); } else if (m.bomb) { m.root.remove(m.bomb); m.bomb = null; }
    }
    if (sim) {
      for (const p of [...sim.proj, ...sim.pick, ...(sim.targets || [])]) {
        let o = this.pm.get(p.id); const ty = p.type || p.kind; if (!o) { let k = p.own?.ch?.looks?.[ty] || ty; if (Array.isArray(k)) k = k[p.id % k.length]; o = spawnMesh(k); o.userData.k = ['meteor', 'boar', 'spectre'].includes(ty) && TAILLE[k] || 1; this.scene.add(o); this.pm.set(p.id, o); if (p.P) o.scale.setScalar(p.r / p.P.r * o.userData.k); } const tc = p.own?.ch?.trace, K = o.userData.k || 1;
        o.position.set(p.px !== undefined ? p.px + (p.x - p.px) * al : p.x, p.py !== undefined ? p.py + (p.y - p.py) * al : p.y, 0);
        if (ty === 'needle' || ty === 'bolt') { o.rotation.z = Math.atan2(p.vy, p.vx); if (ty === 'bolt' && R() < .5) this.fx.burst(1, p.x, p.y, { c: tc || '#fff27a', v: .1, s: .35, l: .2, k: 3 }); } else if (ty === 'rock' || ty === 'hail') o.rotation.z -= p.vx * dt * 90 + (ty === 'hail' ? dt * 5 : 0); else if (ty === 'moon') { o.rotation.z += dt * (p.own?.id === 'rimbaud' ? 9 : 24) * p.face; if (R() < .4) this.fx.burst(1, p.x, p.y, { c: tc || ['#f7e9b0', '#ff9ac8'], v: .03, s: .4, l: .35, k: 2 }); }
        else if (ty === 'shoe') o.rotation.z -= dt * 16 * p.face; else if (ty === 'jet') { o.rotation.z = Math.atan2(p.vy, p.vx); if (R() < .5) this.fx.burst(1, p.x, p.y, { c: '#a8ecff', v: .03, s: .32, l: .25 }); } else if (ty === 'neige' && p.type) { o.rotation.z -= dt * 9 * p.face; if (R() < .5) this.fx.burst(1, p.x, p.y, { c: '#eaf7ff', v: .03, s: .35, l: .4 }); } else if (ty === 'marcassin') { o.rotation.set(0, 0, Math.sin(p.age * .55 + p.id) * .16); o.scale.set(p.face, 1, 1); o.position.y += Math.abs(Math.sin(p.age * .55 + p.id)) * .26; if (R() < .4) this.fx.burst(1, p.x - p.face * .8, .15, { c: '#e8d2b0', v: .05, s: .6, l: .35 }); } else if (ty === 'boar') { o.rotation.set(0, 0, 0); o.scale.set(p.face * 1.15 * K, 1.15 * K, 1.15 * K); o.position.y += Math.abs(Math.sin(p.age * .4 + p.id)) * .34; o.rotation.z = Math.sin(p.age * .4 + p.id) * .14; if (R() < .6) this.fx.burst(1, p.x - p.face, p.y - .6, { c: '#e8d2b0', v: .06, s: .9, l: .4 }); }
        else if (ty === 'pantin') { o.rotation.set(0, p.face < 0 ? Math.PI : 0, Math.sin(p.age * .5) * .2); o.position.y += Math.abs(Math.sin(p.age * .5)) * .1; }
        else if (ty === 'cerceau') { o.rotation.z -= p.vx * dt * 110; if (R() < .3) this.fx.burst(1, p.x, p.y - .4, { c: '#ffe9b8', v: .04, s: .4, l: .3 }); }
        else if (ty === 'cheval') { o.scale.set(p.face * 1.1, 1.1, 1.1); o.position.y += Math.sin(p.age * .16 + p.id) * .4; o.rotation.z = Math.sin(p.age * .16 + p.id) * .1; if (R() < .6) this.fx.burst(1, p.x - p.face, p.y, { c: ['#ffc52e', '#ff8fc7', '#8ff0ff'], v: .05, s: .45, l: .5, k: 2 }); }
        else if (ty === 'journal' || ty === 'cassette') { o.rotation.z -= dt * 13 * p.face; if (R() < .35) this.fx.burst(1, p.x, p.y, { c: tc || '#fff', v: .03, s: .34, l: .3 }); }
        else if (ty === 'bisou') { const s = 1 + Math.sin(T * 14 + p.id) * .14; o.scale.set(s * p.face, s, s); o.rotation.z = Math.sin(T * 6 + p.id) * .2; if (R() < .4) this.fx.burst(1, p.x, p.y, { c: ['#ff9ad4', '#fff'], v: .03, s: .42, l: .4, k: 2 }); }
        else if (ty === 'abonne') { o.rotation.z = Math.sin(T * 9 + p.id) * .22; if (R() < .4) this.fx.burst(1, p.x, p.y, { c: tc, v: .02, s: .3, l: .35, k: 2 }); }
        else if (ty === 'melodie') { const s = 1 + Math.sin(T * 9 + p.id) * .1; o.scale.setScalar(s); o.position.y += Math.sin(p.age * .16) * .12; o.rotation.z = Math.sin(T * 5) * .16; if (R() < .4) this.fx.burst(1, p.x, p.y, { c: tc, v: .03, s: .5, l: .5, k: 1 }); }
        else if (ty === 'cible') { o.rotation.y = Math.sin(T * 1.8 + p.id) * .35; o.scale.setScalar(1 + Math.sin(T * 4 + p.id) * .04); }
        else if (ty === 'lueur') { const s = 1 + Math.sin(T * 9 + p.id) * .1; o.scale.setScalar(s); if (R() < .4) this.fx.burst(1, p.x, p.y, { c: tc || '#ffd98a', v: .03, s: .5, l: .5, k: 1 }); }
        else if (ty === 'spectre') { o.rotation.z = Math.sin(T * 10 + p.id) * .2; o.scale.set(K, K * (1 + Math.sin(T * 24) * .1), K); if (R() < .6) this.fx.burst(1, p.x, p.y, { c: tc || ['#bfe6ff', '#fff'], v: .02, s: .5, l: .45, k: 1 }); }
        else if (ty === 'fonte') { const u = Math.min(1, p.age / 8) * Math.min(1, p.life / 14); o.scale.set(u * (1.08 + Math.sin(T * 6 + p.id) * .07), Math.max(.05, u), u * 1.5); if (R() < .35) this.fx.burst(1, p.x, .15, { c: ['#ffc52e', '#ff6a2e', '#fff3b0'], v: .12, s: .5, l: .5, dir: Math.PI / 2, arc: 1.6, g: .007, r: .7 }); }
        else if (ty === 'tison' || ty === 'scorie') { o.rotation.z -= dt * 12 * p.face; this.fx.burst(1, p.x, p.y, { c: tc || ['#ff6a2e', '#ffc52e', '#5e5866'], v: .03, s: .6, l: .35 }); }
        else if (ty === 'feu' || ty === 'colonne') { const u = Math.min(1, p.age / 6) * Math.min(1, p.life / 8); o.scale.set(u * (1 + Math.sin(T * 23 + p.id) * .1), u * (1 + Math.sin(T * 31 + p.id * 2) * .18), u); if (R() < .5) this.fx.burst(1, p.x, p.y + (ty === 'colonne' ? R() * 2.4 : .3), { c: tc || ['#ff6a2e', '#ffc52e'], v: .04, s: .5, l: .5, g: tc ? .004 : -.004, r: ty === 'colonne' ? 1.6 : .6 }); }
        else if (ty === 'venin') { o.rotation.z = Math.atan2(p.vy, p.vx); if (R() < .6) this.fx.burst(1, p.x, p.y, { c: ['#7be08a', '#c9f2d0'], v: .03, s: .5, l: .4 }); }
        else if (ty === 'onde') { o.scale.set(p.face, 1 + Math.sin(p.age * .9) * .16, 1); this.fx.burst(1, p.x, p.y - .3, { c: ['#8a96a6', '#c9d2dc'], v: .08, s: .7, l: .35 }); }
        else if (ty === 'woinic') { o.scale.set(p.face, 1, 1); o.position.y += Math.abs(Math.sin(p.age * .34)) * .3; o.rotation.z = Math.sin(p.age * .34) * .1 * p.face; this.fx.burst(2, p.x - p.face * 1.4, .15, { c: ['#d8c8a8', '#fff', '#a39a98'], v: .12, s: 1.2, l: .5, dir: Math.PI / 2, arc: 2.4 }); if (p.age % 9 === 0) this.shake(.12); }
        else if (ty === 'boulet') this.fx.burst(1, p.x, p.y, { c: ['#5e5866', '#d8d2dc'], v: .02, s: .7, l: .45 });
        else if (ty === 'chauve') { const a = Math.sin(p.age * .62 + p.id) * .75; o.rotation.y = p.face < 0 ? Math.PI - .5 : .5; const n = o.children.length; o.children[n - 2].rotation.y = a; o.children[n - 1].rotation.y = -a; o.position.y += a * -.07; }
        else if (ty === 'coulee') { const u = Math.min(1, p.age / 7) * Math.min(1, p.life / 8); o.scale.set(u * (1 + Math.sin(T * 27 + p.y * 2) * .12), 1, u); if (p.bas) this.fx.burst(2, p.x, .15, { c: ['#ffc52e', '#ff6a2e', '#fff3b0'], v: .16, s: .5, l: .55, dir: Math.PI / 2, arc: 2.6, g: .008, r: .8 }); }
        else if (ty === 'poche') { o.rotation.z = Math.sin(p.age * .09) * .05; o.position.y += Math.max(0, 1 - p.age / 14) * 3 + Math.max(0, 1 - p.life / 14) * 3; }
        else if (ty === 'nuton') { const m = o.getObjectByName('bonnet'); if (m && !o.userData.t) { o.userData.t = 1; m.material = m.material.clone(); m.material.color.set(this.mOf(p.own)?.col || TEAM[p.own.i] || '#d9482e'); } const c = p.re > 44; o.rotation.set(0, p.face < 0 ? Math.PI : 0, p.sol ? Math.sin(p.age * .42) * .16 : c ? .5 : -.15); o.position.y += p.sol && !p.re ? Math.abs(Math.sin(p.age * .42)) * .1 : 0; const s = Math.min(1, p.age / 10) * Math.min(1, p.life / 12); o.scale.setScalar(s * 1.15); o.visible = p.life > 90 || Math.floor(p.life / 6) % 2 === 0; if (p.sol && Math.abs(p.vx) > .05 && R() < .2) this.fx.burst(1, p.x, p.y - .45, { c: '#fff4e0', v: .04, s: .35, l: .3 }); }
        else if (ty === 'cloche') o.rotation.z = Math.sin(p.age * .22) * .3;
        else if (ty === 'jetfeu') { const u = Math.min(1, p.age / 5) * Math.min(1, p.life / 8); o.scale.set(u * (1 + Math.sin(T * 31) * .12), u * (1 + Math.sin(T * 43 + p.id) * .14), u); this.fx.burst(1, p.x, p.y + R() * 2.4, { c: ['#ffc52e', '#ff6a2e'], v: .08, s: .5, l: .5, g: -.004, r: .7 }); }
        else if (ty === 'chant') { const u = Math.min(1, p.age / 6) * Math.min(1, p.life / 10); o.scale.set(u, u, u); o.rotation.y = T * 1.6; if (R() < .5) this.fx.burst(1, p.x, p.y + R() * 2, { c: ['#cfe0ff', '#fff'], v: .03, s: .5, l: .7, g: -.003, r: 1 }); }
        else if (ty === 'lance') { o.rotation.z = Math.atan2(p.vy, p.vx); const m = o.getObjectByName('fanion'); if (m && !p.teint) { p.teint = 1; m.material = m.material.clone(); m.material.color.set(['#c23a3a', '#3a6fb8', '#4a9458', '#dd9a2a'][p.frere || 0]); } }
        else if (ty === 'motte') { o.rotation.z -= p.vx * dt * 60; if (R() < .4) this.fx.burst(1, p.x, p.y, { c: '#8a5a3a', v: .03, s: .4, l: .35 }); } else if (ty === 'cristal' || ty === 'ardoise' || ty === 'boulon') { o.rotation.y += dt * 4; o.rotation.z = Math.sin(p.id) * .3 + (ty !== 'cristal' ? p.age * .03 * (p.id % 2 ? 1 : -1) : 0); }
        else if (ty === 'pilier') { const u = Math.min(1, p.age / 4) * Math.min(1, p.life / 7); o.scale.set(1, u, 1); o.position.y -= (1 - u) * 1; }
        else if (ty === 'gust') { o.scale.set(p.face, 1, 1).multiplyScalar(.6 + p.age * .02); if (R() < .4) this.fx.burst(1, p.x, p.y, { c: tc || '#fff', v: .05, s: .7, l: .3, r: 1 }); } else if (ty === 'bubble') { const s = 1 + Math.sin(T * 12) * .05; o.scale.set(s, 2 - s, 1); if (R() < .25) this.fx.burst(1, p.x, p.y + .4, { c: '#fff', v: .02, s: .55, l: .5, g: -.002 }); }
        else if (ty === 'meteor') { o.rotation.y += dt * 3; this.fx.burst(2, p.x, p.y + .6, { c: tc || ['#ff7a2e', '#ffd23f', '#6b4052'], v: .05, s: tc ? .8 : 1.5, l: .45, r: 1 }); } else if (ty === 'tea') { o.scale.set(1.15, 1.15 + Math.sin(T * 14) * .06, 1.15); /* jamais en miroir : drapeau et horloge */ this.fx.burst(1, p.x + p.face, p.y + (R() - .3) * 3, { c: tc || ['#fff1dc', '#e0a066'], v: .16, s: .8, l: .5, g: .006 }); }
        else if (ty === 'bomb') { o.rotation.z -= dt * 8; if (R() < .5) this.fx.burst(1, p.x, p.y + .4, { c: '#ffd23f', v: .05, s: .3, l: .3, k: 2 }); } else if (p.kind) { o.rotation.y = p.kind === 'boudin' ? Math.sin(T * 2) * .6 : T * 2; o.position.y += (p.kind === 'neige' ? .5 : .12) + Math.sin(T * 4) * .08; o.visible = p.life > 150 || Math.floor(p.life / 6) % 2 === 0; }
      }
      const K = sim.cour; if (K) { // la Couronne : sur la tête du porteur, ou à terre sous une colonne de lumière
        const o = this.kr ||= new THREE.Group().add(spawnMesh('couronne'), new THREE.Mesh(new THREE.CylinderGeometry(.55, .75, 7, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe07a', transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide }))); if (!o.parent) this.scene.add(o);
        const m = K.own && this.mOf(K.own), f = K.own, S2 = f ? 1 : 1.25; o.visible = !(f && (f.dead || f.out)); o.children[1].visible = !f; o.children[1].position.y = 3.4; o.children[0].rotation.y = T * (f ? 1 : 2.4); o.children[0].scale.setScalar(S2);
        if (m) o.position.set(m.root.position.x, m.root.position.y + f.h + .28 + Math.sin(T * 5) * .04, m.root.position.z); else o.position.set(K.x, K.y + .5 + Math.sin(T * 4) * .1, 0);
        if (R() < dt * 14) this.fx.burst(1, o.position.x, o.position.y, { c: ['#ffd23f', '#fff'], v: .04, s: .4, l: .5, k: 2, r: .6 });
      }
      const BA = sim.ballon; if (BA) { // le ballon, et de chaque côté une colonne à la couleur du camp qui défend
        if (!this.ba) { const g = new THREE.Group(), col = x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 13), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: C('#fff') }, a: { value: .5 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 c;uniform float a;varying vec2 u;void main(){float x=${x < 0 ? '1.-u.x' : 'u.x'};gl_FragColor=vec4(c,a*(1.-x)*(1.-u.y*.85)*smoothstep(0.,.25,u.y));}` })); m.position.set(x, 3.4, -.4); g.add(m); return m; }; const X = sim.main.x2; this.ba = { o: spawnMesh('ballon'), g, c: [col(-X - 1.7), col(X + 1.7)] }; this.scene.add(this.ba.o, g); this.ba.c.forEach((m, k) => { const f = sim.f.find(f => f.camp === k); m.material.uniforms.c.value.set(f.col || TEAM[f.i % 4]); }); }
        const q = this.ba, o = q.o; o.position.set(BA.px + (BA.x - BA.px) * (al ?? 1), BA.py + (BA.y - BA.py) * (al ?? 1), 0); o.rotation.z = BA.rot; o.rotation.y = .4; o.scale.setScalar(BA.wait > 0 ? Math.min(1, .3 + (80 - BA.wait) / 40) : BA.lag > 0 ? 1.12 : 1); q.eclat = Math.max(0, (q.eclat || 0) - dt); q.c.forEach((m, k) => m.material.uniforms.a.value = .5 + Math.sin(T * 2.4) * .06 + (q.k === k ? q.eclat * .6 : 0));
        if (BA.vif > 0) this.fx.burst(1, BA.x, BA.y, { c: ['#ffd23f', '#ff7a2e', '#fff'], v: .03, s: .9, l: .35, r: .5 });
      }
      for (const [id, o] of this.pm) if (!sim.proj.some(p => p.id === id) && !sim.pick.some(p => p.id === id) && !(sim.targets || []).some(p => p.id === id)) { this.scene.remove(o); this.pm.delete(id); }
    }
    for (const m of this.minis) { m.l -= dt; const k = dt * 60; m.vy -= .0045 * k; m.x += m.vx * k; m.y += m.vy * k; m.o.position.set(m.x, m.y, .9); m.o.rotation.z += m.r * dt; m.o.scale.setScalar(Math.max(.01, m.s * Math.min(1, m.l / m.L * 2.2))); if (m.l <= 0) this.scene.remove(m.o); }
    if (this.minis.length) this.minis = this.minis.filter(m => m.l > 0);
    for (const c of this.chutes) { c.t += dt; const u = Math.min(1, c.t / c.d), h = (1 - u * u) * 9; c.o.position.set(c.v.x, c.v.y + 1 + h, .5); c.o.rotation.y = c.spin * c.t; if (c.t > c.d + .14) this.scene.remove(c.o); else if (u >= 1) c.o.scale.y *= .8; }
    if (this.chutes.length) this.chutes = this.chutes.filter(c => c.t <= c.d + .14);
    // annonces au sol des attaques à venir
    const W = sim && sim.warns || []; for (let i = 0; i < Math.max(W.length, this.wm.length); i++) { let o = this.wm[i]; if (!o) { o = this.wm[i] = new THREE.Mesh(this.wg, new THREE.MeshBasicMaterial({ color: '#ff4b33', transparent: true, opacity: .5, depthWrite: false })); o.renderOrder = 3; this.scene.add(o); } const w = W[i]; o.visible = !!w; if (!w) continue; const u = 1 - w.life / w.L; o.position.set(w.x, w.y + .08, .3); o.scale.set(w.s * (1.5 - u * .5), 1, w.s * (1.5 - u * .5)); o.material.opacity = .35 + .4 * Math.abs(Math.sin(u * u * 22)); o.material.color.set(u > .7 ? '#fff27a' : '#ff4b33'); }
    if (this.beamF) { const b = this.beamF, f = b.f; const on = sim && f.st === 'attack' && f.move && f.move.id === 'ult' && f.mf < 90 && !f.dead; this.beam.visible = !!on; if (on) { this.beam.position.set(f.x + f.face * .7, f.y + .95, .3); const s = (f.mf > 80 ? 1.5 : .95) + Math.sin(T * 60) * .1; this.beam.scale.set(f.face, s, s); this.shake(dt * 1.6); this.fx.burst(2, f.x + f.face * (1 + R() * 14), f.y + 1, { c: [(f.ch.faisceau || ['', '#ffe14a'])[1], '#fff'], v: .2, s: .6, l: .3, k: 3, align: 1 }); } else this.beamF = null; }
    // coup de vent, crue de la Meuse, ciel d'orage de la Vouivre
    if (sim && sim.vent && R() < .8) this.fx.add(-sim.vent * 15 + (R() - .5) * 20, -1 + R() * 9, 1, sim.vent * .5, 0, { c: ['#ffffff', '#dff4ff'][R() * 2 | 0], s: .5, l: .7, L: .7, k: 3, rot: 0, drag: 1 });
    if (st?.noir && st.lucioles && !this.hiv) { const a = st.lucioles.geometry.attributes.position, p = st.lucioles.userData.p; for (let i = 0; i < p.length; i += 3) { a.array[i] = p[i] + Math.sin(T * .31 + i) * 1.3; a.array[i + 1] = p[i + 1] + Math.sin(T * .53 + i * 1.7) * .7; } a.needsUpdate = true; st.lucioles.material.opacity = .65 + Math.sin(T * 2.3) * .3; }
    const HV = !!(sim && sim.mod === 'hiver'); if (HV !== !!this.hiv) this.hiver(HV);
    if (HV && this.givre) { for (let i = 1; i < this.givre.children.length; i++) { const p = sim.plats[i - 1]; if (p) this.givre.children[i].position.set(p.x, p.y, 0); } for (let n = this.leger() > 1 ? 1 : 2; n--;) if (R() < dt * 60 * .55) this.fx.add(-17 + R() * 36, 11 + R() * 2, R() < .3 ? 1.5 : -3 - R() * 5, -.012 - R() * .025, -.05 - R() * .035, { c: '#ffffff', s: .2 + R() * .22, l: 3.4, L: 3.4, k: 0, drag: 1 }); }
    const eau = sim && sim.eau || 0; this.crue.visible = eau > .02 || !!CR; if (CR) { const h = CR.W + Math.sin(T * 2.2) * .06; this.crue.material.opacity = .82; this.crue.scale.set(150, 16, 12); this.crue.position.set(0, h - 8, -24); if (R() < dt * 26) this.fx.burst(1, (R() - .5) * 24, h, { c: ['#ffffff', '#bfeefa'], v: .05, s: .6, l: .6 }); } else if (this.crue.visible && st) { this.crue.material.opacity = .62; const h = eau * 1.15 + Math.sin(T * 5) * .05; this.crue.scale.set(st.def.x2 * 2 + .4, h, 1); this.crue.position.set(0, h / 2, 0); this.fx.burst(1, (R() - .5) * 15, h, { c: ['#ffffff', '#bfeefa'], v: .06, s: .6, l: .4 }); }
    const orage = sim && this.models.some(m => m.id === 'vouivre' && !m.f.out) ? 1 : 0; let nuit = sim && sim.eve && st && st.id === 'nichet' ? .3 : 0; if (orage) { const B = this.models.find(m => m.id === 'vouivre').f; nuit = B.rage ? .46 : .32; if (this.opt.flash && (this.ecl = (this.ecl ?? 5) - dt) < 0) { nuit = 0; if (this.ecl < -.12) this.ecl = B.rage ? 2.5 + R() * 3 : 6 + R() * 6; } if (R() < (this.leger() ? .4 : 1)) this.fx.add(-12 + R() * 26, 11, -1.5, -.06, -.55, { c: '#a9c4e4', s: .42, l: .5, L: .5, k: 3, rot: Math.PI / 2 - .1, drag: 1 }); }
    if (st?.noir) nuit *= .45; // la nuit est déjà sombre
    this.dim = Math.max(0, this.dim - dt * (this.focus ? .4 : 1.4)); this.veil.material.opacity = Math.max(nuit, Math.min(.62, this.dim)); this.veil.visible = this.dim > .01 || nuit > 0; this.punch = Math.max(0, this.punch - dt * 2.6);
    this.camera(sim, dt, ui); this.fx.update(dt, this.px); this.q.update(dt);
    // au doigt, les ombres se recalculent une image sur deux : invisible, et la puce graphique souffle
    if (this.tactile) { this.r.shadowMap.autoUpdate = false; if (this.pair = !this.pair) this.r.shadowMap.needsUpdate = true; }
    this.r.render(this.scene, this.cam); this.fx.stop = false;
  }
  // Mode Photo : une image plus fine que l'écran, dessinée une seule fois
  cliche(sim) {
    const r = this.r, a = r.getPixelRatio(), q = Math.max(a, Math.min(3, 1920 / Math.max(this.w, this.hh))), px = this.px, c = document.createElement('canvas'); r.setPixelRatio(q); this.px = px * q / a;
    try { this.r.shadowMap.needsUpdate = true; this.frame(sim, 1, 0, null); c.width = r.domElement.width; c.height = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, 0); } finally { r.setPixelRatio(a); this.px = px; } return c;
  }
  // La Crue : le décor s'enfonce, l'eau couvre tout, et les planches en trop sont des copies de celles de l'arène
  planches(S, fond) {
    const st = this.stage, n = st.def.plats.length, T = this.time; st.crue = !!S; st.group.position.y = -fond;
    if (!S) { while (st.plats.length > n) st.group.remove(st.plats.pop().mesh); st.plats.forEach((p, i) => { const [x, y] = st.def.plats[i].at(0); p.mesh.position.set(x, y, 0); p.mesh.scale.x = 1; p.mesh.rotation.z = 0; p.mesh.visible = true; if (p.vrai) { p.mesh.visible = false; st.group.remove(p.mesh); p.mesh = p.vrai; p.vrai = null; p.mesh.visible = true; } p.mesh.position.set(x, y, 0); }); return; }
    S.plats.forEach((p, i) => {
      if (i >= n) st.plats[i] ||= { mesh: st.plats[i % 3].mesh.clone() }; else if (i > 2 && !st.plats[i].vrai) { const q = st.plats[i]; q.vrai = q.mesh; q.vrai.visible = false; q.mesh = st.plats[i % 3].mesh.clone(); }
      const m = st.plats[i].mesh; if (!m.parent) st.group.add(m); m.visible = p.y > S.W - 1.4 && p.y < 15; m.scale.x = p.w / p.w0; m.rotation.z = p.use ? Math.sin(T * 55) * .035 : p.frag ? Math.sin(p.ph) * .07 : 0;
    });
  }
  camera(sim, dt, ui) {
    if (this.photo) { const q = this.photo, c = this.cam, h = Math.cos(q.pit) * q.d; if (c.view) c.clearViewOffset(); c.position.set(q.x + Math.sin(q.yaw) * h, Math.max(-6, q.y + Math.sin(q.pit) * q.d), Math.cos(q.yaw) * h); c.lookAt(q.x, q.y, 0); return; }
    let tx = 0, ty = 2, d = 20, rate = 1 - Math.pow(.012, dt); const c = this.cam, tan = Math.tan(c.fov * Math.PI / 360), P = this.portrait;
    if (ui) { tx = ui.x; ty = ui.y; d = ui.d; rate = 1 - Math.pow(ui.rate ?? .004, dt); }
    else if (sim) {
      if (this.focus && (--this.focus.t, sim.freeze > 0)) { const f = this.focus.f; tx = f.x; ty = f.y + 1.1; d = P ? 9 : 7.5; rate = 1 - Math.pow(.00001, dt); }
      else {
        this.focus = null; let a = 99, b = -99, y0 = 99, y1 = -99; const F = sim.over ? [sim.over.winner] : sim.f;
        for (const f of F) if (!f.out && !(f.dead && f.wait < 40)) { const B = f.boss ? 7.6 : 13, x = Math.max(-B, Math.min(B, f.x)), y = Math.max(-5.5, Math.min(f.boss ? 5.2 : f.gone ? 4 : 10, f.y)); const lg = f.id === 'sanglier' || f.id === 'bayard' ? 1.7 : f.id === 'cubilot' ? .9 : 0; a = Math.min(a, x - lg + Math.min(0, f.vx * 7)); b = Math.max(b, x + lg + Math.max(0, f.vx * 7)); y0 = Math.min(y0, y - .8); y1 = Math.max(y1, y + f.h + .7); }
        const big = !sim.over && F.some(f => f.boss); if (sim.cour && !sim.cour.own && !sim.over) { const q = sim.cour; a = Math.min(a, q.x - .6); b = Math.max(b, q.x + .6); y1 = Math.max(y1, Math.min(8, q.y + 1.2)); } if (sim.ballon && !sim.over) { const q = sim.ballon, x = Math.max(-12, Math.min(12, q.x + q.vx * 8)); a = Math.min(a, x - .9); b = Math.max(b, x + .9); y0 = Math.min(y0, Math.max(-3, q.y - .8)); y1 = Math.max(y1, Math.min(9, q.y + 1.1)); } if (!sim.over) for (const q of sim.targets || []) { const me = F[0]; if (P && Math.hypot(q.x - me.x, q.y - me.y) > 9 && sim.targets.length > 3) continue; /* téléphone droit : les plus proches, puis les trois dernières où qu'elles soient */ a = Math.min(a, q.x); b = Math.max(b, q.x); y0 = Math.min(y0, q.y - .7); y1 = Math.max(y1, q.y + .7); }
        if (a > b) { a = -4; b = 4; y0 = 0; y1 = 4; } const pluie = sim.mini === 'averse' && !sim.over; if (pluie) y1 = Math.max(y1, 6.8); const mw = sim.eve || pluie ? P ? 9 : 15 : P ? 6.4 : 10.5; /* l'arène s'en mêle : on élargit pour voir venir */ if (b - a < mw) { const q = (mw - b + a) / 2; a -= q; b += q; } const m = this.tactile ? 1.1 : 1.6; a -= m; b += m; if (y1 - y0 < 4.6) y0 -= (4.6 - y1 + y0) * .45, y1 = y0 + 4.6; tx = (a + b) / 2; ty = (y0 + y1) / 2;
        const top = P ? 1.75 : this.deux ? 1.75 : this.tactile ? 1.42 : 1.32; d = Math.max((b - a) / 2 / (tan * c.aspect), (y1 - y0) / 2 / tan * top); d = Math.min(P ? 44 : 27, Math.max(big ? P ? 21 : 16.5 : P ? 13 : 11, d)); ty -= P ? d * tan * .3 : d * tan * (this.deux ? .25 : this.tactile ? .22 : .12); /* au doigt, la scène remonte : les pouces et les panneaux cachent le bas */ tx *= .94; d *= 1 - this.punch * .16;
        if (sim.mini === 'crue' && !sim.over) { const me = sim.f[0], w = P ? 6.1 : 7.4, h = P ? 5.2 : 4.9; d = Math.min(P ? 44 : 30, Math.max(w / (tan * c.aspect), h / tan * (this.tactile ? 1.08 : 1))); tx = Math.max(-1.5, Math.min(1.5, me.x * .25)); ty = 4.6 - (P ? d * tan * .26 : this.tactile ? .5 : 0); }
      }
    }
    const L = this.look; L.x += (tx - L.x) * rate; L.y += (ty - L.y) * rate; this.d = (this.d || d) + (d - (this.d || d)) * rate * .9;
    this.trauma = Math.max(0, this.trauma - dt * 1.5); const s = this.trauma * this.trauma, t = this.time * 30, o = this.d * .035;
    const sx = Math.sin(t * 1.7) * s * o, sy = Math.sin(t * 2.3 + 1) * s * o; c.position.set(L.x * (ui ? 1 : .9) + sx + (ui ? ui.ox || 0 : 0), L.y + this.d * (ui ? ui.up ?? .1 : .13) + sy, this.d); c.lookAt(L.x + sx, L.y + sy, 0); c.rotation.z += Math.sin(t * 1.1) * s * .035;
    if (ui && ui.sx) { c.setViewOffset(this.w, this.hh, ui.sx * this.w, (ui.sy || 0) * this.hh, this.w, this.hh); } else if (c.view) c.clearViewOffset();
  }
  project(x, y) { const v = new THREE.Vector3(x, y, 0).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.hh]; }
}
