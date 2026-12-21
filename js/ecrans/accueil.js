// Écran d'accueil : l'image peinte (avec le titre du jeu), et 3 ronds en bas pour choisir un monde.
import { jouerMusique } from '../sons.js';

const MONDES = [
  { id: 'atelier', a: 'hammer', b: 'screwdriver', cx: 270, cy: 470, phrase: 'accueil_atelier', mot: "L'atelier", page: 'atelier.html' },
  { id: 'chamboule', a: 'canned_food', b: 'baseball', cx: 809, cy: 485, phrase: 'accueil_chamboule', mot: 'Chamboule-tout', page: 'chamboule.html' },
  { id: 'vehicules', a: 'bus', b: 'automobile', cx: 1340, cy: 470, phrase: 'accueil_vehicules', mot: 'Les véhicules', page: 'vehicules.html' },
];

export default {
  ouvrir(ctx) {
    // l'image peinte remplit tout l'écran (le titre est dessiné dedans)
    const fond = document.createElement('img');
    fond.src = 'fonds/accueil.jpg';
    fond.className = 'fond-accueil';
    ctx.zone.appendChild(fond);
    jouerMusique('accueil');
    let occupe = false;

    for (const m of MONDES) {
      const rond = document.createElement('div');
      rond.className = 'monde ' + m.id;
      Object.assign(rond.style, { left: (m.cx - 115) + 'px', top: m.cy + 'px' });   // à gauche, dans la porte de la petite maison, à droite
      rond.innerHTML = `<img class="a" src="img/${m.a}.png" alt=""><img class="b" src="img/${m.b}.png" alt=""><div class="mot">${m.mot}</div>`;
      ctx.zone.appendChild(rond);

      ctx.ajouterCible(rond, async () => {
        if (occupe) return;
        occupe = true;
        ctx.sons.succes();
        ctx.animerClasse(rond, 'rebond');
        // On part dès que la phrase est finie (au plus 2,5 s)
        await Promise.race([ctx.dire(m.phrase), new Promise(r => setTimeout(r, 2500))]);
        if (m.page) location.href = m.page;   // les mondes en 3D ont leur propre page
        else ctx.aller(m.id);
      }, { rayon: 120 });
    }

    ctx.dire('accueil_bonjour');
  },
};
