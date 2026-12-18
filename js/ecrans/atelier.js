// Monde 1 : l'atelier de bricolage.
// Déroulé : choisir l'objet → protections → 3 étapes de construction → ranger et débrancher
// → l'objet terminé (étoile) → mini-jeu sécurité (étoile) → retour au choix.
import { jouerMusique } from '../sons.js';
import { creerObjet, OBJETS } from '../objets.js';
import { attendre, attendreToucher, attendreBonChoix, attendreTous, deplacer } from '../aide.js';
import { confettis } from '../effets.js';

const ARRET = Symbol('arret');
/** Lance une phrase sans l'attendre (et sans erreur si on a quitté l'écran). */
const sansAttendre = p => { p.catch(() => {}); };

// h : hauteur de l'image par rapport à sa largeur ; bout : où se trouve la partie qui travaille
const OUTILS = {
  marteau: { src: 'img/hammer.png', mot: 'Marteau', h: 1, bout: [0.28, 0.3] },
  tournevis_cruciforme: { src: 'img/tournevis-cruciforme.png', mot: 'Tournevis', h: 1.047, bout: [0.02, 0.014] },
  tournevis_torx: { src: 'img/tournevis-torx.png', mot: 'Tournevis', h: 1.049, bout: [0.027, 0.018] },
  perceuse: { src: 'img/perceuse.png', mot: 'Perceuse', h: 0.635, bout: [0.996, 0.169] },
};
/** Le bon outil pour une étape (le tournevis dépend du type de vis). */
const outilPour = etape => etape.action === 'clouer' ? 'marteau' : etape.action === 'percer' ? 'perceuse' : `tournevis_${etape.vis}`;
/** Nom de la consigne (et de l'indice) d'une étape. */
const quoi = etape => etape.action === 'visser' ? `visser_${etape.vis}` : etape.action;
const outilImage = (ctx, nom, x, y, l) => ctx.image(OUTILS[nom].src, { x, y, l, h: l * OUTILS[nom].h });

// Position de l'objet sur la scène (voir .objet-svg dans style.css)
const OBJ_X = 600, OBJ_Y = 250;

export default {
  ouvrir(ctx) {
    jouerMusique('atelier');
    const session = ctx.session;
    // Après chaque attente : si on a quitté l'écran, on arrête tout le déroulé.
    const g = async p => { const r = await p; if (ctx.session !== session) throw ARRET; return r; };
    const dire = id => g(ctx.dire(id));

    ctx.retour = () => ctx.aller('accueil');
    deroule(ctx, g, dire).catch(e => { if (e !== ARRET) console.error(e); });
  },
};

