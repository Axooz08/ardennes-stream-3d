// Calculs identiques sur tous les téléphones : en ligne, chacun refait le même combat, et Safari et Chrome n'arrondissent pas sin ou hypot pareil.
const G = globalThis.Math, r = G.fround;
export const Math = Object.fromEntries(Object.getOwnPropertyNames(G).map(k => [k, G[k]]));
for (const k of ['sin', 'cos', 'tan', 'atan', 'exp', 'log', 'cbrt']) Math[k] = x => r(G[k](x));
Math.atan2 = (y, x) => r(G.atan2(y, x)); Math.pow = (a, b) => r(G.pow(a, b));
Math.hypot = (x, y = 0) => G.sqrt(x * x + y * y);
