// La voix : joue assets/voix/<id>.mp3 s'il existe, sinon la voix de synthèse (provisoire).
import { TEXTES } from './textes.js';
import { etat } from './etat.js';

const fichierPresent = new Map(); // id -> true / false, pour ne pas réessayer un fichier absent
let audioCourant = null;
let derniereConsigne = null;
let voixFr = null;
let jeton = 0; // chaque nouvelle phrase annule la précédente

const synthese = 'speechSynthesis' in window ? window.speechSynthesis : null;

function choisirVoix() {
  if (!synthese) return;
  const liste = synthese.getVoices();
  voixFr = liste.find(v => /^fr[-_]FR/i.test(v.lang)) || liste.find(v => /^fr/i.test(v.lang)) || null;
}
if (synthese) {
  choisirVoix();
  synthese.addEventListener?.('voiceschanged', choisirVoix);
}

export function texte(id) {
  const brut = TEXTES[id] ?? id;
  const prenom = (etat.prenom || '').trim();
  return brut.replace(/\s*\{prenom\}/g, prenom ? ' ' + prenom : '');
}

/** Au premier toucher : réveille la voix de synthèse (certaines tablettes Android la gardent bloquée sinon). */
export function debloquerVoix() {
  if (!synthese) return;
  try {
    synthese.cancel();
    synthese.resume();
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    u.lang = 'fr-FR';
    synthese.speak(u);
  } catch (e) { /* pas grave */ }
}

let finirCourant = null; // termine la phrase en cours (pour ne jamais bloquer le jeu)

export function taire() {
  jeton++;
  if (audioCourant) { audioCourant.pause(); audioCourant = null; }
  if (finirCourant) { const f = finirCourant; finirCourant = null; f(); }
  if (synthese) synthese.cancel();
}

function parler(id, monJeton) {
  return new Promise(resolve => {
    if (!synthese || etat.volVoix <= 0) return resolve();
    const phrase = texte(id);
    const u = new SpeechSynthesisUtterance(phrase);
    u.lang = 'fr-FR';
    if (voixFr) u.voice = voixFr;
    u.rate = 1.05;
    u.pitch = 1.1;
    u.volume = etat.volVoix;
    let fini = false;
    const finir = () => { if (!fini) { fini = true; resolve(); } };
    u.onend = finir;
    u.onerror = finir;
    // Sécurité : certaines tablettes n'envoient jamais « onend »
    setTimeout(finir, 1500 + phrase.length * 85);
    if (monJeton === jeton) { synthese.resume(); synthese.speak(u); } else finir();
  });
}

function jouerFichier(id, monJeton) {
  return new Promise(resolve => {
    if (monJeton !== jeton) return resolve();
    const a = new Audio(`assets/voix/${id}.mp3`);
    a.volume = etat.volVoix;
    let fini = false;
    const terminer = () => { if (fini) return; fini = true; if (finirCourant === terminer) finirCourant = null; resolve(); };
    const echec = absent => {
      if (fini) return; fini = true;
      a.pause();
      if (finirCourant === terminer) finirCourant = null;
      if (absent) fichierPresent.set(id, false);
      if (monJeton === jeton) parler(id, monJeton).then(resolve); else resolve();
    };
    finirCourant = terminer;
    a.onerror = () => echec(true);
    a.onended = terminer;
    // Sécurité : la phrase se termine toujours, même si la tablette n'envoie pas « ended »
    a.onloadedmetadata = () => { if (isFinite(a.duration)) setTimeout(terminer, a.duration * 1000 + 1500); };
    setTimeout(() => { if (a.paused && !fini && a.currentTime === 0) echec(false); }, 4000);
    audioCourant = a;
    a.play().then(() => fichierPresent.set(id, true)).catch(e => echec(e && e.name !== 'NotAllowedError' && e.name !== 'AbortError'));
  });
}

/** Dit la phrase « id ». Renvoie une promesse résolue quand la phrase est finie. */
const ESSAI_AUTO = location.hash.startsWith('#auto=');

export function dire(id, { consigne = true } = {}) {
  if (consigne) derniereConsigne = id;
  if (ESSAI_AUTO) return Promise.resolve();   // essais automatiques (page#auto=…) : on ne parle pas
  taire();
  const monJeton = jeton;
  if (fichierPresent.get(id) === false) return parler(id, monJeton);
  return jouerFichier(id, monJeton);
}

/** Bouton haut-parleur : répète la dernière consigne. */
export function repeter() {
  if (derniereConsigne) return dire(derniereConsigne);
  return Promise.resolve();
}

export function syntheseDisponible() {
  return { synthese: !!synthese, voixFr: voixFr ? `${voixFr.name} (${voixFr.lang})` : null };
}
