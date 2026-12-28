// Données du jeu : combattants, coups, arènes.
// Unités : 1 u ≈ la moitié d'un combattant ; vitesses en u par image (60 images/s).

import { Math } from './calcul.js';
import { METIERS } from './metiers.js';
// Une zone de coup : début, fin (images), x, y, rayon, dégâts, angle, recul de base, croissance du recul
const H = (s, e, x, y, r, d, a, b, k, o) => ({ s, e, x, y, r, d, a, b, k, ...o });

// Coups communs ; chaque combattant les ajuste (puissance, allonge, vitesse) ou les remplace.
const base = () => ({
  jab1: { dur: 17, anim: 'jabR', next: 'jab2', hits: [H(3, 5, .85, 1.1, .45, 2.5, 72, 16, 18)] },
  jab2: { dur: 17, anim: 'jabL', next: 'jab3', hits: [H(3, 5, .9, 1.1, .45, 2.5, 72, 16, 18)] },
  jab3: { dur: 28, anim: 'punch', hits: [H(4, 7, 1.0, 1.1, .55, 4.5, 40, 48, 70)] },
  ftilt: { dur: 27, anim: 'kick', hits: [H(6, 9, 1.1, 1.0, .55, 8, 38, 30, 82)] },
  utilt: { dur: 26, anim: 'upper', hits: [H(5, 10, .3, 2.0, .68, 7, 88, 36, 92)] },
  dtilt: { dur: 22, anim: 'low', hits: [H(5, 7, 1.1, .3, .46, 6, 74, 36, 58)] },
  dash: { dur: 34, anim: 'shoulder', hits: [H(6, 14, .75, .9, .65, 9, 52, 58, 58)], mv: [{ s: 1, e: 14, vx: .17 }] },
  fsmash: { dur: 46, anim: 'heavy', ch: 9, hits: [H(15, 18, 1.35, 1.1, .68, 15, 38, 32, 90)] },
  usmash: { dur: 44, anim: 'upheavy', ch: 7, hits: [H(11, 16, .2, 2.2, .85, 14, 88, 32, 88)] },
  dsmash: { dur: 44, anim: 'split', ch: 6, hits: [H(9, 11, 1.0, .35, .6, 12, 34, 32, 80), H(14, 16, -1.0, .35, .6, 12, 34, 32, 80)] },
  nair: { dur: 38, anim: 'spinair', lag: 8, hits: [H(4, 22, 0, .9, .95, 7, 46, 26, 72)] },
  fair: { dur: 36, anim: 'airpunch', lag: 11, hits: [H(8, 11, .95, 1.0, .66, 10, 40, 26, 86)] },
  bair: { dur: 34, anim: 'backkick', lag: 11, hits: [H(7, 10, -1.0, 1.0, .66, 11.5, 40, 28, 88)] },
  uair: { dur: 32, anim: 'airup', lag: 9, hits: [H(5, 10, .1, 2.0, .7, 8, 80, 25, 86)] },
  dair: { dur: 42, anim: 'stomp', lag: 16, hits: [H(13, 17, .1, -.1, .62, 12, 270, 18, 78)] },
  grab: { dur: 34, anim: 'grab', grab: [7, 9, .95, 1.0, .55] },
  ledge: { dur: 32, anim: 'shoulder', inv: [0, 14], hits: [H(14, 18, .9, .8, .7, 8, 42, 60, 55)] },
  throwF: { dur: 28, anim: 'heavy', thr: { f: 9, d: 8, a: 38, b: 62, k: 58 } },
  throwB: { dur: 30, anim: 'spinair', thr: { f: 12, d: 10, a: 142, b: 64, k: 66 } },
  throwU: { dur: 28, anim: 'upheavy', thr: { f: 9, d: 7, a: 88, b: 70, k: 54 } },
  throwD: { dur: 30, anim: 'stomp', thr: { f: 12, d: 6, a: 78, b: 60, k: 36 } },
});

function kit(o) {
  const m = base();
  const { pow = 1, reach = 1, slow = 1 } = o;
  for (const id in m) {
    const v = m[id];
    v.dur = Math.round(v.dur * slow);
    if (v.lag) v.lag = Math.round(v.lag * slow);
    if (v.ch) v.ch = Math.max(3, Math.round(v.ch * slow));
    if (v.grab) { v.grab[2] *= reach; }
    if (v.thr) v.thr.d *= pow;
    for (const h of v.hits || []) {
      const len = h.e - h.s;
      h.s = Math.max(2, Math.round(h.s * slow)); h.e = h.s + len;
      h.x *= reach; h.r *= .5 + reach / 2; h.d *= pow;
    }
  }
  for (const id in o.moves) m[id] = { ...(m[id] || {}), ...o.moves[id] };
  for (const id in m) m[id].id = id;
  return m;
}

