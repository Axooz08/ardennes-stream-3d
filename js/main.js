// Chef d'orchestre : écrans, modes de jeu, affichage tête haute et boucle principale.
import { E, mesure, pt, rect } from './ecran.js';
import { CHARS, STAGES, MODS, charById } from './data.js';
import { retour } from './aides.js';
import { Sim } from './sim.js';
import { AI } from './ai.js';
import { View, TEAM } from './view.js';
import { loadPerso } from './models.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Manette } from './manette.js';
import { enLigne } from './enligne.js';
import { STEPS, CHAP, EPI, EPI2, MAPW, MAPH, mapSVG, starsOf, starTxt, setup, mini, daily } from './aventure.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], rnd = a => a[Math.floor(Math.random() * a.length)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const save = { opt: { music: .7, sfx: .9, shake: calm ? .2 : .8, flash: !calm, haptic: 1, quality: 'auto', fps: 60, size: 1, alpha: .93, ecran: 'paysage', left: false, fixed: false, pos: {}, padA: 'a', replay: true, talk: true, retour: true, vise: true, evts: true }, clear: {}, best: {}, won: {}, st: {}, done: {}, xp: 0, tier: 0, last: 'charly', rules: { stocks: 3, time: 5, items: true, mod: 'normal', teams: false }, lvl: 0, al: 3 };
// une valeur du mauvais type (sauvegarde abîmée) est ignorée, sinon elle empêcherait le jeu de démarrer à chaque fois
const propre = (d, s) => Object.fromEntries(Object.entries(s && typeof s === 'object' ? s : {}).filter(([k, v]) => v !== null && (typeof v === typeof d[k] || k === 'haptic' || !(k in d) && (!/^(adv|rec|viv|fail|run|mis|tips|dj|perf)$/.test(k) || typeof v === 'object'))));
try { const s = propre(save, JSON.parse(localStorage.getItem('fracas1') || '{}')); s.opt = propre(save.opt, s.opt); s.rules = propre(save.rules, s.rules); Object.assign(save.opt, s.opt); Object.assign(save.rules, s.rules); Object.assign(save, { ...s, opt: save.opt, rules: save.rules }); } catch { }
const store = () => { try { localStorage.setItem('fracas1', JSON.stringify(save)); } catch { } };
const opt = save.opt; opt.haptic = +opt.haptic; opt.pos = Object.fromEntries(Object.entries(opt.pos || {}).filter(([, p]) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))); const st = save.st, C = f => f.col || TEAM[f.i], buzz = p => { if (opt.haptic && !doigt()) man?.rumble([].concat(p).reduce((a, b) => a + b, 0), opt.haptic); if (opt.haptic && (!man?.on || doigt())) try { navigator.vibrate?.([].concat(p).map(v => v * [0, .6, 1.4][opt.haptic])); } catch { } }; let view, snd, inp, man, faces = {};
save.adv ||= {}; save.rec ||= {}; save.viv ||= {}; save.fail ||= {}; if (!CHARS.some(c => c.id === save.last)) save.last = 'charly'; if (!MODS[save.rules.mod]) save.rules.mod = 'normal'; const NOIN = { x: 0, y: 0, a: 0, s: 0, j: 0, d: 0, g: 0, u: 0 }, nStars = () => Object.values(save.adv).reduce((a, b) => a + [1, 2, 4].filter(k => b & k).length, 0);

// ————— Navigation —————
let screen = 'load', mode = 'versus', sel = { slots: [], cur: 0 }, stageId = 'ducale', M = null, ladder = null, tour = null, ui = null, modalFrom = null;
const show = id => { $$('#app>section').forEach(s => { if (!s.classList.contains('modal')) s.hidden = s.id !== id; }); $$('.modal').forEach(m => m.hidden = true); screen = id; snd?.duck(false); $('#set').hidden = id !== 'home'; $('#fs').hidden = id !== 'home' || !document.documentElement.requestFullscreen; if (inp) { inp.active = id === 'game'; inp.reset(); } };
const pose = (id, skin, st, x, o = {}) => ({ id, skin, st, x, px: x, y: 0, py: 0, vx: 0, vy: 0, kx: 0, ky: 0, sf: 0, face: x > 0 ? -1 : 1, lag: 0, inv: 0, meter: 0, jumps: 1, shield: 50, ch: charById(id), h: charById(id).h, r: charById(id).r, ground: 1, ...o });
const port = () => E.H > E.W;

function home() {
  LI.quitter(); tour?.job?.(1e9); /* sinon la victoire du tour serait perdue */ M = null; ladder = tour = null; wake(false); show('home'); setStage('ducale'); const P = port(), L = [['gonzague', 7.3, -1.8], ['sofiane', 5.5, -1], ['charly', 2.9, 1.3, 1], ['rimbaud', 2.3, -1.4, 1], ['twig', 4.3, 1.6], ['boris', 7, .3], ['panda', 5.8, 1.5], ['assountina', 3.9, -1.6]].slice(0, tactile ? 5 : 8); // moins à télécharger et à dessiner sur téléphone
  view.setFighters(L.map(l => pose(l[0], 0, 'idle', l[1], { face: l[3] || -1 }))); view.models.forEach((m, i) => m.zoff = L[i][2]);
  const run = (k, t, x) => $(`#home [data-go=${k}]`).textContent = save.run[k] ? `${t} ${x(save.run[k])}` : t; run('arcade', 'Ascension', o => `${o.i + 1}/7`); $('#home [data-go=eclair]').innerHTML = `Éclair<small>${save.run.eclair ? `Série de ${save.run.eclair.n}` : st.ecl ? `Record ${st.ecl}` : '1 minute'}</small>`; $('#home [data-go=epr]').innerHTML = save.day === daily(CHARS, STAGES, Object.keys(MODS)).day ? 'Épreuves' : 'Épreuves<small>Défi du jour</small>'; run('tour', 'Tournoi', o => ['¼', '½', 'finale'][o.n] || ''); $('#home [data-go=lesson]').classList.toggle('new', !save.taught && !st.m); const v = level(); $('#lvl').innerHTML = `<b>${v.n}</b><span>${v.t}</span><i><u style="width:${v.p * 100}%"></u></i>`; const n = SUCC.filter(q => save.done[q[0]]).length; $('#nSucc').textContent = `${n}/${SUCC.length}`; const mi = missions(); $('#nMis').textContent = `${mi.filter(q => save.mis.ok[q[0]]).length}/3`;
  ui = () => P ? { x: 4.4, y: 1.5, d: 15.5, up: .1 } : { x: 0, y: 1.8, d: 12.4, up: .08 }; snd.music('menu');
}
// — Progression —
const RANG = ['Promeneur', 'Sabotier', 'Bûcheron', 'Batelier', 'Forgeron', 'Garde-chasse', 'Chevalier', 'Légende des Ardennes'];
function level(x = save.xp) { let n = 1, k = 100; while (x >= k) { x -= k; n++; k = 80 + n * 30; } return { n, p: x / k, t: RANG[Math.min(RANG.length - 1, (n - 1) / 3 | 0)] }; }
const SUCC = [['taught', 'Premiers pas', 'Termine les leçons', 1, () => save.taught ? 1 : 0], ['w1', 'Première victoire', 'Gagne un combat', 1, () => st.w], ['w25', 'Habitué des sentiers', 'Gagne 25 combats', 25, () => st.w], ['ko', 'Grand ménage', 'Éjecte 60 adversaires', 60, () => st.ko], ['ult', 'Tonnerre', 'Lance 20 attaques ultimes', 20, () => st.ult], ['per', 'Réflexes', 'Réussis 25 gardes parfaites', 25, () => st.perfect], ['tech', 'Bien retombé', 'Réussis 15 réceptions maîtrisées', 15, () => st.tech], ['thr', 'Bras solides', 'Projette 40 adversaires', 40, () => st.throw], ['cmb', 'Enchaînement', 'Touche 8 fois de suite', 8, () => st.combo], ['clean', 'Intouchable', 'Gagne un duel en Difficile sans perdre de vie', 1, () => st.clean], ['wave', 'Tenace', 'Éjecte 15 adversaires en Survie', 15, () => st.wave], ['ecl5', 'Sur la lancée', "Gagne 5 combats d'affilée en Éclair", 5, () => st.ecl], ['ecl10', 'Coup de foudre', "Gagne 10 combats d'affilée en Éclair", 10, () => st.ecl], ['tour', 'Champion', 'Remporte un tournoi', 1, () => st.tour], ['asc', 'Au sommet', "Termine l'Ascension", 1, () => Object.keys(save.clear).length], ['all', 'Toute la troupe', `Termine l'Ascension avec les ${CHARS.length} combattants`, CHARS.length, () => CHARS.filter(c => save.clear[c.id]).length],
  ['ch1', 'La forêt respire', 'Bats le Solitaire dans l’Aventure', 1, () => save.adv[4] & 1], ['viv', 'Le courant revient', 'Bats la Vouivre', 1, () => save.adv[19] & 1], ['fete', 'Fils coupés', 'Bats le Grand Montreur au Parc des Expositions', 1, () => save.adv[26] & 1], ['s30', 'Belle étoile', 'Gagne 30 étoiles dans l’Aventure', 30, nStars], ['s63', 'Ciel complet', 'Gagne les 81 étoiles', 81, nStars], ['cib', 'Œil de chouette', 'Casse les dix cibles en moins de 25 secondes', 1, () => Object.entries(save.rec).some(([k, v]) => k.startsWith('cibles') && v < 25)], ['ron', 'Bûcheron volant', 'Envoie le rondin à 90 mètres', 90, () => save.rec.rondin], ['ave', 'Parapluie', 'Tiens 60 secondes sous l’averse', 60, () => save.rec.averse], ['day', 'Rendez-vous quotidien', 'Réussis 5 défis du jour', 5, () => st.daily]];
const bump = (k, n = 1) => st[k] = (st[k] || 0) + n;
// — Missions du jour : trois petits objectifs, les mêmes toute la journée —
const MIS = [['ko', 'Éjecte 6 adversaires', 6], ['win', 'Gagne 3 combats', 3], ['ult', 'Lance 3 ultimes', 3], ['throw', 'Projette 4 adversaires', 4], ['perfect', 'Réussis 3 gardes parfaites', 3], ['deg', 'Inflige 500 dégâts', 500], ['pur', 'Gagne sans perdre de vie', 1], ['per', 'Joue 3 combattants différents', 3], ['ard', 'Gagne 2 combats sur des arènes des Ardennes', 2], ['mini', 'Joue 2 épreuves', 2], ['serie', 'Enchaîne 6 coups de suite', 6]];
function missions() {
  const D = new Date(), d = D.getFullYear() * 10000 + D.getMonth() * 100 + 100 + D.getDate(); if (!save.mis || save.mis.d !== d) save.mis = { d, p: {}, ok: {}, c: [] };
  let x = d; const L = [...MIS], o = []; while (o.length < 3) { x = (x * 48271 + 11) % 2147483647; o.push(L.splice(x % L.length, 1)[0]); } return o;
}
function doMissions(S, me, md, win) {
  const L = missions(), m = save.mis, p = m.p, add = (k, n) => p[k] = (p[k] || 0) + n, out = []; if (!m.c.includes(me.id)) m.c.push(me.id);
  add('ko', me.kos); add('ult', md.ult); add('throw', md.throw); add('perfect', md.perfect); add('deg', Math.round(me.dealt)); if (win) { add('win', 1); if (!me.falls) add('pur', 1); if (S.stage.ard) add('ard', 1); } if (S.mini) add('mini', 1); p.per = m.c.length; p.serie = Math.max(p.serie || 0, md.combo);
  for (const [k, t, n] of L) if (!m.ok[k] && (p[k] || 0) >= n) { m.ok[k] = 1; save.xp += 50; out.push(`Mission réussie : ${t.toLowerCase()} (+50 XP)`); } return out;
}
const misHTML = () => { const L = missions(), m = save.mis; return '<h3>Missions du jour</h3><section>' + L.map(([k, t, n]) => { const v = Math.min(n, m.p[k] || 0), ok = m.ok[k]; return `<div class="${ok ? 'ok' : 'mis'}"><b>${t}</b><span>+50 XP</span><i><u style="width:${v / n * 100}%"></u></i><em>${ok ? 'Réussie' : v + '/' + n}</em></div>`; }).join('') + '</section><h3>Succès</h3>'; };
function award() { const o = []; for (const q of SUCC) if (!save.done[q[0]] && (q[4]() || 0) >= q[3]) { save.done[q[0]] = 1; save.xp += 60; o.push(q[1]); } return o; }
function drawSucc() { $('#succL').innerHTML = misHTML() + SUCC.map(q => { const v = Math.min(q[3], q[4]() || 0), d = save.done[q[0]]; return `<div class="${d ? 'ok' : ''}"><b>${q[1]}</b><span>${q[2]}</span><i><u style="width:${v / q[3] * 100}%"></u></i><em>${d ? 'Réussi' : v + '/' + q[3]}</em></div>`; }).join(''); }
function setStage(id) { view.setStage(STAGES.find(s => s.id === id)); }

