// Sons provisoires fabriqués par le navigateur (aucun fichier, aucune licence),
// et musique de fond lue depuis assets/musique/<nom>.mp3 si le fichier existe.
import { etat } from './etat.js';

let ctx = null;

/** À appeler lors du premier toucher (les navigateurs l'exigent pour le son). */
export function debloquer() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function bruit(debut, duree, { volume = 0.3, filtre = 1200 } = {}) {
  if (!ctx || etat.volMusique <= 0) return;
  const t = ctx.currentTime + debut;
  const n = Math.floor(ctx.sampleRate * duree);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filtre;
  const g = ctx.createGain();
  g.gain.value = volume * etat.volMusique;
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
}

function note(freq, debut, duree, { type = 'sine', volume = 0.3, glisse = null } = {}) {
  if (!ctx || etat.volMusique <= 0) return;
  const t = ctx.currentTime + debut;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glisse) o.frequency.exponentialRampToValueAtTime(glisse, t + duree);
  const v = volume * etat.volMusique;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + duree + 0.05);
}

export const sons = {
  /** petit « pop » quand on touche */
  tap() { note(660, 0, 0.12, { type: 'triangle', volume: 0.25, glisse: 990 }); },
  /** réussite : trois notes qui montent */
  succes() { [523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.22, { type: 'triangle', volume: 0.3 })); },
  /** indice gentil (pas un son d'échec) : petit « boing » */
  indice() { note(330, 0, 0.3, { type: 'sine', volume: 0.3, glisse: 220 }); note(260, 0.12, 0.25, { type: 'sine', volume: 0.2, glisse: 330 }); },
  /** étoile : scintillement */
  etoile() { [1046, 1318, 1568, 2093].forEach((f, i) => note(f, i * 0.07, 0.3, { type: 'sine', volume: 0.18 })); },
  /** lancer de balle : « fffuit » */
  lancer() { note(300, 0, 0.25, { type: 'sine', volume: 0.15, glisse: 900 }); bruit(0, 0.2, { volume: 0.12, filtre: 3000 }); },
  /** la balle cogne une boîte */
  choc() { bruit(0, 0.18, { volume: 0.5, filtre: 900 }); note(180, 0, 0.15, { type: 'square', volume: 0.12, glisse: 90 }); },
  /** une boîte tombe par terre */
  plouf() { bruit(0, 0.12, { volume: 0.35, filtre: 500 }); note(140, 0, 0.12, { type: 'sine', volume: 0.3, glisse: 70 }); },
  boing() { note(150, 0, 0.5, { type: 'sine', volume: 0.35, glisse: 600 }); note(600, 0.25, 0.3, { type: 'sine', volume: 0.2, glisse: 200 }); },
  pouet() { note(260, 0, 0.35, { type: 'sawtooth', volume: 0.15, glisse: 180 }); },
  coincoin() { [0, 0.22].forEach(t => note(520, t, 0.16, { type: 'sawtooth', volume: 0.12, glisse: 380 })); },
  /** moteur qui démarre */
  vroum() { note(70, 0, 0.9, { type: 'sawtooth', volume: 0.12, glisse: 160 }); note(90, 0.1, 0.8, { type: 'square', volume: 0.06, glisse: 200 }); },
  klaxon() { [0, 0.25].forEach(t => { note(392, t, 0.18, { type: 'square', volume: 0.1 }); note(494, t, 0.18, { type: 'square', volume: 0.08 }); }); },
  /** ceinture attachée */
  clic() { note(1800, 0, 0.05, { type: 'square', volume: 0.2 }); note(1200, 0.06, 0.05, { type: 'square', volume: 0.2 }); },
  /** bip des feux de départ */
  bip(aigu = false) { note(aigu ? 1320 : 660, 0, aigu ? 0.5 : 0.25, { type: 'square', volume: 0.12 }); },
  /** chargement (cailloux, foin…) */
  chargement() { bruit(0, 0.6, { volume: 0.35, filtre: 700 }); },
  glouglou() { [0, 0.15, 0.3, 0.45].forEach(t => note(300 + Math.random() * 200, t, 0.1, { type: 'sine', volume: 0.25, glisse: 600 })); },
  /** petite fanfare de victoire : le jingle Suno (assets/musique/victoire.mp3) s'il existe */
  fanfare() {
    if (jingle('victoire')) return;
    const m = [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.45], [784, 0.65], [1046, 0.8]];
    m.forEach(([f, t]) => note(f, t, 0.3, { type: 'square', volume: 0.12 }));
    m.forEach(([f, t]) => note(f / 2, t, 0.3, { type: 'triangle', volume: 0.15 }));
  },
};

// Jingle court lu depuis un fichier s'il existe ; sinon on garde le son fabriqué.
const jinglesAbsents = new Set();
function jingle(nom) {
  if (jinglesAbsents.has(nom) || etat.volMusique <= 0) return false;
  const a = new Audio(`assets/musique/${nom}.mp3`);
  a.volume = 0.8 * etat.volMusique;
  a.play().catch(() => {});
  a.onerror = () => { jinglesAbsents.add(nom); sons.fanfare(); };
  return true;
}

// --- Musique de fond (fichiers Suno, étape 7) ---
let musique = null;
let musiqueNom = null;

export function jouerMusique(nom) {
  if (musiqueNom === nom) return;
  arreterMusique();
  musiqueNom = nom;
  const a = new Audio(`assets/musique/${nom}.mp3`);
  a.loop = true;
  a.volume = 0.5 * etat.volMusique;
  a.onerror = () => { if (musique === a) musique = null; };
  musique = a;
  a.play().catch(() => { /* pas encore de fichier : silence */ });
}

export function arreterMusique() {
  if (musique) { musique.pause(); musique = null; }
  musiqueNom = null;
}

export function majVolumeMusique() {
  if (musique) musique.volume = 0.5 * etat.volMusique;
}
