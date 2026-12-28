// Le jeu en ligne hors de Claude (site, appli) : mêmes appels que la « room » de Claude, mais de téléphone à téléphone.
// Le service gratuit PeerJS présente les joueurs l'un à l'autre ; ensuite le combat passe en direct entre eux.
// Le salon : un des joueurs présents tient la liste. S'il part ou met le jeu de côté, un autre prend sa place tout seul.
const PRE = 'ardennes-stream-3d-', MAX = 40, now = () => performance.now(), attend = ms => new Promise(r => setTimeout(r, ms));
const charge = () => globalThis.peerjs || new Promise((ok, non) => { const s = document.createElement('script'); s.src = 'lib/peerjs.min.js'; s.onload = () => ok(globalThis.peerjs); s.onerror = () => { s.remove(); non(new Error('peerjs')); }; document.head.append(s); });
const opt = () => globalThis.SALLE_OPT || {}; // réglages de test
const objet = o => o && typeof o === 'object' && !Array.isArray(o);
let une = null;

export async function ouvrirSalle() {
  if (une && !une.morte) return une; const { Peer } = await charge();
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijkmnpqrstuvwxyz23456789'[b & 31]).join('');
  const P = new Peer(PRE + id, opt()); await new Promise((ok, non) => { const t = setTimeout(() => { P.destroy(); non(new Error('délai')); }, 11000); P.once('open', () => { clearTimeout(t); ok(); }); P.once('error', e => { clearTimeout(t); P.destroy(); non(e); }); });
  return une = new Salon(Peer, P, id);
}