async function deroule(ctx, g, dire) {
  // ---------- Écran 2.1 : choisir l'objet ----------
  ctx.decor('atelier');
  const ronds = [];
  const ordre = ['nichoir', 'bateau', 'voiture'];
  ordre.forEach((id, i) => {
    const rond = document.createElement('div');
    rond.className = 'rond-choix';
    Object.assign(rond.style, { left: (150 + i * 470) + 'px', top: '240px' });
    rond.appendChild(apercu(id));
    rond.insertAdjacentHTML('beforeend', `<div class="mot">${OBJETS[id].mot}</div>`);
    ctx.zone.appendChild(rond);
    ronds.push({ el: rond, id, bon: true });
  });
  sansAttendre(dire('m1_choix'));
  ctx.surInactivite(() => { ctx.dire('m1_choix'); ronds.forEach(r => ctx.animerClasse(r.el, 'rebond')); });
  const choisi = await g(new Promise(resolve => {
    ronds.forEach(r => ctx.ajouterCible(r.el, () => resolve(r), { rayon: 60 }));
  }));
  ctx.arreterInactivite();
  ctx.sons.succes();
  ctx.animerClasse(choisi.el, 'rebond');
  ctx.flashMot(OBJETS[choisi.id].mot);
  await dire(`m1_choix_${choisi.id}`);

  // À partir d'ici, le bouton maison ramène au choix de l'objet
  ctx.retour = () => ctx.aller('atelier');

  // ---------- Écran 2.2 : les protections ----------
  ctx.vider();
  ctx.decor('atelier');
  const heros = creerHeros(ctx, 1110, 300, 300);
  const prot = [
    { nom: 'lunettes', el: ctx.image('img/goggles.png', { x: 210, y: 150, l: 200 }), mot: 'Lunettes' },
    { nom: 'casque', el: ctx.image('img/casque.svg', { x: 450, y: 140, l: 210 }), mot: 'Casque' },
    { nom: 'gants', el: ctx.image('img/gloves.png', { x: 700, y: 150, l: 200 }), mot: 'Gants' },
  ];
  prot.forEach(p => ctx.mot(p.mot, { x: parseFloat(p.el.style.left) + parseFloat(p.el.style.width) / 2, y: 380 }));
  const protections = attendreTous(ctx, prot, async p => {
    ctx.sons.succes();
    ctx.flashMot(p.mot);
    await deplacer(p.el, ...heros.place(p.nom), 600);
    heros.porter(p.nom, p.el);
    await dire(`m1_${p.nom}`);
  });
  sansAttendre(dire('m1_proteger'));
  await g(protections);
  ctx.sons.etoile();
  confettis(1260, 420, 60);
  await dire('m1_protege_ok');

  // ---------- Écran 2.3 : construire ----------
  ctx.vider();
  ctx.decor('atelier');
  creerHeros(ctx, 1290, 300, 230, { equipe: true });
  const { svg, def } = creerObjet(choisi.id);
  svg.classList.add('objet-svg');
  ctx.zone.appendChild(svg);
  const placeOutil = { marteau: [170, 105], tournevis_cruciforme: [370, 100], tournevis_torx: [560, 100], perceuse: [750, 125] };
  const outils = {};
  for (const [nom, [x, y]] of Object.entries(placeOutil)) outils[nom] = outilImage(ctx, nom, x, y, 180);

  for (let i = 0; i < def.etapes.length; i++) {
    const etape = def.etapes[i];
    const bonOutil = outilPour(etape);

    // D'abord, on pose la pièce en bois (si l'étape en apporte une)
    if (etape.piece) {
      const planche = ctx.image('img/planche.png', { x: 120, y: 640, l: 340, h: 131, classe: 'brille' });
      const pose = attendreTous(ctx, [{ el: planche }], async () => {
        ctx.sons.tap();
        await deplacer(planche, OBJ_X + 130, OBJ_Y + 140, 600);
        planche.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' });
        const piece = svg.querySelector(`.etape[data-i="${i}"]`);
        piece.style.transition = 'opacity 0.4s';
        piece.setAttribute('opacity', '1');
        ctx.sons.succes();
        await dire('m1_pose');
        planche.remove();
      }, { rayon: 200 });
      sansAttendre(dire('m1_poser'));
      await g(pose);
    }
    // Choisir le bon outil (touchable dès le début de la consigne)
    const items = Object.entries(outils).map(([nom, el]) => ({ nom, el, bon: nom === bonOutil }));
    const choixOutil = attendreBonChoix(ctx, items, {
      surErreur: async (item, n) => {
        if (n === 1) { await dire(`m1_non_${item.nom}`); await dire('commun_essaie'); }
        else if (n === 2) await dire(`m1_indice_${quoi(etape)}`);
        else await dire(`m1_nomme_${bonOutil}`);
      },
    });
    sansAttendre(dire(`m1_consigne_${quoi(etape)}`));
    await g(choixOutil);
    ctx.sons.succes();
    ctx.flashMot(OUTILS[bonOutil].mot, { y: 120 });
    const outil = outils[bonOutil];
    outil.classList.remove('brille');
    await dire(`m1_bon_${bonOutil}`);

    // La pièce arrive, puis les points à toucher
    svg.querySelector(`.etape[data-i="${i}"]`).setAttribute('opacity', '1');
    svg.querySelector('.fantome').setAttribute('opacity', i === def.etapes.length - 1 ? '0.4' : '1');
    ctx.sons.tap();
    await deplacer(outil, 1060, 440, 500);
    // Gros plan sur le plan de travail : l'objet et l'outil posé à côté
    await g(ctx.camera(910, 440, 1.6, 900));

    const points = etape.points.map(([px, py]) => creerPoint(ctx, etape, OBJ_X + px, OBJ_Y + py));
    let compte = 0;
    const touches = attendreTous(ctx, points, async pt => {
      await utiliserOutil(ctx, g, bonOutil, outil, pt);
      if (etape.trou && !etape.trouParPoint) svg.querySelector(`.trous[data-i="${i}"]`).innerHTML = etape.trou;
      if (etape.trouParPoint) {
        const trous = etape.trou.match(/<circle[^>]*\/>/g) || [];
        svg.querySelector(`.trous[data-i="${i}"]`).insertAdjacentHTML('beforeend', trous[compte] || '');
      }
      compte++;
      await g(attendre(500));
    }, { rayon: 110, briller: false });
    sansAttendre(dire(`m1_touche_${etape.action}`));
    await g(touches);
    await g(attendre(300));
    await g(ctx.camera(800, 500, 1, 800));

    // L'outil retourne au panneau
    await deplacer(outil, ...placeOutil[bonOutil], 500);
    ctx.sons.succes();
    await dire('m1_etape_ok');
  }
  svg.querySelector('.fantome').setAttribute('opacity', '0');

  // ---------- Écran 2.4 : ranger et débrancher ----------
  ctx.vider();
  ctx.decor('atelier');
  const boite = ctx.image('img/toolbox.png', { x: 1270, y: 420, l: 210 });
  const prise = ctx.image('img/prise.svg', { x: 1060, y: 170, l: 110 });
  const fiche = ctx.image('img/electric_plug.png', { x: 1050, y: 190, l: 130 });
  const calque = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  calque.setAttribute('class', 'calque');
  calque.setAttribute('viewBox', '0 0 1600 1000');
  calque.innerHTML = '<path class="cable" fill="none" stroke="#2b2e36" stroke-width="12" stroke-linecap="round"/>';
  ctx.zone.insertBefore(calque, fiche);
  const range = [
    { nom: 'marteau', el: outilImage(ctx, 'marteau', 130, 450, 170) },
    { nom: 'tournevis_cruciforme', el: outilImage(ctx, 'tournevis_cruciforme', 320, 440, 150) },
    { nom: 'tournevis_torx', el: outilImage(ctx, 'tournevis_torx', 480, 440, 150) },
    { nom: 'perceuse', el: outilImage(ctx, 'perceuse', 660, 500, 220) },
  ];
  const perceuse = range[3].el;
  const majCable = () => {
    const dx = parseFloat(perceuse.style.left) + 220 * 0.15, dy = parseFloat(perceuse.style.top) + 220 * 0.62;
    const fx = parseFloat(fiche.style.left) + 65, fy = parseFloat(fiche.style.top) + 110;
    calque.querySelector('.cable').setAttribute('d', `M${dx} ${dy} C ${dx} ${dy + 160}, ${fx} ${fy + 220}, ${fx} ${fy}`);
  };
  majCable();

  // La perceuse ne se range qu'une fois débranchée : on range d'abord les autres outils
  const rangement = attendreTous(ctx, range.slice(0, 3), async o => {
    ctx.sons.tap();
    await deplacer(o.el, 1300, 440, 600);
    o.el.remove();
    ctx.animerClasse(boite, 'rebond');
    ctx.sons.succes();
    await dire('m1_range');
  });
  sansAttendre(dire('m1_ranger'));
  await g(rangement);
  const debranchement = attendreTous(ctx, [{ el: fiche }], async () => {
    ctx.sons.tap();
    const anim = setInterval(majCable, 16);
    await deplacer(fiche, 1010, 470, 700);
    clearInterval(anim);
    majCable();
    ctx.sons.succes();
    await dire('m1_debranche');
  });
  sansAttendre(dire('m1_debrancher'));
  await g(debranchement);
  const rangementPerceuse = attendreTous(ctx, [range[3]], async o => {
    ctx.sons.tap();
    calque.remove();
    fiche.remove();
    await deplacer(o.el, 1290, 430, 600);
    o.el.remove();
    ctx.animerClasse(boite, 'rebond');
    ctx.sons.succes();
    await dire('m1_range');
  });
  sansAttendre(dire('m1_ranger_perceuse'));
  await g(rangementPerceuse);

  // ---------- Fin : l'objet terminé ----------
  ctx.vider();
  ctx.decor('atelier');
  svg.classList.remove('objet-svg');
  Object.assign(svg.style, { position: 'absolute', left: '380px', top: '160px', width: '840px', height: '560px', overflow: 'visible' });
  ctx.zone.appendChild(svg);
  ctx.flashMot(def.mot, { y: 60 });
  await g(animationFinale(ctx, choisi.id, svg));
  await dire(`m1_fini_${choisi.id}`);
  await g(ctx.recompense({ x: 800, y: 420 }));
  await g(attendre(1500));

  // ---------- Écran 2.5 : mini-jeu sécurité ----------
  await quizSecurite(ctx, g, dire);
  await g(ctx.recompense({ x: 800, y: 500 }));
  await dire('m1_secu_fin');
  await g(attendre(800));
  ctx.aller('atelier');
}

