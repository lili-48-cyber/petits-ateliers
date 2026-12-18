// Touchers tolérants : un toucher compte pour l'objet le plus proche,
// même s'il tombe à côté (jusqu'à « rayon » pixels de la scène).
let cibles = [];
let echelle = 1;
let origine = { x: 0, y: 0 };

export function majEchelle(s, ox, oy) { echelle = s; origine = { x: ox, y: oy }; }

/** Convertit un événement en coordonnées de la scène (1600 × 1000). */
export function versScene(e) {
  return { x: (e.clientX - origine.x) / echelle, y: (e.clientY - origine.y) / echelle };
}

function rectScene(el) {
  const r = el.getBoundingClientRect();
  return {
    x: (r.left - origine.x) / echelle,
    y: (r.top - origine.y) / echelle,
    l: r.width / echelle,
    h: r.height / echelle,
  };
}

/**
 * Déclare un élément touchable.
 * action(point) est appelée au toucher. Renvoie une fonction pour retirer la cible.
 */
export function ajouterCible(el, action, { rayon = 200 } = {}) {
  const c = { el, action, rayon, actif: true };
  cibles.push(c);
  return Object.assign(() => { cibles = cibles.filter(x => x !== c); }, { cible: c });
}

export function viderCibles() { cibles = []; }

/** Une zone « partout » : le toucher n'importe où appelle action(point). */
let partout = null;
export function toucherPartout(action) { partout = action; }

export function installer(scene) {
  scene.addEventListener('pointerdown', e => {
    if (e.target.closest('#btn-cadenas, #btn-maison, #btn-repeter, #demarrage')) return;
    e.preventDefault();
    const p = versScene(e);
    let meilleure = null;
    let meilleureDist = Infinity;
    for (const c of cibles) {
      if (!c.actif || !c.el.isConnected || c.el.hidden) continue;
      const r = rectScene(c.el);
      const dx = Math.max(r.x - p.x, 0, p.x - (r.x + r.l));
      const dy = Math.max(r.y - p.y, 0, p.y - (r.y + r.h));
      const d = Math.hypot(dx, dy);
      if (d <= c.rayon && d < meilleureDist) { meilleure = c; meilleureDist = d; }
    }
    if (meilleure) meilleure.action(p);
    else if (partout) partout(p);
  });
}

export function reinitialiser() { viderCibles(); partout = null; }
