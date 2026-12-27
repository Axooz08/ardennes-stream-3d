// Toujours en paysage : si le téléphone reste debout (rotation verrouillée, page ouverte dans une appli), on tourne le jeu lui-même.
// Écran très bas (barres du navigateur) : tout est réduit de k pour que les menus tiennent. W, H : taille du jeu tel qu'on le voit. pt et rect ramènent les doigts et les éléments dans ce repère.
export const E = { W: 1, H: 1, k: 1, rot: false, libre: false };
const tactile = () => matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0 && matchMedia('(hover:none)').matches;
let vw = 1;
export function mesure() {
  const D = document.documentElement, w = D.clientWidth || innerWidth || 1, h = D.clientHeight || innerHeight || 1, a = E.W, b = E.H, r = E.rot;
  if (!/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName || '')) E.rot = !E.libre && h > w && tactile(); // le clavier ne doit pas faire basculer l'écran
  vw = w; E.W = E.rot ? h : w; E.H = E.rot ? w : h; const k = E.k = E.W > E.H && tactile() ? Math.max(.6, Math.min(1, E.H / 400, E.W / 700)) : 1; E.W /= k; E.H /= k; const s = document.body.style; s.setProperty('--W', E.W + 'px'); s.setProperty('--H', E.H + 'px'); s.setProperty('--vw', w + 'px'); s.setProperty('--k', k); s.setProperty('--u', 1 / k); D.classList.toggle('rot', E.rot);
  return a !== E.W || b !== E.H || r !== E.rot;
}
export const pt = e => E.rot ? { x: e.clientY / E.k, y: (vw - e.clientX) / E.k } : { x: e.clientX / E.k, y: e.clientY / E.k };
export function rect(el) { const q = el.getBoundingClientRect(), k = E.k; return E.rot ? new DOMRect(q.top / k, (vw - q.right) / k, q.height / k, q.width / k) : new DOMRect(q.left / k, q.top / k, q.width / k, q.height / k); }