// — Sélection —
let lastV = null; // le dernier plateau de combat libre, retrouvé en revenant à la sélection
const LV = [['Adaptatif', 0], ['Facile', 2], ['Normal', 4], ['Difficile', 7], ['Expert', 9]];
function select(m) {
  mode = m; M = null; show('select'); setStage({ arcade: 'sedan', tour: 'sedan', survie: 'bogny', adv: 'bogny' }[m] || 'rocroi'); snd.music('menu'); const o = CHARS.filter(c => c.id !== save.last);
  sel = { cur: 0, slots: [{ kind: 'j1', ch: save.last, skin: unlocked(save.last, save.skin || 0) ? save.skin || 0 : 0 }, { kind: 'cpu', ch: rnd(o).id, skin: 0 }, { kind: 'off', ch: rnd(o).id, skin: 1 }, { kind: 'off', ch: rnd(o).id, skin: 0 }] }; if (m !== 'versus') sel.slots.length = m === 'training' ? 2 : 1; else if (lastV) { sel.slots = lastV.map(q => ({ ...q, kind: q.kind === 'j2' && sansJ2() ? 'cpu' : q.kind })); sel.slots[0].ch = save.last; sel.slots[0].skin = unlocked(save.last, save.skin || 0) ? save.skin || 0 : 0; }
  $('#selGo').textContent = { arcade: "Commencer l'ascension", tour: 'Entrer en lice', adv: 'Retour à la carte', epr: 'Retour aux épreuves', ligne: 'Valider', eclair: 'Commencer la série' }[m] || "Choisir l'arène"; drawSel(true); avance(sel.slots.filter(q => q.kind !== 'off').map(q => q.ch));
}
const unlocked = (c, k) => k < 2 || (k === 2 ? save.clear[c] : k === 4 ? save.viv[c] : (save.won[c] || 0) >= 5), nSkin = c => [0, 1, 2, 3, 4].filter(k => unlocked(c, k));
function drawSel(model) {
  const s = sel.slots[sel.cur], c = charById(s.ch);
  $('#selT').textContent = sel.cur === 0 ? 'Choisis ton combattant' : s.kind === 'j2' ? 'Combattant du joueur 2' : 'Choisis son adversaire';
  $('#slots').innerHTML = sel.slots.length < 2 ? '' : sel.slots.map((q, i) => `<div style="--c:${TEAM[i]}"><button class="s ${q.kind === 'off' ? 'off' : ''}" data-i="${i}" aria-pressed="${i === sel.cur}">${q.kind === 'off' ? 'Libre' : `<img alt="" src="${faces[q.ch + q.skin]}"><span${long(charById(q.ch).name)}>${charById(q.ch).name}</span>`}</button>${i ? `<button class="k" data-k="${i}">${{ cpu: 'Ordi', j2: 'Joueur 2', off: '+ Ajouter' }[q.kind]}</button>` : '<button class="k" disabled>Joueur 1</button>'}</div>`).join('');
  $('#grid').innerHTML = CHARS.map(q => `<button data-c="${q.id}" aria-pressed="${q.id === s.ch}"><img alt="" src="${faces[q.id + 0]}"><span${long(q.name)}>${q.name}</span></button>`).join('') + '<button data-c="?" class="alea" aria-label="Combattant au hasard"><b>?</b><span>Hasard</span></button>';
  $('#wName').textContent = c.name; $('#wTitle').textContent = c.title; $('#wBlurb').textContent = c.blurb;
  $('#wStats').innerHTML = Object.entries(c.stats).map(([k, v]) => `${k}<i><b style="width:${v * 20}%"></b></i>`).join('');
  $('#wSkins').innerHTML = c.skins.map((_, k) => `<button data-s="${k}" aria-label="Tenue ${k + 1}${unlocked(c.id, k) ? '' : k === 4 ? ', à débloquer : bats la Vouivre avec ce combattant' : k === 2 ? ", à débloquer : termine l'Ascension" : ', à débloquer : 5 victoires avec ce combattant'}" aria-pressed="${k === s.skin}" ${unlocked(c.id, k) ? '' : 'disabled'} style="background:${c.skins[k][0]} center/cover url(${faces[c.id + k]})">${unlocked(c.id, k) ? '' : '<svg viewBox="0 0 24 24" style="color:#fff"><path d="M6 10V7a6 6 0 0112 0v3h2v12H4V10zm3 0h6V7a3 3 0 00-6 0z"/></svg>'}</button>`).join('');
  $('#wLock').textContent = [!unlocked(c.id, 2) && 'Tenue 3 : Ascension', !unlocked(c.id, 3) && `4 : ${save.won[c.id] || 0}/5 victoires`, !unlocked(c.id, 4) && '5 : Vouivre'].filter(Boolean).join(' · ');
  const r = save.rules, lv = LV.find(l => l[1] === save.lvl) || LV[0];
  $('#rules').innerHTML = (mode === 'versus' ? `<button data-r="stocks">Vies : ${r.stocks}</button><button data-r="time">Temps : ${r.time ? r.time + ' min' : 'sans'}</button><button data-r="items">Objets : ${r.items ? 'oui' : 'non'}</button><button data-r="mod">${MODS[r.mod][0]}</button>${sel.slots.filter(q => q.kind !== 'off').length > 2 ? `<button data-r="teams">Équipes : ${r.teams ? 'oui' : 'non'}</button>` : ''}` : '') + (!['training', 'adv', 'epr', 'ligne'].includes(mode) ? `<button data-r="lvl">Ordi : ${lv[0]}</button>` : '');
  if (model) { view.setFighters([pose(s.ch, s.skin, 'idle', 0, { face: 1 })]); view.models[0].sq = .3; ui = () => port() ? { x: 0, y: 1.05, d: 9.5, up: .06, sy: .07, sx: .0001 } : { x: 0, y: 1.2, d: 6.8, up: .06, sx: E.H < 480 ? .1 : .2, sy: .03, rate: .0005 }; }
}
// « Adaptatif » : le niveau suit les résultats du joueur
const LVN = () => save.lvl && LV.some(l => l[1] === save.lvl) ? save.lvl : Math.max(1, Math.min(9, Math.round(save.al || 3)));
const cyc = (a, v) => a[(a.indexOf(v) + 1) % a.length];
$('#pick').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return; const d = { ...b.dataset }; let m = false;
  if (d.i) { const s = sel.slots[d.i]; if (s.kind === 'off') s.kind = 'cpu'; sel.cur = +d.i; m = true; }
  else if (d.k) { const s = sel.slots[d.k], other = sansJ2() || sel.slots.some(q => q !== s && q.kind === 'j2'); if (+d.k === 1 && mode !== 'training' && sansJ2()) toast('Branche une manette pour jouer à deux'); s.kind = mode === 'training' ? 'cpu' : cyc(+d.k === 1 ? sansJ2() ? ['cpu'] : ['cpu', 'j2'] : other ? ['cpu', 'off'] : ['cpu', 'j2', 'off'], s.kind); if (s.kind === 'off') sel.cur = 0; else sel.cur = +d.k; m = true; }
  else if (d.c) { const s = sel.slots[sel.cur]; if (d.c === '?') d.c = rnd(CHARS.filter(c => c.id !== s.ch)).id; if (s.ch !== d.c) s.skin = 0; s.ch = d.c; loadPerso(d.c).catch(() => { }); if (!sel.cur) save.last = d.c; m = true; }
  else if (d.r) { const r = save.rules; if (d.r === 'stocks') r.stocks = cyc([1, 2, 3, 4, 5], r.stocks); if (d.r === 'time') r.time = cyc([0, 2, 3, 5, 8], r.time); if (d.r === 'items') r.items = !r.items; if (d.r === 'mod') { r.mod = cyc(Object.keys(MODS), r.mod); toast(MODS[r.mod][1]); } if (d.r === 'teams') { r.teams = !r.teams; toast(r.teams ? 'Places 1 et 3 contre places 2 et 4' : 'Chacun pour soi'); } if (d.r === 'lvl') { save.lvl = cyc(LV.map(l => l[1]), save.lvl); if (!save.lvl) toast('Le niveau suit tes résultats'); } }
  else return; store(); drawSel(m);
});
$('#wSkins').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) { sel.slots[sel.cur].skin = +b.dataset.s; drawSel(true); } });
$('#selGo').onclick = () => {
  // deux combattants identiques ne portent jamais la même tenue
  const on = sel.slots.filter(s => s.kind !== 'off'); on.forEach((s, i) => { for (let n = 0; n < 5 && on.slice(0, i).some(q => q.ch === s.ch && q.skin === s.skin); n++) s.skin = cyc(nSkin(s.ch), s.skin); });
  if (mode === 'ligne') { save.skin = sel.slots[0].skin; store(); return ligne(); }
  if (mode === 'adv' || mode === 'epr') { save.skin = sel.slots[0].skin; store(); return mode === 'adv' ? advMap() : trials(); } save.skin = sel.slots[0].skin; if (mode === 'eclair') eclair(); else if (mode === 'arcade') startLadder(); else if (mode === 'tour') startTour(); else { if (mode === 'versus') lastV = sel.slots.map(q => ({ ...q })); stages(); }
};
// télécharge les combattants dès qu'on les connaît, pas au lancement du combat
const avance = L => { for (const c of L) if (CHARS.some(q => q.id === c)) loadPerso(c).catch(() => { }); };
function stages() { avance(sel.slots.filter(q => q.kind !== 'off').map(q => q.ch)); show('stages'); view.clear(); pickStage(stageId); }
const ARN = 'ducale expo sedan vieuxmoulin woinic rocroi bogny dames vieillesforges mezieres'.split(' '); // ordre des images dans persos/arenes.webp
function pickStage(id) {
  stageId = id; const r = id === 'alea', s = STAGES.find(q => q.id === id); if (!r) setTimeout(() => { if (screen === 'stages' && stageId === id) setStage(id); }, 40); $('#sName').textContent = r ? 'Surprise' : s.name; $('#sSub').textContent = r ? 'Le hasard décide' : s.sub;
  $('#stgList').innerHTML = [...STAGES, { id: 'alea', name: 'Surprise' }].map(q => `<button data-st="${q.id}" aria-pressed="${q.id === id}" ${q.id === 'alea' ? 'class="alea"' : `style="--n:${ARN.indexOf(q.id)}"`}><span>${q.name}</span></button>`).join(''); $('#stgList [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); ui = () => port() ? { x: 0, y: 1, d: 34, up: .16 } : { x: 0, y: 1.2, d: 21, up: .15 };
}
$('#stgList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickStage(b.dataset.st); });
$('#stgGo').onclick = () => {
  const st = stageId === 'alea' ? rnd(STAGES).id : stageId, foe = w => { const c = rnd(CHARS), big = w > 3 && w % 8 === 7; return { ch: c.id, skin: Math.random() * 4 | 0, lvl: Math.max(1, Math.min(9, 1 + (LVN() / 4 | 0) + (w / 3 | 0))), giant: big ? 1.4 : 0, label: big ? 'Géant' : c.name }; }, r = save.rules, F = sel.slots.filter(s => s.kind !== 'off').map(s => ({ ch: s.ch, skin: s.skin, ctrl: s.kind, lvl: LVN(), label: { j1: 'J1', j2: 'J2', cpu: charById(s.ch).name }[s.kind] }));
  if (mode === 'survie') return begin({ stage: st, stocks: 3, time: 0, items: true, survive: foe, fighters: [{ ...F[0], team: 0 }, ...[0, 0].map((_, i) => ({ ...foe(i), ctrl: 'cpu', team: 1 }))] });
  if (r.teams && F.length > 2) F.forEach((f, i) => f.team = i % 2);
  begin(mode === 'training' ? { stage: st, training: true, items: false, fighters: F } : { stage: st, mod: r.mod, stocks: r.stocks, time: r.time * 60, items: r.items, fighters: F });
};

// — Parties en cours : l'Ascension et le Tournoi se reprennent là où on les a laissés —
save.run ||= {};
const keep = (k, v) => { if (v) { const { job, ...o } = v; save.run[k] = JSON.parse(JSON.stringify(o)); } else delete save.run[k]; store(); };
function resume(k) {
  const o = save.run[k], C1 = c => CHARS.some(q => q.id === c), S1 = c => STAGES.some(q => q.id === c); try {
    if (k === 'arcade' && C1(o.me.ch) && o.i < 7 && o.r.length === 7 && o.r.every(q => S1(q.st) && q.e.every(C1))) { mode = k; ladder = JSON.parse(JSON.stringify(o)); drawLadder(); return true; }
    if (k === 'tour' && C1(o.me.ch) && o.n < 3 && o.st.every(S1) && o.r.flat().every(C1) && o.r[o.n].length === 8 >> o.n) { mode = k; tour = JSON.parse(JSON.stringify(o)); drawTour(); return true; }
  } catch { } keep(k); return false;
}
$('#ladNew').onclick = () => { keep('arcade'); ladder = null; select('arcade'); }; $('#tourNew').onclick = () => { keep('tour'); tour = null; select('tour'); };

// — Ascension —
const aideAsc = () => Math.min(3, (ladder.f || 0) >> 1); // comme en Aventure : un niveau de moins tous les deux échecs sur la même étape
function startLadder() {
  const me = sel.slots[0], o = CHARS.map(c => c.id).filter(c => c !== me.ch).sort(() => Math.random() - .5), S = STAGES.map(s => s.id).filter(q => q !== 'sedan').sort(() => Math.random() - .5), L = LVN(), l = d => Math.max(1, Math.min(9, L + d));
  ladder = { me, i: 0, t: 0, lost: 0, r: [
    { n: 'Échauffement', st: S[0], e: [o[0]], l: l(-2) }, { n: 'Rivalité', st: S[1], e: [o[1]], l: l(-1) }, { n: 'Duo soudé', st: S[2], e: [o[2], o[3]], l: l(-2), k: 1 }, { n: 'Revers', st: S[3], e: [o[4]], l: l(0) },
    { n: 'Mêlée', st: S[4], e: [o[5], o[6], o[4]], l: l(-3), k: 1 }, { n: 'Reflet', st: S[1], e: [me.ch], l: l(1) }, { n: 'Le Colosse', st: 'sedan', e: ['gonzague'], l: l(0), boss: 1 }] }; drawLadder();
}
function drawLadder() {
  keep('arcade', ladder); avance([ladder.me.ch, ...ladder.r[ladder.i].e]); snd.music('menu');   show('ladder'); setStage(ladder.r[ladder.i].st); view.clear(); ui = () => ({ x: 0, y: 3, d: 26, up: .1 });
  $('#rungs').innerHTML = ladder.r.map((r, i) => `<li class="${i < ladder.i ? 'done' : i === ladder.i ? 'now' : ''}"><div>${r.e.map(c => `<img alt="" src="${faces[c + (r.boss ? 2 : c === ladder.me.ch ? (ladder.me.skin + 1) % 2 : 0)]}">`).join('')}</div><b>${r.n}</b>${i < ladder.i ? 'Vaincu' : r.boss ? 'Boss final' : r.e.length > 1 ? r.e.length + ' contre 1' : charById(r.e[0]).name}</li>`).join('');
  $('#ladGo').textContent = ladder.i === 6 ? 'Affronter le Colosse' : 'Combattre';
}
$('#ladGo').onclick = () => {
  const r = ladder.r[ladder.i], me = ladder.me, lvl = Math.max(0, r.l - aideAsc());
  begin({ stage: r.st, items: !r.boss, time: 480, fighters: [{ ch: me.ch, skin: me.skin, ctrl: 'j1', team: 0, label: 'J1' }, ...r.e.map((c, i) => ({ ch: c, skin: r.boss ? 2 : c === me.ch ? (me.skin + 1) % 2 : 0, ctrl: 'cpu', lvl, team: 1, stocks: r.boss ? 1 : r.k ? 1 : 2, giant: r.boss ? 1.6 : 0, label: r.boss ? 'Colosse' : charById(c).name }))], stocks: 3 });
};

// — Éclair : combats d'une minute, une vie chacun, jusqu'à la première défaite. Gardée entre deux combats ou si le téléphone ferme la page ; quitter en plein combat l'arrête. —
let serie = null;
function tirage() { // l'adversaire suivant est choisi d'avance pour être téléchargé pendant le combat en cours
  const vus = serie.vus.slice(-6), c = rnd(CHARS.filter(q => q.id !== save.last && !vus.includes(q.id))), s = rnd(STAGES.filter(q => q.id !== serie.suiv?.st)); serie.vus.push(c.id); serie.suiv = { ch: c.id, st: s.id, mod: ++serie.t % 3 ? 'normal' : serie.mod = rnd(Object.keys(MODS).filter(m => m !== 'normal' && m !== serie.mod)) }; avance([save.last, c.id]);
}
function reprise() { const o = save.run.eclair, q = o?.suiv; if (o?.n > 0 && Number.isInteger(o.t) && Array.isArray(o.vus) && CHARS.some(c => c.id === q?.ch) && STAGES.some(c => c.id === q.st) && MODS[q.mod]) { serie = JSON.parse(JSON.stringify(o)); if (q.ch === save.last) { serie.t--; tirage(); } return true; } }
function eclair(suite) {
  mode = 'eclair'; if (!suite || !serie) { serie = { n: 0, t: 0, vus: [] }; keep('eclair'); tirage(); } const { ch, st: lieu, mod } = serie.suiv; tirage();
  begin({ stage: lieu, mod, stocks: 1, time: 60, items: true, fighters: [{ ...me0(), ctrl: 'j1', team: 0, label: 'J1' }, { ch, skin: 0, ctrl: 'cpu', lvl: Math.max(0, Math.min(9, LVN() - 1 + (serie.n >> 1))), team: 1, label: charById(ch).name }] });
}

// — Tournoi : huit combattants, élimination directe —
function startTour() { const me = sel.slots[0]; tour = { me, n: 0, st: [...STAGES].sort(() => Math.random() - .5).map(q => q.id), r: [[me.ch, ...CHARS.map(c => c.id).filter(c => c !== me.ch).sort(() => Math.random() - .5)], [], [], []], sc: {} }; drawTour(); }
function drawTour() {
  tour.job?.(1e9); keep('tour', tour); avance([tour.me.ch, tour.r[tour.n]?.[1]]); snd.music('menu');
  show('tour'); setStage(tour.st[tour.n]); view.clear(); ui = () => ({ x: 0, y: 3, d: 26, up: .1 }); const T = tour, row = (r, i) => { const c = T.r[r][i], s = T.sc[r + '_' + i]; return `<div class="${c ? '' : 'nul'} ${c === T.me.ch ? 'me' : ''} ${c && T.r[r + 1].length && !T.r[r + 1].includes(c) ? 'ko' : ''}">${c ? `<img alt="" src="${faces[c + (c === T.me.ch ? T.me.skin : 0)]}">${charById(c).name}` : 'À venir'}<b>${s ?? ''}</b></div>`; };
  $('#brk').innerHTML = ['Quarts', 'Demies', 'Finale'].map((n, r) => `<div class="${r === T.n ? 'now' : ''}"><h3>${n}</h3>${Array.from({ length: 4 >> r }, (_, k) => `<section>${row(r, k * 2)}${row(r, k * 2 + 1)}</section>`).join('')}</div>`).join(''); $('#tourGo').textContent = T.n === 2 ? 'Jouer la finale' : 'Combattre';
}
$('#tourGo').onclick = () => { const T = tour, o = T.r[T.n][1]; begin({ stage: T.st[T.n], stocks: 2, time: 300, items: false, fighters: [{ ch: T.me.ch, skin: T.me.skin, ctrl: 'j1', team: 0, label: 'J1' }, { ch: o, skin: 0, ctrl: 'cpu', team: 1, lvl: Math.max(1, Math.min(9, LVN() - 1 + T.n)), label: charById(o).name }] }); };
// les autres rencontres sont réellement jouées par l'ordinateur, sans affichage
function tourAdvance(me, foe) {
  const T = tour, r = T.n; T.sc[r + '_0'] = me; T.sc[r + '_1'] = foe; T.r[r + 1][0] = T.r[r][0];
  const L = []; for (let k = 1; k < 4 >> r; k++) { const a = T.r[r][k * 2], b = T.r[r][k * 2 + 1]; L.push({ k, s: new Sim({ stage: T.st[r], stocks: 2, time: 150, fighters: [{ ch: a }, { ch: b }] }), ai: [new AI(5), new AI(5)] }); }
  // calculées par petites tranches pendant l'écran des résultats, pour ne pas figer le téléphone
  T.job = ms => { const t0 = performance.now(); while (L.length) { const { k, s, ai } = L[0]; for (let n = 0; n < 60 && !s.over; n++) { s.step(s.f.map((f, i) => ai[i].think(s, f))); s.ev.length = 0; } if (s.over) { T.sc[r + '_' + k * 2] = s.f[0].stocks; T.sc[r + '_' + (k * 2 + 1)] = s.f[1].stocks; T.r[r + 1][k] = s.over.winner.id; L.shift(); } if (performance.now() - t0 > ms) return; } T.job = null; if (T.n < 3) keep('tour', T); };
  T.n++;
}

// — Leçons —
const LESSONS = [
  ['Déplace-toi', 'Stick à gauche, dans les deux sens.', (f, m) => { m.dl = m.dl || f.vx < -.08; m.dr = m.dr || f.vx > .08; return m.dl && m.dr; }],
  ['Saute, puis saute encore en l’air', 'Bouton Saut, deux fois.', (f, m) => m.ev.djump],
  ['Frappe le mannequin', 'Touche Frappe tout près de lui. Appuie en rythme pour enchaîner.', (f, m) => m.ev.hit >= 3],
  ['Smash', 'Pose le doigt sur Frappe et glisse vers le mannequin. Garde le doigt posé pour charger.', (f, m) => m.mv.fsmash || m.mv.usmash || m.mv.dsmash],
  ['Technique spéciale', 'Bouton Spécial. Essaie avec une direction.', (f, m) => m.mv.nspc || m.mv.sspc || m.mv.dspc],
  ['Remontée', 'Stick vers le haut + Spécial : c’est ce qui te ramène sur l’arène.', (f, m) => m.mv.uspc],
  ['Garde', 'Maintiens Garde un instant.', (f, m) => (m.gd = f.st === 'shield' ? (m.gd || 0) + 1 : m.gd || 0) > 25],
  ['Saisie et projection', 'Colle-toi au mannequin, touche Saisie, puis donne une direction.', (f, m) => m.ev.throw],
  ['Ultime', 'Ta jauge est pleine : touche le bouton doré, face au mannequin.', (f, m) => { f.meter = f.st === 'attack' ? f.meter : 100; return m.mv.ult; }],
  ['Éjecte-le', 'Il est à 130 %. Un bon smash l’enverra hors de l’écran.', (f, m, s) => { const v = s.f[1]; if (!m.pre) { m.pre = 1; v.dmg = 130; } if (!v.dead && v.dmg < 100) v.dmg = 130; return m.ev.ko; }],
];
const padLes = i => { const k = q => man.label(q); return ['Stick gauche, dans les deux sens.', `Bouton ${k('j')}, deux fois.`, `Bouton ${k('a')} tout près de lui. Appuie en rythme pour enchaîner.`, `Pousse le stick droit vers le mannequin. Garde-le poussé pour charger.`, `Bouton ${k('s')}. Essaie avec une direction.`, `Stick vers le haut + ${k('s')} : c’est ce qui te ramène sur l’arène.`, `Maintiens ${k('d')} un instant.`, `Colle-toi au mannequin, appuie sur ${k('g')}, puis donne une direction.`, `Ta jauge est pleine : appuie sur ${k('u')}, face au mannequin.`][i]; };
function lesson() { mode = 'lesson'; begin({ stage: 'ducale', training: true, items: false, lesson: 0, fighters: [{ ch: save.last, skin: 0, ctrl: 'j1', label: 'J1' }, { ch: save.last === 'boris' ? 'charly' : 'boris', skin: 1, ctrl: 'dummy', label: 'Mannequin' }] }); }
function lesShow() { const L = LESSONS[M.les]; $('#lesT').textContent = `${M.les + 1}. ${L[0]}`; $('#lesD').textContent = man?.on ? padLes(M.les) || L[1] : L[1]; $('#lesson').classList.remove('ok'); M.lm = { ev: {}, mv: {} }; }
function lesNext() { M.lw = 0; M.les++; if (M.les >= LESSONS.length) { save.taught = 1; award(); store(); snd.play('win'); banner('Bravo', 1600); const m = M; setTimeout(() => { if (M === m && mode === 'lesson') home(); }, 1700); M.les = -1; $('#lesson').hidden = true; } else lesShow(); }
$('#lesSkip').onclick = () => { if (M && M.les >= 0) lesNext(); };

// ————— Aventure —————
let advI = -1; const me0 = () => ({ ch: save.last, skin: unlocked(save.last, save.skin || 0) ? save.skin || 0 : 0 });
const open1 = i => i === 0 || (save.adv[STEPS[i].after ?? i - 1] & 1 && nStars() >= (STEPS[i].need || 0)) || !!save.adv[i];
const ST5 = '<svg viewBox="0 0 24 24"><path d="M12 1.5l3.2 6.8 7.3.9-5.4 5.1 1.4 7.4L12 18l-6.5 3.7 1.4-7.4L1.5 9.2l7.3-.9z"/></svg>', stars = b => [1, 2, 4].map(k => `<i class="${b & k ? 'on' : ''}">${ST5}</i>`).join('');
function advMap(i) {
  mode = 'adv'; M = null; wake(false); show('adv'); view.clear(); ui = null; snd.music('menu'); const m = $('#map'); if (!m.firstChild) { m.innerHTML = mapSVG() + STEPS.map((q, k) => `<button data-n="${k}" class="${q.boss ? 'boss' : ''}" style="left:${q.x / MAPW * 100}%;top:${q.y / MAPH * 100}%"></button>`).join('') + '<img id="pawn" alt="">'; }
  if (i === undefined) { i = STEPS.findIndex((q, k) => open1(k) && !(save.adv[k] & 1)); if (i < 0) i = advI < 0 ? STEPS.length - 1 : advI; } $('#nStar').innerHTML = `${ST5}<b>${nStars()}</b>/${STEPS.length * 3}`;
  $$('#map button').forEach((b, k) => { const o = open1(k), v = save.adv[k] || 0; b.disabled = !o; b.classList.toggle('done', !!(v & 1)); b.setAttribute('aria-label', `Étape ${k + 1}, ${STEPS[k].n}${o ? '' : ', verrouillée'}`); b.innerHTML = `<b>${o ? k + 1 : '<svg viewBox="0 0 24 24"><path d="M6 10V7a6 6 0 0112 0v3h2v12H4V10zm3 0h6V7a3 3 0 00-6 0z"/></svg>'}</b>${v ? `<span>${stars(v)}</span>` : ''}`; }); pickStep(i, true);
}
function pickStep(i, jump) {
  avance(setup(STEPS[i], me0(), CHARS).fighters.map(f => f.ch));
  advI = i; const q = STEPS[i], v = save.adv[i] || 0, c = CHAP[q.c], f = i === 0 || STEPS[i - 1].c !== q.c, p = $('#pawn'); $$('#map button').forEach((b, k) => b.classList.toggle('sel', k === i)); p.src = faces[save.last + me0().skin]; p.style.left = q.x / MAPW * 100 + '%'; p.style.top = q.y / MAPH * 100 + '%';
  $('#advT').textContent = `${i + 1}. ${q.n}`; $('#advD').textContent = (f && !v ? c.txt + ' ' : '') + q.txt; $('#advS').innerHTML = starTxt(q).map((t, k) => `<li class="${v & 1 << k ? 'on' : ''}">${ST5}<span>${t}</span></li>`).join(''); $('#advMe').innerHTML = `<img alt="" src="${faces[save.last + me0().skin]}"><span>${charById(save.last).name}<small>Changer</small></span>`;
  const box = $('#mapBox'), x = q.x / MAPW * $('#map').offsetWidth - (port() ? box.clientWidth : box.clientWidth - $('#advP').offsetWidth) / 2; box.scrollTo({ left: x, behavior: jump || calm ? 'auto' : 'smooth' });
}
$('#map').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled) pickStep(+b.dataset.n); });
$('#advMe').onclick = () => select('adv'); $('#advGo').onclick = () => { mode = 'adv'; begin(advSet()); };
// coup de pouce : après deux échecs sur une étape, les adversaires faiblissent un peu
const helpN = () => { const n = save.fail[advI] || 0; return STEPS[advI].t === 'boss' ? Math.min(6, Math.max(0, n - 1)) : Math.min(3, n >> 1); }; // la Vouivre part de plus haut : l'aide va plus loin et plus vite
function advSet() { const o = setup(STEPS[advI], me0(), CHARS), n = helpN(); if (!n || o.mini) return o; const e = f => { if (f.team !== 0) f.lvl = Math.max(0, (f.lvl || 1) - n); return f; }, sv = o.survive; o.fighters.forEach(e); if (sv) o.survive = w => e(sv(w)); return o; }
$('#epiGo').onclick = () => { $('#epi').hidden = true; };