// ---------------------------------------------------------------------------

/** Aperçu de l'objet terminé (pour l'écran de choix). */
function apercu(id) {
  const { svg, def } = creerObjet(id);
  svg.querySelector('.fantome').remove();
  def.etapes.forEach((e, i) => {
    svg.querySelector(`.etape[data-i="${i}"]`).setAttribute('opacity', '1');
    if (e.trou) svg.querySelector(`.trous[data-i="${i}"]`).innerHTML = e.trou;
  });
  return svg;
}

/** L'enfant : la tête du garçon, et la place des protections sur lui. */
function creerHeros(ctx, x, y, l, { equipe = false } = {}) {
  const tete = ctx.image('img/boy.png', { x, y, l });
  const places = {
    lunettes: [x + l * 0.06, y + l * 0.02, l * 0.88],
    casque: [x - l * 0.1, y - l * 0.42, l * 1.2],
    gants: [x + l * 0.22, y + l * 0.82, l * 0.56],
  };
  const porter = (nom, el) => {
    const [px, py, pl] = places[nom];
    Object.assign(el.style, { left: px + 'px', top: py + 'px', width: pl + 'px', height: pl + 'px' });
    el.classList.remove('brille');
  };
  if (equipe) {
    porter('lunettes', ctx.image('img/goggles.png', { x: 0, y: 0, l: 10 }));
    porter('casque', ctx.image('img/casque.svg', { x: 0, y: 0, l: 10 }));
    porter('gants', ctx.image('img/gloves.png', { x: 0, y: 0, l: 10 }));
  }
  return {
    tete,
    place: nom => [places[nom][0], places[nom][1]],
    porter,
  };
}

