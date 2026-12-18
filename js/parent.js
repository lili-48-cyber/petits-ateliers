// Menu parent : appui long de 3 secondes sur le petit cadenas.
import { etat, sauver } from './etat.js';
import { taire, syntheseDisponible } from './voix.js';
import { majVolumeMusique } from './sons.js';

const DUREE = 3000;

export function installerMenuParent({ quandFerme }) {
  const btn = document.getElementById('btn-cadenas');
  const menu = document.getElementById('menu-parent');
  const prenom = document.getElementById('mp-prenom');
  const voix = document.getElementById('mp-voix');
  const musique = document.getElementById('mp-musique');
  const info = document.getElementById('mp-info');
  const fermer = document.getElementById('mp-fermer');

  let minuteur = null;
  const annuler = () => { clearTimeout(minuteur); minuteur = null; btn.classList.remove('appui'); };

  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    btn.setPointerCapture?.(e.pointerId);
    btn.classList.add('appui');
    minuteur = setTimeout(() => { annuler(); ouvrir(); }, DUREE);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => btn.addEventListener(t, annuler));

  function ouvrir() {
    taire();
    prenom.value = etat.prenom;
    voix.value = etat.volVoix;
    musique.value = etat.volMusique;
    const s = syntheseDisponible();
    info.textContent = s.voixFr
      ? `Voix provisoire : ${s.voixFr}.`
      : (s.synthese ? 'Aucune voix française installée sur cet appareil (Paramètres → Synthèse vocale).' : 'Synthèse vocale indisponible sur ce navigateur.');
    menu.hidden = false;
  }

  prenom.addEventListener('input', () => { etat.prenom = prenom.value.trim(); sauver(); });
  voix.addEventListener('input', () => { etat.volVoix = Number(voix.value); sauver(); });
  musique.addEventListener('input', () => { etat.volMusique = Number(musique.value); sauver(); majVolumeMusique(); });

  fermer.addEventListener('click', () => {
    prenom.blur();
    menu.hidden = true;
    quandFerme?.();
  });
}
