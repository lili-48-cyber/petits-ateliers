// Les petits ateliers — démarrage, mise à l'échelle et navigation entre les écrans.
import { etat } from './etat.js';
import { dire, taire, repeter, debloquerVoix } from './voix.js';
import { sons, debloquer, arreterMusique } from './sons.js';
import { confettis, animerClasse } from './effets.js';
import { installer, majEchelle, reinitialiser, ajouterCible, toucherPartout } from './cibles.js';
import { installerMenuParent } from './parent.js';
import accueil from './ecrans/accueil.js';
import atelier from './ecrans/atelier.js';
import chamboule from './ecrans/chamboule.js';
import vehicules from './ecrans/vehicules.js';

const ECRANS = { accueil, atelier, chamboule, vehicules };

const scene = document.getElementById('scene');
const zone = document.getElementById('ecran');

// --- Mise à l'échelle ---
// Le jeu est dessiné pour 1600×1000 (16/10). Sur un écran plus large (16/9, barre de Chrome),
// la scène s'élargit (jusqu'à 2600 de large) : le décor remplit les côtés au lieu de bandes vides.
function ajuster() {
  const w = window.innerWidth, h = window.innerHeight;
  const largeur = Math.max(1600, Math.min(2600, (1000 * w) / h));
  const s = Math.min(w / largeur, h / 1000);
  const ox = (w - largeur * s) / 2;
  const oy = (h - 1000 * s) / 2;
  const marge = (largeur - 1600) / 2;
  scene.style.width = largeur + 'px';
  scene.style.setProperty('--marge', marge + 'px');
  scene.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
  majEchelle(s, ox + marge * s, oy);
}
window.addEventListener('resize', ajuster);
ajuster();

// --- Navigation ---
let ecranCourant = null;
let nettoyer = null;

/** Outils donnés à chaque écran. */
const ctx = {
  zone,
  etat,
  dire,
  sons,
  ajouterCible,
  toucherPartout,
  animerClasse,
  aller,
  /** Numéro de passage : change à chaque changement d'écran (pour arrêter un déroulé en cours). */
  session: 0,
  /** Vide l'écran (sans changer de monde). */
  vider() {
    taire();
    reinitialiser();
    ctx.arreterInactivite();
    zone.innerHTML = '';
    remettreCamera();
  },
  /** Caméra : zoome en douceur sur le point (x, y) de la scène (s = 1 : vue normale). */
  camera(x, y, s = 1, duree = 800) {
    zone.style.transition = `transform ${duree}ms ease-in-out`;
    zone.style.transform = s === 1 ? 'none' : `translate(${800 - x * s}px, ${500 - y * s}px) scale(${s})`;
    zone.classList.toggle('zoom', s !== 1);
    return new Promise(r => setTimeout(r, duree));
  },
  /** Action du bouton maison ; un écran peut la remplacer (ex. revenir au choix du véhicule). */
  retour: null,
  /** Crée une image dans l'écran. */
  image(src, { x, y, l, h = l, classe = '' } = {}) {
    const img = document.createElement('img');
    img.src = src;
    img.className = 'cible-img ' + classe;
    Object.assign(img.style, { left: x + 'px', top: y + 'px', width: l + 'px', height: h + 'px' });
    zone.appendChild(img);
    return img;
  },
  /** Mot d'habillage posé dans l'écran (en capitales). */
  mot(texte, { x, y, classe = 'etiquette', taille } = {}) {
    const d = document.createElement('div');
    d.className = 'mot ' + classe;
    d.textContent = texte;
    if (x !== undefined) d.style.left = x + 'px';
    if (y !== undefined) d.style.top = y + 'px';
    if (taille) d.style.fontSize = taille + 'px';
    zone.appendChild(d);
    return d;
  },
  /** Mot qui apparaît en grand puis s'efface (en même temps que la voix le dit). */
  flashMot(texte, { y } = {}) {
    zone.querySelectorAll('.mot.flash').forEach(e => e.remove());
    const d = ctx.mot(texte, { classe: 'flash', y });
    d.addEventListener('animationend', () => d.remove(), { once: true });
    return d;
  },
  /** Appelle cb si l'enfant ne touche rien pendant « ms » (relancé à chaque toucher). */
  surInactivite(cb, ms = 8000) {
    inactivite = { cb, ms };
    relancerInactivite();
  },
  arreterInactivite() { inactivite = null; clearTimeout(minuteurInactivite); },
  decor(nom) {
    const img = document.createElement('img');
    img.src = `decors/${nom}.svg`;
    img.className = 'decor';
    zone.appendChild(img);
    return img;
  },
  /** Récompense : « Bravo ! » en grand, fanfare et pluie de confettis. */
  async recompense(depuis = { x: 800, y: 500 }) {
    sons.fanfare();
    ctx.flashMot('Bravo !', { y: 200 });
    confettis(depuis.x, depuis.y, 160);
    await new Promise(r => setTimeout(r, 350));
    confettis(depuis.x - 400, depuis.y - 100, 90);
    confettis(depuis.x + 400, depuis.y - 100, 90);
    await new Promise(r => setTimeout(r, 1200));
  },
};

