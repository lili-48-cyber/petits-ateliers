// Monde 3 : les véhicules.
// Choisir un véhicule → la sécurité (ceinture, casque) → la mission : sur la carte, l'enfant touche
// le lieu qui brille, le véhicule y roule tout seul (feu rouge, passage piéton), puis on joue sur place.
import { jouerMusique } from '../sons.js';
import { attendre, attendreBonChoix, attendreTous, deplacer } from '../aide.js';
import { repeter } from '../voix.js';
import { confettis } from '../effets.js';

const ARRET = Symbol('arret');
const sansAttendre = p => { p.catch(() => {}); };

const VEHICULES = {
  bus: { src: 'img/bus.png', mot: 'Bus', securite: ['ceinture'] },
  voiture: { src: 'img/automobile.png', mot: 'Voiture', securite: ['ceinture'] },
  pickup: { src: 'img/pickup_truck.png', mot: 'Pick-up', securite: ['ceinture'], benne: { x: 0.06, y: 0.24, l: 0.36 } },
  f1: { src: 'img/racing_car.png', mot: 'Formule 1', securite: ['casque', 'ceinture'] },
  moto: { src: 'img/motorcycle.png', mot: 'Moto', securite: ['casque', 'gants'] },
  camion: { src: 'img/camion-benne.png', leve: 'img/camion-benne-levee.png', bas: 0.8, mot: 'Camion', securite: ['ceinture'], benne: { x: 0.08, y: 0.2, l: 0.46 } },
  pelleteuse: { src: 'img/pelleteuse.png', creuse: 'img/pelleteuse-creuse.png', mot: 'Pelleteuse', securite: ['ceinture'] },
};
const ORDRE = ['bus', 'voiture', 'pickup', 'f1', 'moto', 'camion', 'pelleteuse'];

// --- La carte (décor carte.svg) ---
const DEPART = [700, 324];    // où le véhicule commence sur la carte
// jonction : où la petite route quitte la boucle ; bout : fin de la petite route ; repere : le lieu
const ZONES = {
  ville: { jonction: [430, 640], bout: [335, 700], repere: [190, 775] },
  ferme: { jonction: [475, 335], bout: [475, 255], repere: [475, 170] },
  champs: { jonction: [475, 335], bout: [475, 255], repere: [200, 160] },
  carriere: { jonction: [830, 320], bout: [830, 245], repere: [830, 140] },
  montagne: { jonction: [1150, 370], bout: [1290, 300], repere: [1420, 190] },
  chantier: { jonction: [790, 735], bout: [790, 815], repere: [790, 895] },
};
// Les lieux d'une mission : une zone de la carte, une image, un mot, et le décor sur place.
const LIEUX = {
  ville: { zone: 'ville', icone: 'img/bus_stop.png', mot: 'Ville', decor: 'ville' },
  ferme: { zone: 'ferme', icone: 'img/cow.png', mot: 'Ferme', decor: 'ferme' },
  champs: { zone: 'champs', icone: 'img/sheaf_of_rice.png', mot: 'Champs', decor: 'campagne' },
  carriere: { zone: 'carriere', icone: 'img/rock.png', mot: 'Carrière', decor: 'carriere' },
  montagne: { zone: 'montagne', icone: 'img/evergreen_tree.png', mot: 'Montagne', decor: 'montagne' },
  chantier: { zone: 'chantier', icone: 'img/brick.png', mot: 'Chantier', decor: 'chantier' },
  magasin: { zone: 'montagne', icone: 'img/convenience_store.png', mot: 'Magasin', decor: 'ville' },
  station: { zone: 'chantier', icone: 'img/fuel_pump.png', mot: 'Station', decor: 'ville' },
  ecole: { zone: 'ville', icone: 'img/school.png', mot: 'École', decor: 'ville' },
  garage: { zone: 'carriere', icone: 'img/mechanic.png', mot: 'Garage', decor: 'ville' },
};
// Hauteur du sol dans chaque décor (bas des roues)
const SOL = { ville: 930, montagne: 930, campagne: 950, ferme: 900, carriere: 940, chantier: 900, circuit: 930 };

export default {
  ouvrir(ctx) {
    jouerMusique('vehicules');
    const session = ctx.session;
    const g = async p => { const r = await p; if (ctx.session !== session) throw ARRET; return r; };
    const dire = id => g(ctx.dire(id));
    ctx.retour = () => ctx.aller('accueil');
    deroule(ctx, g, dire).catch(e => { if (e !== ARRET) console.error(e); });
  },
};

async function deroule(ctx, g, dire) {
  // ---------- Écran 4.1 : choisir son véhicule ----------
  ctx.decor('accueil');
  const ronds = ORDRE.map((id, i) => {
    const rangee = i < 4 ? 0 : 1;
    const cx = rangee === 0 ? 260 + i * 360 : 440 + (i - 4) * 360;
    const rond = document.createElement('div');
    rond.className = 'rond-vehicule';
    Object.assign(rond.style, { left: (cx - 150) + 'px', top: (rangee === 0 ? 140 : 540) + 'px' });
    rond.innerHTML = `<img src="${VEHICULES[id].src}" alt=""><div class="mot">${VEHICULES[id].mot}</div>`;
    ctx.zone.appendChild(rond);
    return { el: rond, id };
  });
  const choix = new Promise(resolve => ronds.forEach(r => ctx.ajouterCible(r.el, () => resolve(r), { rayon: 30 })));
  sansAttendre(dire('m3_choix'));
  ctx.surInactivite(() => { repeter(); ronds.forEach(r => ctx.animerClasse(r.el, 'rebond')); });
  const choisi = await g(choix);
  ctx.arreterInactivite();
  ctx.sons.klaxon();
  ctx.animerClasse(choisi.el, 'rebond');
  ctx.flashMot(VEHICULES[choisi.id].mot);
  await dire(`m3_nom_${choisi.id}`);
  ctx.retour = () => ctx.aller('vehicules');

  const m = outilsMission(ctx, g, dire, choisi.id);

  // ---------- Écran 4.2 : la sécurité avant de partir ----------
  await securite(m);

  // ---------- La mission ----------
  await MISSIONS[choisi.id](m);
}

// ---------------------------------------------------------------------------
// Boîte à outils d'une mission

