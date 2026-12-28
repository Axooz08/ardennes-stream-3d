// Duel en ligne : chaque appareil calcule tout le combat et n'envoie que ses touches.
// La touche adverse manque encore ? On suppose qu'elle n'a pas changé, et on rejoue les dernières images quand elle arrive.
const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', B = ['a', 's', 'j', 'd', 'g', 'u', 't', 'sm'];
export const RIEN = { x: 0, y: 0, a: 0, s: 0, j: 0, d: 0, g: 0, u: 0, t: 0 }, DELAI = 3, AVANCE = 30, GARDE = 64, POULS = 60;
const axe = v => Math.max(0, Math.min(62, Math.round((v || 0) * 31) + 31)), sg = v => Math.sign(v || 0) + 1;
export const coder = o => { let n = 0; B.forEach((k, i) => { if (o[k]) n |= 1 << i; }); n += 256 * (o.ax === undefined ? 0 : 1 + sg(o.ax) * 3 + sg(o.ay)); return A[axe(o.x)] + A[axe(o.y)] + A[n >> 6] + A[n & 63]; };
export function decoder(s) {
  const [x, y, h, l] = [...s].map(c => A.indexOf(c)), n = h * 64 + l, o = { x: (x - 31) / 31, y: (y - 31) / 31 }, q = n >> 8; B.forEach((k, i) => { o[k] = n >> i & 1; });
  if (q) { o.ax = Math.floor((q - 1) / 3) - 1; o.ay = (q - 1) % 3 - 1; } return o;
}
const VIDE = coder(RIEN);

// Photo de la simulation : une copie de chaque objet, remise ensuite dans les mêmes objets (l'affichage garde ses repères)
const FIXE = new Set(['ch', 'stage', 'move', 'P', 'main', 'ev']);
function photo(S) {
  const vu = new Set(), L = [], va = o => {
    if (!o || typeof o !== 'object' || vu.has(o)) return; vu.add(o);
    if (Array.isArray(o)) { L.push(o, o.slice()); for (const v of o) va(v); return; }
    L.push(o, { ...o }); for (const k in o) if (!FIXE.has(k)) va(o[k]);
  }; va(S); return L;
}
function remettre(L) {
  for (let i = 0; i < L.length; i += 2) { const o = L[i], c = L[i + 1]; if (Array.isArray(o)) { o.length = 0; for (const v of c) o.push(v); continue; } for (const k in o) if (!(k in c)) delete o[k]; Object.assign(o, c); }
}
export const empreinte = S => S.f.map(f => [f.x, f.y, f.kx, f.ky, f.dmg, f.stocks].map(v => Math.round(v * 1e4)).join()).join('/') + '/' + S.gr + (S.ballon ? '/' + [S.ballon.x, S.ballon.y, S.ballon.vx].map(v => Math.round(v * 1e4)).join() + ',' + S.ballon.pts.join() : '');
const cle = e => e.t + '|' + (e.f?.i ?? '') + '|' + (e.v?.i ?? '') + '|' + (e.p?.id ?? '') + '|' + (e.id ?? e.k ?? e.kind ?? '');
const SUR = new Set(['ko', 'end', 'subite', 'swap', 'bonus', 'item', 'but']); // annoncés seulement une fois certains

export class Duel {
  constructor(sim, moi) {
    this.S = sim; this.moi = moi; this.F = 0; this.L = []; this.R = []; this.sup = []; this.photos = []; this.vus = []; this.att = []; this.sortie = []; this.h = {}; this.hr = {};
    for (let i = 0; i < DELAI; i++) this.L[i] = this.R[i] = VIDE;
    this.conf = DELAI - 1; this.ack = DELAI - 1; this.sale = Infinity; this.lui = 0; this.sonAv = 0; this.av = 0; this.rejoue = 0; this.bris = false; this.fini = false;
  }
  get bloque() { return !this.fini && this.F - this.conf > AVANCE; }
  pas(n, neuf) {
    const S = this.S, l = this.L[n] || VIDE, r = n <= this.conf ? this.R[n] : this.R[this.conf]; this.sup[n] = r; this.photos[n % GARDE] = photo(S);
    const I = []; I[this.moi] = decoder(l); I[1 - this.moi] = decoder(r); S.ev.length = 0; S.step(I); const ev = S.ev.splice(0), vu = neuf ? this.vus[n] = {} : { ...this.vus[n] }, att = [];
    for (const e of ev) { const k = cle(e); if (SUR.has(e.t)) { att.push(e); continue; } if (neuf) { vu[k] = (vu[k] || 0) + 1; this.sortie.push(e); } else if (vu[k] > 0) vu[k]--; else { this.vus[n][k] = (this.vus[n][k] || 0) + 1; this.sortie.push(e); } }
    this.att[n] = att; if (n % POULS === 0) this.h[n] = empreinte(S);
  }
  corriger() {
    if (this.clos) return;
    if (this.sale < this.F) { const n0 = this.sale; this.rejoue = Math.max(this.rejoue, this.F - n0); remettre(this.photos[n0 % GARDE]); for (let n = n0; n < this.F; n++) this.pas(n, false); } this.sale = Infinity;
    // les annonces deviennent sûres quand toutes les touches sont connues
    const sur = Math.min(this.conf, this.F - 1); for (let n = this.annonce ?? 0; n <= sur; n++) { for (const e of this.att[n] || []) { this.sortie.push(e); if (e.t === 'end') this.fini = true; } delete this.att[n]; delete this.vus[n - GARDE]; delete this.sup[n - GARDE]; } this.annonce = Math.max(this.annonce ?? 0, sur + 1);
    for (const n in this.hr) if (+n <= sur && this.h[n] !== undefined) { if (this.h[n] !== this.hr[n]) this.bris = true; delete this.hr[n]; }
  }
  // une image de plus ; renvoie faux s'il faut attendre l'adversaire
  avance(o) { this.corriger(); if (this.bloque) return false; this.L[this.F + DELAI] = coder(o); this.pas(this.F, true); this.F++; this.av += (this.F - this.lui - this.av) * .1; this.corriger(); return true; }
  // le paquet est complet à chaque envoi : en perdre un ne coûte rien
  paquet() { const d = this.ack + 1, sur = (this.annonce ?? 0) - 1, n = sur - sur % POULS; return { f: this.F, a: this.conf, v: Math.round(this.av * 10) / 10, d, i: this.L.slice(d, d + 240).join(''), h: sur >= 0 && this.h[n] ? [n, this.h[n]] : null }; }
  recoit(p) {
    if (this.clos || !p || !Number.isInteger(p.d) || !Number.isInteger(p.a) || !Number.isInteger(p.f) || typeof p.i !== 'string' || p.i.length % 4 || /[^\w-]/.test(p.i)) return;
    this.ack = Math.max(this.ack, Math.min(p.a, this.L.length - 1)); if (p.f > this.lui) this.lui = p.f; this.sonAv = +p.v || 0;
    for (let k = 0, n = p.d; k < p.i.length; k += 4, n++) if (n === this.conf + 1) { this.R[n] = p.i.slice(k, k + 4); this.conf = n; if (n < this.F && this.sup[n] !== this.R[n]) this.sale = Math.min(this.sale, n); }
    if (Array.isArray(p.h) && typeof p.h[1] === 'string' && p.h[0] > (this.hv ?? -1)) { this.hv = p.h[0]; this.hr[p.h[0]] = p.h[1]; }
  }
  // celui qui est en avance ralentit à peine, pour que les deux attendent autant
  get rythme() { return Math.max(.93, Math.min(1.05, 1 - (this.av - this.sonAv) / 2 * .015)); }
}
