// Petites briques réutilisables pour les mondes : attendre un toucher,
// un bon choix (avec l'aide qui monte en 3 temps), ou que tout soit touché.
import { repeter } from './voix.js';

const attendre = ms => new Promise(r => setTimeout(r, ms));
export { attendre };

/** Attend un toucher sur un élément. */
export function attendreToucher(ctx, el, { rayon = 200 } = {}) {
  return new Promise(resolve => {
    const retirer = ctx.ajouterCible(el, p => { retirer(); resolve(p); }, { rayon });
  });
}

/**
 * Attend que l'enfant touche la bonne réponse parmi plusieurs.
 * items : [{ el, bon: bool, ... }]
 * surErreur(item, nbErreurs, bonItem) : appelé à chaque erreur (async possible)
 * Renvoie l'item bon quand il est touché.
 */
export function attendreBonChoix(ctx, items, { surErreur, rayon = 120, consigneInactivite = true } = {}) {
  return new Promise(resolve => {
    const bon = items.find(i => i.bon);
    let erreurs = 0;
    let occupe = false;
    const retraits = [];
    const finir = item => {
      retraits.forEach(r => r());
      ctx.arreterInactivite();
      bon.el.classList.remove('brille');
      resolve(item);
    };
    for (const item of items) {
      retraits.push(ctx.ajouterCible(item.el, async () => {
        if (occupe) return;
        if (item.bon) return finir(item);
        occupe = true;
        erreurs++;
        ctx.sons.indice();
        ctx.animerClasse(item.el, 'dandine');
        if (erreurs >= 2) bon.el.classList.add('brille');
        if (erreurs >= 3) ctx.animerClasse(bon.el, 'rebond');
        try { await surErreur?.(item, erreurs, bon); } finally { occupe = false; }
      }, { rayon }));
    }
    if (consigneInactivite) {
      ctx.surInactivite(() => { repeter(); bon.el.classList.add('brille'); });
    }
  });
}

/**
 * Attend que chaque élément soit touché une fois (dans n'importe quel ordre).
 * surChaque(item, index) est appelé (async possible) ; l'élément n'est plus touchable ensuite.
 */
export function attendreTous(ctx, items, surChaque, { rayon = 120, briller = true } = {}) {
  return new Promise(resolve => {
    let restants = items.length;
    let occupe = false;
    if (briller) items.forEach(i => i.el.classList.add('brille'));
    ctx.surInactivite(() => {
      repeter();
      items.filter(i => !i.fait).forEach(i => ctx.animerClasse(i.el, 'rebond'));
    });
    // Un toucher pendant une animation n'est pas perdu : il attend son tour.
    const file = [];
    const traiter = async () => {
      if (occupe || !file.length) return;
      occupe = true;
      const { item, idx } = file.shift();
      try { await surChaque(item, idx); } finally { occupe = false; }
      restants--;
      if (restants === 0) { ctx.arreterInactivite(); resolve(); } else traiter();
    };
    items.forEach((item, idx) => {
      const retirer = ctx.ajouterCible(item.el, () => {
        if (item.fait) return;
        item.fait = true;
        retirer();
        item.el.classList.remove('brille');
        file.push({ item, idx });
        traiter();
      }, { rayon });
    });
  });
}

/** Déplace un élément (positionné en left/top) vers x, y avec une animation. */
export function deplacer(el, x, y, duree = 500) {
  const x0 = parseFloat(el.style.left) || 0;
  const y0 = parseFloat(el.style.top) || 0;
  const a = el.animate(
    [{ transform: 'translate(0,0)' }, { transform: `translate(${x - x0}px, ${y - y0}px)` }],
    { duration: duree, easing: 'cubic-bezier(.3,1.3,.5,1)' },
  );
  return new Promise(resolve => {
    a.onfinish = () => {
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      a.cancel();
      resolve();
    };
  });
}
