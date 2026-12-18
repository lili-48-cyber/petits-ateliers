// Monde 2 : le chamboule-tout.
// L'enfant touche où il veut : une balle part du panier vers ce point. Les boîtes touchées tombent,
// celles qui n'ont plus rien dessous tombent aussi. On compte à voix haute.
// Toutes tombées → étoile, puis une nouvelle pyramide (5 pyramides, puis on recommence en d'autres couleurs).
import { jouerMusique } from '../sons.js';
import { confettis } from '../effets.js';
import { repeter } from '../voix.js';

const ETAGERE_Y = 690;              // dessus de l'étagère (décor fete-foraine.svg)
const SOL_Y = 925;                  // où les boîtes atterrissent (premier plan)
const DEPART = { x: 800, y: 900 };  // le panier de balles
const GRAVITE = 0.9;

// Chaque boîte : [colonne (en largeurs de boîte, 0 = centre), rangée (0 = posée sur l'étagère), type]
// type : c = conserve, p = carton, s = surprise
const PYRAMIDES = [
  { taille: 150, boites: [[-0.5, 0, 'c'], [0.5, 0, 'c'], [0, 1, 'c']] },
  { taille: 140, boites: [[-1, 0, 'c'], [0, 0, 'c'], [1, 0, 'c'], [-0.5, 1, 'c'], [0.5, 1, 'c'], [0, 2, 'c']] },
  { taille: 140, boites: [[-2, 0, 'p'], [-1, 0, 'p'], [-2, 1, 'p'], [-1, 1, 'p'], [1.5, 0, 'c'], [1.5, 1, 'c']] },
  { taille: 120, boites: [[-1.5, 0, 'c'], [-0.5, 0, 'c'], [0.5, 0, 'c'], [1.5, 0, 'c'], [-1, 1, 'c'], [0, 1, 'c'], [1, 1, 'c'], [-0.5, 2, 'c'], [0.5, 2, 'c'], [0, 3, 's']] },
  { taille: 120, boites: [[-1.5, 0, 'p'], [-0.5, 0, 'c'], [0.5, 0, 's'], [1.5, 0, 'p'], [-1, 1, 'c'], [0, 1, 'p'], [1, 1, 'c'], [-0.5, 2, 's'], [0.5, 2, 'c'], [0, 3, 'p']] },
];
const IMAGES = { c: 'img/canned_food.png', p: 'img/package.png', s: 'img/wrapped_gift.png' };
const SURPRISES = ['img/teddy_bear.png', 'img/clown_face.png'];
const BRUITS = ['boing', 'pouet', 'coincoin'];

