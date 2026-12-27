// Aide au retour, au doigt : hors de l'arène, Saut ramène. Un appui de plus ou le doigt laissé posé, les deux marchent.
export function retour(S, f, o, m) {
  const p = m.jp, X = S.main.x2; m.jp = o.j; m.tenu = o.j ? (m.tenu || 0) + 1 : 0;
  if (!o.j || f.ground || f.st !== 'air' || Math.abs(f.x) < X) return o;
  const encore = p && m.tenu > 14 && f.vy < 0;
  if (f.jumps > 0) { if (encore && f.y < .8) { m.jp = 0; m.tenu = 0; return { ...o, j: 0 }; } return o; } // relâché une image : la suivante compte comme un nouvel appui
  if (p && !(encore && f.y < -.4)) return o;
  return { ...o, j: 0, s: 1, x: -Math.sign(f.x) * .6, y: 1, ax: undefined, ay: undefined };
}