// ————— Épreuves et défi du jour —————
let cibS = 0; const recT = (k, u, p) => save.rec[k] ? `Record : ${String(save.rec[k]).replace('.', ',')} ${u}` : p || 'Pas encore de record';
function trials() {
  mode = 'epr'; M = null; wake(false); show('trials'); setStage('rocroi'); view.clear(); ui = () => ({ x: 0, y: 3, d: 26, up: .1 }); snd.music('menu'); const D = daily(CHARS, STAGES, Object.keys(MODS)), ok = save.day === D.day, s = STAGES[cibS], f = me0(); avance([f.ch, D.ch.id, ...D.foes.map(c => c.id)]);
  $('#trMe').innerHTML = `<img alt="" src="${faces[f.ch + f.skin]}"><span>${charById(f.ch).name}<small>Changer</small></span>`;
  $('#trL').innerHTML = `<div class="day"><h3>Défi du jour</h3><p>${D.ch.name} contre ${D.foes.map(c => c.name).join(', ')}, ${s && D.st.name}. Règle : ${MODS[D.mod][0].toLowerCase()}.</p><div class="fc">${[D.ch, ...D.foes].map((c, i) => `<img alt="" src="${faces[c.id + (i ? i : 0)]}">`).join('')}</div><b>${ok ? 'Réussi. Reviens demain !' : '+150 XP à la première victoire'}</b><button class="big" data-e="day">${ok ? 'Rejouer' : 'Relever'}</button></div>
    <div><h3>Cibles</h3><p>Casse dix cibles le plus vite possible.</p><div class="pic"><svg viewBox="0 0 120 100"><path d="M34 84L22 98M86 84l12 14" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="50" r="43" fill="#ff4b33" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="50" r="31" fill="#fff8ea"/><circle cx="60" cy="50" r="19" fill="#ff4b33"/><circle cx="60" cy="50" r="8" fill="#ffc52e"/></svg></div><button data-e="st" class="alt">Arène : ${s.name}</button><b>${recT('cibles' + s.id, 's')}</b><button class="big" data-e="cibles">Jouer</button></div>
    <div><h3>Rondin</h3><p>Dix secondes pour cogner le tronc, puis un seul coup pour l'envoyer au loin.</p><div class="pic"><svg viewBox="0 0 150 100"><path d="M6 88h40M2 72h26M16 56h22" stroke="#2a1230" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><g transform="rotate(-24 90 50)"><path d="M46 28h72a10 22 0 010 44h-72z" fill="#8a5a3a" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><ellipse cx="46" cy="50" rx="11" ry="22" fill="#f0cf9a" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><ellipse cx="46" cy="50" rx="5" ry="11" fill="none" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><path d="M84 28l8-16 11 4-5 12z" fill="#7a4a34" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/><path d="M70 40h30M78 58h34" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"/></g></svg></div><b>${recT('rondin', 'm')}</b><button class="big" data-e="rondin">Jouer</button></div>
    <div><h3>Averse</h3><p>Les ardoises tombent de plus en plus vite. Tiens le plus longtemps possible.</p><div class="pic"><svg viewBox="0 0 130 100"><path d="M20 4v14M62 2v10M108 6v16" stroke="#2a1230" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><g fill="#66738a" stroke="#2a1230" stroke-width="4" stroke-linejoin="round"><path d="M4 30l34-6 6 14-36 6z"/><path d="M44 48l38-14 8 14-38 14z" fill="#8a96a6"/><path d="M88 34l30 8-4 15-32-8z"/><path d="M20 78l32-8 6 13-33 8z" fill="#8a96a6"/><path d="M76 74l34 2-1 15-35-2z"/></g></svg></div><b>${recT('averse', 's')}</b><button class="big" data-e="averse">Jouer</button></div>`;
}
// Défi du jour : même combat pour la journée, avec le coup de pouce de l'Aventure (un niveau de moins tous les deux échecs, cinq au plus)
const aideJour = d => save.dj?.d === d ? Math.min(5, save.dj.n >> 1) : 0;
function defi() { mode = 'epr'; const D = daily(CHARS, STAGES, Object.keys(MODS)), n = aideJour(D.day); begin({ ...D.o, day: D.day, fighters: D.o.fighters.map(f => f.team ? { ...f, lvl: Math.max(0, f.lvl - n) } : f) }); }
$('#trMe').onclick = () => select('epr'); $('#trL').addEventListener('click', e => { const k = e.target.closest('button')?.dataset.e; if (!k) return; if (k === 'st') { cibS = (cibS + 1) % STAGES.length; return trials(); } mode = 'epr'; if (k === 'day') return defi(); begin(mini(k, me0(), k === 'cibles' ? STAGES[cibS].id : k === 'rondin' ? 'rocroi' : 'woinic')); });