function outilsMission(ctx, g, dire, id) {
  const def = VEHICULES[id];
  const m = {
    ctx, g, dire, id, def,
    ici: null,          // lieu où se trouve le véhicule sur la carte (null = départ)
    chargement: [],     // images posées dans la benne
    image: (src, o) => ctx.image(src, o),

    /** Crée le véhicule (div qui contient l'image ; « droite » = tourné vers la droite). */
    vehicule({ x, y, l, droite = true }) {
      const v = document.createElement('div');
      v.className = 'vehicule' + (droite ? ' droite' : '');
      Object.assign(v.style, { left: x + 'px', top: y + 'px', width: l + 'px', height: l + 'px' });
      v.innerHTML = `<img src="${def.src}" alt="">`;
      ctx.zone.appendChild(v);
      return v;
    },

    /** Met une image dans la benne du véhicule (elle roule avec lui). */
    charger(v, src, i) {
      const b = def.benne || { x: 0.2, y: 0.2, l: 0.4 };
      const l = parseFloat(v.style.width);
      const t = l * b.l * 0.5;
      const img = document.createElement('img');
      img.src = src;
      img.className = 'cargaison';
      Object.assign(img.style, { left: (l * b.x + (i % 3) * t * 0.55) + 'px', top: (l * b.y - Math.floor(i / 3) * t * 0.3) + 'px', width: t + 'px', height: t + 'px' });
      v.appendChild(img);
      return img;
    },

    /** Point (sur la scène) au-dessus de la benne, pour y faire voler les objets. */
    pointBenne(v) {
      const b = def.benne || { x: 0.3, y: 0.2, l: 0.3 };
      const l = parseFloat(v.style.width);
      return [parseFloat(v.style.left) + l * (b.x + b.l / 2) - 60, parseFloat(v.style.top) + l * b.y - 40];
    },

    /** Attend un toucher sur l'un des éléments (qui brillent), avec la consigne et l'aide si rien ne se passe. */
    async toucher(els, consigne, { rayon = 200 } = {}) {
      els.forEach(e => e.classList.add('brille'));
      const p = new Promise(resolve => {
        const retraits = els.map(el => ctx.ajouterCible(el, pt => { retraits.forEach(r => r()); resolve({ el, pt }); }, { rayon }));
      });
      if (consigne) sansAttendre(dire(consigne));
      ctx.surInactivite(() => { repeter(); els.forEach(e => ctx.animerClasse(e, 'rebond')); });
      const r = await g(p);
      ctx.arreterInactivite();
      els.forEach(e => e.classList.remove('brille'));
      ctx.sons.tap();
      return r;
    },

    /** Chaque élément doit être touché une fois. */
    async tous(items, consigne, surChaque) {
      const p = attendreTous(ctx, items.map(el => ({ el })), async (it, i) => { await surChaque(it.el, i); }, { rayon: 130 });
      if (consigne) sansAttendre(dire(consigne));
      await g(p);
    },

    /** Écran « sur place » : le décor du lieu, le véhicule arrive par la gauche. */
    async place(decor, { x = 140, l = 380 } = {}) {
      ctx.vider();
      ctx.decor(decor);
      const sol = SOL[decor] || 920;
      const y = sol - l * (def.bas || 0.86);
      const v = m.vehicule({ x: -l - 40, y, l });
      m.chargement.forEach((src, i) => m.charger(v, src, i));
      ctx.sons.vroum();
      await g(deplacer(v, x, y, 1300));
      return v;
    },

    /** La carte : le lieu brille, l'enfant le touche, le véhicule y va (avec un feu ou un passage piéton). */
    async carte(lieu, { evenement = null } = {}) {
      await trajetCarte(m, lieu, evenement);
      m.ici = lieu;
    },

    /** Petit bravo au milieu d'une mission. */
    async bravo(id = 'commun_bravo') {
      ctx.sons.succes();
      await dire(id);
    },

    /** Fin de mission : bravo et confettis, puis retour au choix du véhicule. */
    async fin(phrase, depuis = { x: 800, y: 450 }) {
      sansAttendre(g(ctx.recompense(depuis)));
      await dire(phrase);
      await g(attendre(1200));
      ctx.aller('vehicules');
    },
  };
  return m;
}

// ---------------------------------------------------------------------------
// Écran 4.2 : on monte dans le véhicule, gros plan sur le siège (ceinture) ou sur l'enfant (casque)

const COULEUR_SIEGE = { bus: '#3f7fd6', voiture: '#e2474f', pickup: '#c43b45', f1: '#e2474f', moto: '#e2474f', camion: '#e8a10b', pelleteuse: '#e8a10b' };

/** Le décor du gros plan : l'intérieur du véhicule et le siège (ou le ciel pour la moto). */
function interieur(ctx, id) {
  const fond = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  fond.setAttribute('class', 'decor');
  fond.setAttribute('viewBox', '-500 0 2600 1000');
  const c = COULEUR_SIEGE[id];
  fond.innerHTML = id === 'moto' ? `
    <defs><linearGradient id="ci" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc8ff"/><stop offset="1" stop-color="#cdeeff"/></linearGradient></defs>
    <rect x="-500" width="2600" height="1000" fill="url(#ci)"/>
    <path d="M-500 760 C 0 700 600 720 1000 760 S 1800 720 2100 750 V1000 H-500 Z" fill="#7fd65a"/>
    <rect x="-500" y="860" width="2600" height="140" fill="#5b5f6b"/>`
  : `
    <defs>
      <linearGradient id="hab" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a5a7e"/><stop offset="1" stop-color="#26304a"/></linearGradient>
      <linearGradient id="dos" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c}" stop-opacity="0.85"/><stop offset="0.5" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0.8"/></linearGradient>
    </defs>
    <rect x="-500" width="2600" height="1000" fill="url(#hab)"/>
    <rect x="-420" y="90" width="700" height="420" rx="60" fill="#9fd3ff"/>
    <path d="M-420 400 C -200 330 0 360 280 330 V510 H-420 Z" fill="#7fd65a"/>
    <circle cx="-150" cy="330" r="60" fill="#3fa82f"/><circle cx="120" cy="300" r="46" fill="#3fa82f"/>
    <rect x="1340" y="90" width="700" height="420" rx="60" fill="#9fd3ff"/>
    <path d="M1340 380 C 1600 330 1800 360 2040 340 V510 H1340 Z" fill="#7fd65a"/>
    <!-- le siège -->
    <rect x="640" y="90" width="320" height="170" rx="70" fill="url(#dos)"/>
    <rect x="740" y="250" width="40" height="40" fill="#555"/><rect x="820" y="250" width="40" height="40" fill="#555"/>
    <rect x="520" y="270" width="560" height="560" rx="110" fill="url(#dos)"/>
    <path d="M600 330 Q800 300 1000 330" stroke="#000" stroke-opacity="0.12" stroke-width="14" fill="none"/>
    <rect x="440" y="770" width="720" height="190" rx="80" fill="${c}"/>
    <rect x="440" y="770" width="720" height="40" rx="20" fill="#fff" fill-opacity="0.15"/>
    <!-- l'attache de la ceinture (en haut à gauche) et la boucle rouge (en bas à droite) -->
    <rect x="470" y="250" width="70" height="90" rx="20" fill="#3c404b"/>
    <rect x="1080" y="760" width="110" height="80" rx="18" fill="#3c404b"/>
    <rect x="1100" y="780" width="70" height="40" rx="10" fill="#ff3b4e"/>
    <path class="sangle" d="M520 300 L1110 790" stroke="#3c404b" stroke-width="56" stroke-linecap="round" fill="none" stroke-dasharray="770" stroke-dashoffset="770"/>`;
  ctx.zone.appendChild(fond);
  return fond;
}

