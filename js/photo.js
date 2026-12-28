// Mode Photo : le temps s'arrête, on tourne et on zoome aux doigts, puis on garde l'image. Ouvert depuis la pause ou les résultats.
import { E, pt } from './ecran.js';
const $ = s => document.querySelector(s), borne = (v, a, b) => v < a ? a : v > b ? b : v;
export class Photo {
  constructor(g) { // g : view, sim(), lieu(), toast, son
    this.g = g; this.on = false; this.dl = null; this.P = new Map(); const z = $('#photo');
    z.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; e.preventDefault(); try { z.setPointerCapture(e.pointerId); } catch { } this.P.set(e.pointerId, { ...pt(e), b: e.button }); });
    z.addEventListener('pointermove', e => this.bouge(e)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, e => this.P.delete(e.pointerId));
    z.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * .0012)); }, { passive: false });
    $('#phQui').onclick = () => this.cadre(); $('#phOui').onclick = () => this.prend(); $('#clOk').onclick = () => this.garde();
  }
  ouvre() {
    const v = this.g.view; this.on = true; this.qui = -1; this.P.clear(); v.photo = { x: v.look.x, y: v.look.y, d: Math.min(24, v.d), yaw: 0, pit: .12 }; this.dep = { ...v.photo }; document.body.classList.add('photo'); $('#photo').hidden = false; $('#phT').hidden = false; $('#cliche').hidden = true;
    if (window.claude?.use && !this.dl) window.claude.use('downloads').then(d => this.dl = d).catch(() => { });
  }
  ferme() { this.on = false; this.g.view.photo = null; document.body.classList.remove('photo'); $('#photo').hidden = $('#cliche').hidden = true; if (this.url) { $('#clImg').removeAttribute('src'); this.url = this.blob = null; } }
  regle() { const q = this.g.view.photo; q.x = borne(q.x, -13, 13); q.y = borne(q.y, -3, 11); q.d = borne(q.d, 3.2, 26); const l = borne((q.d - 7) / 15, 0, 1), m = .85 - l * .5; q.yaw = borne(q.yaw, -m, m); q.pit = borne(q.pit, -.1, .7 - l * .4); /* de loin, on verrait le bout du décor */ $('#phT').hidden = true; }
  zoom(k) { this.g.view.photo.d *= k; this.regle(); }
  bouge(e) {
    const a = this.P.get(e.pointerId); if (!a || !this.on) return; const b = pt(e), v = this.g.view, q = v.photo, dx = b.x - a.x, dy = b.y - a.y, k = 2 * q.d * Math.tan(v.cam.fov * Math.PI / 360) / E.H, L = [...this.P.values()];
    if (L.length === 1 && a.b !== 2 && !e.shiftKey) { q.yaw -= dx * .0055; q.pit += dy * .004; }
    else { const o = L.find(p => p !== a), n = L.length > 1 ? 2 : 1; if (o) q.d *= Math.max(20, Math.hypot(a.x - o.x, a.y - o.y)) / Math.max(20, Math.hypot(b.x - o.x, b.y - o.y)); q.x -= dx * k / n; q.y += dy * k / n; }
    a.x = b.x; a.y = b.y; this.regle();
  }
  // un appui : combattant suivant, puis retour au plan d'ensemble
  cadre() {
    const v = this.g.view, L = v.models.filter(m => m.root.visible), q = v.photo; if (++this.qui >= L.length) { this.qui = -1; Object.assign(q, this.dep); return; }
    const m = L[this.qui], h = m.f.h || 1.8, p = E.H > E.W; Object.assign(q, { x: m.root.position.x, y: m.root.position.y + h * .55, d: Math.max(p ? 6 : 5, h * (p ? 3.4 : 2.7)), yaw: (m.f.face || 1) * .28, pit: .06 }); this.regle();
  }
  prend() {
    const c = this.g.view.cliche(this.g.sim()), x = c.getContext('2d'), u = Math.min(c.width, c.height) / 100, y = c.height - 4 * u; this.g.son();
    x.lineJoin = 'round'; x.strokeStyle = '#2a1230'; x.textBaseline = 'alphabetic'; const mot = (t, f, py, l, cl) => { x.font = f; x.lineWidth = l; x.strokeText(t, 4 * u, py); x.fillStyle = cl; x.fillText(t, 4 * u, py); };
    mot('Ardennes Stream', `400 ${5.4 * u}px Dela,sans-serif`, y - 4.6 * u, 1.7 * u, '#ffe9b8'); mot(this.g.lieu(), `600 ${3.2 * u}px Lexend,sans-serif`, y, 1.1 * u, '#fff');
    this.url = c.toDataURL('image/jpeg', .92); const s = atob(this.url.split(',')[1]), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); this.blob = new Blob([o], { type: 'image/jpeg' });
    $('#clImg').src = this.url; $('#clT').textContent = 'Tu peux aussi appuyer longtemps sur l’image.'; $('#clOk').hidden = false; $('#cliche').hidden = false;
  }
  async garde() {
    const nom = `ardennes-stream-${Date.now() % 1e6}.jpg`, b = this.blob, dit = t => { $('#clT').textContent = t; }, main = 'Appuie longtemps sur l’image pour la garder.'; if (!b) return;
    if (window.Appli?.photo) return dit(window.Appli.photo(this.url.split(',')[1]) ? 'Photo rangée dans tes images.' : 'La photo n’a pas pu être enregistrée.');
    if (window.claude) { if (!this.dl) return dit(main); try { await this.dl.save({ filename: nom, data: b }); dit('Photo enregistrée.'); } catch (e) { if (e?.code === 'declined') return; if (e?.code === 'rate_limited') return dit('Attends quelques secondes, puis réessaie.'); $('#clOk').hidden = true; dit(main); } return; }
    const F = new File([b], nom, { type: 'image/jpeg' }); if (navigator.canShare?.({ files: [F] })) try { return await navigator.share({ files: [F] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  }
}