// ————— En ligne —————
const LI = enLigne({ save, store: () => store(), CHARS, STAGES, get faces() { return faces; }, me0: () => me0(), aides: () => [opt.retour && doigt() ? 1 : 0, opt.vise && doigt() ? 1 : 0], begin: o => { mode = 'ligne'; begin(o); }, event: e => onEvent(e), M: () => M, enCombat: () => !!M?.net && !M.endT, screen: () => screen, mode: () => mode, toast: t => toast(t), ecran: () => ligne() });
function ligne() {
  mode = 'ligne'; M = null; wake(true); show('ligne'); setStage('expo'); view.clear(); ui = () => ({ x: 0, y: 3, d: 26, up: .1 }); snd.music('menu'); const f = me0(); avance([f.ch]);
  $('#liMe').innerHTML = `<img alt="" src="${faces[f.ch + f.skin]}"><span>${charById(f.ch).name}<small>Changer</small></span>`; LI.ouvrirEcran();
}
$('#liMe').onclick = () => select('ligne');

// ————— Combat —————
function begin(o) {
  show('game'); setStage(o.stage); if (!o.net) o.evts = !!opt.evts && !o.training; o.subite = !o.training && mode !== 'eclair'; const sim = new Sim(o); 
  sim.f.forEach(f => { if (sim.f.length > 2 && new Set(sim.f.map(q => q.team)).size === 2) f.col = TEAM[f.team]; }); clearTimeout(bT);
  M = { o, sim, rec: [], ri: 0, md: { combo: 0, perfect: 0, tech: 0, big: 0, ult: 0, throw: 0 }, talkT: 0, kot: -999, ai: sim.f.map(f => f.ctrl === 'cpu' ? new AI(f.lvl) : null), acc: 0, slow: 1, intro: o.training ? 0 : 200, paused: false, endT: 0, les: o.lesson ?? -1, dummy: 'stand', hud: [], kills: [] }; ui = null;
  M.two = sim.f.some(f => f.ctrl === 'j2'); M.net = o.net || null; M.me = sim.f[M.net ? M.net.moi : 0]; view.setFighters(sim.f); M.hold = performance.now() + 15000; view.warm(); wake(true); view.look.set(0, 4, 0); view.d = port() ? 40 : 26;
  vsShow(o); $('#hud').className = sim.f.length > 2 ? 'f4' : ''; $('#hud').innerHTML = sim.f.map((f, i) => `<div class="pn ${f.ctrl === 'j1' ? 'me' : ''}" style="--c:${C(f)}"><img alt="" src="${faces[f.id + f.skin]}"><div class="st"></div><div class="n"></div><div class="p"></div><div class="m"><i></i></div></div>`).join('');
  $('#hud .me')?.addEventListener('click', () => inp.press('t')); $('#say').className = ''; $('#rep').hidden = true; M.hud = [...$('#hud').children].map((el, i) => { nomme(el, sim.f[i]); return { el, p: el.querySelector('.p'), st: el.querySelector('.st'), m: el.querySelector('.m i'), v: -1, s: -1, g: -1 }; });
  $('#tags').innerHTML = sim.f.map((f, i) => (f.ctrl[0] === 'j' ? `<b style="--c:${C(f)}">${f.label}</b>` : '<b hidden></b>') + `<i hidden style="--c:${C(f)};background-image:url(${faces[f.id + f.skin]})"></i>`).join(''); M.tags = [...$('#tags').children];
  $('#banner').innerHTML = ''; $('#combo').className = ''; $('#clock').textContent = ''; $('#pad').classList.remove('ult'); $('#lesson').hidden = M.les < 0; if (M.les >= 0) lesShow(); $('#train').hidden = !(o.training && M.les < 0); if (o.training) drawTrain();
  $('#boss').hidden = !sim.f.some(f => f.boss); M.quiet = !!(o.mini || o.goal || o.hold || sim.f.some(f => f.boss)); snd.music(sim.f.some(f => f.boss || f.giant > 1.4 && o.mod !== 'geants') ? 'boss' : o.stage); hud(); touchMode(); if (o.mini) M.intro = 110;
}
const tactile = matchMedia('(pointer:coarse)').matches;
const doigt = () => tactile && (!man?.on || !!M?.two && inp.pads().length < 2); // le joueur 1 est au doigt, même quand la seule manette sert au joueur 2
let clavier = false; addEventListener('keydown', e => { if (e.code) clavier = true; }); const sansJ2 = () => tactile && !clavier && !inp.pads().length; // personne ne pourrait diriger le joueur 2
function touchMode() { const t = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0; document.body.classList.toggle('notouch', !t && !opt.pad); view.tactile = tactile; document.body.classList.toggle('usepad', !!man?.on); document.body.classList.toggle('padfight', !!man?.on && !(M && M.two && inp.pads().length < 2)); }
const DM = { stand: 'Immobile', jump: 'Saute', guard: 'Se protège', cpu: 'Combat' };
function drawTrain() { $('#train').innerHTML = `<button data-t="d">Adversaire : ${DM[M.dummy]}</button><button data-t="r">Dégâts à zéro</button><button data-t="u">Jauge pleine</button>`; }
$('#train').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (!t || !M) return; if (t === 'd') { M.dummy = cyc(Object.keys(DM), M.dummy); drawTrain(); } if (t === 'r') M.sim.f.forEach(f => f.dmg = 0); if (t === 'u') M.me.meter = 100; });
const long = n => /\S{10}/.test(n) ? ' class="lg mot"' : n.length > 8 ? ` class="lg${n.length < 11 ? ' deux' : ''}"` : ''; const nomDe = f => /^J\d$/.test(f.label) ? f.ch.name : f.label, nomme = (el, f) => { const n = el.querySelector('.n'); n.textContent = nomDe(f); el.classList.toggle('long', nomDe(f).length > 9); }; // nom complet ; J1 et J2 restent au-dessus de la tête
const PLACE = { ducale: n => [`${n} finit dans la fontaine`, `${n} passe par-dessus les toits`, `${n} a coupé le fil`, `Le manège embarque ${n}`], expo: n => [`${n} plonge dans la foule !`, `La salle est debout pour ${n}`, `${n} sort de scène`, `Rappel pour ${n} !`], sedan: n => [`${n} tombe des remparts`, `La herse se referme sur ${n}`, `${n} rend le château`], vieuxmoulin: n => [`${n} plonge dans la Meuse`, `Une péniche repêche ${n}`, `${n} passe sous la roue`], woinic: n => [`${n} prend la sortie`, `Woinic regarde passer ${n}`, `${n} file vers Reims`], rocroi: n => [`${n} finit dans les douves`, `${n} part comme un boulet`, `L'étoile perd ${n}`], bogny: n => [`Bayard n'a pas rattrapé ${n}`, `${n} dévale le rocher`, `${n} s'envole avec les feuilles`], dames: n => [`Les Dames gardent ${n}`, `${n} dévale jusqu'à la Meuse`, `${n} rate le train de Laifour`], vieillesforges: n => [`${n} pique une tête dans le lac`, `Un pédalo récupère ${n}`, `${n} prend le large`], mezieres: n => [`Les cloches sonnent pour ${n}`, `${n} s'envole au-dessus de Mézières`, `Un vitrail se souvient de ${n}`] };
let ulT, bT; function banner(t, ms = 700, sz) { const b = $('#banner'); b.innerHTML = ''; const s = document.createElement('span'); s.className = 'pop'; s.textContent = t; if (sz) s.style.fontSize = sz; b.append(s); clearTimeout(bT); bT = setTimeout(() => b.innerHTML = '', ms); }