async function securite(m) {
  const { ctx, g, dire, def } = m;
  ctx.vider();
  ctx.decor('ville');
  const v = m.vehicule({ x: 700, y: 930 - 560 * 0.86, l: 560 });
  sansAttendre(dire('m3_installe'));
  ctx.animerClasse(v, 'rebond');
  await g(attendre(1600));
  // On s'approche du véhicule… et on monte dedans
  await g(ctx.camera(980, 650, 3.2, 1000));

  ctx.vider();
  const fond = interieur(ctx, m.id);
  const moto = m.id === 'moto';
  // L'enfant, assis
  const heros = ctx.image('img/boy.png', moto ? { x: 640, y: 380, l: 320 } : { x: 680, y: 120, l: 240 });
  ctx.camera(800, 500, 1.15, 0);
  sansAttendre(g(ctx.camera(800, 500, 1, 900)));

  for (const objet of def.securite) {
    const OBJ = {
      ceinture: { src: 'img/ceinture.svg', pos: { x: 160, y: 300, l: 300 }, mot: 'Ceinture' },
      casque: { src: 'img/casque-moto.svg', pos: { x: 160, y: 260, l: 300 }, mot: 'Casque' },
      gants: { src: 'img/gants-moto.png', pos: { x: 1150, y: 300, l: 320, h: 250 }, mot: 'Gants' },
    }[objet];
    const el = ctx.image(OBJ.src, OBJ.pos);
    const mot = ctx.mot(OBJ.mot, { x: OBJ.pos.x + 150, y: 620 });
    const consigne = `m3_secu_${objet}${moto ? '_moto' : ''}`;
    const p = attendreBonChoix(ctx, [{ el, bon: true }, { el: heros, bon: false }], {
      rayon: 160,
      surErreur: async () => { await ctx.dire(`m3_oubli_${objet}`); },
    });
    sansAttendre(dire(consigne));
    el.classList.add('brille');
    await g(p);
    el.classList.remove('brille');
    mot.remove();
    if (objet === 'ceinture') {
      // La sangle traverse le siège et se clipse dans la boucle
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      const sangle = fond.querySelector('.sangle');
      sangle.style.transition = 'stroke-dashoffset 0.9s ease-in-out';
      sangle.style.strokeDashoffset = '0';
      await g(attendre(950));
      ctx.sons.clic();
      ctx.flashMot('Clic !');
    } else if (objet === 'gants') {
      // Les gants viennent sur les mains, devant l'enfant
      ctx.sons.succes();
      await g(deplacer(el, 610, 640, 700));
      ctx.flashMot('Gants');
    } else {
      ctx.sons.succes();
      const l = parseFloat(heros.style.width);
      await g(deplacer(el, parseFloat(heros.style.left) - l * 0.05, parseFloat(heros.style.top) - l * 0.5, 700));
      Object.assign(el.style, { width: l * 1.1 + 'px', height: l * 1.1 + 'px', transition: 'width .3s, height .3s' });
      ctx.flashMot('Casque');
    }
    ctx.animerClasse(heros, 'rebond');
    await dire(`m3_ok_${objet}`);
  }
  ctx.sons.vroum();
  await dire('m3_cest_parti');
}

// ---------------------------------------------------------------------------
// La carte, puis la route vue du volant

function placerSurCarte(v, [x, y]) {
  v.style.left = (x - 75) + 'px';
  v.style.top = (y - 115) + 'px';
}

async function trajetCarte(m, lieu, evenement) {
  const { ctx, g } = m;
  const dest = LIEUX[lieu];
  const zDest = ZONES[dest.zone];
  ctx.vider();
  ctx.decor('carte');

  // Le lieu à visiter : un gros point lumineux, son image et son nom
  const repere = document.createElement('div');
  repere.className = 'repere';
  Object.assign(repere.style, { left: (zDest.repere[0] - 110) + 'px', top: (zDest.repere[1] - 110) + 'px' });
  repere.innerHTML = `<div class="halo"></div><img src="${dest.icone}" alt="">`;
  ctx.zone.appendChild(repere);
  ctx.mot(dest.mot, { x: zDest.repere[0], y: zDest.repere[1] + 90, taille: 40 });

  // Le véhicule là où il était
  const v = m.vehicule({ x: 0, y: 0, l: 150, droite: zDest.repere[0] > (m.ici ? ZONES[LIEUX[m.ici].zone].repere[0] : DEPART[0]) });
  v.classList.add('sur-carte');
  const ici = m.ici ? ZONES[LIEUX[m.ici].zone].repere : DEPART;
  placerSurCarte(v, ici);

  await m.toucher([repere], `m3_aller_${lieu}`, { rayon: 260 });
  ctx.sons.vroum();
  ctx.animerClasse(v, 'rebond');
  // On zoome sur le véhicule : on passe au volant
  await g(ctx.camera(ici[0], ici[1] - 40, 4, 1000));
  await conduire(m, dest, evenement);
}

// Perspective de la route : s = 0 à l'horizon, s = 1 en bas de l'écran
const HORIZON = 430;
const yRoute = s => HORIZON + 570 * s * s;
const demiLargeur = s => 22 + 760 * s * s;