// Moules : gabarit, coups et réglages d'équilibre. Les vingt combattants les reprennent ou les mélangent.
const MOULES = [
  {
    id: 'piko',
    w: 98, h: 1.8, r: .42, run: .155, air: .108, acc: .0085, grav: .0098, fall: .172, jump: .272, dj: .262, jumps: 1,
    moves: ({
      pow: 1.04, reach: 1.06, slow: .98,
      moves: {
        nspc: { dur: 34, anim: 'jabR', proj: { f: 11, type: 'needle' } },
        sspc: { dur: 44, anim: 'punch', hits: [H(12, 24, .9, 1, .72, 11, 48, 46, 70)], mv: [{ s: 11, e: 24, vx: .27, vy: .012 }], airOnce: 1 },
        uspc: { dur: 50, anim: 'spinup', helpless: 1, hits: [H(5, 22, 0, 1.5, .95, 1.6, 90, 0, 0, { rep: 4, link: 1 }), H(24, 27, 0, 1.7, 1.1, 5, 80, 50, 80)], mv: [{ s: 5, e: 26, vy: .235, ax: .07 }] },
        dspc: { dur: 46, anim: 'burst', armor: [4, 13], hits: [H(13, 18, 0, .95, 1.55, 11, 60, 45, 70)], fx: { f: 13, t: 'spikes' } },
        ult: { dur: 104, anim: 'barrage', inv: [0, 70], hits: [H(10, 62, 1.5, 1.1, 1.35, 2.4, 30, 0, 0, { rep: 4, link: 1 }), H(70, 76, 1.6, 1.2, 1.9, 16, 42, 70, 92)], mv: [{ s: 6, e: 62, vx: .09, vy: 0 }, { s: 66, e: 74, vx: .2, vy: 0 }] },
      },
    }),
  },
  {
    id: 'brok',
    w: 128, h: 2.15, r: .62, run: .135, air: .096, acc: .0062, grav: .0112, fall: .195, jump: .283, dj: .265, jumps: 1,
    moves: ({
      pow: 1.34, reach: 1.36, slow: 1.08,
      moves: {
        ftilt: { anim: 'punch' }, bair: { anim: 'backkick' }, dair: { anim: 'stomp' },
        nspc: { dur: 50, anim: 'heavy', proj: { f: 20, type: 'rock' } },
        sspc: { dur: 60, anim: 'shoulder', armor: [8, 34], hits: [H(14, 34, .85, 1.1, .95, 14, 44, 50, 68)], mv: [{ s: 14, e: 34, vx: .215, vy: 0 }], airOnce: 1 },
        uspc: { dur: 56, anim: 'upheavy', helpless: 1, armor: [4, 14], hits: [H(8, 14, .1, 1.4, 1.1, 10, 80, 46, 70), H(15, 26, 0, 2, .85, 6, 70, 36, 60)], mv: [{ s: 8, e: 25, vy: .285, ax: .06 }], fx: { f: 8, t: 'quake' } },
        dspc: { dur: 58, anim: 'slam', plunge: { s: 14, vy: -.33 }, hits: [H(18, 24, 0, .35, 1.9, 13, 78, 50, 66)], fx: { f: 18, t: 'quake' } },
        ult: { dur: 80, anim: 'roar', inv: [0, 80], rain: { type: 'meteor', s: 14, e: 74, n: 6 } },
      },
    }),
  },
  {
    id: 'volta',
    w: 80, h: 1.7, r: .36, run: .212, air: .126, acc: .0115, grav: .0112, fall: .19, jump: .288, dj: .278, jumps: 1,
    moves: ({
      pow: .77, reach: .92, slow: .87,
      moves: {
        fair: { dur: 30, anim: 'barrage', lag: 8, hits: [H(5, 14, .85, .95, .6, 1.5, 50, 0, 0, { rep: 3, link: 1 }), H(16, 18, .95, 1, .75, 5, 42, 38, 92)] },
        nspc: { dur: 25, anim: 'jabR', proj: { f: 8, type: 'bolt' } },
        sspc: { dur: 38, anim: 'shoulder', inv: [7, 13], hits: [H(8, 15, 0, .85, .8, 8, 62, 44, 66)], mv: [{ s: 8, e: 14, vx: .56, vy: 0 }], airOnce: 1, fx: { f: 8, t: 'zap' } },
        uspc: { dur: 40, anim: 'burst', helpless: 1, inv: [7, 16], tp: { f: 12, d: 4.7 }, hits: [H(13, 16, 0, .85, 1, 6, 70, 40, 70)], noGrav: [1, 16] },
        dspc: { dur: 44, anim: 'burst', hits: [H(8, 26, 0, .85, 1.3, 1.5, 80, 0, 0, { rep: 4, link: 1 }), H(28, 31, 0, .85, 1.5, 5, 55, 46, 80)], noGrav: [6, 30], fx: { f: 8, t: 'zap', rep: 5 } },
        ult: { dur: 112, anim: 'cannon', inv: [0, 90], noGrav: [0, 100], beam: 1, hits: [H(24, 78, 1.2, 1, 1.05, 2, 20, 0, 0, { rep: 4, link: 1, x2: 34 }), H(82, 88, 1.2, 1, 1.35, 14, 36, 70, 88, { x2: 34 })] },
      },
    }),
  },
  {
    id: 'lune',
    w: 90, h: 1.85, r: .38, run: .165, air: .112, acc: .009, grav: .0092, fall: .162, jump: .268, dj: .262, jumps: 1,
    moves: ({
      pow: 1.09, reach: 1.34, slow: .98,
      moves: {
        jab1: { anim: 'slashA' }, jab2: { anim: 'slashB' }, jab3: { anim: 'slashA' }, ftilt: { anim: 'slashB' }, utilt: { anim: 'slashU' },
        dtilt: { anim: 'slashL' }, fsmash: { anim: 'slashH' }, usmash: { anim: 'slashU' }, dsmash: { anim: 'slashL' },
        nair: { anim: 'spinair' }, fair: { anim: 'slashA' }, bair: { anim: 'slashBk' }, uair: { anim: 'slashU' }, dair: { anim: 'slashD' }, dash: { anim: 'slashB' },
        nspc: { dur: 38, anim: 'slashB', proj: { f: 13, type: 'moon' } },
        sspc: { dur: 50, anim: 'spinair', hits: [H(9, 26, .2, 1, 1.35, 2, 60, 0, 0, { rep: 5, link: 1 }), H(28, 31, .3, 1, 1.5, 6, 45, 44, 82)], mv: [{ s: 8, e: 30, vx: .14, vy: .004 }], airOnce: 1 },
        uspc: { dur: 48, anim: 'slashU', helpless: 1, hits: [H(6, 12, .5, 1.6, 1.1, 8, 76, 44, 74), H(13, 24, .3, 2, .9, 5, 68, 32, 64)], mv: [{ s: 6, e: 24, vy: .265, ax: .085 }] },
        dspc: { dur: 48, anim: 'guard', counter: [5, 30] },
        ult: { dur: 92, anim: 'slashH', inv: [0, 80], hits: [H(16, 28, 0, 1, 1.7, 8, 80, 0, 0, { stun: 46 }), H(64, 68, 0, 1, 40, 22, 42, 66, 88, { only: 1 })], mv: [{ s: 16, e: 28, vx: .8, vy: 0 }, { s: 29, e: 66, vx: 0, vy: 0 }], noGrav: [0, 68] },
      },
    }),
  },
  {
    id: 'theo',
    w: 107, h: 1.8, r: .52, run: .138, air: .1, acc: .0078, grav: .0102, fall: .178, jump: .27, dj: .26, jumps: 1,
    moves: ({
      pow: 1.03, reach: 1.04, slow: 1.085,
      moves: {
        fsmash: { anim: 'heavy' }, usmash: { anim: 'upper' },
        nspc: { dur: 42, anim: 'cannon', proj: { f: 15, type: 'bubble' } },
        sspc: { dur: 54, anim: 'cannon', hits: [H(12, 34, 1.5, 1.05, .8, 1.5, 20, 0, 0, { rep: 5, link: 1, x2: 2.4 }), H(37, 40, 1.7, 1.05, .95, 5, 38, 52, 74, { x2: 2.4 })], fx: { f: 12, t: 'steam', rep: 3, e: 38 } },
        uspc: { dur: 54, anim: 'spinup', helpless: 1, hits: [H(8, 28, 0, .4, .95, 2, 270, 0, 0, { rep: 5, link: 1 }), H(30, 33, 0, .9, 1.2, 6, 70, 44, 72)], mv: [{ s: 8, e: 30, vy: .23, ax: .095 }], fx: { f: 8, t: 'steam', rep: 3, e: 30 } },
        dspc: { dur: 36, anim: 'low', proj: { f: 12, type: 'sugar' } },
        ult: { dur: 84, anim: 'cannon', inv: [0, 80], noGrav: [0, 60], proj: { f: 24, type: 'tea' } },
      },
    }),
  },
  {
    id: 'nimba',
    w: 84, h: 1.55, r: .5, run: .15, air: .122, acc: .0105, grav: .0076, fall: .134, jump: .234, dj: .215, jumps: 4,
    moves: ({
      pow: 1, reach: 1, slow: .92,
      moves: {
        fsmash: { anim: 'heavy' }, ftilt: { anim: 'heavy' }, usmash: { anim: 'upper' }, dash: { anim: 'roll' },
        nspc: { dur: 36, anim: 'cannon', proj: { f: 12, type: 'gust' } },
        sspc: { dur: 54, anim: 'roll', hits: [H(10, 36, .1, .75, .85, 9, 55, 44, 68)], mv: [{ s: 10, e: 36, vx: .235 }], airOnce: 1 },
        uspc: { dur: 44, anim: 'upheavy', helpless: 1, hits: [H(6, 14, 0, 1.6, .95, 8, 84, 44, 72)], mv: [{ s: 5, e: 24, vy: .245, ax: .09 }], fx: { f: 6, t: 'zap' } },
        dspc: { dur: 40, anim: 'burst', rain: { type: 'hail', s: 9, e: 25, n: 5 }, noGrav: [4, 26] },
        ult: { dur: 84, anim: 'roar', inv: [0, 84], noGrav: [0, 80], smite: [22, 40, 58] },
      },
    }),
  },
  {
    id: 'grouin',
    w: 114, h: 1.85, r: .54, run: .168, air: .098, acc: .0072, grav: .0108, fall: .188, jump: .276, dj: .262, jumps: 1,
    moves: ({
      pow: 1.12, reach: 1.1, slow: 1.05,
      moves: {
        ftilt: { anim: 'heavy' }, utilt: { anim: 'upper' }, dash: { anim: 'shoulder' }, usmash: { anim: 'upper' },
        nspc: { dur: 40, anim: 'airpunch', proj: { f: 13, type: 'shoe' } },
        sspc: { dur: 58, anim: 'shoulder', armor: [8, 26], hits: [H(11, 36, .85, .95, .85, 11, 46, 46, 68)], mv: [{ s: 11, e: 36, vx: .25, vy: 0 }], airOnce: 1 },
        uspc: { dur: 50, anim: 'upheavy', helpless: 1, armor: [4, 9], hits: [H(6, 13, .3, 1.6, .95, 10, 80, 46, 72), H(14, 24, .1, 1.9, .75, 5, 72, 34, 60)], mv: [{ s: 6, e: 24, vy: .27, ax: .08 }] },
        dspc: { dur: 50, anim: 'slam', plunge: { s: 14, vy: -.3 }, hits: [H(16, 21, .9, .5, 1.25, 12, 68, 48, 68), H(16, 21, -.7, .4, .8, 8, 68, 40, 56)], fx: { f: 16, t: 'anvil' } },
        ult: { dur: 92, anim: 'roar', inv: [0, 90], noGrav: [0, 60], herd: [20, 28, 36, 44, 52, 60] },
      },
    }),
  },
  {
    id: 'onda',
    w: 86, h: 1.65, r: .4, run: .192, air: .118, acc: .0102, grav: .0094, fall: .162, jump: .268, dj: .262, jumps: 2,
    moves: ({
      pow: .86, reach: 1.01, slow: .94,
      moves: {
        ftilt: { anim: 'kick' }, bair: { anim: 'kick' }, dsmash: { anim: 'spinair' }, fsmash: { anim: 'kick' },
        nspc: { dur: 32, anim: 'cannon', proj: { f: 10, type: 'jet' } },
        sspc: { dur: 42, anim: 'slide', low: [7, 26], hits: [H(8, 26, .6, .35, .62, 8, 66, 44, 60)], mv: [{ s: 8, e: 26, vx: .29 }], airOnce: 1, fx: { f: 8, t: 'splash', rep: 4, e: 26 } },
        uspc: { dur: 46, anim: 'spinup', helpless: 1, hits: [H(6, 22, 0, .6, .9, 1.6, 90, 0, 0, { rep: 5, link: 1 }), H(24, 27, 0, 1.2, 1.05, 5, 80, 48, 76)], mv: [{ s: 5, e: 25, vy: .25, ax: .095 }], fx: { f: 5, t: 'splash', rep: 3, e: 25 } },
        dspc: { dur: 46, anim: 'spinair', hits: [H(8, 24, .01, .8, 1.35, 1.6, 80, 0, 0, { rep: 5, link: 1 }), H(27, 30, 0, .9, 1.45, 6, 70, 48, 74)], noGrav: [5, 28], fx: { f: 8, t: 'splash', rep: 4, e: 30 } },
        ult: { dur: 84, anim: 'roar', inv: [0, 84], noGrav: [0, 80], smite: [22, 40, 58], water: 1 },
      },
    }),
  },
  {
    id: 'hulotte',
    w: 86, h: 1.68, r: .46, run: .156, air: .124, acc: .0104, grav: .0086, fall: .15, jump: .24, dj: .228, jumps: 3,
    moves: ({
      pow: .98, reach: 1.06, slow: .95,
      moves: {
        fsmash: { anim: 'slashH' }, ftilt: { anim: 'slashA' }, nair: { anim: 'spinair' }, dash: { anim: 'slide' },
        nspc: { dur: 33, anim: 'punch', proj: { f: 11, type: 'lueur' } },
        sspc: { dur: 48, anim: 'slide', hits: [H(9, 28, .5, .6, .8, 9, 48, 44, 68)], mv: [{ s: 9, e: 28, vx: .262, vy: 0 }], airOnce: 1, fx: { f: 9, t: 'plumes', rep: 5, e: 28 } },
        uspc: { dur: 50, anim: 'airup', helpless: 1, hits: [H(6, 24, 0, 1.3, .9, 2, 90, 0, 0, { rep: 6, link: 1 }), H(26, 29, 0, 1.6, 1.05, 6, 82, 46, 74)], mv: [{ s: 5, e: 27, vy: .238, ax: .1 }], fx: { f: 5, t: 'plumes', rep: 6, e: 27 } },
        dspc: { dur: 42, anim: 'roar', hits: [H(11, 15, .01, .9, 1.75, 8, 40, 58, 58)], noGrav: [5, 20], fx: { f: 11, t: 'cri' } },
        ult: { dur: 86, anim: 'roar', inv: [0, 86], noGrav: [0, 80], flock: [18, 26, 34, 42, 50, 58] },
      },
    }),
  },
  {
    id: 'braise',
    w: 95, h: 1.66, r: .44, run: .18, air: .106, acc: .0088, grav: .0102, fall: .176, jump: .27, dj: .256, jumps: 1,
    moves: ({
      pow: 0.935, reach: 1.02, slow: .96,
      moves: {
        ftilt: { anim: 'kick' }, dsmash: { anim: 'spinair' }, bair: { anim: 'kick' }, usmash: { anim: 'upper' },
        nspc: { dur: 34, anim: 'cannon', proj: { f: 11, type: 'tison' } },
        sspc: { dur: 50, anim: 'roll', hits: [H(9, 28, .1, .7, .85, 9, 52, 42, 66)], mv: [{ s: 9, e: 28, vx: .262 }], airOnce: 1, fx: { f: 9, t: 'feu', rep: 3, e: 28 } },
        uspc: { dur: 46, anim: 'spinup', helpless: 1, hits: [H(6, 20, 0, .5, .95, 1.7, 90, 0, 0, { rep: 5, link: 1 }), H(22, 25, 0, 1.1, 1.05, 6, 80, 46, 74)], mv: [{ s: 5, e: 24, vy: .26, ax: .085 }], fx: { f: 5, t: 'feu', rep: 3, e: 24 } },
        dspc: { dur: 44, anim: 'burst', inv: [4, 20], hits: [H(12, 17, .01, .8, 1.45, 8, 62, 44, 64)], fx: { f: 8, t: 'cendres' } },
        ult: { dur: 84, anim: 'slam', inv: [0, 84], noGrav: [0, 30], pillars: [16, 23, 30, 37, 44] },
      },
    }),
  },
  {
    id: 'ficelle',
    w: 100, h: 1.95, r: .4, run: .17, air: .112, acc: .0088, grav: .0088, fall: .152, jump: .268, dj: .264, jumps: 1,
    moves: ({
      pow: 1.075, reach: 1.12, slow: .94,
      moves: {
        ftilt: { anim: 'slashB' }, fsmash: { anim: 'slashH' }, dsmash: { anim: 'spinair' }, utilt: { anim: 'upper' }, bair: { anim: 'slashBk' },
        nspc: { dur: 40, anim: 'airpunch', proj: { f: 14, type: 'pantin' } },
        sspc: { dur: 46, anim: 'cannon', hits: [H(12, 15, 1.5, 1.1, .62, 8, 118, 60, 40), H(12, 15, 2.7, 1.1, .72, 8, 132, 66, 34)], fx: { f: 11, t: 'lasso', rep: 2, e: 17 } },
        uspc: { dur: 48, anim: 'upheavy', helpless: 1, hits: [H(6, 11, .2, 1.7, .85, 7, 84, 44, 70), H(12, 26, 0, 2, .7, 4, 78, 34, 58)], mv: [{ s: 6, e: 27, vy: .29, ax: .055 }], fx: { f: 5, t: 'fils', rep: 4, e: 26 } },
        dspc: { dur: 44, anim: 'burst', inv: [4, 19], hits: [H(18, 22, .01, .9, 1.4, 9, 72, 46, 66)], fx: { f: 18, t: 'copeaux' } },
        ult: { dur: 88, anim: 'roar', inv: [0, 88], noGrav: [0, 82], smite: [22, 40, 60], fil: 1 },
      },
    }),
  },
  {
    id: 'galopin',
    w: 106, h: 1.95, r: .47, run: .178, air: .102, acc: .0082, grav: .0104, fall: .182, jump: .282, dj: .262, jumps: 1,
    moves: ({
      pow: 1.12, reach: 1.03, slow: .97,
      moves: {
        utilt: { anim: 'upper' }, usmash: { anim: 'upper' }, fsmash: { anim: 'kick' }, fair: { anim: 'heavy' }, dsmash: { anim: 'split' },
        nspc: { dur: 38, anim: 'low', proj: { f: 12, type: 'cerceau' } },
        sspc: { dur: 54, anim: 'shoulder', hits: [H(9, 22, .8, .7, .8, 9, 48, 44, 66), H(23, 38, .7, .3, .8, 11, 40, 48, 70)], mv: [{ s: 8, e: 18, vx: .215, vy: .135 }, { s: 19, e: 36, vx: .215 }], airOnce: 1, fx: { f: 8, t: 'galop', rep: 6, e: 36 } },
        uspc: { dur: 48, anim: 'spinup', helpless: 1, hits: [H(6, 21, 0, .9, .95, 1.7, 90, 0, 0, { rep: 5, link: 1 }), H(24, 27, 0, 1.4, 1.1, 6, 82, 48, 74)], mv: [{ s: 5, e: 25, vy: .262, ax: .078 }], fx: { f: 5, t: 'barre', rep: 3, e: 25 } },
        dspc: { dur: 46, anim: 'split', armor: [5, 14], hits: [H(12, 16, 1.05, .8, .85, 11, 42, 46, 72), H(12, 16, -1.05, .8, .85, 11, 42, 46, 72)], fx: { f: 12, t: 'quake' } },
        ult: { dur: 92, anim: 'roar', inv: [0, 90], noGrav: [0, 60], manege: [18, 24, 32, 38, 46, 52, 60, 66] },
      },
    }),
  },
];