const SND = { jump: 'jump', djump: 'djump', dodge: 'dodge', shield: 'shield', wall: 'land', throw: 'swing', grab: 'grab', pummel: 'tick', break: 'break', tp: 'zap', counter: 'counter', beam: 'beam', boom: 'boom', thud: 'land', item: 'item', ledge: 'ledge', dash: 'dash' };
const BRUIT = { cloche: 'cloche', drone: 'rotor', helico: 'rotor', ballongonf: 'boing', chateaugonf: 'boing', tourgonf: 'boing', toboggan: 'boing', ressort: 'boing', ciseaux: 'ciseaux', vinyle: 'scratch', vinylelourd: 'scratch', platine: 'scratch', enceinte: 'basse', casque: 'basse', tablemix: 'basse', charsono: 'basse', lasers: 'laser', piece: 'piece', manettejeu: 'piece', bloc: 'piece', livre: 'page', livreouvert: 'page', decret: 'page', drapeau: 'page', micro: 'larsen', micropied: 'larsen', chevalbronze: 'galop', chaisegamer: 'roule', wagon: 'roule', nunchaku: 'rotor', live: 'notif', telephone: 'notif', cadeau: 'notif', notif: 'notif', bateau: 'vent', mairie: 'quake', arcade: 'quake' }; // objet de métier : son bruit
function onEvent(e) {
  const S = M.sim, me = M.me, md = M.md; view.event(e, S); if (!S.training && !M.net) (M.recEv ||= []).push(e); if (SND[e.t]) snd.play(SND[e.t]);
  if (e.t === 'land' && e.v < -.08) snd.play('land'); if (e.t === 'swing') snd.play('swing', Math.min(1, e.h.r)); if (e.t === 'charge') snd.play('charge', e.f.charge); if (e.t === 'smite') snd.play(e.chute ? 'quake' : 'zap'); if (e.t === 'smite' && e.last) snd.play('boom');
  if (e.t === 'hit') { snd.play(e.link ? 'tick' : 'hit', Math.min(1, e.d / 17 + (e.big ? .2 : 0))); if (e.f && e.f.ctrl === 'j1' && e.f.combo > 1) { const c = $('#combo'); c.textContent = e.f.combo + ' coups'; c.className = 'on'; M.cT = 55; } if (e.v.ctrl === 'j1' && e.big) buzz(35); else if (e.f === me && e.big) buzz(18); if (e.f === me) { md.combo = Math.max(md.combo, e.f.combo); md.big = Math.max(md.big, e.d); } if (e.kill && !S.over && S.t - M.talkT > 260) say(rnd(['Celui-là va loin !', 'Quel coup !', 'Ça décolle !'])); const h = M.hud[e.v.i]; h.p.classList.remove('hit'); void h.p.offsetWidth; h.p.classList.add('hit'); }
  if (e.t === 'block') snd.play(e.perfect ? 'perfect' : 'block'); if (e.t === 'proj') snd.play(e.p.type !== 'meteor' && BRUIT[e.f?.ch?.looks?.[e.p.type]] || { bolt: 'zap', melodie: 'note', cassette: 'note', bisou: 'charme', abonne: 'notif', journal: 'swing' }[e.p.type] || (e.p.type === 'needle' && e.f.id === 'charly' ? 'notif' : 'proj')); if (e.t === 'fx') snd.play({ quake: 'quake', zap: 'zap', steam: 'steam', voix: 'note', spikes: 'hit', flash: 'flash', disco: 'disco', encre: 'land', cri: 'cri' }[e.k]); if (e.t === 'fige') snd.play({ dodo: 'dodo', coeur: 'charme', danse: 'disco' }[e.k]); if (e.t === 'soin' && e.n > 3) snd.play('soin'); if (e.t === 'move') snd.play(BRUIT[e.f.move?.prop?.k]);
  if (e.t === 'ult') { snd.play('ult'); const u = $('#ultB'); u.querySelector('img').src = faces[e.f.id + e.f.skin]; u.querySelector('b').textContent = e.f.ch.sp[4]; u.querySelector('span').textContent = e.f.label === 'J1' || e.f.label === 'J2' ? e.f.ch.name : e.f.label; u.className = ''; void u.offsetWidth; u.className = 'on'; clearTimeout(ulT); ulT = setTimeout(() => u.className = '', 860); }
  if (e.t === 'ko') { snd.play('ko'); if (M.o.stage === 'expo' || M.o.stage === 'ducale') snd.play('foule'); buzz([40, 30, 80]); if (e.by === me && e.f !== me) { md.ko = (md.ko || 0) + 1; } const dbl = S.t - M.kot < 150; M.kot = S.t; if (!S.training) say(M.first ? dbl ? 'Double éjection !' : rnd(PLACE[M.o.stage] && Math.random() < .6 ? PLACE[M.o.stage](e.f.label) : [`${e.f.label} fait un plongeon`, `Au revoir, ${e.f.label}`, `${e.f.label} visite la forêt voisine`, `Et ${e.f.label} s'envole`]) : 'Première éjection !', 1); M.first = 1; }
  if (e.t === 'swap') { const h = M.hud[e.f.i]; h.el.querySelector('img').src = faces[e.f.id + e.f.skin]; nomme(h.el, e.f); M.tags[e.f.i * 2 + 1].style.backgroundImage = `url(${faces[e.f.id + e.f.skin]})`; h.v = -1; if (e.f.giant > 1) say('Un géant arrive !', 1); }
  if (e.t === 'item' && e.f === me && !st['i' + e.p.kind]) { st['i' + e.p.kind] = 1; say({ soin: 'Une pomme : 35 % de moins', bombe: 'Une bombe : Frappe pour la lancer', etoile: 'Jauge ultime pleine !', galette: 'Galette au sucre : plus rapide !', ecu: 'Écu : le prochain coup est bloqué' }[e.p.kind], 1); }
  if (e.t === 'bonus') { snd.play('item'); say('Une vie de plus !', 1); }
  if (e.t === 'taunt') snd.play('taunt'); if (e.t === 'tech') { snd.play('perfect'); if (e.f === me) md.tech++; say('Belle réception'); }
  if (e.f === me && (e.t === 'throw' || e.t === 'ult')) md[e.t]++; if (e.t === 'block' && e.perfect) { if (e.v === me) { md.perfect++; buzz(12); } say('Garde parfaite !'); } if (e.t === 'break') say('Garde brisée !'); if (e.t === 'ledge' && e.f.dmg > 100) say(rnd(['Sauvetage in extremis', 'Encore en vie !'])); if (e.t === 'counter') say('Contré !');
  if (e.t === 'cible') { snd.play('perfect'); buzz(12); if (e.n && e.n < 4) say(e.n === 1 ? 'Plus qu’une !' : `Encore ${e.n}`, 1); } if (e.t === 'final') { banner('Frappe !', 900); snd.play('go'); }
  if (e.t === 'subite') { banner('Mort subite !', 1300, 'clamp(26px,8.5vh,64px)'); snd.play('corne'); buzz([30, 40, 60]); say('Le prochain coup fait la différence', 1); M.tipT = S.t + 210; }
  if (e.t === 'evt') { banner(e.n, 1500, 'clamp(20px,4.6vh,34px)'); snd.play('corne'); buzz(25); } if (e.t === 'evs') snd.play(e.s, e.q || 0);
  if (e.t === 'boss') { if (e.k === 'maree') say('La Meuse déborde : grimpe !', 1); snd.play({ eau: 'quake', bulle: 'steam', maree: 'vent', choc: 'quake', pic: 'quake', swoop: 'dodge' }[e.k] || 'roar'); if (e.k === 'choc') { buzz(40); say('Elle est sonnée, profites-en !', 1); } } if (e.t === 'phase') { snd.play('roar'); if (e.dead) { snd.play('ko'); M.slow = .45; buzz([60, 40, 120]); } else if (!e.hello) say('La Vouivre enrage !', 1); }
  if (e.t === 'end') { M.endT = 1; M.slow = .3; snd.music(null); snd.play('game'); banner(e.timeUp ? 'Temps !' : e.goal && M.me.team === e.winner.team ? 'Réussi !' : 'Terminé !', 2300); }
  if (M.les >= 0) { const l = M.lm; if (e.f === M.me) { if (e.t === 'move') l.mv[e.id] = 1; else l.ev[e.t] = (l.ev[e.t] || 0) + 1; } if (e.t === 'ko' && e.f !== M.me) l.ev.ko = 1; else if (e.t === 'ko') l.ev.ko = 0; }
}
function dummyIn(f) { const o = { x: 0, y: 0, a: 0, s: 0, j: 0, d: 0, g: 0, u: 0 }; if (f.st === 'spawn') { o.y = f.sf > 41 ? -1 : 0; return o; } if (f.st === 'ledge') { o.y = 1; return o; } if (Math.abs(f.x) > M.sim.main.x2 && !f.ground) { o.x = f.x > 0 ? -1 : 1; if (f.vy < 0 && M.sim.t % 20 === 0) f.jumps > 0 ? o.j = 1 : (o.s = 1, o.y = 1, o.x *= .5); return o; } if (f.st === 'down') { o.j = 1; return o; } if (M.dummy === 'jump') o.j = M.sim.t % 50 < 12 ? 1 : 0; if (M.dummy === 'guard') o.d = 1; return o; }
// — Commentaires en direct —
let sayT; function say(t, hi) { if (!opt.talk || !M || M.les >= 0 || (!hi && M.tipT > M.sim.t) || (!hi && M.sim.t - M.talkT < 150)) return; M.talkT = M.sim.t; $$('#pad .vise').forEach(e => e.classList.remove('vise')); const b = $('#say'); b.textContent = t; b.className = ''; void b.offsetWidth; b.className = 'on'; clearTimeout(sayT); sayT = setTimeout(() => b.className = '', 1700); }
// — Premiers combats au doigt : un conseil au moment où il sert, une seule fois, jamais si le geste est déjà connu —
// [clé, bouton montré, texte, quand le dire, geste déjà fait]
const loin = (f, v) => Math.hypot(f.x - v.x, f.y - v.y), TIPS = [
  ['retour', 'j', () => opt.retour ? 'Garde Saut appuyé pour revenir !' : 'Stick en haut + Spécial pour revenir !', (S, f) => f.st === 'air' && Math.abs(f.x) > S.main.x2 + .2 && f.y < 3, () => 0],
  ['ultime', 'u', () => 'Ultime prête : touche le bouton jaune !', (S, f) => f.meter >= 100, () => M.md.ult],
  ['smash', 'a', () => 'Il est fragile : glisse le doigt sur Frappe !', (S, f, v) => v.dmg > 60 && loin(f, v) < 5, (S, f) => f.st === 'attack' && /smash/.test(f.move?.anim + f.move?.id)],
  ['saisie', 'g', () => 'Il se protège : Saisie passe à travers.', (S, f, v) => v.st === 'shield' && loin(f, v) < 3, () => M.md.throw],
  ['garde', 'd', () => 'Tiens Garde pour bloquer les coups.', (S, f) => f.dmg > 45, (S, f) => f.st === 'shield'],
  ['debut', 'a', () => 'Pouce gauche pour bouger, Frappe pour attaquer.', S => S.t > 30, () => 0],
];
function conseils() {
  const S = M.sim, f = M.me; if (M.net || !tactile || man.on || M.two || M.les >= 0 || M.o.training || M.o.mini || save.taught || (st.m || 0) > 12 || S.over || f.dead || f.out) return; const T = save.tips ||= {};
  for (const [k, , , , fait] of TIPS) if (!T[k] && fait(S, f)) T[k] = 1; if (S.t < (M.tipT || 0) + 90) return;
  const v = S.f.filter(q => q.team !== f.team && !q.dead && !q.out).sort((a, b) => loin(f, a) - loin(f, b))[0]; if (!v) return; const q = TIPS.find(([k, , , quand]) => !T[k] && quand(S, f, v)); if (!q) return;
  T[q[0]] = 1; store(); M.tipT = S.t + 210; const b = $('#say'), p = $(`#pad [data-b=${q[1]}]`); b.textContent = q[2](); b.className = ''; void b.offsetWidth; b.className = 'on tip'; $$('#pad .vise').forEach(e => e.classList.remove('vise')); p.classList.add('vise'); clearTimeout(sayT); sayT = setTimeout(() => { b.className = ''; p.classList.remove('vise'); }, 3500);
}
let toT; function toast(t) { const b = $('#toast'); b.textContent = t; b.hidden = false; clearTimeout(toT); toT = setTimeout(() => b.hidden = true, 2200); }
// — Ralenti de l'action décisive : les 2,5 dernières secondes sont enregistrées en continu —
const RL = 170;
function record() {
  const S = M.sim, k = M.ri % RL, r = M.rec[k] ||= { f: S.f.map(() => ({})), plats: S.plats.map(() => ({})) }; S.f.forEach((f, i) => Object.assign(r.f[i], f)); S.plats.forEach((p, i) => { const q = r.plats[i]; q.x = p.x; q.y = p.y; q.w = p.w; q.vx = p.vx; q.vy = p.vy; });
  r.proj = S.proj.length ? S.proj.map(p => ({ ...p })) : []; r.pick = S.pick.length ? S.pick.map(p => ({ ...p })) : []; r.freeze = S.freeze; r.ev = M.recEv; M.recEv = []; M.ri++;
}
function startReplay() {
  const S = M.sim, n = Math.min(M.ri, RL), fr = Array.from({ length: n }, (_, i) => M.rec[(M.ri - n + i) % RL]), lost = [...S.over.rank].reverse().find(f => f.team !== S.over.winner.team); let hit = -1; fr.forEach((r, i) => { if (r.ev.some(e => e.t === 'hit' && e.v === lost && !e.link)) hit = i; });
  if (hit < 0) return results(); const from = Math.max(0, hit - 55); M.rp = { fr: fr.slice(from), hit: hit - from, i: 0, a: 0, end: S.f.map(f => ({ ...f })), lost, by: S.over.winner, sim: { f: S.f, over: null, training: false } }; put(0); view.setFighters(S.f); view.d = 12; view.look.set(lost.x, lost.y + 1, 0); $('#rep').hidden = false; document.body.classList.add('rp'); snd.play('proj'); $('#banner').innerHTML = '';
}
function put(i) { const R = M.rp, r = R.fr[i]; R.sim.f.forEach((f, k) => Object.assign(f, r.f[k])); Object.assign(R.sim, { proj: r.proj, pick: r.pick, plats: r.plats, freeze: r.freeze, t: i }); for (const e of r.ev) { view.event(e, R.sim); if (e.t === 'hit') snd.play('hit', Math.min(1, e.d / 14)); if (e.t === 'ko') snd.play('ko'); } }
function endReplay() { const R = M.rp; if (!R) return; M.rp = null; M.sim.f.forEach((f, i) => Object.assign(f, R.end[i])); document.body.classList.remove('rp'); $('#rep').hidden = true; results(); }
$('#rep').onclick = () => M && M.rp && endReplay();
function replayFrame(dt) {
  const R = M.rp, near = Math.abs(R.i - R.hit); R.a += dt * 60 * (near < 9 ? .16 : near < 26 ? .4 : .9); while (R.a >= 1) { R.a--; R.i++; if (R.i >= R.fr.length || R.i > R.hit + 62) return endReplay(); put(R.i); }
  const a = R.lost, b = R.by, k = R.i / R.fr.length, far = Math.min(1, Math.max(0, R.i - R.hit) / 30), x = a.x * (.5 + far * .3) + (Math.abs(b.x - a.x) < 7 ? b.x : a.x) * (.5 - far * .3); view.frame(R.sim, R.sim.freeze ? 1 : R.a, dt * .6, { x: Math.max(-12, Math.min(12, x)), y: Math.max(-4, Math.min(8, a.y * .7 + .3 * b.y + 1)), d: (port() ? 13 : 8.5) + far * 7, up: .06 + k * .1, ox: (k - .5) * 5, rate: .0008 });
}
let vsO = null; // une revanche ou un nouvel essai ne repasse pas par la présentation
function vsShow(o) {
  const S = M.sim, b = $('#vs'), again = vsO && vsO.stage === o.stage && vsO.fighters.map(f => f.ch).join() === o.fighters.map(f => f.ch).join(); vsO = o; b.hidden = true;
  if (o.training || o.mini || o.survive || again || S.f.some(f => f.boss || f.log)) return;
  const me = S.f[0], A = S.f.filter(f => f.team === me.team), B = S.f.filter(f => f.team !== me.team), side = L => `<div class="n${L.length}" style="--c:${C(L[0])}"><p>${L.map(f => `<img alt="" src="${faces[f.id + f.skin]}">`).join('')}</p><b>${L.map(nomDe).join(', ')}</b></div>`;
  b.innerHTML = side(A) + '<strong>VS</strong>' + side(B) + `<em>${mode === 'eclair' && serie ? `Combat ${serie.n + 1} · ` : ''}${S.stage.name}${mode === 'eclair' && o.mod !== 'normal' ? `<b>${MODS[o.mod][0]} : ${MODS[o.mod][1]}</b>` : ''}</em>`; b.hidden = false; M.vite = mode === 'eclair' && serie?.n > 0; M.intro = !M.vite ? 290 : o.mod === 'normal' ? 260 : 330;
}
$('#vs').addEventListener('pointerdown', e => { e.preventDefault(); if (M && M.intro > 190) M.intro = 190; });
// Les aides du doigt : retour avec Saut (aides.js) et bord qui retient (f.aide, sim.js)
function aide(f, o) {
  if (!M.net) { f.aide = opt.retour && doigt(); f.vise = opt.vise && doigt(); } return f.aide ? retour(M.sim, f, o, M.jm ||= {}) : o;
}
function tick() {
  if (M.net && !LI.depart()) return;
  const S = M.sim;
  if (M.repr > 0) { if (--M.repr === 12) banner('Go !', 420); inp.read(0, M.two); return; }
  if (M.intro > 0) { M.intro--; if (M.intro === 188) { $('#vs').hidden = true; if (M.vite) M.intro = 92; /* Éclair enchaîne : pas de 3, 2, 1 après le premier combat */ } const c = M.vite ? { 90: 'Prêt ?', 45: 'Go !' }[M.intro] : M.o.mini ? { 105: 'Prêt ?', 45: 'Go !' }[M.intro] : { 180: '3', 135: '2', 90: '1', 45: 'Go !' }[M.intro]; if (c) { banner(c, 620); snd.play(c === 'Go !' ? 'go' : 'count'); } if (M.intro > 40) { inp.read(0, M.two); return; } }
  if (M.net) { for (const e of LI.pas(() => aide(M.me, inp.read(0, false)))) if (M) onEvent(e); if (!M) return; } else {
  const I = S.f.map((f, i) => f.ctrl === 'j1' ? aide(f, inp.read(0, M.two)) : f.ctrl === 'j2' ? inp.read(1) : f.ctrl === 'boss' ? NOIN : f.ctrl === 'dummy' || (S.training && M.dummy !== 'cpu') ? dummyIn(f) : M.ai[i].think(S, f));
  S.step(I); for (const e of S.ev) onEvent(e); S.ev.length = 0; } M.recEv ||= []; conseils(); if (!S.training && !M.net && M.endT < 60) record();
  if (M.les >= 0 && !M.lw) { if (LESSONS[M.les][2](M.me, M.lm, S)) { M.lw = 55; $('#lesson').classList.add('ok'); snd.play('ok'); } } else if (M.lw && --M.lw === 0 && M.les >= 0) lesNext();
  if (M.cT && --M.cT === 0) $('#combo').className = '';
  if (M.endT) { M.endT++; if (M.endT > (mode === 'eclair' ? 26 : 46)) M.slow = 1; if (M.endT === (mode === 'eclair' ? 66 : M.quiet ? 96 : 118)) opt.replay && !M.net && !S.over.timeUp && !M.quiet && mode !== 'eclair' ? startReplay() : results(); }
}
function hud() {
  const S = M.sim; S.f.forEach((f, i) => {
    if (f.boss) { const w = Math.max(0, f.hp / f.max * 100); if (M.bw !== w) { M.bw = w; $('#boss u').style.width = w + '%'; $('#boss').classList.toggle('rage', !!f.rage); } M.tags[i * 2].hidden = M.tags[i * 2 + 1].hidden = true; M.hud[i].el.hidden = true; return; }
    const h = M.hud[i], v = Math.floor(f.dmg); if (f.log) M.tags[i * 2].hidden = M.tags[i * 2 + 1].hidden = true; if (h.v !== v) { h.v = v; h.p.innerHTML = v + '<small>%</small>'; h.p.classList.toggle('w', v > 99); const k = Math.min(1, v / 140); h.p.style.color = `hsl(${48 - k * 48} 100% ${100 - Math.min(1, v / 50) * 36}%)`; }
    if (h.s !== f.stocks) { h.s = f.stocks; h.st.innerHTML = S.training || S.mini || (S.survive && i) ? '' : '<i></i>'.repeat(Math.max(0, Math.min(5, f.stocks))); h.el.classList.toggle('out', f.out); } const g = Math.floor(f.meter); if (h.g !== g) { h.g = g; h.m.style.width = g + '%'; h.el.classList.toggle('full', g >= 100); if (i === 0) { const was = $('#pad').classList.contains('ult'); if (g >= 100 && !was) snd.play('full'); $('#pad').classList.toggle('ult', g >= 100); } }
    const t = M.tags[i * 2], o = M.tags[i * 2 + 1], on = !f.dead && !f.out; let [x, y] = on ? view.project(f.x, f.y + f.h + .35) : [0, 0]; const w = E.W, H = E.H, off = on && !f.log && (x < -10 || x > w + 10 || y < -30 || y > H + 30);
    if (f.ctrl[0] === 'j') { t.hidden = !on || off || !!S.over; t.style.transform = `translate(${x | 0}px,${y | 0}px) translate(-50%,-100%)`; } o.hidden = !off; if (off) o.style.transform = `translate(${Math.max(8, Math.min(w - 58, x - 25)) | 0}px,${Math.max(8, Math.min(H - 58, y)) | 0}px)`;
  });
  const say2 = t => { if (M.clk !== t) $('#clock').textContent = M.clk = t; }, d1 = n => String(Math.floor(n * 10) / 10).replace('.', ',');
  if (S.over) say2(''); else if (S.mini === 'cibles') say2(`${d1(S.t / 60)} s`); else if (S.mini === 'averse') say2(`${d1(S.t / 60)} s`); else if (S.mini === 'rondin') say2(S.left > 0 ? `${Math.ceil(S.left / 60)}` : 'Dernier coup'); else if (S.goal) say2(`${Math.min(S.goal, S.f[0].kos)}/${S.goal} K.-O.`); else if (S.survive && !S.hold) { const t = `${S.f[0].kos} K.-O.`; if (M.clk !== t) $('#clock').textContent = M.clk = t; } else if (S.time && !S.over) { const s = Math.ceil(S.time / 60), t = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (M.clk !== t) $('#clock').textContent = M.clk = t; } else if (S.over) $('#clock').textContent = '';
}