/** Un point à toucher : un clou, une vis, ou une cible pour la perceuse. */
function creerPoint(ctx, etape, sx, sy) {
  const action = etape.action;
  let el;
  if (action === 'clouer') {
    el = ctx.image('img/clou.svg', { x: sx - 22, y: sy - 105, l: 44, h: 110, classe: 'clou-fixe brille' });
  } else if (action === 'visser') {
    // La tête de la vis, vue de dessus : la croix ou l'étoile se voit bien pendant le gros plan
    el = ctx.image(`img/tete-${etape.vis}.png`, { x: sx - 40, y: sy - 40, l: 80, classe: 'tete-vis brille' });
  } else {
    el = document.createElement('div');
    el.className = 'anneau-cible';
    Object.assign(el.style, { left: sx + 'px', top: sy + 'px' });
    ctx.zone.appendChild(el);
  }
  return { el, sx, sy, action };
}

/** L'outil va au point, fait son geste, et le clou / la vis s'enfonce. */
async function utiliserOutil(ctx, g, nom, outil, pt) {
  const l = parseFloat(outil.style.width), h = parseFloat(outil.style.height);
  // Le « bout qui travaille » de l'outil vient sur le clou, la vis ou le trou
  const bout = OUTILS[nom].bout;
  const cibleY = nom === 'marteau' ? pt.sy - 60 : pt.sy;
  await g(deplacer(outil, pt.sx - bout[0] * l, cibleY - bout[1] * h, 350));
  pt.el.classList.remove('brille');

  if (nom === 'marteau') {
    outil.style.transformOrigin = '80% 80%';
    for (let k = 0; k < 2; k++) {
      ctx.sons.tap();
      await g(outil.animate([{ rotate: '0deg' }, { rotate: '-25deg' }, { rotate: '8deg' }, { rotate: '0deg' }],
        { duration: 320 }).finished);
    }
    pt.el.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0.12)' }], { duration: 200, fill: 'forwards' });
  } else if (nom.startsWith('tournevis')) {
    ctx.sons.tap();
    outil.style.transformOrigin = `${bout[0] * 100}% ${bout[1] * 100}%`;
    outil.animate([{ rotate: '0deg' }, { rotate: '12deg' }, { rotate: '-6deg' }, { rotate: '12deg' }, { rotate: '0deg' }], { duration: 800 });
    // La vis tourne et s'enfonce
    await g(pt.el.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(540deg) scale(0.72)' }],
      { duration: 800, fill: 'forwards' }).finished);
  } else {
    ctx.sons.tap();
    await g(outil.animate(
      [{ translate: '0 0' }, { translate: '4px -3px' }, { translate: '-4px 3px' }, { translate: '3px 2px' }, { translate: '0 0' }],
      { duration: 120, iterations: 6 }).finished);
    pt.el.remove();
  }
  ctx.sons.succes();
}