// Équilibrage : force de chacun, réglée sur des milliers de combats entre ordinateurs
const EQ = { charly: 0.962, twig: 1.045, binks: 1.107, thomas: 0.95, rimka: 0.983, boris: 1.094, hello: 0.992, mike: 0.947, lord: 1.105, mehdi: 0.947, mos: 1.23, sofiane: 0.951, assountina: 1.085, panda: 1.069, gonzague: 0.927, juds: 0.995, rimbaud: 1.009, clay: 0.845, yoni: 0.957, boum: 0.906 };
const C = (id, name, title, role, blurb, moule, o) => {
  const q = MOULES.find(x => x.id === moule), z = q.moves, mv = { ...z.moves }, { mix = {}, moves = {}, pow = 1, reach = 1, slow = 1, ...r } = o, J = METIERS[id];
  for (const [k, w] of Object.entries({ ...mix, ...J.mix })) mv[k] = MOULES.find(x => x.id === w).moves.moves[k]; for (const k of ['nspc', 'sspc', 'uspc', 'dspc', 'ult', ...Object.keys(moves)]) { mv[k] = { ...mv[k], ...moves[k], ...J.moves[k] }; if (mv[k].fige && mv[k].hits) mv[k].hits = mv[k].hits.map(h => h.link ? h : { ...h, fige: h.fige || mv[k].fige }); }
  const { moves: _, ...phys } = q; return { ...phys, ...r, looks: J.looks, trace: J.trace, faisceau: J.faisceau, sp: J.sp, how: J.how, id, name, title, role, blurb, moule, skins: r.skins.map(c => [c, r.duo || '#ffc52e', '#fff4d6']), moves: kit({ pow: z.pow * pow * (EQ[id] || 1), reach: z.reach * reach, slow: z.slow * slow, moves: mv }) };
};
const st = (a, b, c, d) => ({ Puissance: a, Vitesse: b, Poids: c, Portée: d }), JAMBES = { on: ['hip', 'lL', 'lR'], all: 1, dark: 0 }, SOMBRE = { dark: 105, gain: 2.6, lift: .3 };
// skins[0] : couleur du personnage ; les suivantes teignent son vêtement
export const CHARS = [
  C('charly', 'Charly LBA', 'Influenceur', 'Polyvalent', 'Casquette rouge, lunettes noires, et ça part ! Idéal pour débuter.', 'piko', { stats: st(3, 3, 3, 3), skins: ['#e3262b', '#2f6fe0', '#2f9e4f', '#f2f0ea'], glow: '#ff8c9b', }),
  C('twig', 'Twig en Ardenne', 'Soutien local', 'Planeuse', 'Elle sème des livres et flotte au-dessus de la forêt.', 'hulotte', { stats: st(3, 3, 1, 3), h: 1.7, skins: ['#f3a6c8', '#6fc3b0', '#f2c14a', '#8a6fd6'], look: { on: ['tor', 'aL', 'aR', 'fL', 'fR'], cool: 1 }, duo: '#f2d27a', glow: '#ffd98a', }),
  C('hello', 'Hello Ardenne', 'Média local', 'Allonge', 'Micro en main, il couvre tout ce qui bouge, même de loin.', 'ficelle', { stats: st(3, 3, 2, 5), h: 1.85, skins: ['#ffd21f', '#ff6a3d', '#3aa0e8', '#7bc043'], duo: '#2a5ab8', glow: '#ffe07a', }),
  C('boum', 'Boum Parc', "Le parc d'attractions", 'Rebond', 'Ses châteaux gonflables font sauter tout le monde, de gré ou de force.', 'galopin', { stats: st(4, 4, 4, 2), h: 1.85, skins: ['#ff7a2f', '#2f6fe0', '#c0322f', '#6b3fd6'], look: SOMBRE, duo: '#ffd75c', glow: '#ffb27a', }),
  C('panda', 'DJ Panda LBA', 'DJ', 'Aérien', 'Quatre sauts dans les airs et des basses qui repoussent loin.', 'nimba', { stats: st(2, 3, 1, 2), h: 1.7, r: .48, skins: ['#17a566', '#ff5ac8', '#3d7bff', '#ffb020'], duo: '#ffffff', glow: '#b9ffd8', }),
  C('boris', 'Boris Ravignon', 'Monsieur le maire', 'Zone', 'Écharpe tricolore bien mise, il tient le terrain et pose ses urnes.', 'theo', { stats: st(4, 2, 4, 3), h: 1.95, r: .46, skins: ['#2d58a8', '#7a2f3a', '#3f6b52', '#6b6f7a'], look: { dark: 90, gain: 2.4, lift: .34 }, duo: '#ffffff', glow: '#bcd4ff', }),
  C('sofiane', 'Sofiane Aïssaoui', 'Champion de MMA', 'Cogneur', 'La ceinture est à lui. Viens la chercher.', 'grouin', { stats: st(4, 3, 4, 3), h: 1.85, r: .5, skins: ['#e0a83a', '#c0322f', '#2f6fe0', '#e9e4d8'], look: { ...JAMBES, dark: 105, all: 0, gain: 2.6 }, duo: '#2a2a30', glow: '#ffd27a', mix: { ult: 'piko' }, }),
  C('mehdi', 'Mehdi Poggi', 'Roi des fléchettes', 'Tireur', 'Il vise le triple vingt. Tu es le triple vingt.', 'grouin', { stats: st(3, 3, 4, 4), h: 1.85, r: .52, run: .158, skins: ['#9a45d6', '#1f8a6c', '#d6831e', '#3d5bd0'], look: SOMBRE, duo: '#3aa0ff', glow: '#a9c8ff', mix: { nspc: 'piko', dspc: 'brok', ult: 'brok', uspc: 'ficelle' }, moves: { nspc: { anim: 'airpunch' } }, }),
  C('rimbaud', 'Arthur Rimbaud', 'Le poète', 'Escrime', 'Une plume plus longue qu’une épée, et des vers qui endorment.', 'lune', { stats: st(3, 3, 2, 5), h: 1.85, skins: ['#5f6fd0', '#7a2f4a', '#2f6b5c', '#8a6a3a'], look: { dark: 80, gain: 3, lift: .32 }, duo: '#f7e9b0', glow: '#ff9ac8', blade: 1, arme: 'plume', }),
  C('assountina', 'Assountina', 'Influenceuse', 'Agilité', 'Elle glisse, esquive, et tout le monde la suit.', 'onda', { stats: st(2, 4, 2, 3), h: 1.72, skins: ['#ff3fa8', '#ff8fc7', '#8fc7ff', '#c9a2ff'], look: { all: 1, min: 120, gain: 1, lift: .1 }, duo: '#ffffff', glow: '#ff9ad4', }),
  C('rimka', 'Rimka Byle', 'Streamer', 'Pression', 'Toujours en direct, même en pleine bagarre.', 'braise', { stats: st(3, 4, 3, 3), h: 1.75, skins: ['#4f7fb0', '#c0322f', '#3f8f52', '#8a5fc0'], look: { all: 1, gain: 1.5, lift: .25 }, duo: '#ff2fa0', glow: '#ff9a5c', }),
  C('mike', 'Mike Steven', 'Champion de nunchaku', 'Enchaînements', 'Ses nunchakus tournent plus vite que tes réflexes.', 'lune', { stats: st(3, 4, 2, 4), h: 1.8, run: .178, reach: .93, pow: .98, skins: ['#c81c22', '#8c1f3f', '#2f5fae', '#d9d4c8'], look: { ...JAMBES, dark: 105, all: 0, gain: 2.8 }, duo: '#2a2a30', glow: '#ff9a8c', mix: { dspc: 'onda', ult: 'piko', uspc: 'galopin' }, }),
  C('yoni', 'Yoni Valverde', 'Boxeur pro', 'Puncheur', 'Garde haute, jambes légères. Un seul uppercut suffit.', 'piko', { stats: st(4, 3, 4, 2), h: 1.8, w: 106, pow: 1.06, reach: .97, skins: ['#f2a91a', '#c0322f', '#2f6fe0', '#2f9e4f'], look: { ...JAMBES, gain: 1.6 }, duo: '#ffffff', glow: '#ffe08a', mix: { nspc: 'nimba', dspc: 'lune', uspc: 'grouin' }, moves: { nspc: { anim: 'jabR' }, jab1: { anim: 'jabL' }, jab2: { anim: 'jabR' }, ftilt: { anim: 'punch' }, bair: { anim: 'slashBk' } }, }),
  C('juds', 'Mr Juds', 'Streamer', 'Vitesse', 'Il frappe, il lague, il est déjà derrière toi.', 'volta', { stats: st(2, 5, 2, 2), h: 1.75, skins: ['#6b3fd6', '#1f9e8f', '#d0402f', '#d98a1f'], look: SOMBRE, duo: '#8dff6a', glow: '#c5a8ff', }),
  C('mos', 'M.Ö.S', 'Artiste', 'Scène', 'Le micro est ouvert, et la punchline part toute seule.', 'hulotte', { stats: st(3, 3, 2, 4), h: 1.85, jumps: 2, jump: .262, w: 92, skins: ['#e9e2d0', '#d0402f', '#2f7fae', '#4f9e5c'], look: { all: 1, min: 120, gain: 1, lift: .1 }, duo: '#58d63a', glow: '#d8ff9a', mix: { sspc: 'ficelle', ult: 'volta', uspc: 'nimba' }, }),
  C('binks', 'RC Binks', 'Chanteur', 'Force tranquille', 'Bob vissé, voix grave. Quand il chante, le sol écoute.', 'theo', { stats: st(4, 2, 4, 3), h: 1.9, r: .48, skins: ['#c8a878', '#7a8a5a', '#5f7fae', '#a85a4a'], look: { all: 1, min: 135, gain: .9, lift: .15 }, duo: '#8a5a44', glow: '#ffe0b0', mix: { nspc: 'hulotte', uspc: 'onda', dspc: 'hulotte', ult: 'nimba' }, }),
  C('clay', 'Clay J', 'Le plus tatoué', 'Dur à cuire', 'Chaque tatouage est un combat gagné. Il reste de la place.', 'brok', { stats: st(4, 2, 4, 3), h: 1.85, w: 116, r: .5, run: .15, pow: .92, reach: .9, slow: .97, skins: ['#c9a23a', '#d0402f', '#3d8fd0', '#8a5fc0'], look: { dark: 0, all: 0, gain: 1.7, lift: .12, color: .3 }, duo: '#1d1d22', glow: '#ffdf8a', mix: { dspc: 'braise', ult: 'braise', uspc: 'grouin', nspc: 'grouin' }, }),
  C('thomas', 'Thomas', 'Unique Charleville', 'Joueur', 'Il connaît toutes les pièces cachées de la place Ducale.', 'galopin', { stats: st(3, 4, 3, 3), h: 1.85, w: 98, skins: ['#2d48e8', '#c0322f', '#2f9e4f', '#d98a1f'], look: { color: .5 }, duo: '#ffd23f', glow: '#a8b8ff', mix: { sspc: 'braise', uspc: 'piko', dspc: 'theo', ult: 'ficelle' }, pow: .96, }),
  C('lord', 'The Lord', 'DJ', 'Basses lourdes', 'Il monte le son, et toute l’arène saute avec lui.', 'onda', { stats: st(3, 4, 3, 3), h: 1.75, jumps: 1, w: 94, pow: 1.1, skins: ['#8a6a44', '#3f6b52', '#7a2f3a', '#3a5a9a'], look: { dark: 80, gain: 3, lift: .3 }, duo: '#7a9ac8', glow: '#c9e09a', mix: { nspc: 'grouin', sspc: 'piko', uspc: 'hulotte', dspc: 'galopin', ult: 'grouin' }, }),
  C('gonzague', 'Charles de Gonzague', 'Le fondateur', 'Poids lourd', 'La statue est descendue de son socle. Un seul smash suffit souvent.', 'brok', { stats: st(5, 1, 5, 4), h: 2.1, r: .56, skins: ['#8a8468', '#5f9e86', '#b5653f', '#7a86a8'], look: { on: ['hip', 'tor', 'head', 'aL', 'aR', 'fL', 'fR', 'lL', 'lR', 'sL', 'sR'], all: 1, gain: 2.4, lift: .2 }, duo: '#ffb347', glow: '#ffce8a', moves: { nspc: { anim: 'slashH' } }, }),
];
const COURT = { mos: 'M.Ö.S', clay: 'Clay J', lord: 'The Lord' };
export const court = q => COURT[q.id] || q.id[0].toUpperCase() + q.id.slice(1); // nom sur une ligne, là où la place manque
export const charById = id => SPECIAL[id] || CHARS.find(c => c.id === id);
for (const c of CHARS) c.skins.push(['#f0b429', '#fff4d6', '#ff4b33']); // tenue d'or : vaincre la Vouivre avec ce combattant
// Le grand boss : n'a pas de coups ordinaires, la simulation pilote ses attaques
const VOUIVRE = { id: 'vouivre', name: 'La Vouivre', title: 'Gardienne du courant', stats: { Portée: 3 }, w: 999, h: 2.1, r: 1.15, run: 0, air: 0, acc: 0, grav: 0, fall: 0, jump: 0, dj: 0, jumps: 0, skins: [['#2f8f86', '#c9f2d0', '#ff3f6b']], sp: ['', '', '', '', ''], how: [], moves: {} };
const SPECIAL = { vouivre: VOUIVRE, sanglier: { ...VOUIVRE, id: 'sanglier', name: 'Le Woinic', title: 'Sanglier de fer', h: 2.6, r: 1.5, skins: [['#a4a8b8', '#6d7186', '#ffb347']] }, bayard: { ...VOUIVRE, id: 'bayard', name: 'Le cheval Bayard', title: 'Monture des quatre fils Aymon', h: 2.7, r: 1.35, skins: [['#7d5238', '#d9a83a', '#ffd257']] }, cubilot: { ...VOUIVRE, id: 'cubilot', name: 'Le Cubilot', title: 'Vieux four de Nouzonville', h: 2.7, r: 1.3, skins: [['#5b6274', '#ffc52e', '#ff6a2e']] }, rondin: { ...VOUIVRE, id: 'rondin', name: 'Le rondin', title: '', w: 100, h: 1.9, r: .6, skins: [['#8a5a3a', '#f0cf9a', '#7f9a45']] } };