// — Résultats —
function results() {
  const S = M.sim, W = S.over.winner, won = W.team === M.me.team, arc = mode === 'arcade' && ladder; let title = `${W.label === 'J1' || W.label === 'J2' ? W.label + ' gagne' : W.label + " l'emporte"}`; if (!M.two) title = won ? 'Victoire !' : S.over.timeUp && S.over.goal ? 'Trop tard' : 'Défaite'; let go = 'Revanche'; const me = M.me, md = M.md, notes = [], sv = S.survive && !S.goal && !S.hold, was = level().n;
  if (sv) { title = `${me.kos} K.-O.`; const rec = me.kos > (st.wave || 0); if (rec) st.wave = me.kos; notes.push(rec ? 'Nouveau record de survie !' : `Record de survie : ${st.wave || 0}`); go = 'Rejouer'; }
  const U = { cibles: 's', averse: 's', rondin: 'm' }[S.mini], fmt = v => String(v).replace('.', ',') + ' ' + U; let win = won && !sv && !S.mini, first = 0;
  if (S.mini) { const v = S.score || 0, k = S.mini === 'cibles' ? 'cibles' + S.stage.id : S.mini, old = save.rec[k], better = v > 0 && (!old || (S.mini === 'cibles' ? v < old : v > old)); title = v ? fmt(v) : 'Raté'; if (better) save.rec[k] = v; notes.push(better ? 'Nouveau record !' : old ? `Record : ${fmt(old)}` : ''); go = 'Rejouer'; }
  if (M.o.day && !won) { const d = M.o.day, n = aideJour(d); save.dj = { d, n: (save.dj?.d === d ? save.dj.n : 0) + 1 }; if (aideJour(d) > n) notes.push('Coup de pouce : les adversaires seront un peu moins forts'); }
  if (M.o.day && won) { if (save.day !== M.o.day) { save.day = M.o.day; save.xp += 150; bump('daily'); notes.push('Défi du jour réussi : +150 XP'); } }
  if (mode === 'adv') { const q = STEPS[advI], r = starsOf(q, { S, me, md, won, t: S.over.at / 60 }), old = save.adv[advI] || 0, v = r[0] ? r.reduce((a, b, k) => a | (b ? 1 << k : 0), 0) : 0; first = !(old & 1) && v & 1; save.adv[advI] = old | v; const add = [1, 2, 4].filter(k => v & k && !(old & k)).length; save.xp += add * 25; if (q.t === 'boss' && v && !save.viv[me.id]) { save.viv[me.id] = 1; notes.push(`Tenue d'or débloquée pour ${me.ch.name} !`); }
    M.starH = `<ol class="stars">${starTxt(q).map((t, k) => `<li class="${v & 1 << k ? 'on' : ''}">${ST5}<span>${t}</span></li>`).join('')}</ol>`; go = v ? 'Continuer' : 'Réessayer'; if (v) delete save.fail[advI]; else if (!S.mini) { const n = helpN(); save.fail[advI] = (save.fail[advI] || 0) + 1; if (helpN() > n) notes.push('Coup de pouce : les adversaires seront un peu moins forts'); } if (!S.mini) title = v ? 'Étape réussie !' : title; }
  if (mode === 'tour' && tour) { if (won) { tourAdvance(me.stocks, S.f[1].stocks); if (tour.n > 2) { title = 'Champion !'; bump('tour'); notes.push('Tu remportes le tournoi'); go = 'Terminer'; keep('tour'); } else go = 'Tour suivant'; } else { title = 'Éliminé'; go = 'Nouveau tournoi'; keep('tour'); } }
  if (mode === 'eclair' && serie) {
    const rec = st.ecl || 0; if (won) { serie.n++; title = serie.n > 1 ? `${serie.n} d'affilée !` : 'Victoire !'; go = 'Suivant'; } else { title = serie.n ? `Série de ${serie.n}` : 'Défaite'; go = 'Nouvelle série'; }
    if (serie.n > rec) { st.ecl = serie.n; notes.push('Nouveau record de série !'); } else if (rec) notes.push(`Record : ${rec} d'affilée`); if (won && serie.suiv.mod !== 'normal') notes.push(`Prochain combat : ${MODS[serie.suiv.mod][0].toLowerCase()}`); if (!won) { if (!save.lvl) save.al = Math.max(1, Math.min(9, (save.al || 3) + (serie.n < 1 ? -1 : serie.n < 2 ? -.5 : serie.n > 4 ? 1 : 0))); serie = null; } /* la série suivante part plus bas après une défaite rapide, plus haut après une longue */ keep('eclair', serie);
  }
  bump('m'); for (const k of ['perfect', 'tech', 'ult', 'throw']) bump(k, md[k]); bump('ko', me.kos); st.combo = Math.max(st.combo || 0, md.combo); if (win) { bump('w'); save.won[me.id] = (save.won[me.id] || 0) + 1; if (save.won[me.id] === 5) notes.push('Quatrième tenue débloquée !'); if (!me.falls && S.f.length === 2 && S.f[1].lvl > 6) st.clean = 1; }
  if (M.net?.note) notes.push(M.net.note);
  notes.push(...doMissions(S, me, md, win));
  const gain = Math.round(10 + me.dealt / 8 + me.kos * 12 + (win ? 40 : 0) + (S.mini ? 15 : 0)); save.xp += gain;
  if (!save.lvl && ['versus', 'arcade', 'tour'].includes(mode) && !M.two && !M.o.training) save.al = Math.max(1, Math.min(9, (save.al || 3) + (won ? me.falls ? .5 : 1 : -1)));
  if (arc) { ladder.t += S.over.at; if (won) { ladder.i++; ladder.f = 0; if (ladder.i < 7) keep('arcade', ladder); else keep('arcade'); if (ladder.i >= 7) { title = 'Sommet atteint !'; const c = ladder.me.ch, first = !save.clear[c]; save.clear[c] = 1; const s = Math.round(ladder.t / 60); if (!save.best[c] || s < save.best[c]) save.best[c] = s; notes.push(`${charById(c).name} : ${s / 60 | 0} min ${s % 60} s${first ? '. Troisième tenue débloquée !' : `, record ${save.best[c] / 60 | 0} min ${save.best[c] % 60} s`}`); go = 'Terminer'; } else go = 'Étape suivante'; } else { ladder.lost++; const n = aideAsc(); ladder.f = (ladder.f || 0) + 1; if (aideAsc() > n) notes.push('Coup de pouce : les adversaires seront un peu moins forts'); keep('arcade', ladder); go = 'Réessayer'; } }
  const got = award(); got.forEach(g => notes.push(`Succès : ${g}`)); const now = level(); if (now.n > was) notes.push(`Niveau ${now.n} atteint !`); store(); wake(false);
  const medals = [!me.falls && won && 'Aucune vie perdue', md.combo > 4 && `Série de ${md.combo} coups`, md.perfect > 2 && `${md.perfect} gardes parfaites`, md.big > 21 && `Coup à ${Math.round(md.big)} %`, me.kos > 3 && `${me.kos} éjections`, md.tech && (md.tech > 1 ? `${md.tech} réceptions maîtrisées` : 'Réception maîtrisée')].filter(Boolean).slice(0, 3);
  const ev = sv || S.mini ? [me] : S.over.rank.filter(f => !f.boss && !f.log && (f.team === me.team || !S.survive)); show('results'); $('#resT').textContent = title;
  $('#resL').innerHTML = (M.starH || '') + notes.filter(Boolean).slice(0, 3).map(n => `<p>${n}</p>`).join('') + (M.starH || S.mini ? [] : ev).map((f, i) => `<div style="--c:${C(f)}"><b>${i + 1}</b><img alt="" src="${faces[f.id + f.skin]}"><em>${f.label === 'J1' || f.label === 'J2' || f.ctrl === 'net' ? f.label + ', ' + f.ch.name : f.label}</em><span>${f.kos} K.-O., ${Math.round(f.dealt)} dégâts</span></div>`).join('') + (medals.length ? `<ul>${medals.map(q => `<li>${q}</li>`).join('')}</ul>` : '') + `<div class="xp"><em>Niveau ${now.n}, ${now.t}</em><i><u style="width:${now.p * 100}%"></u></i><span>+${gain} XP</span></div>`;
  $('#resSel').hidden = !['versus', 'survie', 'training'].includes(mode) && !(mode === 'eclair' && !serie); $('#resGo').textContent = go; $('#resHome').textContent = mode === 'adv' ? 'Carte' : mode === 'epr' ? 'Épreuves' : mode === 'ligne' ? 'Autre joueur' : 'Menu'; const o = M.o, vv = !!(mode === 'adv' && save.adv[advI] & 1 && go === 'Continuer'), fin = first && (advI === 19 || advI === 26); $('#resGo').onclick = () => { if (mode === 'ligne') return LI.revanche(); if (mode === 'eclair') return eclair(true); if (o.day) return defi(); if (mode === 'adv') { if (!vv) return begin(advSet()); advMap(); if (fin) { $('#epiT').textContent = advI === 26 ? EPI2 : EPI; $('#epiH').textContent = advI === 26 ? 'La ville est en fête' : 'Le courant est de retour'; $('#epiP').textContent = advI === 26 ? 'Il te reste des étoiles à décrocher tout au long de la rivière.' : 'La route continue vers Charleville, où un festival tourne mal. Avec 45 étoiles, la Vouivre t’accorde aussi une revanche.'; $('#epi').hidden = false; } return; } if (mode === 'tour' && tour) { if (!won) startTour(); else tour.n > 2 ? home() : drawTour(); } else if (arc) { if (ladder.i >= 7) home(); else if (won) drawLadder(); else $('#ladGo').onclick(); } else begin(o); };
  const X = port() ? [0, -2.2, 2.2, 3.6] : [0, 2, -1.9, 3.7]; view.setFighters(ev.map((f, i) => pose(f.id, f.skin, i === 0 ? (sv && !won ? 'clap' : 'win') : f.team === W.team ? 'win' : 'clap', X[i], { face: i === 0 ? 1 : X[i] > 0 ? -1 : 1, color: C(f) }))); view.models.forEach((m, i) => m.zoff = i ? -1.5 : .6);
  ui = () => port() ? { x: 0, y: .9, d: 12, up: .06, sx: .0001, sy: .16 } : { x: .2, y: 1.3, d: 8, up: .05, sx: .24 }; const f = view.fx; view.beamF = null; for (let i = 0; i < 90; i++) f.add((Math.random() - .5) * 12, 5 + Math.random() * 6, Math.random() * 3 - 1, 0, -.01, { c: rnd(TEAM), s: .3, l: 4, L: 4, k: 3, g: .0006, drag: .99, vr: .15 });
  M = null; $('#resGo').disabled = false; LI.resultat(); snd.play(won ? 'win' : 'lose'); setTimeout(() => { if (screen === 'results') snd.music('menu'); }, 1900);
}
$('#resSel').onclick = () => select(mode); $('#resHome').onclick = () => mode === 'adv' ? advMap(advI) : mode === 'epr' ? trials() : mode === 'ligne' ? ligne() : home();

