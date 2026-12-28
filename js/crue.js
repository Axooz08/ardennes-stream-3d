// Épreuve « La Crue » : l'eau recouvre l'île, puis tout descend. On grimpe de planche en planche ; l'eau rend trois fois le joueur, pas quatre.
const EAU = 1, HAUT = 13, NP = 8;
export function poseCrue(S) {
  const f = S.f[0], L = S.stage.plats; f.x = f.px = 0; f.stocks = 3; S.W = -4.5; S.mont = 0; S.bonus = 0; S.haut = 0; S.dern = { x: 0, y: .2, n: 0 }; S.plats = [];
  for (let i = 0; i < NP; i++) { const w = L[i % 3].w, p = { w, w0: w, x: 0, y: 0, vx: 0, vy: 0 }; p.at = () => [p.nx, p.ny]; S.plats.push(p); suivante(S, p); }
}
// La planche suivante, toujours à portée d'un double saut de la précédente
function suivante(S, p) {
  const d = S.dern, R = S.rand, n = ++d.n, k = Math.min(1, n / 45), M = 4.6; let x = n === 1 ? -2.4 : d.x + (R() < .5 ? -1 : 1) * (2 + R() * 2.2); if (Math.abs(x) > M) x = d.x - Math.sign(x) * (2 + R() * 2.2);
  const y = d.y + 2.3 + k * .5 + R() * .4; p.w = p.w0 * (1 - k * .3); p.bx = p.x = p.nx = x; p.y = p.ny = y; p.vx = p.vy = 0; p.use = 0; p.tr = 0;
  p.amp = n > 7 && R() < .2 + k * .25 ? .9 + R() * .9 : 0; p.ph = R() * 6; p.frag = !p.amp && n > 12 && R() < .15 + k * .3 ? 1 : 0; d.x = x; d.y = y;
  if (n > 3 && n % 4 === 0) S.targets.push({ id: S.nid++, type: 'cible', x: Math.max(-6, Math.min(6, x + (x > 0 ? -1 : 1) * (3 + R() * 1.6))), y: y + 1.2, r: .62 });
}
export function pasCrue(S) {
  const f = S.f[0], t = S.t; if (t < 270) S.W = -4.5 + (EAU + 4.5) * Math.max(0, t - 60) / 210; else S.W = EAU;
  if (S.W < EAU) S.haut = 0;
  // la descente accélère avec le temps, et se presse quand le joueur a de l'avance
  const v = S.W < EAU ? 0 : Math.min(.05, .013 + (t - 270) * .0000052) + Math.max(0, f.y - 6.5) * .05; S.mont += v; S.dern.y -= v;
  for (const p of S.plats) {
    if (f.ground === p && p.frag && !p.use) { p.use = 1; S.emit('craque', { x: p.x, y: p.y }); } if (p.use) p.use++;
    p.ny -= v + (p.use > 42 ? Math.min(.3, (p.use - 42) * .012) : 0); p.nx = p.bx + (p.amp ? Math.sin(t * .022 + p.ph) * p.amp : 0);
    if (p.ny < S.W - 1.5 && S.dern.y < HAUT) { if (f.ground === p) f.ground = null; suivante(S, p); }
  }
  // cibles : une frappe, un tir ou le corps suffit
  const near = (x1, x2, y, r) => { for (const c of S.targets) if (!c.dead) { const x = Math.max(Math.min(x1, x2), Math.min(Math.max(x1, x2), c.x)); if (Math.hypot(x - c.x, y - c.y) < r + c.r) { c.dead = 1; S.bonus += 5; S.emit('cible', { x: c.x, y: c.y, plus: 5 }); } } };
  for (const c of S.targets) c.y -= v; near(f.x, f.x, f.y + f.h / 2, .5);
  if (f.st === 'attack' && !f.charging && f.move.hits) for (const h of f.move.hits) if (f.mf >= h.s && f.mf <= h.e) { const x = f.x + f.face * h.x; near(x, h.x2 ? f.x + f.face * h.x2 : x, f.y + h.y * f.ch.h / 1.8, h.r); }
  for (const p of S.proj) near(p.x, p.x, p.y, p.r); S.targets = S.targets.filter(c => !c.dead && c.y > S.W);
  if (S.W >= EAU && f.ground && !f.ground.main) S.haut = Math.max(S.haut, S.mont + f.y);
  S.score = Math.floor(S.haut * .5 + S.bonus); if (Math.abs(f.x) > 9) { f.x = Math.sign(f.x) * 9; f.vx = 0; }
  if (f.y > S.W - .35 || S.W < .4 && f.ground?.main) return;
  // à l'eau : une bouée de moins, et l'eau le renvoie en l'air
  f.falls++; f.stocks--; S.emit('plouf', { f, x: f.x, y: S.W, n: f.stocks });
  if (f.stocks <= 0) { f.dead = f.out = true; f.move = null; f.rankT = t; S.fini = 1; return; }
  Object.assign(f, { y: S.W, vx: 0, vy: .44, kx: 0, ky: 0, ground: null, ledge: null, ledgeCd: 30, move: null, antiG: false, fast: false, charging: false, charge: 0, lag: 0, launched: 0, jumps: f.ch.jumps + f.saut, airdodge: 1, sideOk: 1, inv: Math.max(f.inv, 30), jumpHeld: 0 }); S.set(f, 'air');
}