/** La vue au volant : la route qui défile, le tableau de bord, la flèche pour avancer. */
function vueVolant(ctx, m) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'decor');
  svg.setAttribute('viewBox', '-500 0 2600 1000');
  const c = COULEUR_SIEGE[m.id];
  svg.innerHTML = `
    <defs>
      <linearGradient id="vc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fc0ff"/><stop offset="1" stop-color="#d4f0ff"/></linearGradient>
      <linearGradient id="vh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9be36f"/><stop offset="1" stop-color="#4fb53a"/></linearGradient>
    </defs>
    <rect x="-500" width="2600" height="${HORIZON + 2}" fill="url(#vc)"/>
    <g fill="#fff" opacity="0.9"><ellipse cx="300" cy="140" rx="110" ry="40"/><circle cx="270" cy="115" r="45"/><circle cx="330" cy="110" r="55"/>
      <ellipse cx="1300" cy="100" rx="90" ry="32"/><circle cx="1320" cy="80" r="42"/></g>
    <path d="M-500 ${HORIZON} C 0 330 400 380 700 ${HORIZON} S 1500 340 2100 ${HORIZON} Z" fill="#8fd16a"/>
    <rect x="-500" y="${HORIZON}" width="2600" height="${1000 - HORIZON}" fill="url(#vh)"/>
    <polygon points="${800 - demiLargeur(0)},${HORIZON} ${800 + demiLargeur(0)},${HORIZON} ${800 + demiLargeur(1)},1000 ${800 - demiLargeur(1)},1000" fill="#5b5f6b"/>
    <g class="zebre" fill="#ffffff"></g>
    <g class="tirets" fill="#ffffff"></g>
    <g class="arbres"></g>`
    + (m.id === 'moto' ? `
    <!-- guidon de moto -->
    <path d="M300 1000 L420 860 Q800 800 1180 860 L1300 1000 Z" fill="${c}"/>
    <path d="M330 830 Q800 760 1270 830" stroke="#2b2e36" stroke-width="40" fill="none" stroke-linecap="round"/>
    <rect x="230" y="790" width="150" height="70" rx="30" fill="#2b2e36"/><rect x="1220" y="790" width="150" height="70" rx="30" fill="#2b2e36"/>
    <circle cx="800" cy="880" r="70" fill="#f4f6fa" stroke="#2b2e36" stroke-width="14"/><path d="M800 880 L840 840" stroke="#ff3b4e" stroke-width="10" stroke-linecap="round"/>`
    : `
    <!-- tableau de bord et volant -->
    <rect x="-500" y="0" width="2600" height="46" fill="#2b2e36"/>
    <rect x="720" y="40" width="160" height="56" rx="20" fill="#2b2e36"/><rect x="734" y="50" width="132" height="36" rx="14" fill="#9fd3ff"/>
    <path d="M-500 0 L-140 0 L60 1000 L-500 1000 Z" fill="#2b2e36"/><path d="M2100 0 L1740 0 L1540 1000 L2100 1000 Z" fill="#2b2e36"/>
    <path d="M-500 820 Q800 740 2100 820 V1000 H-500 Z" fill="${c}"/>
    <path d="M-500 820 Q800 740 2100 820" stroke="#ffffff" stroke-opacity="0.25" stroke-width="10" fill="none"/>
    <circle cx="1180" cy="850" r="55" fill="#f4f6fa" stroke="#2b2e36" stroke-width="12"/><path d="M1180 850 L1215 820" stroke="#ff3b4e" stroke-width="9" stroke-linecap="round"/>
    <g class="volant"><circle cx="560" cy="1010" r="250" fill="none" stroke="#2b2e36" stroke-width="54"/>
      <path d="M330 990 L790 990 M560 1010 L560 1240" stroke="#2b2e36" stroke-width="44"/><circle cx="560" cy="1000" r="70" fill="#3c404b"/></g>`);
  ctx.zone.appendChild(svg);

  // La flèche pour avancer
  const fleche = document.createElement('div');
  fleche.className = 'fleche-avancer';
  fleche.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 8 L92 52 H66 V92 H34 V52 H8 Z"/></svg>';
  ctx.zone.appendChild(fleche);

  // La barre du trajet (le véhicule avance vers le lieu)
  const barre = document.createElement('div');
  barre.className = 'trajet';
  barre.innerHTML = `<i></i><img class="v" src="${m.def.src}" alt=""><img class="d" alt="">`;
  ctx.zone.appendChild(barre);

  const tirets = svg.querySelector('.tirets');
  const arbres = svg.querySelector('.arbres');
  const zebre = svg.querySelector('.zebre');
  let u = 0;          // distance parcourue
  const objets = [];  // éléments qui arrivent de loin : { el, s, cote, h, placer }

  function dessiner() {
    let html = '';
    const N = 9;
    for (let i = 0; i < N; i++) {
      const s0 = ((i / N + u) % 1), s1 = Math.min(1, s0 + 0.45 / N);
      const y0 = yRoute(s0), y1 = yRoute(s1), w0 = 2 + 16 * s0 * s0, w1 = 2 + 16 * s1 * s1;
      html += `<polygon points="${800 - w0},${y0} ${800 + w0},${y0} ${800 + w1},${y1} ${800 - w1},${y1}"/>`;
    }
    tirets.innerHTML = html;
    let a = '';
    const T = 7;
    const liste = [];
    for (let i = 0; i < T; i++) liste.push(((i / T + u * 0.8) % 1));
    liste.sort((p, q) => p - q);
    liste.forEach((s, i) => {
      const cote = i % 2 ? 1 : -1;
      const x = 800 + cote * (demiLargeur(s) + 60 + 300 * s * s);
      const y = yRoute(s);
      const r = 8 + 150 * s * s;
      a += `<rect x="${x - r * 0.15}" y="${y - r * 0.9}" width="${r * 0.3}" height="${r}" fill="#8a5a3a"/><circle cx="${x}" cy="${y - r * 1.3}" r="${r * 0.75}" fill="#3fa82f"/><circle cx="${x - r * 0.25}" cy="${y - r * 1.5}" r="${r * 0.35}" fill="#62c94a"/>`;
    });
    arbres.innerHTML = a;
    for (const o of objets) o.placer(o.s);
  }

  const vue = {
    fleche, barre,
    /** Avance pendant « duree » ms ; chaque objet [o, sFin] glisse vers sa position finale. */
    avancer(duree, deplacements = []) {
      return new Promise(resolve => {
        const t0 = performance.now();
        const u0 = u;
        const departs = deplacements.map(([o]) => o.s);
        const volant = svg.querySelector('.volant');
        const pas = () => {
          if (!svg.isConnected) { resolve(); return; }
          const t = Math.min(1, (performance.now() - t0) / duree);
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          u = u0 + e * 0.9;
          deplacements.forEach(([o, sFin], k) => { o.s = departs[k] + (sFin - departs[k]) * e; });
          if (volant) volant.setAttribute('transform', `rotate(${Math.sin(t * Math.PI * 2) * 6} 560 1010)`);
          dessiner();
          if (t < 1) requestAnimationFrame(pas); else resolve();
        };
        requestAnimationFrame(pas);
      });
    },
    /** Un élément au bord droit de la route (feu) ou au milieu (le lieu d'arrivée). */
    objet(el, { cote = 'droite', h = 400, s = 0 } = {}) {
      ctx.zone.insertBefore(el, fleche);
      const o = {
        el, s, placer(sv) {
          const hh = h * (0.06 + 0.94 * sv * sv);
          const y = yRoute(Math.min(sv, 1.2));
          const x = cote === 'droite' ? 800 + demiLargeur(sv) + 20 * sv : 800;
          el.style.display = sv > 1.15 ? 'none' : '';
          Object.assign(el.style, { position: 'absolute', height: hh + 'px', width: (cote === 'droite' ? hh * 0.45 : hh) + 'px', top: (y - hh) + 'px', left: (cote === 'droite' ? x : x - hh / 2) + 'px' });
        },
      };
      objets.push(o);
      o.placer(s);
      return o;
    },
    /** Le passage piéton dessiné sur la route. */
    passage() {
      const o = {
        s: 0, placer(sv) {
          if (sv > 1.1 || sv <= 0.01) { zebre.innerHTML = ''; return; }
          const s0 = sv - 0.035, s1 = sv + 0.035;
          let h = '';
          for (let k = -4; k <= 4; k++) {
            const f0 = (k - 0.3) / 4.6, f1 = (k + 0.3) / 4.6;
            const a = demiLargeur(s0), b = demiLargeur(s1);
            h += `<polygon points="${800 + a * f0},${yRoute(s0)} ${800 + a * f1},${yRoute(s0)} ${800 + b * f1},${yRoute(s1)} ${800 + b * f0},${yRoute(s1)}"/>`;
          }
          zebre.innerHTML = h;
        },
      };
      objets.push(o);
      return o;
    },
    progression(p) { barre.querySelector('.v').style.left = (p * 560) + 'px'; },
  };
  dessiner();
  return vue;
}

