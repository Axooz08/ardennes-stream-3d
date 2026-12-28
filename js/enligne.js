// En ligne : qui est là, les défis, puis le duel. Tout passe par la « présence » : celle de Claude quand la page y est ouverte, sinon la nôtre (salle.js). Rien n'est gardé.
import { E } from './ecran.js';
import { Duel } from './duel.js';
const V = 7 /* à changer dès que le calcul des combats change */, $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
const net = s => typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._'-]/gu, '').trim().slice(0, 12) : '';
const TICK = 1000 / 60;
// phrases de fin de duel : seul leur numéro voyage, jamais de texte libre
const MOTS = ['Bien joué !', 'Encore une !', 'Quel combat !', 'À bientôt !'].map(t => t.replace(' !', '\u00a0!'));

export function enLigne(H) { // H : ce que le jeu prête (sauvegarde, écrans, combattants)
  let room = null, etat = 'non', ici = false, defi = null, cherche = false, refus = {}, D = null, dep = 0, jd = null; // jd : le jeu du défi accepté, le temps de l'accord
  const jeu = () => jd ?? (H.save.jeuL === 1 ? 1 : 0); // 0 : combat, 1 : ballon
  const pseudo = () => net(H.save.pseudo) || 'Joueur', perso = p => H.CHARS.find(c => c.id === p) || null, tenue = k => Number.isInteger(k) && k >= 0 && k < 5 ? k : 0;
  const moi = r => r.peers().find(p => p.sameTab)?.peer, dire = o => room?.presence({ as: o }).catch(() => { });
  const annonce = () => { if (!room || etat !== 'oui') return; const m = H.me0(); dire(ici || D ? { v: V, n: pseudo(), c: m.ch, k: m.skin, j: jeu(), e: D ? (performance.now() - dep > 4000 ? 'combat' : 'accord') : cherche ? 'cherche' : 'libre', d: D ? D.lui : defi, x: Object.keys(refus).filter(k => refus[k] > Date.now()).slice(-6) } : null); };
  const lire = () => { if (!room) return []; const m = moi(room); return room.peers().filter(p => p.kind === 'viewer' && p.peer !== m && p.presence?.as?.v === V && perso(p.presence.as.c)).map(p => { const a = p.presence.as; return { peer: p.peer, n: net(a.n) || 'Joueur', c: a.c, k: tenue(a.k), j: a.j === 1 ? 1 : 0, e: a.e, d: a.d, x: Array.isArray(a.x) ? a.x : [] }; }); };

  // présent, mais avec un jeu plus ancien ou plus récent : le combat se décalerait, donc pas de duel, et on le dit
  const autre = () => { const m = moi(room), p = room.peers().find(p => p.kind === 'viewer' && p.peer !== m && Number.isInteger(p.presence?.as?.v) && p.presence.as.v !== V); return p && `${net(p.presence.as.n) || 'Un joueur'} est là avec une version ${p.presence.as.v < V ? 'plus ancienne' : 'plus récente'} du jeu. Pour vous affronter, ouvrez tous les deux la même.`; };

  async function ouvrir() {
    if (etat === 'oui' || etat === 'attend') return; etat = 'attend'; const t = setTimeout(() => { if (etat === 'attend') { etat = 'non'; dessine(); } }, 12000);
    try { room = (window.claude ? await window.claude.use?.('room') : await (await import('./salle.js')).ouvrirSalle()) || null; } catch { room = null; }
    if (!room) { clearTimeout(t); etat = 'non'; return dessine(); }
    const mort = () => { clearTimeout(t); etat = 'non'; room = null; cherche = false; defi = jd = null; dessine(); };
    room.onConnection(ok => { if (ok) { clearTimeout(t); etat = 'oui'; annonce(); } else if (etat === 'oui') etat = 'coupe'; dessine(); }, mort); room.onPeers(voir);
  }
  // téléphone posé sur la table : un défi reçu sonne et vibre fort, une arrivée dans un salon vide tinte. Une fois par défi, sans harceler.
  let deja = '', seul = true, sonne = -1e9;
  function alerte(L, m) {
    const q = cherche ? null : L.find(p => p.d === m && p.e !== 'combat' && !(refus[p.peer] > Date.now())), t = performance.now();
    if (q && q.peer !== deja && t - sonne > 2500) { deja = q.peer; sonne = t; H.sonne('defi'); } else if (!q) { deja = ''; if (seul && L.length && t - sonne > 8000) { sonne = t; H.sonne('la'); } }
    seul = !L.length;
  }
  // les accords se font tout seuls : deux joueurs qui se désignent l'un l'autre partent en duel
  function voir() {
    if (!room || D || !ici) return; const m = moi(room), L = lire(); if (!m) return;
    const ok = L.find(p => p.d === m && p.peer === defi && p.e !== 'combat'); if (ok) return entrer(ok); alerte(L, m);
    if (defi) { const q = L.find(p => p.peer === defi); if (!q || q.e === 'combat' || q.x.includes(m)) { const n = q?.n; defi = jd = null; if (!cherche) H.toast(n ? `${n} n’est pas disponible` : 'Ce joueur est parti'); annonce(); } }
    if (cherche) { const S = [m, ...L.filter(p => p.e === 'cherche' && !p.x.includes(m) && !(refus[p.peer] > Date.now())).map(p => p.peer)].sort(), i = S.indexOf(m), autre = S[i ^ 1] || null; if (autre !== defi) { defi = autre; annonce(); return voir(); } }
    dessine();
  }

  async function entrer(q) {
    const m = moi(room), S = [m, q.peer].sort(); cherche = false; dep = performance.now(); const d = D = { lui: q.peer, n: q.n, hote: S[0] === m, moi: S[0] === m ? 0 : 1, m: 1, joue: 0, ballon: jeu() && q.j, salon: null, vu: performance.now(), f: H.me0(), r: H.aides() }; annonce(); setTimeout(annonce, 4100); dessine();
    try { d.salon = await room.join('d' + S.map(s => s.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 22)).join('-')); } catch { if (D === d) sortir('Connexion impossible, réessaie'); return; }
    if (D !== d) return d.salon.leave().catch(() => { }); d.salon.presence({ v: V, c: d.f.ch, k: d.f.skin, r: d.r, m: 1, g: null, pr: 0, p: null, q: null }).catch(() => { });
    d.salon.onPeers(() => suivre(d), () => { if (D === d) H.enCombat() ? perdu(d, 'La connexion a coupé') : sortir('La connexion a coupé'); }); d.garde = setInterval(() => suivre(d), 500);
  }
  const lautre = d => d.salon?.peers().find(p => p.peer === d.lui)?.presence;
  function suivre(d) {
    if (D !== d) return; const p = lautre(d), t = performance.now(); if (p && p.v) { d.vu = t; d.absent = false; } else if (t - d.vu > 6000) d.absent = true;
    if (!d.joue && t - d.vu > 12000) return sortir(`${d.n} n’est pas arrivé`); if (!p || !p.v) return resultat(d);
    if (p.m === d.m && d.joue < d.m) {
      if (d.hote && d.g?.m !== d.m) { d.g = { m: d.m, s: 1 + Math.floor(Math.random() * 2e9), st: H.STAGES[Math.floor(Math.random() * H.STAGES.length)].id, b: d.ballon ? 1 : 0 }; d.salon.presence({ g: d.g }).catch(() => { }); }
      const g = d.hote ? d.g : p.g; if (g && g.m === d.m && Number.isInteger(g.s) && g.s > 0 && H.STAGES.some(s => s.id === g.st) && perso(p.c)) lancer(d, g, p);
    }
    if (d.duel && p.p?.m === d.joue) d.duel.recoit(p.p); if (p.q?.m === d.joue && d.duel && !d.duel.fini && H.enCombat()) p.q.f ? finir(d, 1 - d.moi, 'Tu étais absent trop longtemps') : finir(d, d.moi, `${d.n} a quitté le combat`);
    if (p.pr === d.joue) d.pret = true; if (Array.isArray(p.t) && Number.isInteger(p.t[1]) && p.t[1] > (d.lu || 0) && MOTS[p.t[0]]) { d.lu = p.t[1]; if (H.screen() === 'results') H.toast(`${d.n} : ${MOTS[p.t[0]]}`); } resultat(d);
  }
  function lancer(d, g, p) {
    const A = { ch: d.f.ch, skin: d.f.skin, r: d.r }, B = { ch: p.c, skin: tenue(p.k), r: Array.isArray(p.r) ? p.r : [0, 0] }, F = d.moi ? [B, A] : [A, B]; if (F[0].ch === F[1].ch && F[0].skin === F[1].skin) F[1].skin = (F[1].skin + 1) % 2;
    d.joue = d.m; d.pret = false; d.attente = 0; d.note = ''; d.parti = 0; d.n0 = 0; H.begin({ net: d, stage: g.st, graine: g.s, ballon: g.b === 1 ? 3 : 0, stocks: 3, time: g.b === 1 ? 180 : 300, items: true, evts: true, fighters: F.map((f, i) => ({ ch: f.ch, skin: f.skin, team: i, ctrl: i === d.moi ? 'j1' : 'net', label: i === d.moi ? 'J1' : d.n })) });
    const S = H.M().sim; S.f.forEach((f, i) => { f.aide = !!F[i].r[0]; f.vise = !!F[i].r[1]; }); d.duel = new Duel(S, d.moi); d.salon.presence({ p: null, q: null }).catch(() => { });
  }
  // fin décidée hors du combat : abandon, absence ou coupure
  function finir(d, gagnant, note) { const M = H.M(); if (!M || !d.duel || d.duel.fini) return; d.duel.fini = d.duel.clos = true; d.note = note; attend(''); const S = M.sim; S.ev.length = 0; S.over = null; S.win(S.f[gagnant]); for (const e of S.ev.splice(0)) H.event(e); }
  function perdu(d, t) { d.absent = true; if (d.duel && !d.duel.fini) sortir(t); }
  let mot = ''; const attend = t => { if (t === mot) return; mot = t; $('#wait').textContent = t || 'Les combattants arrivent…'; $('#wait').hidden = !t; };

  // une image de combat ; renvoie faux tant qu'il faut attendre
  function depart() {
    const d = D; if (!d || !d.duel) return true; if (d.parti) return true; if (!d.n0) { d.n0 = performance.now(); d.salon.presence({ pr: d.joue }).catch(() => { }); }
    if (d.pret) { d.parti = 1; attend(''); return true; } const t = performance.now() - d.n0; if (t > 400) attend(`En attente de ${d.n}…`); if (t > 25000 || d.absent) sortir(`${d.n} n’est plus là`); return false;
  }
  function pas(lis) {
    const d = D, u = d.duel, t = performance.now();
    if (u.bloque) { u.corriger(); d.attente ||= t; const a = t - d.attente; if (a > 350) attend(room?.connected() === false ? 'Connexion coupée, on réessaie…' : `En attente de ${d.n}…`); envoyer(d);
      if (a > 20000 || d.absent && a > 1500) { if (!d.salon || room?.connected() === false) { sortir('La connexion a coupé'); return []; } d.salon.presence({ q: { m: d.joue, f: 1 } }).catch(() => { }); finir(d, d.moi, `${d.n} a perdu la connexion`); } return u.sortie.splice(0); }
    if (d.attente) { d.attente = 0; attend(''); } u.avance(lis()); if (u.bris && !u.fini) { sortir('Les deux appareils ne sont plus d’accord. Relance un combat.'); return []; } if (u.F % 2 === 0) envoyer(d); return u.sortie.splice(0);
  }
  const envoyer = d => { const t = performance.now(); if (t - (d.env || 0) < TICK * 1.5) return; d.env = t; d.salon.presence({ p: { m: d.joue, ...d.duel.paquet() } }).catch(() => { }); };
  function resultat(d) { if (H.screen() !== 'results' || H.mode() !== 'ligne') return; const p = lautre(d), b = $('#resGo'), ici2 = !d.absent && !!p?.v && !p.q?.fin; if ($('#mots').hidden === ici2) $('#mots').hidden = !ici2; if (d.absent || !p?.v || p.q?.fin) { b.disabled = true; b.textContent = 'Adversaire parti'; } else { b.disabled = d.m > d.joue; b.textContent = d.m > d.joue ? `On attend ${d.n}…` : p.m > d.joue ? 'Accepter la revanche' : 'Revanche'; } }
  $('#mots').append(...MOTS.map((t, i) => { const b = el('button', '', t); b.onclick = () => { const d = D, n = performance.now(); if (!d?.salon || n - (d.dit || -9e3) < 1500) return; d.dit = n; d.nt = (d.nt || 0) + 1; d.salon.presence({ t: [i, d.nt] }).catch(() => { }); b.classList.add('dit'); setTimeout(() => b.classList.remove('dit'), 1500); }; return b; }));
  const revanche = () => { const d = D; if (!d) return; d.m = d.joue + 1; d.f = H.me0(); d.r = H.aides(); d.salon.presence({ m: d.m, c: d.f.ch, k: d.f.skin, r: d.r }).catch(() => { }); suivre(d); };
  function lacher() { const d = D; D = null; $('#mots').hidden = true; attend(''); $('#resGo').disabled = false; if (!d) return; clearInterval(d.garde); defi = jd = null; cherche = false; annonce(); if (!d.salon) return; d.salon.presence({ q: { m: d.joue, fin: 1 } }).catch(() => { }); setTimeout(() => { if (D?.lui !== d.lui) d.salon.leave().catch(() => { }); }, 900); }
  function sortir(t) { lacher(); if (H.screen() !== 'ligne') H.ecran(); if (t) H.toast(t); dessine(); }

  // — Écran —
  function ouvrirEcran() { ici = true; lacher(); $('#liN').value = net(H.save.pseudo); ouvrir(); annonce(); dessine(); partage(); }
  function quitter() { const avant = ici || D; ici = false; cherche = false; defi = jd = null; lacher(); if (avant) annonce(); }
  let peint = '';
  function dessine() {
    if (H.screen() !== 'ligne') return; $$('#liJ button').forEach((b, i) => { b.setAttribute('aria-pressed', i === jeu()); b.disabled = !!D; }); const pret = etat === 'oui' && !!room, L = pret ? lire() : [], m = pret && moi(room), b = $('#liGo'), T = $('#liL'); $('#liOui').hidden = etat === 'non'; $('#liNon').hidden = etat !== 'non';
    b.disabled = !pret || !!D; b.textContent = D ? 'Le duel arrive…' : cherche ? 'Arrêter la recherche' : 'Trouver un adversaire';
    $('#liE').textContent = etat === 'attend' ? 'Connexion…' : etat === 'coupe' ? 'Connexion coupée, on réessaie…' : D ? `Contre ${D.n}` : cherche ? 'Recherche en cours. Reste sur cette page.' : defi ? 'Défi envoyé, on attend la réponse.' : L.length ? (L.length > 1 ? `${L.length} joueurs sont là` : 'Un joueur est là') : pret && autre() || 'Personne d’autre pour l’instant. Invite un ami\u00a0!';
    // rien de neuf : on garde les mêmes boutons, sinon un toucher en cours tombe dans le vide
    const vu = JSON.stringify([m, defi, !!D, L.map(p => [p.peer, p.n, p.c, p.k, p.j, p.e === 'combat', p.d === m, refus[p.peer] > Date.now(), H.faces[p.c + p.k]?.length])]); if (vu === peint && T.children.length === Math.min(30, L.length)) return; peint = vu;
    T.replaceChildren(...L.sort((a, b) => (b.d === m) - (a.d === m) || a.n.localeCompare(b.n)).slice(0, 30).map(p => {
      const li = el('li', p.d === m && p.e !== 'combat' ? 'defi' : ''), i = el('img'), c = perso(p.c), n = el('span'), moiD = p.d === m && p.e !== 'combat' && !(refus[p.peer] > Date.now()); i.alt = ''; i.src = H.faces[p.c + p.k] || H.faces[p.c + 0]; n.append(el('b', '', p.n), el('small', '', moiD ? p.j ? 'te défie au Ballon !' : 'te défie en Combat !' : p.e === 'combat' ? 'En plein duel' : `${c.name}${p.j ? ', Ballon' : ''}`)); li.append(i, n);
      const bt = (t, k, f) => { const q = el('button', k, t); q.onclick = f; li.append(q); }; if (moiD) { bt('Refuser', '', () => { refus[p.peer] = Date.now() + 20000; annonce(); dessine(); }); bt('Accepter', 'oui', () => { defi = p.peer; jd = p.j; cherche = false; annonce(); voir(); }); } else if (p.e !== 'combat' && !D) bt(defi === p.peer ? 'Annuler' : 'Défier', '', () => { defi = defi === p.peer ? null : p.peer; jd = null; cherche = false; annonce(); voir(); }); return li;
    }));
  }
  $$('#liJ button').forEach((b, i) => b.onclick = () => { if (D || jeu() === i) return; H.save.jeuL = i; jd = null; if (defi && !cherche) defi = null; H.store(); annonce(); voir(); dessine(); }); // changer de jeu retire le défi envoyé
  $('#liGo').onclick = () => { cherche = !cherche; defi = jd = null; annonce(); voir(); dessine(); }; $('#liRe').onclick = () => { etat = 'non'; ouvrir(); dessine(); };
  $('#liN').addEventListener('input', () => { H.save.pseudo = net($('#liN').value); H.store(); annonce(); }); $('#liN').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
  let part = null; async function partage() { if (part) return; part = 1; if (!window.claude) return invite(); try { const u = await window.claude?.use?.('ui'); if (!u) return; const b = $('#liInv'); const s = await u.share({ at: b, change(q) { part = q || 1; b.hidden = !q; b.disabled = !!q?.disabled; } }); b.onclick = () => s.set({ open: !part.open }); } catch { } }
  // appli Android : le site public peut être d'une autre version, donc on n'envoie pas son adresse ; il faut la même appli des deux côtés
  // hors de Claude : on envoie simplement l'adresse du jeu, qui ouvre directement cet écran
  function invite() {
    const b = $('#liInv'), appli = /\.local$/.test(location.hostname), url = (/^https?:$/.test(location.protocol) && !appli ? location.origin + location.pathname : 'https://axooz08.github.io/ardennes-stream-3d/') + '#ligne'; b.hidden = false; $('#liNonT').textContent = 'Vérifie que ton téléphone a bien internet, puis réessaie.';
    b.onclick = async () => { if (appli) return H.toast('Donne-lui la même appli que toi, puis ouvrez tous les deux « En ligne »'); try { if (navigator.share) return await navigator.share({ title: 'Ardennes Stream', text: 'Viens m’affronter dans Ardennes Stream !', url }); } catch (e) { if (e?.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); H.toast('Lien copié, envoie-le à ton ami'); } catch { H.toast(url); } };
  }
  return { redessine: () => dessine(), ouvrirEcran, quitter, dessine, depart, pas, revanche, resultat: () => D && resultat(D), get duel() { return D?.duel; }, get d() { return D; }, get attend() { return mot; } };
}