let inactivite = null;
let minuteurInactivite = null;
function relancerInactivite() {
  clearTimeout(minuteurInactivite);
  if (inactivite) minuteurInactivite = setTimeout(() => { inactivite?.cb(); relancerInactivite(); }, inactivite.ms);
}
scene.addEventListener('pointerdown', relancerInactivite, true);

function remettreCamera() {
  zone.style.transition = 'none';
  zone.style.transform = 'none';
  zone.classList.remove('zoom');
}

function aller(nom) {
  if (nettoyer) { try { nettoyer(); } catch (e) { console.error(e); } }
  nettoyer = null;
  ctx.session++;
  taire();
  reinitialiser();
  zone.innerHTML = '';
  remettreCamera();
  ctx.retour = null;
  ctx.arreterInactivite();
  ecranCourant = nom;
  document.body.classList.toggle('sur-accueil', nom === 'accueil');
  nettoyer = ECRANS[nom].ouvrir(ctx) || null;
}

// --- Boutons toujours présents ---
document.getElementById('btn-maison').addEventListener('pointerdown', e => {
  e.preventDefault();
  sons.tap();
  if (ctx.retour) ctx.retour(); else aller('accueil');
});
document.getElementById('btn-repeter').addEventListener('pointerdown', e => {
  e.preventDefault();
  sons.tap();
  repeter();
});

installer(scene);
installerMenuParent({ quandFerme: () => { if (ecranCourant) aller(ecranCourant); } });

// --- Écran de démarrage : le premier toucher débloque le son et passe en plein écran ---
const demarrage = document.getElementById('demarrage');
demarrage.addEventListener('pointerdown', e => {
  e.preventDefault();
  debloquer();
  debloquerVoix();
  sons.succes();
  // Ces demandes peuvent être refusées ou ne jamais répondre : on ne les attend pas.
  const ignorer = () => {};
  try {
    const p = document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    p?.then(() => screen.orientation?.lock?.('landscape')?.catch(ignorer)).catch(ignorer);
  } catch (err) { /* pas grave */ }
  try { navigator.wakeLock?.request('screen').catch(ignorer); } catch (err) { /* pas grave */ }
  demarrage.remove();
  aller('accueil');
}, { once: true });

// Réveil de l'écran quand on revient dans l'appli
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !document.getElementById('demarrage')) {
    navigator.wakeLock?.request('screen').catch(() => {});
  } else if (document.visibilityState === 'hidden') {
    taire();
    arreterMusique();
  }
});

// Pas de menu contextuel, pas de zoom
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('gesturestart', e => e.preventDefault());

// --- Hors ligne ---
// Seulement en https (GitHub Pages) : pendant les tests sur le Wi-Fi, on veut toujours la dernière version.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