export const PROJ = {
  needle: { vx: .27, vy: 0, g: 0, r: .3, d: 5, a: 45, b: 18, k: 34, life: 52, dy: 1.1, n: 3, spread: .035 },
  rock: { vx: .19, vy: .14, g: .0072, r: .52, d: 11, a: 48, b: 38, k: 62, life: 130, dy: 1.6, roll: 1 },
  bolt: { vx: .37, vy: 0, g: 0, r: .27, d: 4.2, a: 60, b: 20, k: 22, life: 42, dy: 1 },
  moon: { vx: .3, vy: 0, g: 0, r: .5, d: 6.5, a: 60, b: 28, k: 42, life: 84, dy: 1, ret: 1, pierce: 1 },
  bubble: { vx: .115, vy: .035, g: .0007, r: .58, d: 8.5, a: 58, b: 34, k: 58, life: 130, dy: 1.2 },
  sugar: { vx: .03, vy: .06, g: .008, r: .8, d: 12, a: 80, b: 48, k: 60, life: 600, dy: .8, trap: 1, max: 2 },
  gust: { vx: .21, vy: 0, g: 0, r: .72, d: 3, a: 28, b: 62, k: 34, life: 38, dy: .8, pierce: 1 },
  hail: { vx: 0, vy: -.17, g: .004, r: .32, d: 3.6, a: 70, b: 24, k: 42, life: 80, dy: -.1 },
  meteor: { vx: .06, vy: -.27, g: 0, r: 1.15, d: 14, a: 65, b: 52, k: 66, life: 90, dy: 0, boom: 1 },
  tea: { vx: .26, vy: 0, g: 0, r: 2.6, d: 30, a: 48, b: 70, k: 72, life: 110, dy: 1.2, pierce: 1, both: 1 },
  shoe: { vx: .24, vy: .1, g: .0085, r: .34, d: 7, a: 52, b: 32, k: 48, life: 100, dy: 1.3, bounce: 3 },
  jet: { vx: .3, vy: .03, g: .0022, r: .28, d: 2.4, a: 52, b: 22, k: 26, life: 44, dy: 1, n: 3, spread: .03, stag: .05 },
  boar: { vx: .34, vy: 0, g: 0, r: .85, d: 7, a: 52, b: 46, k: 58, life: 130, dy: 0, pierce: 1 },
  lueur: { vx: .1, vy: .012, g: 0, r: .5, d: 9, a: 60, b: 40, k: 58, life: 120, dy: 1.1, boom: 1, small: 1, max: 2 },
  spectre: { vx: .16, vy: .1, g: 0, r: .55, d: 7, a: 62, b: 44, k: 56, life: 150, dy: 1.6, home: .02 },
  tison: { vx: .2, vy: .1, g: .009, r: .32, d: 5, a: 60, b: 26, k: 36, life: 90, dy: 1.1, lit: 'feu' },
  feu: { vx: 0, vy: 0, g: 0, r: .55, d: 2.6, a: 78, b: 30, k: 22, life: 84, dy: 0, pierce: 1, every: 21 },
  colonne: { vx: 0, vy: 0, g: 0, r: 1.25, d: 17, a: 58, b: 64, k: 88, life: 22, dy: 0, pierce: 1 },
  pantin: { vx: .075, vy: .12, g: .009, r: .5, d: 8, a: 68, b: 42, k: 54, life: 210, dy: 1, walk: 1, max: 2 },
  cerceau: { vx: .3, vy: .02, g: .009, r: .6, d: 6.5, a: 72, b: 34, k: 46, life: 110, dy: .7, walk: 1, back: .0056, keep: 1, max: 1 },
  cheval: { vx: .33, vy: 0, g: 0, r: .85, d: 8, a: 58, b: 46, k: 58, life: 130, dy: 0, pierce: 1 },
  // tirs de métier
  journal: { vx: .28, vy: .02, g: .0018, r: .36, d: 4.6, a: 50, b: 24, k: 36, life: 62, dy: 1.25, n: 2, spread: .06 },
  cassette: { vx: .27, vy: .02, g: 0, r: .36, d: 4.8, a: 50, b: 24, k: 38, life: 54, dy: 1.1, n: 2, spread: .055 },
  bisou: { vx: .17, vy: 0, g: 0, r: .42, d: 4.5, a: 60, b: 26, k: 34, life: 80, dy: 1.15, fige: [32, 'coeur'], max: 2 },
  abonne: { vx: .15, vy: .05, g: 0, r: .34, d: 3.6, a: 60, b: 24, k: 34, life: 90, dy: 1.2, home: .009, n: 2, spread: .1, heal: 1 },
  melodie: { vx: .1, vy: .012, g: 0, r: .5, d: 8.5, a: 60, b: 40, k: 58, life: 120, dy: 1.1, boom: 1, small: 1, max: 2, heal: 3 },
  // attaques de la Vouivre et de l'averse
  venin: { vx: .17, vy: 0, g: 0, r: .42, d: 8, a: 50, b: 40, k: 50, life: 170, dy: 0 },
  onde: { vx: .19, vy: 0, g: 0, r: .55, d: 9, a: 72, b: 50, k: 46, life: 110, dy: 0, pierce: 1 },
  cristal: { vx: 0, vy: -.19, g: .0012, r: .46, d: 9, a: 70, b: 42, k: 50, life: 130, dy: 0, shard: 1 },
  pilier: { vx: 0, vy: 0, g: 0, r: 1, d: 12, a: 84, b: 54, k: 54, life: 26, dy: 0, pierce: 1 },
  motte: { vx: .1, vy: .15, g: .006, r: .48, d: 9, a: 60, b: 42, k: 50, life: 150, dy: 0 },
  scorie: { vx: 0, vy: 0, g: .0075, r: .42, d: 9, a: 62, b: 42, k: 48, life: 150, dy: 0, lit: 'feu' },
  fonte: { vx: 0, vy: 0, g: 0, r: .62, d: 8, a: 84, b: 56, k: 20, life: 105, dy: 0, pierce: 1 },
  lance: { vx: 0, vy: 0, g: .0062, r: .4, d: 10, a: 56, b: 48, k: 58, life: 150, dy: 0 },
  boulon: { vx: 0, vy: -.17, g: .001, r: .46, d: 9, a: 70, b: 42, k: 50, life: 130, dy: 0 },
  ardoise: { vx: 0, vy: -.1, g: .0016, r: .5, d: 12, a: 62, b: 48, k: 66, life: 200, dy: 0, shard: 1 },
  // colères des arènes
  jetfeu: { vx: 0, vy: 0, g: 0, r: 1.05, d: 11, a: 80, b: 50, k: 56, life: 34, dy: 0, pierce: 1 },
  woinic: { vx: .3, vy: 0, g: 0, r: 1.1, d: 15, a: 56, b: 56, k: 56, life: 150, dy: 0, pierce: 1 },
  chauve: { vx: .2, vy: 0, g: 0, r: .5, d: 5, a: 66, b: 36, k: 40, life: 200, dy: 0, pierce: 1 },
  coulee: { vx: .085, vy: 0, g: 0, r: .72, d: 9, a: 72, b: 48, k: 48, life: 150, dy: 0, pierce: 1 },
  poche: { vx: .085, vy: 0, g: 0, r: .72, d: 9, a: 72, b: 48, k: 48, life: 150, dy: 0, pierce: 1 },
  boulet: { vx: .16, vy: -.2, g: .0001, r: .42, d: 12, a: 62, b: 48, k: 58, life: 150, dy: 0, boom: 1 },
  chant: { vx: 0, vy: 0, g: 0, r: 1.4, d: 3, a: 70, b: 20, k: 10, life: 40, dy: 0, pierce: 1, fige: [80, 'dodo'] },
  cloche: { vx: 0, vy: -.2, g: .0003, r: .8, d: 13, a: 68, b: 48, k: 60, life: 150, dy: 0 },
  neige: { vx: .3, vy: .07, g: .0065, r: .48, d: 9, a: 60, b: 26, k: 20, life: 150, dy: 1.4, fige: [72, 'gel'] },
  nuton: { vx: .085, vy: 0, g: 0, r: .5, d: 5, a: 62, b: 32, k: 42, life: 560, dy: 0, keep: 1, nuton: 1 },
  marcassin: { vx: .25, vy: 0, g: 0, r: .72, d: 10, a: 58, b: 50, k: 56, life: 170, dy: 0, pierce: 1 },
  bomb: { vx: .25, vy: .14, g: .0085, r: .5, d: 18, a: 55, b: 56, k: 66, life: 200, dy: 1.5, boom: 1 },
};