/** Petite animation de l'objet terminé. */
async function animationFinale(ctx, id, svg) {
  if (id === 'nichoir') {
    // L'oiseau arrive et se pose devant le trou
    const oiseau = ctx.image('img/bird.png', { x: -200, y: 200, l: 160 });
    await deplacer(oiseau, 725, 445, 1400);
    ctx.sons.etoile();
    ctx.animerClasse(oiseau, 'rebond');
  } else if (id === 'bateau') {
    svg.querySelector('.vagues').setAttribute('opacity', '1');
    svg.animate([{ translate: '0 0' }, { translate: '0 -18px' }, { translate: '0 0' }], { duration: 1600, iterations: Infinity });
    ctx.sons.etoile();
    await attendre(1200);
  } else {
    ctx.sons.tap();
    await svg.animate([{ translate: '0 0' }, { translate: '260px 0' }, { translate: '-200px 0' }, { translate: '0 0' }],
      { duration: 2200, easing: 'ease-in-out' }).finished;
  }
}

// ---------- Mini-jeu sécurité ----------

const QUESTIONS = [
  { q: 'm1_secu_q1', indice: 'm1_secu_indice1', bonne: carteLunettes(true), mauvaise: carteLunettes(false) },
  { q: 'm1_secu_q2', indice: 'm1_secu_indice2', bonne: carteRange(true), mauvaise: carteRange(false) },
  { q: 'm1_secu_q3', indice: 'm1_secu_indice3', bonne: cartePerceuse(true), mauvaise: cartePerceuse(false) },
];

async function quizSecurite(ctx, g, dire) {
  jouerMusique('securite');
  ctx.vider();
  ctx.decor('atelier');
  await dire('m1_secu_intro');
  for (const question of QUESTIONS) {
    ctx.zone.querySelectorAll('.carte-quiz').forEach(c => c.remove());
    const gaucheBonne = Math.random() < 0.5;
    const cartes = [
      { html: question.bonne, bon: true },
      { html: question.mauvaise, bon: false },
    ].map(c => {
      const el = document.createElement('div');
      el.className = 'carte-quiz';
      el.innerHTML = c.html;
      el.style.left = ((c.bon === gaucheBonne) ? 170 : 850) + 'px';
      ctx.zone.appendChild(el);
      return { el, bon: c.bon };
    });
    const reponse = attendreBonChoix(ctx, cartes, {
      rayon: 40,
      surErreur: async () => { await dire(question.indice); },
    });
    sansAttendre(dire(question.q));
    const bonne = await g(reponse);
    bonne.el.classList.add('correcte');
    ctx.sons.succes();
    confettis(parseFloat(bonne.el.style.left) + 290, 400, 50);
    await dire('m1_secu_oui');
    await g(attendre(400));
  }
  ctx.zone.querySelectorAll('.carte-quiz').forEach(c => c.remove());
}

function carteLunettes(avec) {
  return `<img src="img/boy.png" style="left:110px;top:110px;width:360px;height:360px">`
    + (avec ? `<img src="img/goggles.png" style="left:130px;top:115px;width:320px;height:320px">` : '')
    + `<img src="img/hammer.png" style="left:380px;top:330px;width:190px;height:190px">`;
}

function carteRange(range) {
  if (range) {
    return `<div class="sol"></div><img src="img/toolbox.png" style="left:130px;top:150px;width:320px;height:320px">`
      + `<img src="img/sparkles.png" style="left:400px;top:60px;width:130px;height:130px">`;
  }
  return `<div class="sol"></div>`
    + `<img src="img/hammer.png" style="left:40px;top:330px;width:200px;height:200px;rotate:80deg">`
    + `<img src="img/tournevis-cruciforme.png" style="left:330px;top:350px;width:180px;height:188px;rotate:-30deg">`
    + `<img src="img/perceuse.png" style="left:160px;top:300px;width:240px;height:152px;rotate:20deg">`;
}

function cartePerceuse(debranchee) {
  const prise = `<img src="img/prise.svg" style="left:400px;top:120px;width:120px;height:120px">`;
  const perceuse = `<img src="img/perceuse.png" style="left:50px;top:290px;width:260px;height:165px">`;
  if (debranchee) {
    return `<div class="sol"></div>${prise}${perceuse}`
      + `<img src="img/electric_plug.png" style="left:330px;top:420px;width:120px;height:120px;rotate:80deg">`
      + `<svg class="calque" viewBox="0 0 580 580" style="width:580px;height:580px"><path d="M89 453 C 110 560 330 560 360 500" fill="none" stroke="#2b2e36" stroke-width="10" stroke-linecap="round"/></svg>`;
  }
  return `<div class="sol"></div>${prise}`
    + `<svg class="calque" viewBox="0 0 580 580" style="width:580px;height:580px"><path d="M89 453 C 80 600 470 520 462 230" fill="none" stroke="#2b2e36" stroke-width="10" stroke-linecap="round"/></svg>`
    + perceuse
    + `<img src="img/electric_plug.png" style="left:400px;top:140px;width:120px;height:120px">`;
}