async function conduire(m, dest, evenement) {
  const { ctx, g, dire } = m;
  ctx.vider();
  const vue = vueVolant(ctx, m);
  vue.barre.querySelector('.d').src = dest.icone;
  ctx.camera(800, 600, 1.4, 0);
  sansAttendre(g(ctx.camera(800, 500, 1, 900)));
  const total = evenement ? 4 : 3;
  let fait = 0;
  const fleche = async consigne => {
    vue.fleche.hidden = false;
    await m.toucher([vue.fleche], consigne, { rayon: 300 });
    vue.fleche.hidden = true;
    ctx.sons.vroum();
  };
  const avance = async deplacements => {
    await g(vue.avancer(1900, deplacements));
    fait++;
    vue.progression(fait / total);
  };

  await fleche('m3_fleche');
  await avance([]);

  if (evenement === 'feu') {
    const feu = creerFeu(ctx, 0, 0, 100);
    const o = vue.objet(feu, { h: 540 });
    await fleche(null);
    await avance([[o, 0.74]]);
    ctx.flashMot('Stop !', { y: 140 });
    await dire('m3_feu_rouge');
    let rouge = true;
    ctx.toucherPartout(() => { if (rouge) ctx.dire('m3_feu_attend', { consigne: false }); });
    await g(attendre(3500));
    rouge = false;
    ctx.toucherPartout(null);
    feu.etat('vert');
    ctx.sons.succes();
    await m.toucher([feu], 'm3_feu_vert', { rayon: 240 });
    vue.fleche.hidden = true;
    ctx.sons.vroum();
    await avance([[o, 1.3]]);
  } else if (evenement === 'pieton') {
    const o = vue.passage();
    await fleche(null);
    await avance([[o, 0.62]]);
    const y = yRoute(0.62);
    const gens = ['img/woman.png', 'img/girl.png'].map((src, i) => ctx.image(src, { x: 150 - i * 170, y: y - 200, l: 210 }));
    ctx.flashMot('Piétons', { y: 140 });
    sansAttendre(dire('m3_pietons'));
    await g(Promise.all(gens.map((p, i) => attendre(i * 500).then(() => deplacer(p, 1500, y - 200, 3200)))));
    gens.forEach(p => p.remove());
    await fleche('m3_repartir');
    await avance([[o, 1.3]]);
  }

  // L'arrivée : le lieu apparaît au bout de la route
  const img = document.createElement('img');
  img.src = dest.icone;
  img.className = 'arrivee';
  const o = vue.objet(img, { cote: 'centre', h: 360 });
  await fleche(null);
  await avance([[o, 0.42]]);
  ctx.sons.succes();
  ctx.flashMot(dest.mot, { y: 140 });
  await g(attendre(900));
}

/** Un feu tricolore dessiné ; etat('rouge' | 'orange' | 'vert'). */
function creerFeu(ctx, x, y, h = 220) {
  const d = document.createElement('div');
  d.className = 'feu';
  Object.assign(d.style, { left: x + 'px', top: y + 'px', width: h * 0.45 + 'px', height: h + 'px' });
  d.innerHTML = `<svg viewBox="0 0 90 200" preserveAspectRatio="none"><rect x="40" y="150" width="10" height="50" fill="#4a4e59"/>
    <rect x="4" y="4" width="82" height="150" rx="20" fill="#2b2e36"/>
    <circle class="r" cx="45" cy="34" r="20"/><circle class="o" cx="45" cy="79" r="20"/><circle class="v" cx="45" cy="124" r="20"/></svg>`;
  ctx.zone.appendChild(d);
  d.etat = e => { d.dataset.etat = e; };
  d.etat('rouge');
  return d;
}

// ---------------------------------------------------------------------------
// Petits dessins utiles sur place

/** La maison du chantier, étage par étage. */
function maison(ctx, etages, { toit = false } = {}) {
  const d = document.createElement('div');
  d.className = 'maison';
  const couleurs = ['#ff8a7a', '#ffd166', '#7ab8ff'];
  let html = '';
  for (let i = 0; i < etages; i++) {
    html += `<div class="etage" style="bottom:${i * 110}px;background:${couleurs[i % 3]}"><i></i><i></i><i></i></div>`;
  }
  if (toit) html += `<div class="toit" style="bottom:${etages * 110}px"></div><img class="drapeau" src="img/chequered_flag.png" style="bottom:${etages * 110 + 100}px" alt="">`;
  d.innerHTML = html;
  ctx.zone.appendChild(d);
  return d;
}