// — Pause et fenêtres —
function pzTrain() { $('#pzT').innerHTML = !M || !M.o.training ? '' : M.les >= 0 ? '<button data-t="l">Passer cette leçon</button>' : $('#train').innerHTML; }
$('#pzT').addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (t === 'l') { pause(false); lesNext(); } else if (t) { $(`#train [data-t=${t}]`).click(); pzTrain(); } });
function pause(on) { if (!M || M.endT || M.rp) return; $('#pause').classList.toggle('net', !!M.net); $('#pause h2').textContent = M.net ? 'Le combat continue' : 'Pause'; if (M.net) { $('#pause').hidden = !on; $('#pzT').innerHTML = ''; return inp.reset(); } if (tactile && M.paused && !on && !(M.intro > 0)) { M.repr = 48; banner('Prêt ?', 520); } /* le temps de reposer les pouces */ M.paused = on; $('#pause').hidden = !on; pzTrain(); inp.reset(); snd.duck(on); if (!on) wake(true); }
$('#pauseB').onclick = () => pause(true); $('#pzGo').onclick = () => pause(false); $('#pzRe').onclick = () => mode === 'eclair' ? eclair() : begin(M.o); /* Éclair : recommencer relance une série, sinon on effacerait ses défaites */ $('#pzQuit').onclick = () => { if (mode === 'eclair') keep('eclair'); if (mode === 'ligne') return ligne(); return mode === 'adv' ? advMap(advI) : mode === 'epr' ? trials() : home(); };
// Bouton ou geste Retour du téléphone : on recule d'un écran au lieu de quitter le jeu
function recule() {
  if (document.body.classList.contains('placing')) return placeEnd(), true; const m = $$('.modal').filter(x => !x.hidden && x.id !== 'pause')[0]; if (m) return m.hidden = true;
  if (M && M.rp) return endReplay(), true; if (M) return M.endT || pause(M.net ? $('#pause').hidden : !M.paused), true; if (screen === 'results') return $('#resHome').click(), true;
  const b = $(`#${screen} [data-back]`); if (b) b.click(); return !!b;
}
const pomme = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1; // pas de bouton Retour chez Apple : seulement un geste de bord, qui gênerait le stick
if (tactile && !pomme) try { history.pushState({ jeu: 1 }, ''); addEventListener('popstate', () => { if (recule()) history.pushState({ jeu: 1 }, ''); else addEventListener('pointerdown', () => history.pushState({ jeu: 1 }, ''), { once: true }); }); } catch { }
document.addEventListener('visibilitychange', () => { if (document.hidden && M && !M.net) pause(true); snd?.sleep(document.hidden); });
addEventListener('keydown', e => { if (e.target.matches?.('textarea,input') && e.code !== 'Escape') return; if (M && M.rp && !e.repeat) return endReplay(); if (e.code === 'Escape' || e.code === 'KeyP') { if (document.body.classList.contains('placing')) return placeEnd(); const m = $$('.modal').filter(x => !x.hidden && x.id !== 'pause')[0]; if (m) return void (m.hidden = true); if (M) pause(M.net ? $('#pause').hidden : !M.paused); else if (screen === 'results') $('#resHome').click(); else if (screen !== 'home' && screen !== 'load') $(`#${screen} [data-back]`)?.click(); } });
$$('[data-close]').forEach(b => b.onclick = () => b.closest('.modal').hidden = true);
$$('[data-back]').forEach(b => b.onclick = () => { if (screen === 'stages') select(mode); else if (screen === 'select' && mode === 'adv') advMap(advI); else if (screen === 'select' && mode === 'epr') trials(); else if (screen === 'select' && mode === 'ligne') ligne(); else home(); });
$$('[data-go]').forEach(b => b.onclick = () => { const g = b.dataset.go; if ($('#' + g)?.classList.contains('modal')) { if (g === 'options') drawOpt(); if (g === 'help') drawKeys(); if (g === 'succes') drawSucc(); if (g === 'moves') drawMoves(); $('#' + g).hidden = false; } else if (g === 'eclair') eclair(reprise()); else if (g === 'lesson') lesson(); else if (g === 'adv') advMap(); else if (g === 'epr') trials(); else if (g === 'ligne') ligne(); else if (!save.run[g] || !resume(g)) select(g); });
document.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('#pad')) snd?.play(b.matches('.big') ? 'ok' : b.matches('[data-back],[data-close]') ? 'back' : 'ui'); });
for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, () => snd?.start(), true);
function drawMoves() { const c = charById(M ? M.me.id : sel.slots[sel.cur].ch), K = [['Spécial', 0], ['Côté + Spécial', 1], ['Haut + Spécial', 2], ['Bas + Spécial', 3], ['Ultime', 4]]; $('#mvT').textContent = c.name; $('#mvL').innerHTML = K.map(([k, i]) => `<div><small>${k}</small><b>${c.sp[i]}</b><span>${c.how[i]}</span></div>`).join(''); }
document.addEventListener('contextmenu', e => { if (!e.target.matches?.('textarea')) e.preventDefault(); }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());
$('#fs').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await screen_lock(); } } catch { } };
const screen_lock = async () => { try { await window.screen.orientation.lock('landscape'); } catch { } };
const drawKeys = () => $('#keys').innerHTML = [['Déplacement', 'ZQSD', 'Flèches', 'Stick gauche ou croix'], ['Frappe', 'J', 'Pavé 1 ou ;', man.label('a')], ['Smash', 'Maj + J', 'Ctrl droit + 1', 'Stick droit'], ['Spécial', 'K', 'Pavé 2 ou :', man.label('s')], ['Saut', 'Espace', 'Pavé 0 ou Entrée', man.label('j')], ['Garde', 'L', 'Pavé 3 ou !', man.label('d')], ['Saisie', 'I', 'Pavé 5', man.label('g')], ['Ultime', 'U', 'Pavé 6', man.label('u')], ['Narguer', 'T', 'Pavé 4', 'Select'], ['Pause', 'Échap', '', man.label('p')]].map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
const OPT = [['Commandes tactiles'], ['size', 'Taille des boutons', [[.86, 'Petits'], [1, 'Normaux'], [1.16, 'Grands']]], ['alpha', 'Opacité des boutons', [[.35, 'Discrète'], [.65, 'Moyenne'], [.93, 'Pleine']]], ['left', 'Disposition', [[false, 'Droitier'], [true, 'Gaucher']]], ['fixed', 'Stick', [[false, 'Suit le pouce'], [true, 'Fixe']]], ['haptic', 'Vibrations', [[0, 'Non'], [1, 'Légères'], [2, 'Fortes']]],
  ['Manette'], ['padA', 'Bouton du bas (A ou ✕)', [['a', 'Frappe'], ['j', 'Saut']]],
  ['Combat'], ['evts', 'Colères des arènes', [[false, 'Non'], [true, 'Oui']]],
  ['retour', 'Aide au bord et au retour', [[false, 'Non'], [true, 'Oui']]], ['vise', 'Aide à la visée', [[false, 'Non'], [true, 'Oui']]],
  ['Image et batterie'], ['ecran', 'Sens du jeu', [['paysage', 'Toujours en paysage'], ['libre', 'Suit le téléphone']]], ['quality', 'Qualité graphique', [['basse', 'Économie'], ['auto', 'Auto'], ['haute', 'Haute']]], ['fps', 'Images par seconde', [[30, '30'], [60, '60'], [120, 'Maximum']]], ['shake', "Secousses de l'écran", [[0, 'Non'], [.2, 'Légères'], [.8, 'Fortes']]], ['flash', 'Flashs lumineux', [[false, 'Réduits'], [true, 'Complets']]],
  ['Son et ambiance'], ['music', 'Musique', [[0, 'Non'], [.35, 'Douce'], [.7, 'Normale'], [1, 'Forte']]], ['sfx', 'Effets sonores', [[0, 'Non'], [.45, 'Doux'], [.9, 'Normaux']]], ['replay', "Ralenti de l'action finale", [[false, 'Non'], [true, 'Oui']]], ['talk', 'Commentaires', [[false, 'Non'], [true, 'Oui']]]];