class Salon {
  constructor(Peer, P, id) {
    Object.assign(this, { Peer, P, id, etat: {}, L: [], n: 1, hub: null, lien: null, ok: false, vu: 0, duels: new Map(), avance: new Map(), rates: new Map(), morte: false });
    P.on('connection', c => this.entrant(c)); P.on('disconnected', () => setTimeout(() => { if (!P.destroyed && P.disconnected) P.reconnect(); }, 1200));
    P.on('error', e => { if (e.type === 'peer-unavailable') { const q = String(e.message).split(' ').pop(); this.rates.get(q)?.(); } }); P.on('close', () => { this.morte = true; this.dit(false); this.fin?.(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.ferme(); else if (this.lien) this.envoie(this.lien, { e: this.etat }); }); addEventListener('pagehide', () => this.ferme());
    setInterval(() => this.pouls(), 2000); this.boucle();
  }
  // — ce que le jeu appelle —
  peers() { return this.L.map(p => ({ peer: p.peer, kind: 'viewer', sameTab: p.peer === this.id, presence: p.presence })); }
  onPeers(f, mort) { this.vue = f; if (mort) this.fin = mort; f(); }
  onConnection(f, mort) { this.suit = f; if (mort) this.fin = mort; if (this.ok) f(true); }
  connected() { return this.ok; }
  async presence(p) { Object.assign(this.etat, p); if (this.hub) this.note(this.id, this.etat); else if (this.lien) this.envoie(this.lien, { e: this.etat }); }
  async join(nom) { this.duels.get(nom)?.leave(); const d = new Face(this, nom); this.duels.set(nom, d); d.ouvre(); return d; }
  // — le salon —
  envoie(c, o) { try { if (c?.open) c.send(o); } catch { } }
  dit(ok) { if (ok === this.ok) return; this.ok = ok; this.suit?.(ok); }
  liste(L) { this.L = L; this.vue?.(); }
  async boucle() {
    while (!this.morte) {
      if (document.hidden || this.P.disconnected) { await attend(500); continue; }
      const nom = PRE + 'salon-' + this.n; if (await this.tient(nom) === 'pris' && await this.rejoint(nom) === 'plein') { this.n++; continue; } // la place est prise ? on rejoint celui qui l'a
      this.dit(false); await attend(150 + Math.random() * 500);
    }
  }
  // rejoint le salon ; ne rend la main que quand le lien est perdu
  rejoint(cible) {
    return new Promise(fin => {
      const c = this.P.connect(cible, { serialization: 'json', reliable: true }); let clos = false; this.vu = now();
      const stop = r => { if (clos) return; clos = true; clearInterval(t); this.rates.delete(cible); if (this.lien === c) this.lien = null; try { c?.close(); } catch { } fin(r); }; if (!c) { clos = true; return fin('perdu'); }
      const t = setInterval(() => { if (now() - this.vu > (c.open ? 7000 : 9000)) stop('perdu'); }, 500); this.rates.set(cible, () => stop('vide'));
      c.on('open', () => { this.lien = c; this.vu = now(); this.envoie(c, { e: this.etat }); }); c.on('close', () => stop('perdu')); c.on('error', () => stop('perdu'));
      c.on('data', m => { if (clos || !objet(m)) return; this.vu = now(); if (m.plein) return stop('plein'); if (Array.isArray(m.L)) { this.dit(true); this.liste(m.L.filter(p => objet(p) && typeof p.peer === 'string').slice(0, MAX + 1)); } });
    });
  }
  // tient le salon pour les autres
  tient(nom) {
    return new Promise(fin => {
      const H = new this.Peer(nom, opt()), G = new Map(); let clos = false; const stop = r => { if (clos) return; clos = true; clearTimeout(t); this.hub = null; H.destroy(); fin(r); }; const t = setTimeout(() => stop(), 9000);
      H.on('open', () => { clearTimeout(t); if (clos) return; this.hub = { G, stop }; this.note(this.id, this.etat); this.dit(true); }); H.on('error', e => { if (e.type !== 'peer-unavailable' && e.type !== 'webrtc') stop(e.type === 'unavailable-id' ? 'pris' : ''); }); H.on('disconnected', () => stop());
      H.on('connection', c => {
        const q = String(c.peer).startsWith(PRE) ? c.peer.slice(PRE.length) : ''; if (!/^[a-z0-9]{12}$/.test(q)) return c.close();
        c.on('data', m => { if (clos || !objet(m)) return; const g = G.get(q); if (!g && G.size > MAX) { this.envoie(c, { plein: 1 }); return setTimeout(() => c.close(), 500); } if (g && g.c !== c) g.c?.close(); G.set(q, { ...(g || {}), c, vu: now() }); if (objet(m.e) && JSON.stringify(m.e).length < 900) this.note(q, m.e); });
        c.on('close', () => { if (G.get(q)?.c === c) { G.delete(q); this.partage(); } });
      });
    });
  }
  note(q, e) { const G = this.hub?.G; if (!G) return; G.set(q, { ...(G.get(q) || {}), e: { ...e } }); this.partage(); }
  partage() { if (this.arrive) return; this.arrive = setTimeout(() => { this.arrive = 0; const G = this.hub?.G; if (!G) return; const L = [...G].filter(([, g]) => g.e).map(([peer, g]) => ({ peer, presence: g.e })); for (const g of G.values()) if (g.c) this.envoie(g.c, { L }); this.liste(L); }, 60); }
  pouls() { if (this.hub) { for (const [q, g] of this.hub.G) if (g.c && now() - g.vu > 9000) { this.hub.G.delete(q); g.c.close(); } this.partage(); } else if (this.lien) this.envoie(this.lien, {}); }
  ferme() { this.hub?.stop(); }
  // l'autre joueur ouvre le lien du duel, parfois avant que nous soyons prêts
  entrant(c) { const nom = String(c.label || ''); if (!/^d[a-z0-9]{12}-[a-z0-9]{12}$/.test(nom) || PRE + nom.slice(14) !== c.peer) return c.close(); const d = this.duels.get(nom); if (d) d.prend(c); else { this.avance.get(nom)?.close(); this.avance.set(nom, c); setTimeout(() => { if (this.avance.get(nom) === c) { this.avance.delete(nom); c.close(); } }, 15000); } }
}

// Le duel : un lien direct entre deux joueurs, chacun y pose son état. Un message en retard n'écrase jamais un plus récent.
class Face {
  constructor(S, nom) { const [a, b] = nom.slice(1).split('-'); Object.assign(this, { S, nom, moi: S.id, lui: a === S.id ? b : a, appelle: a !== S.id, etat: {}, son: null, n: 0, vus: {}, c: null, vu: 0, clos: false }); }
  ouvre() { this.t = setInterval(() => { if (this.c?.open) { this.S.envoie(this.c, {}); if (this.son && now() - this.vu > 8000) { this.son = null; this.vue?.(); } if (this.appelle && now() - this.vu > 10000) this.rappelle(); } else if (this.appelle && now() - this.essai > 9000) this.rappelle(); }, 1000); if (this.appelle) this.rappelle(); else { const c = this.S.avance.get(this.nom); if (c) { this.S.avance.delete(this.nom); this.prend(c); } } }
  rappelle() { if (this.clos) return; this.essai = now(); const c = this.S.P.connect(PRE + this.lui, { label: this.nom, serialization: 'json', reliable: false }); if (c) this.prend(c); }
  prend(c) {
    const vieux = this.c; this.c = c; this.vus = {}; this.vu = now(); if (vieux && vieux !== c) vieux.close(); const salut = () => { if (this.c === c) this.S.envoie(c, { h: 1, n: ++this.n, e: this.etat }); }; if (c.open) salut(); else c.on('open', () => { this.vu = now(); salut(); });
    c.on('data', m => { if (this.c !== c || this.clos || !objet(m)) return; this.vu = now(); if (m.fin) { this.son = null; return this.vue?.(); } if (!objet(m.e) || !Number.isInteger(m.n)) return; const s = this.son ||= {}; for (const k of Object.keys(m.e)) if (/^[a-z]{1,3}$/.test(k) && !(this.vus[k] >= m.n)) { this.vus[k] = m.n; s[k] = m.e[k]; } if (m.h === 1) this.S.envoie(c, { h: 2, n: ++this.n, e: this.etat }); this.vue?.(); });
    c.on('close', () => { if (this.c !== c || this.clos) return; this.c = null; this.son = null; this.vue?.(); if (this.appelle) setTimeout(() => { if (!this.c) this.rappelle(); }, 700); });
  }
  peers() { return [{ peer: this.moi, sameTab: true, kind: 'viewer', presence: this.etat }, ...(this.son ? [{ peer: this.lui, sameTab: false, kind: 'viewer', presence: this.son }] : [])]; }
  onPeers(f) { this.vue = f; f(); }
  async presence(p) { if (this.clos) return; Object.assign(this.etat, p); this.S.envoie(this.c, { n: ++this.n, e: p }); }
  async leave() { if (this.clos) return; this.S.envoie(this.c, { fin: 1 }); this.clos = true; clearInterval(this.t); if (this.S.duels.get(this.nom) === this) this.S.duels.delete(this.nom); const c = this.c; this.c = null; setTimeout(() => c?.close(), 300); }
}
