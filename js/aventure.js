// L'Aventure : carte, étapes, histoire et étoiles. Aucune dépendance au rendu 3D.
const vie = ['Sans perdre de vie', c => !c.me.falls], sec = n => [`En moins de ${n} secondes`, c => c.t < n], serie = n => [`Une série de ${n} coups`, c => c.md.combo >= n], frais = n => [`Finir à moins de ${n} %`, c => !c.me.falls && c.me.dmg < n], ulti = ['Lancer une attaque ultime', c => c.md.ult > 0], garde = n => [`${n} gardes parfaites`, c => c.md.perfect >= n], jet = n => [`Projeter ${n} fois`, c => c.md.throw >= n];
const E = (ch, lvl, o) => ({ ch, lvl, ...o });
export const CHAP = [
  { n: 'La forêt muette', c: '#e2622c', x: 0, w: 560, txt: "Ce matin, la rivière s'est tue. Plus une goutte sous le moulin. Quelqu'un, en amont, retient le courant." },
  { n: 'La route du Woinic', c: '#c98a3a', x: 560, w: 520, txt: "Le lit asséché longe l'A34. Au bout des champs, le grand sanglier monte la garde." },
  { n: 'Le plateau de Rocroi', c: '#6f9a45', x: 1080, w: 520, txt: "Sur le plateau, les douves de la ville en étoile baissent d'heure en heure. Des écailles vertes brillent dans la vase." },
  { n: 'Le château sans fontaine', c: '#a8475a', x: 1600, w: 640, txt: "Le Colosse tient les portes du château. Derrière lui, quelque chose d'immense respire." },
  { n: 'Charleville en fête', c: '#d98a3a', x: 2240, w: 680, txt: "L'eau est redescendue jusqu'à Charleville, et la ville ouvre son festival. Sauf qu'aucune marionnette n'obéit plus." },
];
// t : duel, horde (goal), hold (tenir), cibles, averse, rondin, boss
export const STEPS = [
  { c: 0, n: 'La lisière', x: 70, y: 420, st: 'bogny', foes: [E('charly', 1)], txt: 'Charly filme l’entrée du sentier. Montre-lui que tu sais te battre.', s: [vie, sec(70)] },
  { c: 0, n: 'Le ruisseau à sec', x: 170, y: 300, st: 'vieuxmoulin', foes: [E('assountina', 2)], txt: "Assountina venait faire des photos au bord de l'eau. Il n'y a plus d'eau.", s: [vie, serie(4)] },
  { c: 0, n: 'La clairière aux cibles', x: 275, y: 415, st: 'bogny', t: 'cibles', txt: 'Dix cibles dans les branches. Casse-les toutes.', lim: [90, 55, 38] },
  { c: 0, n: 'Les supporters', x: 385, y: 290, st: 'bogny', goal: 6, pool: ['yoni', 'sofiane', 'mike'], lvl: 1, txt: 'La salle de sport s’entraîne en plein air. Éjecte six costauds.', s: [vie, sec(80)] },
  { c: 0, n: 'Le son de la forêt', x: 490, y: 400, st: 'bogny', foes: [E('lord', 4, { giant: 1.5, skin: 1, stocks: 1, label: 'The Lord' })], boss: 1, txt: 'The Lord a posé sa sono en pleine forêt. Il ne baissera pas le volume sans une bagarre.', s: [vie, sec(90)] },
  { c: 1, n: 'La sortie 34', x: 610, y: 280, st: 'woinic', foes: [E('rimka', 3)], txt: 'Rimka tourne un clip au bord de l’A34, avec beaucoup trop de feu.', s: [vie, jet(3)] },
  { c: 1, n: 'Chargement perdu', x: 710, y: 405, st: 'woinic', t: 'averse', txt: 'Un camion a perdu ses ardoises. Reste debout sous la pluie d’ardoises.', lim: [20, 40, 60], up: 1 },
  { c: 1, n: "L'équipe de nuit", x: 815, y: 290, st: 'woinic', ally: 'twig', foes: [E('clay', 3, { stocks: 2 }), E('rimka', 3, { stocks: 2, skin: 1 })], txt: 'Twig passait par là avec ses livres et se bat à tes côtés.', s: [vie, ulti] },
  { c: 1, n: 'Panne sèche', x: 915, y: 410, st: 'woinic', mod: 'explosif', foes: [E('juds', 4)], txt: 'Une odeur d’essence, une étincelle : ici, chaque coup projette bien plus loin.', s: [vie, sec(60)] },
  { c: 1, n: 'Le contremaître', x: 1020, y: 285, st: 'woinic', foes: [E('clay', 4, { giant: 1.5, stocks: 1, label: 'Le Contremaître' }), E('mehdi', 2, { stocks: 1 })], boss: 1, txt: "Il entretient le Woinic depuis toujours. Le sanglier tient debout grâce à lui, ou l'inverse.", s: [vie, sec(110)] },
  { c: 2, n: 'Le premier bastion', x: 1130, y: 410, st: 'rocroi', foes: [E('panda', 4)], txt: 'DJ Panda a pris le bastion pour une scène. Il a même apporté ses platines.', s: [vie, serie(6)] },
  { c: 2, n: 'Le grand rondin', x: 1235, y: 290, st: 'rocroi', t: 'rondin', txt: 'Cogne le tronc pendant dix secondes, puis envoie-le le plus loin possible.', lim: [30, 60, 90], up: 1 },
  { c: 2, n: 'Vent debout', x: 1335, y: 415, st: 'rocroi', hold: 60, pool: ['panda', 'twig', 'thomas'], lvl: 2, txt: 'Impossible de repousser tout le monde. Tiens une minute.', s: [vie, frais(110)] },
  { c: 2, n: 'Le poète léger', x: 1440, y: 290, st: 'rocroi', mod: 'lune', foes: [E('rimbaud', 3, { stocks: 1 }), E('mos', 3, { stocks: 1, skin: 2 })], txt: 'Rimbaud ne sort que les jours où rien ne pèse. Il a trouvé un musicien.', s: [vie, garde(2)] },
  { c: 2, n: 'Le reflet des douves', x: 1545, y: 400, st: 'rocroi', foes: [E('moi', 6, { stocks: 2, label: 'Le Reflet' })], boss: 1, txt: 'Dans l’eau des douves, ton propre visage. Il frappe le premier.', s: [vie, sec(100)] },
  { c: 3, n: 'Les douves', x: 1665, y: 285, st: 'sedan', goal: 8, pool: ['charly', 'assountina', 'hello', 'juds', 'boum'], lvl: 3, txt: 'Sans eau, les douves sont pleines de monde. Huit adversaires à éjecter.', s: [vie, sec(150)] },
  { c: 3, n: 'La herse emballée', x: 1770, y: 410, st: 'sedan', mod: 'turbo', foes: [E('thomas', 4, { stocks: 1 }), E('juds', 4, { stocks: 1 })], txt: "Le mécanisme de la herse s'est emballé. Vous aussi.", s: [vie, ulti] },
  { c: 3, n: 'La garde du château', x: 1875, y: 290, st: 'sedan', foes: [E('yoni', 3, { stocks: 1 }), E('sofiane', 3, { stocks: 1 }), E('mike', 3, { stocks: 1 })], txt: 'Un boxeur, un champion de MMA et des nunchakus. La porte est bien gardée.', s: [vie, sec(100)] },
  { c: 3, n: 'Le Colosse', x: 1980, y: 410, st: 'sedan', foes: [E('gonzague', 6, { giant: 1.55, skin: 2, stocks: 1, label: 'Colosse' })], boss: 1, txt: "Il serre dans son poing un éclat rouge. Un morceau d'escarboucle, volé à plus grand que lui.", s: [vie, sec(90)] },
  { c: 3, n: 'La Vouivre', x: 2090, y: 270, st: 'bogny', t: 'boss', lvl: 4, boss: 1, txt: "On lui a brisé sa pierre, alors elle a gardé l'eau. Elle n'écoutera qu'un égal.", s: [vie, sec(150)] },
  { c: 3, n: 'La Vouivre enragée', x: 2185, y: 415, st: 'sedan', t: 'boss', lvl: 8, boss: 1, need: 45, stocks: 2, txt: 'Le courant est revenu, et elle aussi. Cette fois pour le plaisir.', s: [vie, sec(150)] },
  { c: 4, n: 'Les fils coupés', x: 2300, y: 280, st: 'ducale', after: 19, foes: [E('hello', 5, { stocks: 2 })], txt: 'Hello Ardenne couvre le festival en direct. Tu seras le sujet du jour.', s: [vie, jet(2)] },
  { c: 4, n: 'Jeu de massacre', x: 2395, y: 410, st: 'ducale', t: 'cibles', txt: 'Le stand le plus couru de la place : dix cibles, un chronomètre.', lim: [80, 50, 34] },
  { c: 4, n: 'Gonflé à bloc', x: 2495, y: 285, st: 'ducale', mod: 'turbo', foes: [E('boum', 4, { stocks: 2 }), E('thomas', 2, { stocks: 1, skin: 2 })], txt: 'Boum Parc a gonflé ses châteaux beaucoup trop fort. Tout le monde va deux fois trop vite.', s: [vie, serie(6)] },
  { c: 4, n: 'La foire expo', x: 2595, y: 415, st: 'expo', goal: 8, pool: ['mehdi', 'boris', 'clay', 'boum', 'juds'], lvl: 3, txt: 'Au Parc des expositions, huit exposants tiennent à te faire essayer leur matériel.', s: [vie, sec(140)] },
  { c: 4, n: 'La première partie', x: 2695, y: 285, st: 'expo', ally: 'binks', foes: [E('mos', 5, { stocks: 2 }), E('panda', 5, { stocks: 2 })], txt: 'La salle est pleine et RC Binks chante à tes côtés. Il faut chauffer le public.', s: [vie, ulti] },
  { c: 4, n: 'Le Grand Montreur', x: 2810, y: 400, st: 'expo', boss: 1, foes: [E('gonzague', 6, { giant: 1.4, skin: 3, stocks: 1, label: 'Le Grand Montreur' }), E('rimbaud', 2, { stocks: 1, skin: 1 }), E('boris', 2, { stocks: 1, skin: 1 })], txt: 'Le fondateur veut diriger lui-même le festival de sa ville. Coupe-lui les ficelles, en direct sur écran géant.', s: [vie, sec(120)] },
];
export const EPI = "La Vouivre baisse la tête. Dans la gorge du château, l'eau gronde, puis dévale : le moulin tourne, la forêt respire. Le courant des Ardennes est de retour.";
export const EPI2 = "Le dernier fil tombe et la foule se lève. Place Ducale, les marionnettes saluent toutes seules, le manège repart, et la Meuse passe sous les ponts comme si de rien n'était.";
export const starsOf = (s, c) => { if (s.lim) { const v = c.S.score ?? 0; return s.lim.map(l => s.up ? v >= l : v > 0 && v <= l); } return [c.won, ...s.s.map(q => c.won && q[1](c))]; };
export const starTxt = s => s.lim ? s.lim.map(l => s.t === 'rondin' ? `Au moins ${l} mètres` : s.t === 'averse' ? `Tenir ${l} secondes` : `En moins de ${l} secondes`) : [s.goal ? `Éjecter ${s.goal} adversaires` : s.hold ? `Tenir ${s.hold} secondes` : 'Gagner', ...s.s.map(q => q[0])];
export function setup(s, me, all) {
  const J = { ...me, ctrl: 'j1', label: 'J1', team: 0 }, name = id => all.find(c => c.id === id).name, base = { stage: s.st, items: false, stocks: s.stocks || 3, time: 300 };
  if (s.t === 'boss') return { ...base, items: true, time: 420, fighters: [J, { ch: 'vouivre', ctrl: 'boss', team: 1, lvl: s.lvl, label: 'La Vouivre' }] };
  if (s.t) return mini(s.t, me, s.st);
  if (s.pool) { const foe = w => { const ch = s.pool[Math.floor(Math.random() * s.pool.length)]; return { ch, lvl: Math.min(9, s.lvl + (w / 6 | 0)), skin: Math.random() * 4 | 0, label: name(ch) }; }; return { ...base, items: true, time: s.hold || 300, hold: s.hold, goal: s.goal, survive: foe, fighters: [J, ...Array.from({ length: s.hold ? 3 : 2 }, (_, i) => ({ ...foe(i), ctrl: 'cpu', team: 1 }))] }; }
  return { ...base, mod: s.mod, fighters: [J, ...(s.ally ? [{ ch: s.ally, skin: 0, ctrl: 'cpu', lvl: 5, team: 0, stocks: 2, label: name(s.ally) }] : []), ...s.foes.map(f => { const ch = f.ch === 'moi' ? me.ch : f.ch; return { skin: ch === me.ch ? (me.skin + 1) % 2 : 0, stocks: 2, ...f, ch, ctrl: 'cpu', team: 1, label: f.label || name(ch) }; })] };
}
export function mini(t, me, st) {
  const J = { ...me, ctrl: 'j1', label: 'J1', team: 0 }, o = { stage: st, items: false, time: 0, mini: t };
  if (t === 'rondin') return { ...o, stocks: 9, fighters: [J, { ch: 'rondin', ctrl: 'boss', team: 1, label: 'Le rondin' }] };
  return { ...o, stocks: t === 'averse' ? 1 : 9, fighters: [J] };
}
// Le défi du jour : même tirage pour toute la journée, partout
export function daily(chars, stages, mods, d = new Date()) {
  const day = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); let s = day * 48271 % 2147483647; const R = n => (s = s * 48271 % 2147483647) % n; for (let i = 0; i < 6; i++) R(9);
  const ch = chars[R(chars.length)], st = stages[R(stages.length)], md = mods[R(mods.length)], n = 1 + R(3), o = chars.filter(c => c !== ch), foes = Array.from({ length: n }, () => o[R(o.length)]), lvl = [6, 4, 3][n - 1];
  return { day, ch, st, mod: md, n, foes, o: { stage: st.id, mod: md, stocks: 2, items: false, time: 240, fighters: [{ ch: ch.id, skin: 0, ctrl: 'j1', label: 'J1', team: 0 }, ...foes.map((c, i) => ({ ch: c.id, skin: 1 + i, ctrl: 'cpu', lvl, team: 1, stocks: n > 1 ? 1 : 2, label: c.name }))] } };
}
// Carte illustrée, dessinée en SVG
export function mapSVG() {
  let s = 77; const R = () => (s = s * 16807 % 2147483647) / 2147483647, W = 2940, H = 520, o = [], K = '#2a1230', cols = [['#a9b94f', '#8fa343'], ['#dcc56c', '#cdb255'], ['#93bf60', '#7fae52'], ['#c99a7c', '#b3846a'], ['#f0cf98', '#e0b878']];
  CHAP.forEach((c, i) => o.push(`<path d="M${c.x - 40} 0h${c.w + 90}q-46 130 0 260t0 260h-${c.w + 90}q46-130 0-260t0-260z" fill="${cols[i][0]}"/>`)); CHAP.forEach((c, i) => { for (let k = 0; k < 11; k++) o.push(`<ellipse cx="${c.x + R() * c.w}" cy="${60 + R() * 440}" rx="${26 + R() * 50}" ry="${8 + R() * 12}" fill="${cols[i][1]}"/>`); });
  const P = STEPS.map(q => [q.x, q.y]); let d = `M-20 ${P[0][1] + 20}`, px = -20, py = P[0][1] + 20; for (const [x, y] of P) { d += `C${(px + x) / 2} ${py} ${(px + x) / 2} ${y} ${x} ${y}`; px = x; py = y; }
  o.push(`<path d="${d}" fill="none" stroke="${K}" stroke-width="40" stroke-linecap="round"/><path id="riv" d="${d}" fill="none" stroke="#57b8d6" stroke-width="31" stroke-linecap="round"/><path id="riv2" d="${d}" fill="none" stroke="#d8f6ff" stroke-width="4" stroke-dasharray="16 34" stroke-linecap="round"/>`);
  const far = (x, y) => P.every(p => Math.hypot(p[0] - x, p[1] - y) > 62) && !P.some((p, i) => { const q = P[i + 1]; if (!q || x < p[0] || x > q[0]) return false; const u = (x - p[0]) / (q[0] - p[0]), e = u * u * (3 - 2 * u); return Math.abs(p[1] + (q[1] - p[1]) * e - y) < 46; }), T = [];
  for (let i = 0; i < 430; i++) { const x = 20 + R() * 2900, y = 70 + R() * 440; if (far(x, y) && !CHAP.some(c => x > c.x + 10 && x < c.x + 390 && y > 60 && y < 165) && T.every(t => Math.hypot(t[0] - x, (t[1] - y) * 1.6) > 34)) T.push([x, y, R()]); } T.sort((a, b) => a[1] - b[1]);
  for (const [x, y, r] of T) { const c = CHAP.findIndex(q => x < q.x + q.w), z = .8 + r * .5, sw = `stroke="${K}" stroke-width="3" stroke-linejoin="round"`, g = p => o.push(`<g transform="translate(${x | 0} ${y | 0}) scale(${z.toFixed(2)})">${p}</g>`);
    if (c === 0) r > .35 ? g(`<path d="M-3 0h6v-14h-6z" fill="#6b4636" ${sw}/><circle cy="-26" r="16" fill="${['#e2622c', '#f29a32', '#f2c14a', '#c9402c'][r * 40 % 4 | 0]}" ${sw}/>`) : g(`<path d="M0-46l15 26h-8l11 18h-36l11-18h-8z" fill="#3f7a5c" ${sw}/>`);
    else if (c === 1) r > .8 ? g(`<path d="M-3 0l2-44h2l2 44z" fill="#fff6ea" ${sw}/><path d="M0-44l-4-22M0-44l21 8M0-44l-17 14" stroke="${K}" stroke-width="7" stroke-linecap="round"/><path d="M0-44l-4-22M0-44l21 8M0-44l-17 14" stroke="#fff6ea" stroke-width="3" stroke-linecap="round"/>`) : r > .4 ? g(`<path d="M-14 0v-18h20v18z" fill="#e9c863" ${sw}/><ellipse cx="6" cy="-9" rx="7" ry="9" fill="#c79f43" ${sw}/>`) : g(`<path d="M-3 0h6v-12h-6z" fill="#6b4636" ${sw}/><circle cy="-23" r="14" fill="#8aa04a" ${sw}/>`);
    else if (c === 2) r > .8 ? g(`<path d="M-12-12L16-24l4 9-28 12z" fill="#4b4a58" ${sw}/><circle cx="-4" cy="-7" r="8" fill="#8a5a3a" ${sw}/>`) : r > .35 ? g(`<path d="M-3 0h6v-12h-6z" fill="#6b4636" ${sw}/><circle cy="-24" r="15" fill="#5f9a4a" ${sw}/>`) : g(`<path d="M-26 0l5-20h42l5 20z" fill="#bf6a50" ${sw}/><path d="M-23-20h46v-7h-46z" fill="#ead9b2" ${sw}/>`);
    else if (c === 4) r > .8 ? g(`<path d="M-3 0h6v-30h-6z" fill="#ffc52e" ${sw}/><path d="M-22-24h44v7q-5 6-11 0q-5 6-11 0q-5 6-11 0q-6 6-11 0z" fill="#fff8ea" ${sw}/><path d="M0-46l22 22h-44z" fill="#ff4b33" ${sw}/>`) : r > .25 ? g(`<path d="M-15 0v-22h30v22z" fill="#cf7a62" ${sw}/><path d="M-15-22l7-20h16l7 20z" fill="#566a93" ${sw}/><path d="M-9 0v-6a4 4 0 018 0v6zM1 0v-6a4 4 0 018 0v6z" fill="${K}"/><path d="M-9-18h6v5h-6zM3-18h6v5h-6z" fill="#ffe9a8"/>`) : g(`<path d="M-3 0h6v-14h-6z" fill="#6b4636" ${sw}/><circle cy="-24" r="14" fill="#8fae4c" ${sw}/>`);
    else r > .72 ? g(`<path d="M-12 0v-34h-4v-9h7v4h5v-4h8v4h5v-4h7v9h-4v34z" fill="#e0b89c" ${sw}/><path d="M-4 0v-10a4 4 0 018 0v10z" fill="${K}"/>`) : r > .3 ? g(`<path d="M0-40l13 24h-7l9 16h-30l9-16h-7z" fill="#5a5a5e" ${sw}/>`) : g(`<path d="M-14 0v-14h28v14zM-18-14l18-15 18 15z" fill="#e8d9bf" ${sw}/>`);
  }
  CHAP.forEach(c => o.push(`<g transform="translate(${c.x + 40} 88) rotate(-2)"><text font-family="Dela,sans-serif" font-size="25" fill="#ffe9b8" stroke="${K}" stroke-width="8" paint-order="stroke" stroke-linejoin="round" y="20">${c.n}</text></g>`));
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${o.join('')}</svg>`;
}
export const MAPW = 2940, MAPH = 520;