export default {
  ouvrir(ctx) {
    jouerMusique('chamboule');
    ctx.decor('fete-foraine');
    ctx.retour = () => ctx.aller('accueil');
    const session = ctx.session;
    const actif = () => ctx.session === session;

    const panier = ctx.image('img/basket.png', { x: 710, y: 830, l: 180 });
    panier.style.zIndex = 20;

    let niveau = 0;
    let boites = [];
    let balles = [];
    let tombees = 0;
    let rates = 0;          // balles d'affilée qui n'ont rien touché
    let fini = false;
    let anim = null;

    // --- Une nouvelle pyramide ---
    function nouvellePyramide() {
      const p = PYRAMIDES[niveau % PYRAMIDES.length];
      const teinte = Math.floor(niveau / PYRAMIDES.length) * 70;
      const B = p.taille;
      boites.forEach(b => b.el.remove());
      boites = p.boites.map(([col, rang, type], i) => {
        const el = document.createElement('div');
        el.className = 'boite';
        el.style.width = el.style.height = B + 'px';
        el.innerHTML = `<img src="${IMAGES[type]}" alt="">`;
        if (teinte && type !== 's') el.firstChild.style.filter = `hue-rotate(${teinte}deg)`;
        ctx.zone.appendChild(el);
        const ty = ETAGERE_Y - rang * B * 0.88; // les images ont un peu de marge en haut et en bas
        const b = {
          el, type, rang, B, x: 800 + col * B * 1.02, ty,
          y: ty - 700 - rang * 80 - i * 25, vx: 0, vy: 0, rot: 0, vr: 0,
          etat: 'arrivee', rebonds: 0,
        };
        placer(b);
        return b;
      });
      tombees = 0;
      fini = false;
      demarrerBoucle();
    }

    function placer(o) {
      o.el.style.transform = `translate(${o.x - o.B / 2}px, ${o.y - o.B}px) rotate(${o.rot}deg)`;
    }

    // --- Lancer ---
    ctx.toucherPartout(p => {
      if (balles.length >= 3) return;
      let cible = { x: p.x, y: p.y };
      const posees = boites.filter(b => b.etat === 'pose' || b.etat === 'arrivee');
      // Aide discrète : après 3 balles ratées, la suivante va vers la boîte la plus proche
      if (rates >= 3 && posees.length) {
        const proche = plusProche(posees, p);
        cible = { x: proche.x, y: proche.y - proche.B / 2 };
      }
      const el = document.createElement('img');
      el.src = 'img/baseball.png';
      el.className = 'balle';
      ctx.zone.appendChild(el);
      balles.push({ el, x0: DEPART.x, y0: DEPART.y, x1: cible.x, y1: cible.y, t: 0, etat: 'vole', x: DEPART.x, y: DEPART.y, taille: 140 });
      ctx.sons.lancer();
      demarrerBoucle();
    });

    function plusProche(liste, p) {
      let m = null, md = Infinity;
      for (const b of liste) {
        const d = distRect(b, p);
        if (d < md) { md = d; m = b; }
      }
      return m;
    }
    function distRect(b, p) {
      const dx = Math.max(b.x - b.B / 2 - p.x, 0, p.x - (b.x + b.B / 2));
      const dy = Math.max(b.y - b.B - p.y, 0, p.y - b.y);
      return Math.hypot(dx, dy);
    }

    function impact(balle) {
      const p = { x: balle.x, y: balle.y };
      const posees = boites.filter(b => b.etat === 'pose');
      let touchees = posees.filter(b => distRect(b, p) <= 50);
      if (!touchees.length) {
        // Toucher tolérant : une balle qui passe tout près compte quand même
        const proche = plusProche(posees, p);
        if (proche && distRect(proche, p) <= 110) touchees = [proche];
      }
      if (!touchees.length) { rates++; return false; }
      rates = 0;
      ctx.sons.choc();
      for (const b of touchees) faireTomber(b, Math.sign(b.x - p.x || Math.random() - 0.5) * (5 + Math.random() * 6), -10 - Math.random() * 6);
      verifierAppuis();
      return true;
    }

    function faireTomber(b, vx, vy) {
      b.etat = 'tombe';
      b.vx = vx; b.vy = vy;
      b.vr = (Math.random() - 0.5) * 22;
      b.el.style.zIndex = 25;
    }

    // Une boîte qui n'a plus rien dessous tombe aussi.
    function verifierAppuis() {
      let change = true;
      while (change) {
        change = false;
        for (const b of boites) {
          if (b.etat !== 'pose' || b.rang === 0) continue;
          // Tient seulement si elle est appuyée des deux côtés (ou posée bien au milieu d'une boîte)
          const dessous = boites.filter(d => d.etat === 'pose' && d.rang === b.rang - 1 && Math.abs(d.x - b.x) < b.B * 0.95);
          const appui = dessous.some(d => Math.abs(d.x - b.x) < b.B * 0.3)
            || (dessous.some(d => d.x < b.x) && dessous.some(d => d.x > b.x));
          if (!appui) {
            faireTomber(b, (Math.random() - 0.5) * 8, -2);
            change = true;
          }
        }
      }
    }

    function auSol(b) {
      tombees++;
      ctx.sons.plouf();
      confettis(b.x, b.y - 20, 18);
      ctx.flashMot(String(tombees), { y: 250 });
      if (b.type === 's') surprise(b);
      if (tombees === boites.length) victoire();
    }

    function surprise(b) {
      ctx.sons[BRUITS[Math.floor(Math.random() * BRUITS.length)]]();
      const img = ctx.image(SURPRISES[Math.floor(Math.random() * SURPRISES.length)], { x: b.x - 90, y: b.y - 200, l: 180 });
      img.style.zIndex = 30;
      img.animate([
        { transform: 'translateY(120px) scale(0.2)' },
        { transform: 'translateY(-60px) scale(1.2)', offset: 0.4 },
        { transform: 'translateY(0) scale(1)', offset: 0.6 },
        { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.85 },
        { transform: 'translateY(0) scale(1)', opacity: 0 },
      ], { duration: 2600 }).onfinish = () => img.remove();
      ctx.dire('m2_surprise', { consigne: false });
    }

    async function victoire() {
      if (fini) return;
      fini = true;
      ctx.arreterInactivite();
      await new Promise(r => setTimeout(r, 900));
      if (!actif()) return;
      ctx.recompense({ x: 800, y: 450 });
      await ctx.dire(`m2_bravo_${boites.length}`, { consigne: false });
      await new Promise(r => setTimeout(r, 1500));
      if (!actif()) return;
      niveau++;
      nouvellePyramide();
      ctx.dire('m2_nouvelle', { consigne: false });
      lancerInactivite();
    }

    // --- La boucle d'animation ---
    function demarrerBoucle() { if (!anim) anim = requestAnimationFrame(boucle); }
    function boucle() {
      anim = null;
      if (!actif()) return;
      let bouge = false;

      for (const b of boites) {
        if (b.etat === 'arrivee') {
          bouge = true;
          b.vy += GRAVITE;
          b.y += b.vy;
          if (b.y >= b.ty) {
            b.y = b.ty;
            if (b.vy > 6) b.vy = -b.vy * 0.3; else { b.vy = 0; b.etat = 'pose'; }
          }
          placer(b);
        } else if (b.etat === 'tombe' || b.etat === 'sol') {
          bouge = true;
          b.vy += GRAVITE;
          b.x += b.vx;
          b.y += b.vy;
          b.rot += b.vr;
          if (b.y >= SOL_Y && b.vy > 0) {
            b.y = SOL_Y;
            if (b.etat === 'tombe') { b.etat = 'sol'; auSol(b); }
            b.rebonds++;
            b.vy = -b.vy * 0.4;
            b.vx *= 0.6;
            b.vr *= 0.5;
            if (b.rebonds >= 3 || Math.abs(b.vy) < 2) {
              b.etat = 'repos';
              b.rot = Math.round(b.rot / 90) * 90;
              b.el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1500, fill: 'forwards' });
            }
          }
          // Sortie par les côtés : compte aussi
          if (b.x < -150 || b.x > 1750) {
            if (b.etat === 'tombe') auSol(b);
            b.etat = 'repos';
            b.el.style.visibility = 'hidden';
          }
          placer(b);
        }
      }

      for (const balle of balles) {
        bouge = true;
        if (balle.etat === 'vole') {
          balle.t = Math.min(1, balle.t + 1 / 24);
          const t = balle.t;
          balle.x = balle.x0 + (balle.x1 - balle.x0) * t;
          balle.y = balle.y0 + (balle.y1 - balle.y0) * t - Math.sin(Math.PI * t) * 160;
          balle.taille = 140 - 60 * t;
          if (t >= 1) {
            const touche = impact(balle);
            balle.etat = 'retombe';
            balle.vx = touche ? (Math.random() - 0.5) * 6 : (balle.x1 - balle.x0) / 40;
            balle.vy = touche ? -6 : 0;
          }
        } else {
          balle.vy += GRAVITE;
          balle.x += balle.vx;
          balle.y += balle.vy;
          if (balle.y > 1150) { balle.etat = 'finie'; balle.el.remove(); }
        }
        const s = balle.taille;
        balle.el.style.transform = `translate(${balle.x - s / 2}px, ${balle.y - s / 2}px)`;
        balle.el.style.width = balle.el.style.height = s + 'px';
      }
      balles = balles.filter(b => b.etat !== 'finie');

      if (bouge) anim = requestAnimationFrame(boucle);
    }

    function lancerInactivite() {
      ctx.surInactivite(() => {
        repeter();
        boites.filter(b => b.etat === 'pose').forEach(b => ctx.animerClasse(b.el.firstChild, 'rebond'));
      });
    }

    nouvellePyramide();
    ctx.dire('m2_consigne');
    lancerInactivite();

    return () => { if (anim) cancelAnimationFrame(anim); anim = null; };
  },
};
