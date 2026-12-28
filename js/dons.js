// Les trouvailles de l'Ascension : un bonus à choisir après chaque victoire. Leur effet est dans sim.js (f.dons).
const i = p => `<svg viewBox="0 0 48 48" aria-hidden="true"><g stroke="#2a1230" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${p}</g></svg>`;
export const DONS = {
  pate: ['Pâté du chasseur', 'Tes coups font 12 % de dégâts en plus.', i('<path d="M6 30q0-16 18-16t18 16v6H6z" fill="#d98a3a"/><path d="M14 22l3 5M23 19l2 6M32 21l1 6" fill="none"/><path d="M4 36h40v5H4z" fill="#fff3dc"/>')],
  ardoise: ['Ardoise de Fumay', 'Tu reçois 12 % de dégâts en moins.', i('<path d="M8 10l28-4 5 28-27 8z" fill="#6d7a94"/><path d="M14 16l18-3M16 25l19-3M19 34l12-3" fill="none"/>')],
  semelle: ['Semelles de vent', 'Tu cours et tu planes 12 % plus vite.', i('<path d="M12 10h12v14l16 6q4 3 3 9H12z" fill="#c0653a"/><path d="M12 33h31" fill="none"/><path d="M3 14h6M1 22h8M3 30h6" fill="none"/>')],
  saut: ['Bond de Bayard', 'Un saut de plus en l’air.', i('<path d="M24 5l13 15h-8v9H19v-9h-8z" fill="#8fd86a"/><path d="M14 36h20M18 43h12" fill="none"/>')],
  vie: ['Galette au sucre', 'Une vie de plus à chaque combat.', i('<circle cx="24" cy="25" r="18" fill="#f2c14a"/><path d="M15 19l3 3M27 15l2 4M33 26l-4 2M20 32l3-3M14 28l2 1" fill="none" stroke="#fff"/>')],
  ecu: ['Écu de Sedan', 'Chaque vie commence avec un écu qui bloque un coup.', i('<path d="M24 5l16 5v12q0 14-16 21Q8 36 8 22V10z" fill="#2aa7ff"/><path d="M24 5v38M8 21h32" fill="none"/>')],
  braise: ['Braise de forge', 'Ta jauge d’ultime monte 40 % plus vite.', i('<path d="M25 4q3 9 9 14t5 13q-2 12-15 12T9 31q0-7 6-12 1 5 4 6 0-12 6-21z" fill="#ff6a2f"/><path d="M24 28q6 6 2 11h-5q-4-5 3-11z" fill="#ffd23f"/>')],
  source: ['Source du moulin', 'Tes coups te soignent d’un cinquième de leurs dégâts.', i('<path d="M24 5q14 17 14 25a14 14 0 01-28 0Q10 22 24 5z" fill="#57c8ea"/><path d="M24 24v12M18 30h12" fill="none" stroke="#fff" stroke-width="4"/>')],
  enclume: ['Enclume de Nouzonville', 'Tu es 20 % plus dur à éjecter.', i('<path d="M4 14h38q-3 9-13 10v7l7 8H13l6-8v-7Q8 23 4 14z" fill="#8a8fa0"/>')],
  colere: ['Colère du sanglier', 'Au-delà de 80 %, tes coups font un quart de dégâts en plus.', i('<path d="M7 12l8 4q9-5 18 0l8-4-3 12q2 16-14 17-16-1-14-17z" fill="#9a6a4a"/><circle cx="17" cy="24" r="2" fill="#ff4b33"/><circle cx="31" cy="24" r="2" fill="#ff4b33"/><path d="M15 35l-3-7M33 35l3-7" stroke="#fff3dc" stroke-width="4"/>')],
};
// trois au hasard parmi ceux qu'on n'a pas
export const tirer = (eus, n = 3) => { const L = Object.keys(DONS).filter(k => !eus.includes(k)), r = []; while (r.length < n && L.length) r.push(...L.splice(Math.floor(Math.random() * L.length), 1)); return r; };
