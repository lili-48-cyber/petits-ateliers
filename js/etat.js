// Réglages et étoiles, gardés sur la tablette (jamais envoyés ailleurs).
const CLE = 'petits-ateliers';

const DEFAUT = {
  prenom: '',
  volVoix: 1,
  volMusique: 0.6,
};

function charger() {
  try {
    const brut = localStorage.getItem(CLE);
    if (brut) {
      const lu = JSON.parse(brut);
      return { ...DEFAUT, ...lu };
    }
  } catch (e) { /* stockage indisponible : on garde les valeurs par défaut */ }
  return structuredClone(DEFAUT);
}

export const etat = charger();

export function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch (e) { /* tant pis */ }
}