/** Un tas (terre ou cailloux) qui peut grossir. */
function tas(ctx, x, y, l, couleur) {
  const d = document.createElement('div');
  d.className = 'tas';
  Object.assign(d.style, { left: (x - l / 2) + 'px', top: (y - l / 2) + 'px', width: l + 'px', height: l / 2 + 'px' });
  d.innerHTML = `<svg viewBox="0 0 200 100" preserveAspectRatio="none"><path d="M0 100 Q30 20 100 10 Q170 20 200 100 Z" fill="${couleur}"/><path d="M40 60 Q70 30 100 26" stroke="#fff" stroke-opacity="0.3" stroke-width="8" fill="none" stroke-linecap="round"/></svg>`;
  ctx.zone.appendChild(d);
  d.grandir = f => { d.style.transform = `scale(${f})`; };
  return d;
}

const voler = (el, x, y, duree = 600) => deplacer(el, x, y, duree);

/** La pelleteuse baisse son bras (image « creuse ») puis le relève. */
function creuserPelle(m, v) {
  const img = v.querySelector('img');
  img.src = m.def.creuse;
  m.ctx.animerClasse(v, 'creuse');
  setTimeout(() => { img.src = m.def.src; }, 650);
}

// ---------------------------------------------------------------------------
// Les 7 missions