function drawOpt() { $('#optL').innerHTML = OPT.map(([k, n, v]) => n ? `<div class="op"><b>${n}</b><div>${v.map(([x, l], i) => `<button data-o="${k}" data-v="${i}" aria-pressed="${opt[k] === x}">${l}</button>`).join('')}</div></div>` : `<h3>${k}</h3>`).join('').replace('<h3>Manette', '<button id="placeGo">Placer les boutons</button><h3>Manette') + '<h3>Progression</h3><button id="trGo">Transférer ma progression</button><h3>Fluidité</h3><button id="raGo">Relevé de mon téléphone</button>'; }
$('#optL').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'placeGo') return place(); if (b.id === 'raGo') { $('#raC').value = rapport(); $('#raM').textContent = ''; $('#options').hidden = true; $('#rapport').hidden = false; return; } if (b.id === 'trGo') { $('#trC').value = pack(); $('#trI').value = ''; $('#trM').textContent = ''; $('#options').hidden = true; $('#transfer').hidden = false; return; } const o = OPT.find(q => q[0] === b.dataset.o); opt[o[0]] = o[2][b.dataset.v][0]; store(); snd.vol(); if (o[0] === 'fps' || o[0] === 'quality') demi = false; if (o[0] === 'quality') { view.tier = 0; slowN = 0; } if (o[0] === 'haptic') buzz(30); E.libre = opt.ecran === 'libre'; mesure(); view.resize(); layout(); drawOpt(); });
// — Transfert de progression : un code à copier d'un appareil à l'autre. L'import fusionne et ne fait jamais perdre d'acquis. —
const MAPS = ['clear', 'best', 'won', 'st', 'done', 'adv', 'rec', 'viv'];
const pack = () => { const o = { xp: save.xp }; for (const k of MAPS) o[k] = save[k]; return 'AS1.' + btoa(JSON.stringify(o)); };
function unpack(txt) {
  let o; for (const t of [txt.replace(/\s+/g, ''), txt]) try { o ??= JSON.parse(atob(/AS1\.([\w+/=]+)/.exec(t)[1])); } catch { } /* coupé en lignes, ou suivi d'un autre mot */ if (!o || typeof o !== 'object') return false;
  const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e9; // rien d'autre que des nombres n'entre dans la sauvegarde
  for (const k of MAPS) for (const [q, v] of Object.entries(o[k] || {})) { if (!/^[a-zA-Z0-9]{1,24}$/.test(q) || !num(v)) continue; const w = Object.hasOwn(save[k], q) ? save[k][q] : undefined, low = k === 'best' || k === 'rec' && q.startsWith('cibles'); if (k === 'adv' && (!STEPS[q] || v > 7)) continue; save[k][q] = w === undefined ? v : k === 'adv' ? w | v : low ? Math.min(w, v) : Math.max(w, v); }
  if (num(o.xp)) save.xp = Math.max(save.xp, Math.floor(o.xp)); store(); return true;
}
const copie = async (t, m, dit) => { let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch { t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch { } } m.textContent = ok ? dit : 'Sélectionne le texte et copie-le.'; };
$('#trCopy').onclick = () => copie($('#trC'), $('#trM'), 'Code copié.');
$('#trOk').onclick = () => { const ok = unpack($('#trI').value); $('#trM').textContent = ok ? `Progression ajoutée : niveau ${level().n}, ${nStars()} étoiles.` : 'Ce code n’est pas valable. Copie-le en entier, à partir de « AS1. ».'; if (ok) { $('#trI').value = ''; $('#trC').value = pack(); if (screen === 'home') home(), $('#transfer').hidden = false; } };
// position des boutons : [distance au bord, distance au bas, taille]
const PAD = { a: [0, 0, 86], s: [91, 0, 70], j: [4, 92, 72], d: [79, 76, 64], g: [146, 62, 56], u: [82, 144, 70] };
function layout() {
  const z = Math.min(opt.size * Math.min(1.3, 1 / E.k), port() ? E.W / 390 : 9), side = opt.left ? 'left' : 'right', no = opt.left ? 'right' : 'left', B = document.body; B.classList.toggle('left', opt.left); B.style.setProperty('--pw', 206 * z + 'px'); B.style.setProperty('--pa', opt.alpha);
  $$('#pad [data-b]').forEach(el => { const k = el.dataset.b, [x, y, d] = PAD[k], [ox, oy] = opt.pos[k] || [0, 0], s = el.style; s[side] = (ox ? Math.max(-10, Math.min(x * z + ox, E.W - d * z - 30)) : x * z) + 'px'; s[no] = 'auto'; s.bottom = (oy ? Math.max(-10, Math.min(y * z + oy, E.H - d * z - 70)) : y * z) + 'px'; s.width = s.height = d * z + 'px'; });
}
let plBack = false, drag = null;
function place() { plBack = $('#game').hidden; $$('.modal').forEach(m => m.hidden = true); $('#game').hidden = false; $(`#${screen}`).classList.add('dimmed'); document.body.classList.add('placing'); $('#pad').classList.add('ult'); $('#place').hidden = false; }
function placeEnd() { document.body.classList.remove('placing'); $('#place').hidden = true; $$('.dimmed').forEach(x => x.classList.remove('dimmed')); $('#pad').classList.toggle('ult', !!M && M.me.meter >= 100); if (plBack) $('#game').hidden = true; else $('#pause').hidden = false; drawOpt(); $('#options').hidden = false; store(); }
$('#plOk').onclick = placeEnd; $('#plNo').onclick = () => { opt.pos = {}; layout(); };
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) $('#pad').addEventListener(t, e => {
  if (!document.body.classList.contains('placing')) return; e.preventDefault(); e.stopImmediatePropagation(); const el = e.target.closest('[data-b]');
  if (t === 'pointerdown' && el && !drag) { const k = el.dataset.b; drag = { k, id: e.pointerId, ...pt(e), o: opt.pos[k] || [0, 0], r: rect(el) }; try { el.setPointerCapture(e.pointerId); } catch { } }
  else if (drag && e.pointerId === drag.id) { if (t === 'pointermove') { const r = drag.r, P = pt(e), dx = Math.max(4 - r.left, Math.min(E.W - 4 - r.right, P.x - drag.x)), dy = Math.max(56 - r.top, Math.min(E.H - 4 - r.bottom, P.y - drag.y)); opt.pos[drag.k] = [Math.round(drag.o[0] + (opt.left ? dx : -dx)), Math.round(drag.o[1] - dy)]; layout(); } else drag = null; }
}, true);
// écran allumé pendant les combats
let lock = null; async function wake(on) { try { if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } else if (!on && lock) { await lock.release(); lock = null; } } catch { lock = null; } }

// ————— Relevé de fluidité : reste dans le téléphone, la personne le copie si elle veut —————
let rel = null;
function releve(dt) {
  const id = M.sim.stage.id; if (!rel || rel.id !== id) rel = { id, n: 0, t: 0, l: 0 }; rel.n++; rel.t += dt; if (dt > 1.6 / Math.min(demi ? 30 : 60, opt.fps)) rel.l++;
  if (rel.t >= 5) { const P = save.perf ||= {}, a = P[id] || [0, 0, 0]; P[id] = [a[0] + rel.n, +(a[1] + rel.t).toFixed(1), a[2] + rel.l]; rel = null; store(); }
}
function rapport() {
  const g = view.r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), P = Object.entries(save.perf || {});
  return ['Ardennes Stream, relevé du téléphone', navigator.userAgent, `Écran ${screen_()} · image ${$('#gl').width}×${$('#gl').height} · ${navigator.hardwareConcurrency || '?'} cœurs`, `Puce graphique : ${x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : 'inconnue'}`, `Qualité ${opt.quality}, allègement ${view.tier}/4${demi ? ', 30 images' : ''}, limite ${opt.fps}`, `Boutons ${opt.size}, stick ${opt.fixed ? 'fixe' : 'mobile'}${opt.left ? ', gaucher' : ''}${Object.keys(opt.pos).length ? ', déplacés' : ''}`,
    ...P.length ? P.map(([k, [n, t, l]]) => `${STAGES.find(q => q.id === k)?.name || k} : ${Math.round(n / t)} images/s, ${(l / n * 100).toFixed(1)} % en retard, ${Math.round(t)} s de combat`) : ['Aucun combat mesuré : joue au moins 5 secondes.']].join('\n');
}
const screen_ = () => `${innerWidth}×${innerHeight} ×${+(devicePixelRatio || 1).toFixed(2)}`;
$('#raCopy').onclick = () => copie($('#raC'), $('#raM'), 'Relevé copié.');
$('#raZ').onclick = () => { save.perf = {}; rel = null; store(); $('#raC').value = rapport(); $('#raM').textContent = 'Mesures effacées.'; };

// ————— Boucle —————
let last = 0, slowN = 0, fn = 0, ft = 0, due = 0, lostGL = false, demi = false;
// le combat attend que les personnages soient chargés (connexion lente), mais pas indéfiniment
function loading(now) { const w = !!M.hold && now < M.hold && view.models.some(m => m.wait && !m.skin && !m.ko); if (!w && M.hold && view.models.some(m => m.wait && !m.skin)) toast('Réseau coupé : un combattant sera là dès que possible.'); if (!w) M.hold = 0; if (w !== !!M.att) { M.att = w; $('#wait').hidden = !w; } return w; }
function frame(now) {
  requestAnimationFrame(frame); const step = 1000 / (M && !M.paused || !tactile ? demi ? Math.min(30, opt.fps) : opt.fps : Math.min(30, opt.fps)); /* menus et pause à 30 images sur téléphone : moins de chauffe */ if (now < due - 1.5) return; due = Math.max(due + step, now - step); // cadence plafonnée : moins de chauffe sur les écrans 90 et 120 Hz
  let dt = Math.min(.1, (now - last) / 1000 || .016); last = now; if (document.hidden || lostGL) return;
  // qualité automatique : on descend d'un cran après deux mesures lentes d'affilée
  if (opt.quality === 'auto' && dt < .1 && (M || !tactile)) { ft += dt; if (++fn >= 80) { slowN = ft / fn > 1.32 / Math.min(demi ? 30 : 60, opt.fps) ? slowN + 1 : 0; if (slowN >= 2 && view.tier < 4) { view.tier++; save.tier = view.tier; store(); view.resize(); slowN = 0; } else if (slowN >= 3 && tactile) { demi = true; slowN = 0; } /* tout est déjà allégé : mieux vaut 30 images régulières que 45 en dents de scie */ fn = ft = 0; } }
  if (M && !M.paused && !M.rp && !M.hold && !(M.intro > 0) && !(M.repr > 0)) releve(dt);
  if (M && M.rp) return M.paused ? 0 : replayFrame(dt);
  let al = 1; if (M && !M.paused && !$('#game').hidden && !loading(now)) { M.acc += dt * 60 * M.slow * (M.o.mod === 'turbo' ? 1.3 : 1) * (M.net?.duel?.rythme || 1); let n = 0; while (M && M.acc >= 1 && n++ < 6) { M.acc -= 1; tick(); } if (M) { if (M.acc > 1) M.acc = 0; al = M.acc; } }
  if (M && M.rp) return; if (M) { view.frame(M.sim, M.sim.freeze > 0 ? 1 : al, M.paused ? 0 : dt * M.slow, null); hud(); } else if (tour?.job && screen === 'results') { tour.job(5); view.frame(null, 1, dt, ui && ui()); } else if (screen !== 'adv') view.frame(null, 1, dt, ui && ui()); // la carte recouvre la 3D : inutile de la dessiner
}
// la taille arrive parfois en retard quand on pivote ou que la page s'ouvre dans une appli : on la surveille
const cadre = () => { E.libre = opt.ecran === 'libre'; if (mesure() && view) { view.resize(); layout(); } };
addEventListener('resize', cadre); addEventListener('orientationchange', () => { for (const t of [60, 250, 700]) setTimeout(cadre, t); }); document.addEventListener('fullscreenchange', cadre); document.addEventListener('visibilitychange', cadre); addEventListener('focusout', () => setTimeout(cadre, 60)); new ResizeObserver(cadre).observe(document.documentElement);

const RONDIN = "data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A//www.w3.org/2000/svg%27%20viewBox%3D%270%200%20100%20100%27%3E%3Cg%20stroke%3D%27%232a1230%27%20stroke-width%3D%275%27%3E%3Cpath%20d%3D%27M24%2024v66h52V24z%27%20fill%3D%27%238a5a3a%27/%3E%3Cellipse%20cx%3D%2750%27%20cy%3D%2724%27%20rx%3D%2726%27%20ry%3D%2711%27%20fill%3D%27%23f0cf9a%27/%3E%3Ccircle%20cx%3D%2739%27%20cy%3D%2750%27%20r%3D%277%27%20fill%3D%27%23fff%27/%3E%3Ccircle%20cx%3D%2761%27%20cy%3D%2750%27%20r%3D%277%27%20fill%3D%27%23fff%27/%3E%3C/g%3E%3C/svg%3E";
// les portraits (0,8 Mo) arrivent après le menu, puis remplissent les places laissées vides
const VIDE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; let F = null;
async function portraits() {
  const lire = () => fetch('persos/vignettes.json').then(r => { if (!r.ok) throw 0; return r.json(); }); for (let i = 0; !F && i < 6; i++) try { F = await lire(); } catch { await new Promise(r => setTimeout(r, 800 << i)); } F ||= {};
  for (const m of $$('img')) { const k = m.src.split(VIDE + '#')[1]; if (k) m.src = faces[k]; } for (const e of $$('[style*="IBRAA7#"]')) { const k = /IBRAA7#([^"')]+)/.exec(e.style.backgroundImage)?.[1]; if (k) e.style.backgroundImage = `url(${faces[k]})`; }
}
async function boot() {
  cadre();
  const bar = p => { $('#bar').style.width = p + '%'; return new Promise(r => setTimeout(r, 16)); }; await bar(25);
  try { view = new View($('#gl'), opt); } catch (e) { $('#loadt').textContent = "La 3D (WebGL) n'est pas disponible sur cet appareil ou ce navigateur."; throw e; }
  if (save.tier === 0 && !st.m && tactile && (navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 3)) save.tier = 3; // petit téléphone : on démarre léger
  view.tactile = tactile; view.tier = Math.max(0, (save.tier || 0) - 1); view.resize(); $('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); lostGL = true; pause(true); }); $('#gl').addEventListener('webglcontextrestored', () => { lostGL = false; view.resize(); });
  snd = new Sound(opt); inp = new Input($('#touch'), opt); man = new Manette(inp, opt, { screen: () => screen, playing: () => !!M && !M.paused && !M.rp, replay: () => !!M && !!M.rp, skip: () => endReplay(), pause, toast, tick: () => snd.play('ui'), back: () => snd.play('back'), changed: () => { touchMode(); if (M && M.les >= 0 && !M.endT) { const L = LESSONS[M.les]; $('#lesD').textContent = man.on ? padLes(M.les) || L[1] : L[1]; } } }); await bar(45); faces = new Proxy({}, { get: (t, k) => typeof k !== 'string' ? undefined : k.startsWith('rondin') ? RONDIN : (k = k.startsWith('vouivre') ? 'vouivre0' : k, !F ? VIDE + '#' + k : F[k] ? 'data:image/webp;base64,' + F[k] : VIDE) }); await bar(75); layout(); touchMode(); home(); view.prepare(); portraits(); await bar(100); requestAnimationFrame(t => { last = t; frame(t); }); 
  const h = location.hash.slice(1); if (h === 'ascension') select('arcade'); else if (h === 'combat') select('versus'); else if (h === 'tournoi') select('tour'); else if (h === 'survie') select('survie'); else if (h === 'aventure') advMap(); else if (h === 'epreuves') trials();
}
boot(); window.__game = { LI, ligne, get M() { return M; }, get view() { return view; }, begin, home, select, results, advMap, trials, get step() { return advI; }, pickStep,  get inp() { return inp; }, get snd() { return snd; }, get man() { return man; }, get mode() { return mode; }, get demi() { return demi; }, save, set mode(m) { mode = m; } };