const TAU = Math.PI * 2;
export const STAGES = [
  {
    id: 'ducale', name: 'Place Ducale', sub: 'Charleville, un jour de festival des marionnettes', x1: -7.9, x2: 7.9, thick: 1.6, ard: 1,
    plats: [{ w: 2.9, at: () => [-5, 2.5] }, { w: 2.9, at: () => [5, 2.5] }, { w: 3, at: t => [Math.sin(t * TAU / 840) * 3, 4.9 + Math.sin(t * TAU / 420) * .35] }],
  },
  {
    id: 'expo', name: 'Parc des Expositions', sub: 'Charleville, soir de concert : écran géant et ponts lumière', x1: -8.1, x2: 8.1, thick: 1.6, ard: 1,
    plats: [{ w: 3.2, at: t => [-4.7, 2.75 - Math.sin(t * TAU / 720) * .75] }, { w: 3.2, at: t => [4.7, 2.75 + Math.sin(t * TAU / 720) * .75] }, { w: 2.6, at: () => [0, 5.1] }],
  },
  {
    id: 'sedan', name: 'Château fort de Sedan', sub: 'Sur les remparts, la herse monte et descend', x1: -8, x2: 8, thick: 1.6, ard: 1,
    plats: [{ w: 3, at: () => [-4.9, 2.5] }, { w: 3, at: () => [4.9, 2.5] }, { w: 2.8, at: t => [0, 4.3 - Math.cos(t * TAU / 660) * 1.1] }],
  },
  {
    id: 'vieuxmoulin', name: 'Vieux Moulin', sub: 'Charleville : la roue tourne et les péniches passent', x1: -7.8, x2: 7.8, thick: 1.6, ard: 1,
    plats: [{ w: 3.2, at: () => [-4.6, 2.6] }, { w: 2.8, at: t => [3.7 + Math.sin(t * TAU / 780) * 1.7, 2.7 + Math.sin(t * TAU / 390) * .3] }, { w: 2.6, at: () => [-1.9, 5] }, { w: 6, at: () => [60, -1.5] }], // la dernière est la péniche : elle attend hors de vue
  },
  {
    id: 'woinic', name: 'Le Woinic', sub: 'Au-dessus de l’A34, sous les yeux du sanglier géant', x1: -8.3, x2: 8.3, thick: 1.6, ard: 1,
    plats: [{ w: 3.1, at: () => [-5, 2.7] }, { w: 3.1, at: () => [5, 2.7] }, { w: 3.6, at: t => [Math.sin(t * TAU / 900) * 3.4, 5] }],
  },
  {
    id: 'rocroi', name: 'Citadelle de Rocroi', sub: 'La ville en étoile, ses douves et ses canons', x1: -7.9, x2: 7.9, thick: 1.6, ard: 1,
    plats: [{ w: 3, at: t => [-4.8, 2.6 + Math.sin(t * TAU / 600) * .5] }, { w: 3, at: t => [4.8, 2.6 - Math.sin(t * TAU / 600) * .5] }, { w: 2.8, at: t => [0, 4.9 + Math.sin(t * TAU / 480) * .3] }],
  },
  {
    id: 'bogny', name: 'Quatre Fils Aymon', sub: 'Bogny-sur-Meuse : le rocher et le cheval Bayard', x1: -7.6, x2: 7.6, thick: 1.6, ard: 1,
    plats: [{ w: 2.9, at: () => [-4.7, 2.4] }, { w: 2.9, at: () => [4.5, 3] }, { w: 2.7, at: t => { const a = Math.cos(t * TAU / 960); return [a * 4, 5.6 - a * a * 1.1]; } }],
  },
  {
    id: 'dames', name: 'Dames de Meuse', sub: 'Laifour : trois sœurs changées en pierre au-dessus du fleuve', x1: -7.8, x2: 7.8, thick: 1.6, ard: 1,
    plats: [{ w: 3, at: () => [-5, 2.3] }, { w: 2.8, at: () => [-.2, 3.9] }, { w: 3, at: t => [4.8, 4.6 - Math.cos(t * TAU / 700) * 1.6] }],
  },
  {
    id: 'vieillesforges', name: 'Vieilles-Forges', sub: 'Un ponton sur le lac, entre voiles et sapins', x1: -8.4, x2: 8.4, thick: 1.6, ard: 1,
    plats: [{ w: 4.4, at: t => [Math.sin(t * TAU / 1000) * 3.2, 2.6 + Math.sin(t * TAU / 260) * .14] }, { w: 2.4, at: t => [-5.6, 4.7 + Math.sin(t * TAU / 420) * .4] }, { w: 2.4, at: t => [5.6, 4.7 - Math.sin(t * TAU / 420) * .4] }],
  },
  {
    id: 'mezieres', name: 'Basilique de Mézières', sub: 'Notre-Dame d’Espérance, ses vitraux et ses cloches', x1: -8, x2: 8, thick: 1.6, ard: 1,
    plats: [{ w: 3, at: () => [-5, 2.6] }, { w: 3, at: () => [5, 2.6] }, { w: 2.6, at: t => { const a = Math.sin(t * TAU / 520) * .62; return [Math.sin(a) * 6.4, 10.9 - Math.cos(a) * 6]; } }],
  },
  {
    id: 'nichet', name: 'Grottes de Nichet', sub: 'Fromelennes, près de Givet : un lac sous la terre, mille chauves-souris', x1: -7.7, x2: 7.7, thick: 1.6, ard: 1,
    plats: [{ w: 2.6, at: () => [-5.3, 2.2] }, { w: 2.6, at: () => [5.3, 2.2] }, { w: 3.2, at: t => [0, 3.7 + Math.sin(t * TAU / 640) * .5] }],
  },
  {
    id: 'fonderie', name: 'Fonderie de Nouzonville', sub: 'Vallée de la Meuse : les marteaux cognent, la fonte coule', x1: -8, x2: 8, thick: 1.6, ard: 1,
    plats: [{ w: 2.8, at: t => [-4.9, 2.6 + Math.sin(t * TAU / 560) * .8] }, { w: 2.8, at: t => [4.9, 2.6 - Math.sin(t * TAU / 560) * .8] }, { w: 2.6, at: () => [0, 5.2] }],
  },
];
export const BLAST = { x: 17.5, top: 14, bot: -8.5 };

// Variantes de règles
export const MODS = {
  normal: ['Classique', 'Les règles de base.'],
  geants: ['Géants', 'Tout le monde est immense.'],
  lune: ['Apesanteur', 'On saute haut et on retombe lentement.'],
  turbo: ['Turbo', 'Le combat est accéléré.'],
  explosif: ['Poudrière', 'Chaque coup projette bien plus loin.'],
  festival: ['Festival', 'Une pluie d’objets, sans arrêt.'],
  hiver: ['Neige', 'Le sol glisse et les boules de neige pleuvent.'],
  ultime: ['Jauges folles', 'Les attaques ultimes se chargent trois fois plus vite.'],
  nutons: ['Nutons', 'Chacun a son lutin, qui revient toutes les 12 secondes.'],
};