const MISSIONS = {
  // 🚚 « Construisons la maison » : 3 livraisons (cailloux, briques, planches)
  async camion(m) {
    const { ctx, g, dire } = m;
    const mats = [
      { id: 'cailloux', src: 'img/rock.png', mot: 'Cailloux' },
      { id: 'briques', src: 'img/brick.png', mot: 'Briques' },
      { id: 'planches', src: 'img/wood.png', mot: 'Planches' },
    ];
    let etages = 0;
    for (const [i, mat] of mats.entries()) {
      await m.carte('carriere', { evenement: i === 0 ? 'feu' : null });
      let v = await m.place('carriere');
      const pile = [0, 1, 2].map(k => ctx.image(mat.src, { x: 980 + k * 130, y: k === 1 ? 640 : 700, l: 160 }));
      ctx.mot(mat.mot, { x: 1180, y: 880 });
      await m.toucher(pile, `m3_camion_charger_${mat.id}`, { rayon: 160 });
      ctx.flashMot(mat.mot);
      for (const [k, el] of pile.entries()) {
        ctx.sons.chargement();
        await g(voler(el, ...m.pointBenne(v), 450));
        el.remove();
        m.chargement.push(mat.src);
        m.charger(v, mat.src, k);
      }
      await dire('m3_camion_charge');

      await m.carte('chantier');
      v = await m.place('chantier');
      const mais = maison(ctx, etages);
      await m.toucher([v], 'm3_camion_vider');
      // La benne se lève (image « benne levée »), puis redescend
      const imgV = v.querySelector('img');
      imgV.src = m.def.leve;
      setTimeout(() => { imgV.src = m.def.src; }, 1500);
      v.querySelectorAll('.cargaison').forEach(c => c.remove());
      const vols = m.chargement.map((src, k) => {
        const el = ctx.image(src, { x: m.pointBenne(v)[0], y: m.pointBenne(v)[1], l: 120 });
        return attendre(k * 150).then(() => voler(el, 1100 + k * 40, 760 - etages * 110, 600)).then(() => el.remove());
      });
      ctx.sons.chargement();
      await g(Promise.all(vols));
      m.chargement = [];
      etages++;
      mais.remove();
      const nouvelle = maison(ctx, etages);
      ctx.animerClasse(nouvelle.lastElementChild, 'rebond');
      ctx.sons.succes();
      await dire('m3_camion_vide');
    }
    // La maison est finie : un toit et un drapeau
    ctx.vider();
    ctx.decor('chantier');
    m.vehicule({ x: 140, y: SOL.chantier - 380 * (m.def.bas || 0.86), l: 380 });
    const finie = maison(ctx, etages, { toit: true });
    ctx.animerClasse(finie, 'rebond');
    ctx.mot('Maison', { x: 1170, y: 60, classe: 'etiquette' });
    await m.fin('m3_camion_fin', { x: 1170, y: 400 });
  },

  // 🚌 « Le tour des villages »
  async bus(m) {
    const { ctx, g, dire } = m;
    await dire('m3_bus_assis');
    const arrets = [
      { lieu: 'ville', gens: ['woman', 'man'], evenement: 'pieton' },
      { lieu: 'montagne', gens: ['old_man', 'girl'], evenement: null },
      { lieu: 'champs', gens: ['old_woman'], evenement: 'feu' },
    ];
    const passagers = [];
    for (const a of arrets) {
      await m.carte(a.lieu, { evenement: a.evenement });
      const v = await m.place(LIEUX[a.lieu].decor);
      if (a.lieu === 'ville') ctx.image('img/bus_stop.png', { x: 1380, y: 560, l: 200 });
      const gens = a.gens.map((n, k) => ctx.image(`img/${n}.png`, { x: 900 + k * 220, y: 620, l: 230 }));
      await m.tous(gens, a.gens.length > 1 ? 'm3_bus_monter' : 'm3_bus_monter_un', async el => {
        ctx.sons.tap();
        await g(voler(el, parseFloat(v.style.left) + 230, parseFloat(v.style.top) + 60, 700));
        el.remove();
        passagers.push(el.src);
        ctx.sons.succes();
        await dire('m3_bonjour');
      });
    }
    await m.carte('ville');
    const v = await m.place('ville');
    await m.toucher([v], 'm3_bus_porte');
    ctx.sons.succes();
    const sortis = passagers.map((src, k) => {
      const el = ctx.image(src, { x: parseFloat(v.style.left) + 230, y: parseFloat(v.style.top) + 60, l: 200 });
      return attendre(k * 250).then(() => voler(el, 700 + k * 170, 640, 700));
    });
    sansAttendre(dire('m3_bus_merci'));
    await g(Promise.all(sortis));
    await m.fin('m3_bus_fin', { x: 1000, y: 500 });
  },

  // 🚜 « Creuser et faire des montagnes »
  async pelleteuse(m) {
    const { ctx, g, dire } = m;
    await m.carte('chantier', { evenement: 'feu' });
    let v = await m.place('chantier');
    await dire('m3_pelle_attention');
    // Le sol à creuser : toute la partie droite
    const sol = document.createElement('div');
    sol.className = 'zone-sol';
    Object.assign(sol.style, { left: '640px', top: '740px', width: '760px', height: '230px' });
    ctx.zone.appendChild(sol);
    const terre = tas(ctx, 1450, 800, 200, '#a8703f');
    let trous = 0;
    sansAttendre(dire('m3_pelle_creuser'));
    ctx.surInactivite(() => { repeter(); ctx.animerClasse(v, 'rebond'); });
    while (trous < 5) {
      const pt = await g(new Promise(resolve => {
        const retirer = ctx.ajouterCible(sol, p => { retirer(); resolve(p); }, { rayon: 250 });
      }));
      creuserPelle(m, v);
      ctx.sons.chargement();
      const x = Math.max(680, Math.min(1360, pt.x)), y = Math.max(780, Math.min(940, pt.y));
      const trou = document.createElement('div');
      trou.className = 'trou';
      Object.assign(trou.style, { left: (x - 70) + 'px', top: (y - 30) + 'px' });
      ctx.zone.insertBefore(trou, v);
      trous++;
      terre.grandir(1 + trous * 0.25);
      ctx.flashMot(String(trous), { y: 250 });
      await g(attendre(700));
    }
    ctx.arreterInactivite();
    await m.bravo();

    await m.carte('carriere');
    v = await m.place('carriere');
    const cailloux = [0, 1, 2].map(k => ctx.image('img/rock.png', { x: 1100 + k * 120, y: k === 1 ? 650 : 710, l: 150 }));
    const montagne = tas(ctx, 780, 880, 220, '#9a9fae');
    montagne.style.transformOrigin = '50% 100%';
    for (let k = 0; k < 3; k++) {
      await m.toucher(cailloux.filter(c => c.isConnected), k === 0 ? 'm3_pelle_tas' : null, { rayon: 200 });
      creuserPelle(m, v);
      ctx.sons.chargement();
      const c = cailloux[k];
      await g(voler(c, 720, 760, 600));
      c.remove();
      montagne.grandir(1 + (k + 1) * 0.6);
      await g(attendre(500));
    }
    await m.fin('m3_pelle_fin', { x: 780, y: 650 });
  },

  // 🛻 « Aider à la ferme »
  async pickup(m) {
    const { ctx, g, dire } = m;
    // Le foin
    await m.carte('champs', { evenement: 'feu' });
    let v = await m.place('campagne');
    const foin = [0, 1, 2].map(k => ctx.image('img/sheaf_of_rice.png', { x: 900 + k * 200, y: 640, l: 190 }));
    await m.tous(foin, 'm3_pick_foin', async (el, k) => {
      ctx.sons.tap();
      await g(voler(el, ...m.pointBenne(v), 500));
      el.remove();
      m.chargement.push('img/sheaf_of_rice.png');
      m.charger(v, 'img/sheaf_of_rice.png', m.chargement.length - 1);
      ctx.sons.succes();
    });
    await m.carte('ferme');
    v = await m.place('ferme');
    const vaches = [ctx.image('img/cow.png', { x: 1050, y: 620, l: 240 }), ctx.image('img/cow.png', { x: 1300, y: 640, l: 220 })];
    await m.toucher([v], 'm3_pick_livrer_foin');
    v.querySelectorAll('.cargaison').forEach(c => c.remove());
    await g(Promise.all(m.chargement.map((src, k) => {
      const el = ctx.image(src, { x: m.pointBenne(v)[0], y: m.pointBenne(v)[1], l: 130 });
      return attendre(k * 150).then(() => voler(el, 980 + k * 140, 820, 650));
    })));
    m.chargement = [];
    vaches.forEach(c => ctx.animerClasse(c, 'rebond'));
    await dire('m3_pick_meuh');

    // Les légumes
    await m.carte('champs');
    v = await m.place('campagne');
    const legumes = ['carrot', 'tomato', 'potato'].map((n, k) => ctx.image(`img/${n}.png`, { x: 920 + k * 200, y: 680, l: 170 }));
    await m.tous(legumes, 'm3_pick_legumes', async el => {
      ctx.sons.tap();
      await g(voler(el, ...m.pointBenne(v), 500));
      el.remove();
      m.chargement.push(el.src);
      m.charger(v, el.src, m.chargement.length - 1);
      ctx.sons.succes();
    });
    await m.carte('magasin');
    v = await m.place('ville');
    const magasin = ctx.image('img/convenience_store.png', { x: 1050, y: 370, l: 400 });
    ctx.mot('Magasin', { x: 1250, y: 300 });
    await m.toucher([v], 'm3_pick_livrer_legumes');
    v.querySelectorAll('.cargaison').forEach(c => c.remove());
    await g(Promise.all(m.chargement.map((src, k) => {
      const el = ctx.image(src, { x: m.pointBenne(v)[0], y: m.pointBenne(v)[1], l: 120 });
      return attendre(k * 150).then(() => voler(el, 1180, 600, 650)).then(() => el.remove());
    })));
    m.chargement = [];
    ctx.animerClasse(magasin, 'rebond');
    await dire('m3_pick_merci');
    await m.fin('m3_pick_fin', { x: 1250, y: 500 });
  },

  // 🚗 « La journée en voiture »
  async voiture(m) {
    const { ctx, g, dire } = m;
    // Station-service
    await m.carte('station', { evenement: 'feu' });
    let v = await m.place('ville');
    const pompe = ctx.image('img/fuel_pump.png', { x: 1050, y: 470, l: 360 });
    ctx.mot('Station', { x: 1230, y: 400 });
    const jauge = document.createElement('div');
    jauge.className = 'jauge';
    jauge.innerHTML = '<div></div>';
    ctx.zone.appendChild(jauge);
    await m.toucher([pompe], 'm3_voit_pompe');
    ctx.sons.glouglou();
    jauge.classList.add('pleine');
    await g(attendre(400));
    ctx.sons.glouglou();
    await dire('m3_voit_plein');

    // École (avec le passage piéton sur le trajet)
    await m.carte('ecole', { evenement: 'pieton' });
    v = await m.place('ville');
    const ecole = ctx.image('img/school.png', { x: 1050, y: 380, l: 420 });
    ctx.mot('École', { x: 1260, y: 330 });
    await m.toucher([v], 'm3_voit_porte');
    const enfant = ctx.image('img/girl.png', { x: parseFloat(v.style.left) + 150, y: 650, l: 180 });
    await g(voler(enfant, 1180, 620, 1000));
    ctx.animerClasse(ecole, 'rebond');
    await dire('m3_voit_bonne_journee');
    enfant.remove();

    // Magasin
    await m.carte('magasin');
    v = await m.place('ville');
    ctx.image('img/convenience_store.png', { x: 1150, y: 330, l: 330 });
    ctx.mot('Magasin', { x: 1315, y: 290 });
    const caddie = ctx.image('img/shopping_cart.png', { x: 640, y: 690, l: 210 });
    const courses = ['carrot', 'tomato', 'potato'].map((n, k) => ctx.image(`img/${n}.png`, { x: 960 + k * 190, y: 690, l: 160 }));
    await m.tous(courses, 'm3_voit_courses', async (el, k) => {
      ctx.sons.tap();
      await g(voler(el, 680 + k * 30, 680, 550));
      el.style.width = el.style.height = '90px';
      ctx.animerClasse(caddie, 'rebond');
      ctx.sons.succes();
    });
    await m.bravo();

    // Garage
    await m.carte('garage');
    v = await m.place('ville');
    const meca = ctx.image('img/mechanic.png', { x: 1150, y: 560, l: 300 });
    const roue = ctx.image('img/wheel.png', { x: 860, y: 730, l: 170 });
    roue.style.transform = 'scaleY(0.6)';
    roue.style.transformOrigin = '50% 100%';
    await m.toucher([roue], 'm3_voit_roue');
    ctx.animerClasse(meca, 'rebond');
    ctx.sons.lancer();
    roue.style.transition = 'transform 0.8s';
    roue.style.transform = 'scaleY(1)';
    await g(attendre(900));
    await dire('m3_voit_roue_ok');
    await m.fin('m3_voit_fin', { x: 1000, y: 500 });
  },

  // 🏍️ « La balade »
  async moto(m) {
    const { ctx, g, dire } = m;
    // Montagne : le sapin et l'oiseau
    await m.carte('montagne', { evenement: 'feu' });
    await m.place('montagne');
    const sapin = ctx.image('img/evergreen_tree.png', { x: 1050, y: 420, l: 400 });
    const oiseau = ctx.image('img/bird.png', { x: 1200, y: 430, l: 120 });
    await m.toucher([sapin], 'm3_moto_sapin');
    ctx.animerClasse(sapin, 'dandine');
    ctx.sons.etoile();
    await g(voler(oiseau, 1500, 60, 1200));
    await dire('m3_moto_oiseau');

    // Ferme : la vache
    await m.carte('ferme');
    await m.place('ferme');
    const vache = ctx.image('img/cow.png', { x: 1100, y: 600, l: 280 });
    await m.toucher([vache], 'm3_moto_vache');
    ctx.animerClasse(vache, 'rebond');
    await dire('m3_moto_meuh');

    // Champs : le soleil
    await m.carte('champs');
    await m.place('campagne');
    const soleil = ctx.image('img/sun.png', { x: 1230, y: 50, l: 250 });
    await m.toucher([soleil], 'm3_moto_soleil');
    ctx.animerClasse(soleil, 'rebond');
    confettis(1355, 175, 40);
    ctx.sons.etoile();
    await dire('m3_moto_soleil_ok');

    // Ville : la maison
    await m.carte('ville');
    await m.place('ville');
    const maisonImg = ctx.image('img/house_with_garden.png', { x: 1080, y: 480, l: 340 });
    await m.toucher([maisonImg], 'm3_moto_maison');
    ctx.animerClasse(maisonImg, 'rebond');
    confettis(1250, 600, 40);
    await dire('m3_moto_maison_ok');
    await m.fin('m3_moto_fin', { x: 1000, y: 500 });
  },

  // 🏎️ « La grande course » (sur le circuit)
  async f1(m) {
    const { ctx, g, dire } = m;
    ctx.vider();
    ctx.decor('circuit');
    const l = 330, y = SOL.circuit - l * 0.86;
    const v = m.vehicule({ x: 380, y, l });

    // 1. Les feux de départ
    const feux = document.createElement('div');
    feux.className = 'feux-f1';
    feux.innerHTML = '<i></i><i></i><i></i><i></i><i></i>';
    ctx.zone.appendChild(feux);
    await m.toucher([feux], 'm3_f1_feux', { rayon: 250 });
    const lampes = [...feux.children];
    for (const lampe of lampes) {
      lampe.className = 'rouge';
      ctx.sons.bip();
      await g(attendre(650));
    }
    lampes.forEach(lp => { lp.className = 'vert'; });
    ctx.sons.bip(true);
    ctx.flashMot('Partez !', { y: 260 });
    sansAttendre(dire('m3_f1_partez'));
    ctx.sons.vroum();

    // 2. Un tour de piste : l'enfant peut toucher la voiture pour qu'elle fasse « vroum »
    const tour = async () => {
      const retirer = ctx.ajouterCible(v, () => { ctx.sons.vroum(); confettis(parseFloat(v.style.left) + 60, y + l * 0.7, 15); }, { rayon: 200 });
      await g(deplacer(v, 1700, y, 2200));
      v.style.left = (-l - 100) + 'px';
      await g(deplacer(v, 600, y, 2000));
      retirer();
    };
    await tour();
    feux.remove();

    // 3. Au stand
    await dire('m3_f1_stand');
    const stand = document.createElement('div');
    stand.className = 'stand';
    ctx.zone.appendChild(stand);
    await m.toucher([stand], 'm3_f1_stand_touche', { rayon: 220 });
    stand.remove();
    ctx.sons.vroum();
    await g(deplacer(v, 1100, y, 1300));
    const cx = 1100, pneus = [[cx - 40, 680], [cx + l - 140, 680], [cx - 20, 860], [cx + l - 120, 860]]
      .map(([px, py]) => ctx.image('img/wheel.png', { x: px, y: py, l: 120 }));
    let n = 0;
    await m.tous(pneus, 'm3_f1_pneus', async el => {
      ctx.sons.tap();
      ctx.flashMot(String(++n), { y: 250 });
      el.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 500 });
      await g(attendre(500));
      el.style.opacity = '0.0';
    });
    pneus.forEach(p => p.remove());
    const feu = creerFeu(ctx, 1460, 420, 230);
    feu.etat('vert');
    await m.toucher([feu], 'm3_f1_sortie');
    feu.remove();

    // 4. Le dernier tour et le drapeau à damier
    ctx.sons.vroum();
    await g(deplacer(v, 1700, y, 1200));
    v.style.left = (-l - 100) + 'px';
    const drapeau = ctx.image('img/chequered_flag.png', { x: 230, y: 330, l: 260, classe: 'agite' });
    await g(deplacer(v, 650, y, 1800));
    ctx.image('img/trophy.png', { x: 1080, y: 200, l: 300, classe: 'rebond' });
    drapeau.classList.add('agite');
    await m.fin('m3_f1_fin', { x: 1230, y: 350 });
  },
};
