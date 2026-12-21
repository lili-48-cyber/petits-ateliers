// L'atelier en vraie 3D (three.js) : l'enfant choisit un objet (nichoir, bateau, voiture) et le construit en 3 étapes :
// poser les pièces, choisir le bon outil, clouer / visser / percer. À la fin, l'objet prend vie.
import {
  THREE, rendu, scene, camera, ajusterCamera, vise, attendre, douce, animer, montrerMot, matiere, boite, embellir, charger, lancerConfettis, ajouterCible, etiquette, brillants, aChaqueImage, boucle, briller, voler, quat, attendreToucher, chargerHeros, melangeurs, creerHeros, preparerModele, eclairageHDRI,
  LEGER, OMBRE, ESSAI_AUTO,
} from './moteur.js';
import { decorPeint } from './fond2d.js';
import { sons, debloquer, jouerMusique } from '../js/sons.js';
import { dire, repeter } from '../js/voix.js';
import { etat, sauver } from '../js/etat.js';

// Le décor est une image peinte (fonds/atelier.jpg). La caméra 3D est calée sur l'établi peint :
// le dessus de l'établi est à y = 1,06 ; le panneau à outils et le tableau vert sont sur le mur (z = -2,5).
// (calage : établi de 3,4 m de large, dessus à y = 1,06 ; bord avant à la ligne 660 de l'image, bord arrière à 598)
const D = decorPeint({ url: 'fonds/atelier.jpg', l: 1792, h: 1008, fov: 21.3, pos: new THREE.Vector3(0.72, 2.195, 6.2), cible: new THREE.Vector3(0.72, 1.385, -2.0), plan: 1.06 });
// Le gros plan de l'établi (fonds/atelier-etabli.jpg), pendant la construction : même établi, vu de plus près et d'en haut
// (calage : bord avant du dessus à la ligne 780 de l'image, bord arrière à 592).
const D2 = decorPeint({ url: 'fonds/atelier-etabli.jpg', l: 1792, h: 1008, fov: 27.4, pos: new THREE.Vector3(0, 2.64, 3.06), cible: new THREE.Vector3(0, 1.36, -2.0), plan: 1.06 });
/** Les plans de caméra deviennent des zooms sur l'image : plus la caméra était près de sa cible, plus on zoome.
 *  Vue d'ensemble : l'image large ; vue rapprochée : l'image du gros plan de l'établi. */
function allerPlan(plan, duree = 1600) {
  if (plan.x !== undefined) { versDecor(D); return D.allerPlan(plan, duree); }
  const largeur = Math.min(D.l, Math.max(720, plan.pos.distanceTo(plan.cible) * 820));
  if (largeur >= D.l * 0.98) { versDecor(D); return D.allerPlan(D.TOUT, duree); }
  versDecor(D2);
  const l2 = largeur * 1.37;                 // le gros plan montre l'établi environ 1,37 fois plus grand
  if (l2 >= D2.l * 0.9) return D2.allerPlan(D2.TOUT, duree);
  // le cadre garde toujours la tête de l'enfant (à droite)
  const r = D2.rectAutour(plan.cible, l2), tete = D2.versImage(POS_HEROS_PRES.clone().add(new THREE.Vector3(0, 0.7, 0)));
  const droite = Math.max(r.x + r.w, tete.x + 160);
  r.w = Math.min(D2.l, droite - r.x); r.h = r.w * 9 / 16;
  r.y = Math.min(r.y, tete.y - 120);
  return D2.allerPlan(r, duree);
}
// en gros plan, les outils encore accrochés au mur ne se voient pas (celui qui travaille, oui)
aChaqueImage.push(() => {
  if (!outils) return;
  const pres = D2.actif();
  Object.values(outils).forEach(o => {
    if (pres && o.pivot.visible && o.pivot.position.z < -2.2) { o.pivot.visible = false; o.cacheGrosPlan = true; }
    else if (o.cacheGrosPlan && (!pres || o.pivot.position.z > -2.2)) { o.pivot.visible = true; o.cacheGrosPlan = false; }
  });
});
// Un « cache » invisible de la forme de l'établi peint (gros plan) : ce qui est derrière l'établi ne se voit pas à travers.
let cacheEtabli = null;
function creerCacheEtabli() {
  const avant = D2.sol(896, 780).z, arriere = -2.15;
  cacheEtabli = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, avant - arriere), new THREE.MeshBasicMaterial({ colorWrite: false }));
  cacheEtabli.position.set(0, 0.525, (avant + arriere) / 2);
  cacheEtabli.renderOrder = -1; cacheEtabli.visible = false;
  scene.add(cacheEtabli);
}
/** Passe d'une image à l'autre ; en gros plan, ce qui est accroché au mur (outils, protections, l'enfant) se cache. */
function versDecor(d) {
  if (d.actif()) return;
  d.activer();
  const loin = d === D;
  if (!cacheEtabli) creerCacheEtabli();
  cacheEtabli.visible = !loin;
  if (heros?.groupe) {
    // en gros plan, l'enfant vient devant le bout droit de l'établi (on voit sa tête et ses épaules) ; en vue large, à sa place
    heros.groupe.position.copy(loin ? POS_HEROS : POS_HEROS_PRES);
    heros.groupe.rotation.y = loin ? -0.5 : -0.25;
  }
  protections?.forEach(p => { if (p.objet.parent === scene) p.objet.visible = loin; });
  if (prise) prise.visible = loin;
}
const PLANS = { large: D.TOUT };
/** Un point du mur (z = -2,5) sous un pixel de l'image. */
const mur = (px, py, z = -2.5) => D.surMur(px, py, z);

// ------------------------------------------------------------------ la pièce

function construirePiece() {
  // Le décor (murs, fenêtre, panneau, établi, lampe) est peint : ici, seulement la lumière, et l'ombre sur l'établi.
  eclairageHDRI();
  D.appliquerVue();
  const soleil = new THREE.DirectionalLight('#fff1d6', 2.8);
  soleil.position.set(-3, 4.5, 1.5);
  soleil.target.position.set(0, 1, -1.6);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(OMBRE, OMBRE);
  Object.assign(soleil.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -1.5, near: 0.5, far: 12 });
  soleil.shadow.bias = -0.0004;
  soleil.shadow.radius = 4;
  scene.add(soleil, soleil.target);
  scene.add(new THREE.HemisphereLight('#fff8ee', '#8a6a48', 0.8));
  const lampe = new THREE.SpotLight('#ffe7c2', 18, 6, Math.PI / 4.2, 0.7, 1.6);   // la lampe peinte éclaire l'établi
  lampe.position.set(-0.1, 3.3, -1.6);
  lampe.target.position.set(0.05, 1.0, -1.5);
  scene.add(lampe, lampe.target);
  const face = new THREE.PointLight('#fff4e6', 3.5, 8, 1.6);
  face.position.set(0.4, 2.2, 0.6);
  scene.add(face);
  // une surface invisible sur l'établi peint : elle reçoit seulement les ombres des objets
  const recoit = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.3), new THREE.ShadowMaterial({ opacity: 0.22 }));
  recoit.rotation.x = -Math.PI / 2;
  recoit.position.set(0, 1.061, -1.65);
  recoit.receiveShadow = true;
  scene.add(recoit);
}

// ------------------------------------------------------------------ les 3 objets à construire (dessinés dans le code)
// Chaque objet : un groupe 3D, ses pièces (position de départ sur l'établi → position finale),
// remettre() (tout démonté), monter() (tout monté, pour l'aperçu), partie() (les 3 étapes) et fin().

const ECHELLE_NICHOIR = 1.5;   // tout en grand, pour bien voir
const CENTRE = new THREE.Vector3(0.05, 1.06, -1.6);
const PENTE = Math.atan2(0.18, 0.25);
let ctp;   // contreplaqué (texture Poly Haven)
const laque = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.08 });

/** Crée le groupe d'un objet, et une fonction pour y ajouter des pièces. */
function nouvelObjet() {
  if (!ctp) ctp = matiere('plywood', { repete: 0.6, vernis: 0.35, relief: 2 });
  const g = new THREE.Group();
  g.position.copy(CENTRE);
  g.scale.setScalar(ECHELLE_NICHOIR);
  scene.add(g);
  const ajouter = (geo, pos, rot = [0, 0, 0], mat = ctp, parent = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos); m.rotation.set(...rot);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const obj = { groupe: g, ajouter, pieces: [] };
  /** Déclare une pièce : sa position finale est celle qu'elle a maintenant ; depart = [position, rotation]. */
  obj.piece = (m, pos, rot) => { obj.pieces.push({ m, fin: { pos: m.position.clone(), quat: m.quaternion.clone() }, depart: { pos: new THREE.Vector3(...pos), quat: quat(...rot) } }); return m; };
  obj.poser = (etat, duree = 0) => Promise.all(obj.pieces.map(p => duree
    ? voler(p.m, p[etat].pos, p[etat].quat, duree, 0.2)
    : (p.m.position.copy(p[etat].pos), p.m.quaternion.copy(p[etat].quat), Promise.resolve())));
  obj.dansScene = (x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));
  /** Corrige la hauteur de départ de chaque pièce pour qu'elle soit posée exactement sur l'établi. */
  obj.caler = () => {
    g.updateMatrixWorld(true);
    for (const p of obj.pieces) {
      const pos0 = p.m.position.clone(), q0 = p.m.quaternion.clone();
      p.m.position.copy(p.depart.pos); p.m.quaternion.copy(p.depart.quat);
      const b = new THREE.Box3().setFromObject(p.m);
      p.depart.pos.y += (TABLE.y + 0.001 - b.min.y) / g.scale.y;
      p.m.position.copy(pos0); p.m.quaternion.copy(q0);
    }
  };
  return obj;
}

/** Une forme « en épaisseur » (profil dessiné, extrudé), avec les UV à l'échelle de la texture. */
function extrusion(forme, profondeur, biseau = 0.006) {
  const geo = new THREE.ExtrudeGeometry(forme, { depth: profondeur, bevelEnabled: true, bevelSize: biseau, bevelThickness: biseau, bevelSegments: 2 });
  const uv = geo.attributes.uv.array; for (let i = 0; i < uv.length; i++) uv[i] *= 1.6;
  geo.translate(0, biseau, 0);           // le biseau ne passe pas sous la base (sinon ça rentre dans la table)
  return geo;
}

// ---------- le nichoir ----------
function formeMaison(avecTrou) {
  const f = new THREE.Shape();
  f.moveTo(-0.25, 0); f.lineTo(0.25, 0); f.lineTo(0.25, 0.44); f.lineTo(0, 0.62); f.lineTo(-0.25, 0.44); f.closePath();
  if (avecTrou) { const t = new THREE.Path(); t.absarc(0, 0.33, 0.065, 0, Math.PI * 2, true); f.holes.push(t); }
  return extrusion(f, 0.04);
}

function construireNichoir() {
  const o = nouvelObjet();
  const { ajouter } = o;
  o.nom = 'nichoir'; o.mot = 'Nichoir';
  ajouter(new THREE.BoxGeometry(0.5, 0.04, 0.45), [0, 0.02, 0]);
  ajouter(new THREE.BoxGeometry(0.04, 0.42, 0.45), [-0.23, 0.25, 0]);
  ajouter(new THREE.BoxGeometry(0.04, 0.42, 0.45), [0.23, 0.25, 0]);
  ajouter(formeMaison(false), [0, 0, -0.25]);
  const geoPleine = formeMaison(false), geoTrou = formeMaison(true);
  const facade = o.piece(ajouter(geoPleine, [0, 0, 0.21]), [0.6, 0.006, 0.36], [-Math.PI / 2, 0, 0.12]);
  const long = Math.hypot(0.25, 0.18) + 0.06;
  const toit = [
    o.piece(ajouter(new THREE.BoxGeometry(long, 0.03, 0.56), [-0.125, 0.545, -0.005], [0, 0, PENTE]), [-0.62, 0, 0], [0, 0, 0]),
    o.piece(ajouter(new THREE.BoxGeometry(long, 0.03, 0.56), [0.125, 0.545, -0.005], [0, 0, -PENTE]), [-0.98, 0, 0], [0, 0, 0]),
  ];
  const perchoir = ajouter(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 16), [0, 0.24, 0.3], [Math.PI / 2, 0, 0]);
  o.remettre = () => { facade.geometry = geoPleine; perchoir.visible = false; };
  o.monter = () => { o.poser('fin'); facade.geometry = geoTrou; perchoir.visible = true; };

  o.partie = async () => {
    // 1. la façade, clouée
    await poserPieces([facade], o);
    const marteau = await choisirOutil('marteau', 'clouer');
    // les clous traversent la façade et entrent dans les côtés du nichoir (x = ±0.23)
    const clous = [[-0.23, 0.12], [0.23, 0.12]].map(([x, y]) => poserFixation(modeleClou, o.dansScene(x, y, 0.256), DEVANT, 0.24, 0.13));
    await travailler(marteau, clous, 'm1_touche_clouer', c => clouer(marteau, c), planVers(o.dansScene(0, 0.12, 0.25), COTE));
    // 2. le toit, vissé (vis cruciformes, tournevis rouge)
    await poserPieces(toit, o);
    const rouge = await choisirOutil('rouge', 'visser', 'cruciforme');
    const vis = [-1, 1].map(c => {
      const normale = new THREE.Vector3(c * Math.sin(PENTE), Math.cos(PENTE), 0);
      return poserFixation(modeleVis, o.dansScene(c * 0.125, 0.545, 0.1).addScaledVector(normale, 0.0225), normale, 0.225, 0.1);
    });
    await travailler(rouge, vis, 'm1_touche_visser', v => visser(rouge, v), planVers(o.dansScene(0, 0.55, 0), DESSUS));
    // 3. le trou pour l'oiseau
    const perceuse = await choisirOutil('perceuse', 'percer');
    const rond = rondPercage(o.dansScene(0, 0.33, 0.262), DEVANT);
    await travailler(perceuse, [rond], 'm1_touche_percer', r => percer(perceuse, r, VERS_FOND, () => { facade.geometry = geoTrou; perchoir.visible = true; }),
      planVers(o.dansScene(0, 0.33, 0.25), COTE));
  };
  o.caler();
  o.fin = async () => {
    await allerPlan(planVers(o.dansScene(0, 0.3, 0), LARGE), 1500);
    montrerMot('Nichoir');
    await oiseauArrive(oiseau, o.dansScene(0, 0.24, 0.32));
    finBravo(o, 'm1_fini_nichoir');
  };
  return o;
}

// ---------- le bateau ----------
function construireBateau() {
  const o = nouvelObjet();
  const { ajouter } = o;
  o.nom = 'bateau'; o.mot = 'Bateau';
  // la coque, peinte en bleu
  const profil = new THREE.Shape();
  profil.moveTo(-0.32, 0.15); profil.lineTo(0.38, 0.15);
  profil.quadraticCurveTo(0.3, 0.02, 0.16, 0.0); profil.lineTo(-0.2, 0.0); profil.quadraticCurveTo(-0.33, 0.03, -0.32, 0.15);
  const geoCoque = extrusion(profil, 0.24, 0.01); geoCoque.translate(0, 0, -0.12);
  ajouter(geoCoque, [0, 0, 0], [0, 0, 0], laque('#2f86e8'));
  ajouter(new THREE.BoxGeometry(0.7, 0.025, 0.262), [0.03, 0.12, 0], [0, 0, 0], laque('#ffffff'));   // bande blanche
  const pont = o.piece(ajouter(new THREE.BoxGeometry(0.66, 0.025, 0.25), [0.02, 0.1625, 0]), [0.8, 0, 0.1], [0, 0.2, 0]);
  // le mât, la voile et le drapeau (une seule pièce)
  const mat = new THREE.Group(); mat.position.set(0, 0.175, 0); o.groupe.add(mat);
  ajouter(new THREE.BoxGeometry(0.24, 0.02, 0.12), [0, 0.01, 0], [0, 0, 0], ctp, mat);              // pied du mât
  ajouter(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 16), [0, 0.29, 0], [0, 0, 0], ctp, mat);
  const voile = new THREE.Shape(); voile.moveTo(0.02, 0.07); voile.lineTo(0.02, 0.52); voile.lineTo(0.3, 0.08); voile.closePath();
  ajouter(new THREE.ShapeGeometry(voile), [0, 0, 0], [0, 0, 0], new THREE.MeshPhysicalMaterial({ color: '#fffaf0', side: THREE.DoubleSide, roughness: 0.6, sheen: 1 }), mat);
  const drapeau = ajouter(new THREE.PlaneGeometry(0.09, 0.055), [0.05, 0.535, 0], [0, 0, 0], new THREE.MeshPhysicalMaterial({ color: '#ff4d5e', side: THREE.DoubleSide, roughness: 0.5 }), mat);
  o.piece(mat, [-0.8, 0, 0.25], [-Math.PI / 2, 0, 0]);    // couché à plat : la voile à plat sur l'établi
  const trou = ajouter(new THREE.CircleGeometry(0.02, 24), [0, 0.1762, 0], [-Math.PI / 2, 0, 0], new THREE.MeshBasicMaterial({ color: '#3a2412' }));
  // l'eau, pour la fin : une bassine qui se remplit sous le bateau
  const eau = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.1, 0.5), new THREE.MeshPhysicalMaterial({ color: '#3aa8f0', transparent: true, opacity: 0.7, roughness: 0.05, clearcoat: 1 }));
  eau.position.set(0.03, 0.05, 0); o.groupe.add(eau);
  o.remettre = () => { trou.visible = false; eau.visible = false; o.groupe.rotation.z = 0; };
  o.monter = () => { o.poser('fin'); trou.visible = true; eau.visible = false; };

  o.partie = async () => {
    // 1. le pont, cloué
    await poserPieces([pont], o);
    const marteau = await choisirOutil('marteau', 'clouer');
    const clous = [-0.22, 0.24].map(x => poserFixation(modeleClou, o.dansScene(x, 0.175, 0.04), DESSUS_AXE, 0.24, 0.13));
    await travailler(marteau, clous, 'm1_touche_clouer', c => clouer(marteau, c), planVers(o.dansScene(0, 0.18, 0), DESSUS));
    // 2. le trou pour le mât
    const perceuse = await choisirOutil('perceuse', 'percer');
    const rond = rondPercage(o.dansScene(0, 0.1775, 0), DESSUS_AXE);
    await travailler(perceuse, [rond], 'm1_touche_percer', r => percer(perceuse, r, VERS_BAS, () => { trou.visible = true; }), planVers(o.dansScene(0, 0.18, 0), DESSUS));
    // 3. le mât et la voile, vissés (vis Torx, tournevis bleu)
    await poserPieces([mat], o);
    const bleu = await choisirOutil('bleu', 'visser', 'torx');
    const vis = [-0.08, 0.08].map(x => poserFixation(modeleVisTorx, o.dansScene(x, 0.195, 0), DESSUS_AXE, 0.15, 0.07));
    await travailler(bleu, vis, 'm1_touche_visser', v => visser(bleu, v), planVers(o.dansScene(0, 0.2, 0), DESSUS));
  };
  o.caler();
  o.fin = async () => {
    await allerPlan(planVers(o.dansScene(0, 0.3, 0), LARGE), 1500);
    montrerMot('Bateau');
    // la bassine se remplit, le bateau flotte et se balance, le drapeau s'agite
    eau.visible = true;
    await animer(900, e => { eau.scale.set(1, e, 1); eau.position.y = 0.05 * e; });
    sons.glouglou();
    finBravo(o, 'm1_fini_bateau');
    await animer(4500, (e, t) => {
      o.groupe.rotation.z = Math.sin(t * 14) * 0.06;
      o.groupe.position.y = CENTRE.y + 0.03 + Math.sin(t * 9) * 0.012;
      drapeau.rotation.y = Math.sin(t * 40) * 0.5;
    }, x => x);
    o.groupe.position.y = CENTRE.y;
  };
  return o;
}

// ---------- la voiture ----------
function construireVoiture() {
  const o = nouvelObjet();
  const { ajouter } = o;
  o.nom = 'voiture'; o.mot = 'Voiture';
  const caisse = new THREE.Group(); o.groupe.add(caisse);        // tout ce qui roule
  const profil = new THREE.Shape();
  const r = 0.05;
  profil.moveTo(-0.3 + r, 0.07); profil.lineTo(0.3 - r, 0.07); profil.quadraticCurveTo(0.3, 0.07, 0.3, 0.07 + r);
  profil.lineTo(0.3, 0.22 - r); profil.quadraticCurveTo(0.3, 0.22, 0.3 - r, 0.22); profil.lineTo(-0.3 + r, 0.22);
  profil.quadraticCurveTo(-0.3, 0.22, -0.3, 0.22 - r); profil.lineTo(-0.3, 0.07 + r); profil.quadraticCurveTo(-0.3, 0.07, -0.3 + r, 0.07);
  const geo = extrusion(profil, 0.26, 0.012); geo.translate(0, 0, -0.13);
  ajouter(geo, [0, 0, 0], [0, 0, 0], laque('#e2474f'), caisse);
  [-1, 1].forEach(c => ajouter(new THREE.SphereGeometry(0.022, 16, 12), [0.305, 0.17, c * 0.08], [0, 0, 0], new THREE.MeshBasicMaterial({ color: '#fff6c8' }), caisse));   // phares
  const cales = [-0.18, 0.18].map(x => ajouter(new THREE.BoxGeometry(0.08, 0.07, 0.2), [x, 0.035, 0]));
  const trous = [-0.18, 0.18].map(x => ajouter(new THREE.CircleGeometry(0.02, 24), [x, 0.12, 0.1425], [0, 0, 0], new THREE.MeshBasicMaterial({ color: '#3a1212' }), caisse));
  // les 4 roues (caoutchouc noir, moyeu en bois)
  const roues = [];
  [[-0.18, 1], [0.18, 1], [-0.18, -1], [0.18, -1]].forEach(([x, c], i) => {
    const roue = new THREE.Group(); roue.position.set(x, 0.12, c * 0.16); caisse.add(roue);
    ajouter(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 40), [0, 0, 0], [Math.PI / 2, 0, 0], new THREE.MeshPhysicalMaterial({ color: '#2b2e36', roughness: 0.7 }), roue);
    ajouter(new THREE.CylinderGeometry(0.04, 0.04, 0.045, 32), [0, 0, 0], [Math.PI / 2, 0, 0], ctp, roue);
    o.piece(roue, [0.5 + (i % 2) * 0.18, 0, 0.12 + Math.floor(i / 2) * 0.18], [Math.PI / 2, 0, 0]);   // les 4 roues à plat, en carré
    roues.push(roue);
  });
  // la cabine, avec ses vitres
  const cabine = new THREE.Group(); cabine.position.set(-0.03, 0.28, 0); caisse.add(cabine);
  ajouter(new THREE.BoxGeometry(0.3, 0.12, 0.22), [0, 0, 0], [0, 0, 0], ctp, cabine);
  [-1, 1].forEach(c => ajouter(new THREE.PlaneGeometry(0.2, 0.07), [0, 0.005, c * 0.1105], [0, c > 0 ? 0 : Math.PI, 0], new THREE.MeshPhysicalMaterial({ color: '#9fd8ff', roughness: 0.05, clearcoat: 1 }), cabine));
  o.piece(cabine, [-0.62, 0, 0.12], [0, 0.4, 0]);
  o.remettre = () => { trous.forEach(t => { t.visible = false; }); cales.forEach(c => { c.visible = true; }); caisse.position.set(0, 0, 0); };
  o.monter = () => { o.poser('fin'); trous.forEach(t => { t.visible = true; }); cales.forEach(c => { c.visible = false; }); caisse.position.y = -0.045; };

  o.partie = async () => {
    // 1. les trous pour les roues
    const perceuse = await choisirOutil('perceuse', 'percer');
    const ronds = [-0.18, 0.18].map(x => rondPercage(o.dansScene(x, 0.12, 0.146), DEVANT));
    await travailler(perceuse, ronds, 'm1_touche_percer', rd => percer(perceuse, rd, VERS_FOND, () => { trous[ronds.indexOf(rd)].visible = true; }),
      planVers(o.dansScene(0, 0.13, 0.14), COTE));
    // 2. les roues, vissées (vis cruciformes, tournevis rouge)
    await poserPieces(roues, o);
    const rouge = await choisirOutil('rouge', 'visser', 'cruciforme');
    const vis = [-0.18, 0.18].map(x => poserFixation(modeleVis, o.dansScene(x, 0.12, 0.183), DEVANT, 0.15, 0.07));
    await travailler(rouge, vis, 'm1_touche_visser', v => visser(rouge, v), planVers(o.dansScene(0, 0.13, 0.17), COTE));
    // 3. la cabine, clouée
    await poserPieces([cabine], o);
    const marteau = await choisirOutil('marteau', 'clouer');
    const clous = [-0.1, 0.04].map(x => poserFixation(modeleClou, o.dansScene(x - 0.03, 0.34, 0), DESSUS_AXE, 0.24, 0.13));
    await travailler(marteau, clous, 'm1_touche_clouer', c => clouer(marteau, c), planVers(o.dansScene(0, 0.34, 0), DESSUS));
  };
  o.caler();
  o.fin = async () => {
    await allerPlan(planVers(o.dansScene(0, 0.2, 0), LARGE), 1500);
    montrerMot('Voiture');
    // on enlève les cales : la voiture se pose sur ses roues… et roule !
    fixations.forEach(f => caisse.attach(f));              // les vis et les clous partent avec la voiture
    cales.forEach(c => { c.visible = false; });
    await animer(300, e => { caisse.position.y = -0.045 * e; });
    sons.vroum();
    sons.klaxon();
    finBravo(o, 'm1_fini_voiture');
    await animer(4200, (e, t) => {
      const x = Math.sin(t * Math.PI * 2) * 0.3;          // elle avance, recule, et revient au milieu
      const xAvant = caisse.position.x;
      caisse.position.x = x;
      roues.forEach(rw => { rw.rotation.z -= (x - xAvant) / 0.075; });
    }, x => x);
  };
  return o;
}

// ------------------------------------------------------------------ les outils (modèles Blender originaux)

/**
 * Prépare un modèle : mis à la bonne taille, avec son « bout qui travaille » placé à l'origine.
 * Renvoie { pivot, tourne, modele } : pivot = position/orientation, tourne = rotation sur l'axe de l'outil.
 */
async function outil(url, longueur, { bout = 'xmax' } = {}) {
  const gltf = await charger(url);
  const modele = gltf.scene;
  modele.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; embellir(o); } });
  const boite3 = new THREE.Box3().setFromObject(modele);
  const taille = boite3.getSize(new THREE.Vector3());
  const echelle = longueur / Math.max(taille.x, taille.y, taille.z);
  modele.scale.setScalar(echelle);
  const b = new THREE.Box3().setFromObject(modele);
  const centre = b.getCenter(new THREE.Vector3());
  // le bout qui travaille : la pointe du tournevis (x le plus grand), ou le centre de l'objet
  const origine = bout === 'xmax' ? new THREE.Vector3(b.max.x, centre.y, centre.z)
    : bout === 'frappe' ? new THREE.Vector3(b.min.x, b.max.y - 0.09 * (b.max.y - b.min.y), centre.z)   // face qui frappe du marteau
    : bout === 'meche' ? new THREE.Vector3(b.max.x, b.max.y - 0.162 * (b.max.y - b.min.y), centre.z)    // pointe de la mèche (en haut)
    : centre;
  modele.position.sub(origine);
  const tourne = new THREE.Group(); tourne.add(modele);
  const pivot = new THREE.Group(); pivot.add(tourne);
  // le bas de l'outil (pour la perceuse : là où part le câble, sous la batterie)
  const bb = new THREE.Box3().setFromObject(pivot), sx = bb.max.x - bb.min.x;
  pivot.userData.bas = new THREE.Vector3(bb.min.x + 0.25 * sx, bb.min.y + 0.01, (bb.min.z + bb.max.z) / 2);
  scene.add(pivot);
  return { pivot, tourne, modele, centre: centre.clone().sub(origine) };
}

// ------------------------------------------------------------------ le déroulé

// ------------------------------------------------------------------ l'oiseau (fin du nichoir)

function creerOiseau() {
  const g = new THREE.Group();
  const laque = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.6 });
  const bleu = laque('#4aa8ff');
  const corps = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 24), bleu);
  corps.scale.set(1, 0.9, 1.25);
  const ventre = new THREE.Mesh(new THREE.SphereGeometry(0.055, 32, 24), laque('#fff4dc'));
  ventre.position.set(0, -0.012, 0.035);
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.05, 32, 24), bleu);
  tete.position.set(0, 0.075, 0.045);
  const bec = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.04, 16), laque('#ffa53a'));
  bec.rotation.x = Math.PI / 2; bec.position.set(0, 0.07, 0.105);
  const oeil = new THREE.MeshBasicMaterial({ color: '#1d1d24' });
  [-1, 1].forEach(c => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), oeil); o.position.set(c * 0.026, 0.088, 0.085); g.add(o); });
  const ailes = [-1, 1].map(c => {
    const pivot = new THREE.Group(); pivot.position.set(c * 0.06, 0.01, 0);
    const aile = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 16), bleu);
    aile.scale.set(1.3, 0.3, 0.9); aile.position.set(c * 0.04, 0, 0);
    pivot.add(aile); g.add(pivot);
    return { pivot, c };
  });
  const queue = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.07), bleu);
  queue.position.set(0, 0.01, -0.1); queue.rotation.x = -0.4;
  g.add(corps, ventre, tete, bec, queue);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.ailes = ailes;
  g.scale.setScalar(1.7);      // bien visible
  g.visible = false;
  scene.add(g);
  return g;
}

async function oiseauArrive(oiseau, pointPerchoir) {
  const perche = pointPerchoir.clone().add(new THREE.Vector3(0, 0.085 * 1.7, 0));
  oiseau.position.set(-2.8, 2.7, -0.4);
  oiseau.visible = true;
  oiseau.lookAt(perche.x, oiseau.position.y, perche.z);
  let battre = true;
  const ailes = () => {                       // les ailes battent pendant le vol
    if (!battre) return;
    const a = Math.sin(performance.now() / 45) * 0.9;
    oiseau.userData.ailes.forEach(({ pivot, c }) => { pivot.rotation.z = c * a; });
    requestAnimationFrame(ailes);
  };
  ailes();
  const q = quat(0, 0, 0);
  await voler(oiseau, perche, q, 2400, 0.6);
  battre = false;
  oiseau.userData.ailes.forEach(({ pivot }) => { pivot.rotation.z = 0; });
  sons.etoile();
  // petit sautillement content
  await animer(700, (e, t) => { oiseau.position.y = perche.y + Math.abs(Math.sin(t * Math.PI * 3)) * 0.03; }, x => x);
}

// ------------------------------------------------------------------ le déroulé

const OUTILS = {
  marteau: { mot: 'Marteau' },
  rouge: { mot: 'Tournevis', nom: 'tournevis_cruciforme' },
  bleu: { mot: 'Tournevis', nom: 'tournevis_torx' },
  perceuse: { mot: 'Perceuse' },
};
// Directions utiles
const DEVANT = new THREE.Vector3(0, 0, 1);          // fixation qui sort vers nous
const DESSUS_AXE = new THREE.Vector3(0, 1, 0);      // fixation qui sort vers le haut
const VERS_FOND = new THREE.Vector3(0.1, -0.08, -1).normalize();   // mèche qui perce vers le fond
const VERS_BAS = new THREE.Vector3(0.06, -1, 0.1).normalize();     // mèche qui perce vers le bas
// Où se place la caméra par rapport à ce qu'elle regarde
const COTE = new THREE.Vector3(0.93, 0.3, 0.85);     // de trois quarts : on voit les clous dépasser, l'outil de profil
const DESSUS = new THREE.Vector3(0.5, 0.75, 1.35);   // d'en haut
const LARGE = new THREE.Vector3(0.1, 1.15, 2.2);     // l'établi en entier
const planVers = (cible, decalage) => ({ pos: cible.clone().add(decalage), cible: cible.clone() });
const PLAN_POSE = { pos: new THREE.Vector3(0.05, 2.45, 0.95), cible: new THREE.Vector3(0.05, 1.15, -1.5) };   // tout l'établi : l'objet et les pièces des deux côtés
const PLAN_CHOIX = { pos: new THREE.Vector3(0.05, 2.2, 0.75), cible: new THREE.Vector3(0.05, 1.3, -1.6) };

let outils, oiseau, modeleClou, modeleVis, modeleVisTorx;
const fixations = [];     // clous, vis, ronds posés pendant la partie (enlevés quand on recommence)
let objetEnCours = null;  // l'objet qu'on construit (il se pousse sur le côté pendant le choix de l'outil)
/** Pendant le choix de l'outil, l'objet glisse au bout de l'établi pour ne pas cacher le panneau peint. */
async function degager(oui) {
  const o = objetEnCours;
  if (!o) return;
  if (oui) { o.userData0 = o.groupe.position.clone(); fixations.forEach(f => o.groupe.attach(f)); }
  const x0 = o.groupe.position.x, x1 = oui ? 1.2 : o.userData0.x;
  await animer(600, e => { o.groupe.position.x = x0 + (x1 - x0) * e; });
  if (!oui) fixations.forEach(f => scene.attach(f));
}

/** Où chaque outil est accroché sur le panneau. */
/** Au mur, les outils et les protections sont plus petits : on les voit « au fond », derrière l'établi. */
const TAILLE_MUR = 0.72;
function accrocher(o, cle, duree = 0) {
  const places = {
    marteau: [new THREE.Vector3(-0.68, 1.92, -2.4), quat(0, 0, 0)],
    rouge: [new THREE.Vector3(-0.1, 1.48, -2.4), quat(0, 0, -Math.PI / 2)],   // (la position est celle de la pointe, en bas)
    bleu: [new THREE.Vector3(0.54, 1.48, -2.4), quat(0, 0, -Math.PI / 2)],
    perceuse: [new THREE.Vector3(1.36, 2.02, -2.35), quat(0, 0, 0)],
  };
  const [p0, q] = places[cle];
  const p = p0.clone();
  {  // on recule l'outil juste devant le panneau (calcul fait sur une copie de sa position)
    const pos0 = o.pivot.position.clone(), q0 = o.pivot.quaternion.clone(), s0 = o.pivot.scale.x;
    o.pivot.position.copy(p0); o.pivot.quaternion.copy(q); o.pivot.scale.setScalar(TAILLE_MUR);
    const b = new THREE.Box3().setFromObject(o.pivot);
    p.z += -2.476 - b.min.z;
    o.pivot.position.copy(pos0); o.pivot.quaternion.copy(q0); o.pivot.scale.setScalar(s0);
  }
  if (!duree) { o.pivot.position.copy(p); o.pivot.quaternion.copy(q); o.pivot.scale.setScalar(TAILLE_MUR); return Promise.resolve(); }
  retailler(o, TAILLE_MUR, duree);
  return voler(o.pivot, p, q, duree, 0.4);
}

/** Change la taille d'un outil en douceur (plus petit quand il travaille, pour ne pas cacher l'objet). */
function retailler(o, taille, duree) {
  const s0 = o.pivot.scale.x;
  return animer(duree, e => o.pivot.scale.setScalar(s0 + (taille - s0) * e));
}

/** Pose une fixation (clou ou vis) qui dépasse du bois. axe = direction de la tête (vers l'extérieur). */
function poserFixation(modele, pos, axe, longueur, dehors) {
  const m = modele.clone(true);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; embellir(o); } });
  const b = new THREE.Box3().setFromObject(m);
  m.scale.setScalar(longueur / b.getSize(new THREE.Vector3()).y);
  const b2 = new THREE.Box3().setFromObject(m);
  m.position.y -= b2.max.y;                         // le dessus de la tête à l'origine
  const pivot = new THREE.Group(); pivot.add(m);
  pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axe);
  pivot.position.copy(pos).addScaledVector(axe, dehors);
  // ce qui doit rester dehors une fois enfoncé : la tête (le clou ou la vis reste bien visible sur le bois)
  const reste = longueur * (modele === modeleClou ? 0.05 : 0.13);
  pivot.userData = { axe: axe.clone(), dehors, enfonce: dehors - reste };
  if (modele === modeleClou) m.traverse(o => { if (o.isMesh) { o.material.roughness = 0.35; o.material.color.set('#dfe4ec'); } });
  scene.add(pivot);
  fixations.push(pivot);
  return pivot;
}

/** Le rond jaune qui montre où percer. */
function rondPercage(pos, normale) {
  const rond = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.085, 48),
    new THREE.MeshStandardMaterial({ color: '#ffe14d', emissive: '#ffd21f', emissiveIntensity: 0.6, side: THREE.DoubleSide }));
  rond.position.copy(pos);
  rond.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normale);
  rond.userData.axe = normale.clone();
  scene.add(rond);
  fixations.push(rond);
  return rond;
}

async function demarrer() {
  construirePiece();
  scene.traverse(o => { if (o.isMesh) o.userData.decor = true; });   // le décor (murs, sol, établi…) : pas contrôlé par #verif
  oiseau = creerOiseau();
  const [marteau, rouge, bleu, perceuse, gClou, gVis, gTorx, gHeros, gLunettes, gCasque, gGant] = await Promise.all([
    outil('essai3d/modeles/marteau.glb', 0.72, { bout: 'frappe' }),
    outil('essai3d/modeles/tournevis-cruciforme.glb', 0.75),
    outil('essai3d/modeles/tournevis-torx.glb', 0.75),
    outil('essai3d/modeles/perceuse.glb', 0.72, { bout: 'meche' }),
    charger('essai3d/modeles/clou.glb'),
    charger('essai3d/modeles/vis-cruciforme.glb'),
    charger('essai3d/modeles/vis-torx.glb'),
    chargerHeros(),
    charger('essai3d/modeles/lunettes-securite.glb'),
    charger('essai3d/modeles/casque-chantier.glb'),
    charger('essai3d/modeles/gant-travail.glb'),
  ]);
  outils = { marteau, rouge, bleu, perceuse };
  modeleClou = gClou.scene; modeleVis = gVis.scene; modeleVisTorx = gTorx.scene;
  modeleLunettes = gLunettes; modeleCasque = gCasque; modeleGant = gGant;
  Object.entries(outils).forEach(([cle, o]) => accrocher(o, cle));
  const auPanneau = o => () => nomsOutils && o.pivot.position.z < -2.2 && o.pivot.visible;
  etiquette('Marteau', outils.marteau.pivot, [0, -0.55, 0.05], { couleur: '#8a4b2a', visible: auPanneau(outils.marteau) });
  etiquette('Tournevis', outils.rouge.pivot, [0, -0.07, 0.05], { couleur: '#e2474f', visible: auPanneau(outils.rouge) });
  etiquette('Tournevis', outils.bleu.pivot, [0, -0.07, 0.05], { couleur: '#2f7de1', visible: auPanneau(outils.bleu) });
  etiquette('Perceuse', outils.perceuse.pivot, [-0.3, -0.42, 0.05], { couleur: '#e8890b', visible: auPanneau(outils.perceuse) });
  installerHeros();
  installerRangement();
  if (location.hash === '#verif') { boucle(); document.getElementById('chargement').remove(); document.getElementById('demarrer').remove(); await verifierTout(); return; }

  document.getElementById('chargement').remove();
  boucle();

  // Écran de démarrage : le premier toucher débloque le son
  if (!ESSAI_AUTO) await new Promise(r => document.getElementById('demarrer').addEventListener('pointerdown', r, { once: true }));
  document.getElementById('demarrer').remove();
  debloquer();
  jouerMusique('atelier');
  await allerPlan(PLANS.large, 2200);

  for (;;) {
    const objet = await choisirObjet();
    const raccourci = location.hash.startsWith('#auto') ? '' : location.hash;   // pour les essais : #fin, #ranger, #secu
    if (!raccourci) await mettreProtections();
    objetEnCours = objet;
    if (raccourci) objet.monter(); else await objet.partie();
    objetEnCours = null;
    fixations.forEach(f => objet.groupe.attach(f));      // les clous et les vis bougent avec l'objet
    const nomFini = etiquette(objet.mot, objet.groupe, [0, -0.08, 0.35], { couleur: { nichoir: '#a0662e', bateau: '#2f86e8', voiture: '#e2474f' }[objet.nom] });
    if (raccourci !== '#ranger' && raccourci !== '#secu') { await objet.fin(); await attendre(1500); }
    nomFini.enlever();
    if (raccourci !== '#secu' && raccourci !== '#fin') await ranger(objet);
    if (raccourci !== '#fin') { objet.groupe.visible = false; await jeuSecurite(); }   // (l'objet fini se cache pendant le jeu de sécurité)
    await attendre(1500);
    fixations.splice(0).forEach(f => f.removeFromParent());
    oiseau.visible = false;
    scene.remove(objet.groupe);
    if (ESSAI_AUTO) { window.__fini = objet.nom; console.log('partie finie :', objet.nom); return; }
  }
}

/** Écran 2.1 : les 3 objets terminés sont posés sur l'établi ; L'enfant en choisit un. */
async function choisirObjet() {
  const objets = [construireNichoir(), construireBateau(), construireVoiture()];
  objets.forEach((o, i) => { o.monter(); o.groupe.scale.setScalar(0.8); o.groupe.position.set(-1.05 + i * 1.12, 1.06, -1.6); });
  const noms = objets.map(o => etiquette(o.mot, o.groupe, [0, -0.08, 0.35], { couleur: { nichoir: '#a0662e', bateau: '#2f86e8', voiture: '#e2474f' }[o.nom] }));
  await allerPlan(PLAN_CHOIX, 1500);
  dire('m1_choix');
  const { o } = await attendreToucher(objets.map(o => ({ objet: o.groupe, o, decalage: new THREE.Vector3(0, 0.25, 0) })).sort((a, b) => (b.o.nom === ESSAI_AUTO) - (a.o.nom === ESSAI_AUTO)),
    { aide: () => objets.forEach(x => animer(500, (e, t) => { x.groupe.position.y = 1.06 + Math.sin(t * Math.PI) * 0.08; }, y => y)) });
  sons.succes();
  montrerMot(o.mot);
  dire(`m1_choix_${o.nom}`);
  // les autres objets disparaissent, celui qui est choisi vient au milieu et grandit
  const autres = objets.filter(x => x !== o);
  const p0 = o.groupe.position.clone();
  await animer(1000, e => {
    autres.forEach(x => x.groupe.scale.setScalar(0.8 * (1 - e)));
    o.groupe.position.lerpVectors(p0, CENTRE, e);
    o.groupe.scale.setScalar(0.8 + (ECHELLE_NICHOIR - 0.8) * e);
  });
  autres.forEach(x => scene.remove(x.groupe));
  noms.forEach(n => n.enlever());
  await attendre(600);
  // il se démonte : chaque pièce va se poser à plat sur l'établi
  o.remettre();
  await o.poser('depart', 900);
  return o;
}

/** Étape « poser la pièce » : la planche brille, l'enfant la touche, elle vole à sa place. */
async function poserPieces(meshes, o) {
  await allerPlan(PLAN_POSE, 1400);
  meshes.forEach(m => briller(m, true));
  dire('m1_poser');
  await attendreToucher(meshes.map(m => ({ objet: m })), { aide: () => {} });
  meshes.forEach(m => briller(m, false));
  sons.tap();
  const pieces = meshes.map(m => o.pieces.find(p => p.m === m));
  await Promise.all(pieces.map((p, i) => attendre(i * 180).then(() => voler(p.m, p.fin.pos, p.fin.quat, 1100, 0.35))));
  sons.succes();
  await dire('m1_pose');
}

/** Étape « choisir le bon outil » : l'aide monte en 3 temps si l'enfant se trompe. */
let nomsOutils = false;   // les noms des outils ne s'affichent que pendant le choix de l'outil
async function choisirOutil(bonCle, action, typeVis) {
  await Promise.all([allerPlan(PLANS.large, 1300), degager(true)]);
  nomsOutils = true;
  const bon = outils[bonCle];
  const nomBon = OUTILS[bonCle].nom || bonCle;
  const quoi = action === 'visser' ? `visser_${typeVis}` : action;
  dire(`m1_consigne_${quoi}`);
  let erreurs = 0;
  for (;;) {
    const choix = await attendreToucher(Object.entries(outils).map(([cle, o]) => ({
      objet: o.pivot, cle, decalage: cle === 'rouge' || cle === 'bleu' ? new THREE.Vector3(-0.37, 0, 0) : o.centre.clone(),
    })).sort((a, b) => (ESSAI_AUTO ? (b.cle === bonCle) - (a.cle === bonCle) : 0)), { aide: () => briller(bon.modele, true) });   // (essai auto : le bon outil d'abord)
    if (choix.cle === bonCle) break;
    erreurs++;
    sons.indice();
    const o = outils[choix.cle];
    animer(600, (e, t) => { o.tourne.rotation.y = Math.sin(t * Math.PI * 4) * 0.3 * (1 - t); }, x => x);
    const nomChoix = OUTILS[choix.cle].nom || choix.cle;
    if (erreurs === 1) await dire(`m1_non_${nomChoix}`);
    else if (erreurs === 2) { briller(bon.modele, true); await dire(`m1_indice_${quoi}`); }
    else { briller(bon.modele, true); await dire(`m1_nomme_${nomBon}`); }
  }
  briller(bon.modele, false);
  sons.succes();
  montrerMot(OUTILS[bonCle].mot);
  dire(`m1_bon_${nomBon}`);
  nomsOutils = false;
  await degager(false);
  return bon;
}

/**
 * L'outil vient près des points, la caméra s'approche, l'enfant touche chaque point (clou, vis, rond) :
 * l'outil fait son geste. Puis l'outil retourne sur le panneau.
 */
async function travailler(o, points, consigne, agir, plan) {
  const cle = Object.keys(outils).find(k => outils[k] === o);
  const p = points[0];
  const axe = p.userData.axe;
  const pose = cle === 'marteau' ? orientationMarteau(axe) : cle === 'perceuse' ? orientationPerceuse(axe.clone().negate()) : orientationTournevis(axe);
  await Promise.all([
    voler(o.pivot, p.position.clone().addScaledVector(axe, 0.18).add(new THREE.Vector3(0.06, 0.05, 0)), pose, 1300, 0.4),
    retailler(o, cle === 'marteau' || cle === 'perceuse' ? 0.7 : 0.85, 1300),
    allerPlan(plan, 1600),
  ]);
  points.forEach(x => briller(x, true));
  dire(consigne);
  const restants = new Set(points);
  while (restants.size) {
    const { objet: x } = await attendreToucher([...restants].map(objet => ({ objet })), { aide: () => {} });
    restants.delete(x);
    briller(x, false);
    await agir(x);
  }
  await Promise.all([accrocher(o, cle, 1300), attendre(300).then(() => dire('m1_etape_ok'))]);
}

/** Fin : fanfare, BRAVO, confettis, et la phrase de fin. */
function finBravo(o, phrase) {
  sons.fanfare();
  montrerMot('Bravo !');
  lancerConfettis(o.dansScene(0, 0.6, 0.3));
  return dire(phrase);
}

let modeleLunettes, modeleCasque, modeleGant;
let heros, protections, marche;
const POS_HEROS = new THREE.Vector3(2.12, 0.3, -0.7);     // à droite de l'établi, sur un petit marchepied (la place libre de l'image)
const POS_HEROS_PRES = new THREE.Vector3(1.3, 0.78, -2.0);   // pendant le gros plan : derrière le bout droit de l'établi, il regarde par-dessus

function installerHeros() {
  marche = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.4), new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.7 }));
  marche.position.set(POS_HEROS.x, 0.15, POS_HEROS.z); marche.castShadow = marche.receiveShadow = true; scene.add(marche);
  heros = creerHeros(0.85);
  heros.groupe.position.copy(POS_HEROS);
  heros.groupe.rotation.y = -0.5;          // il regarde un peu vers l'établi et vers nous
  scene.add(heros.groupe);
  const lt = heros.tete.taille.x;          // largeur de la tête : les protections sont faites à sa taille
  const gants = new THREE.Group();
  const gantD = preparerModele(modeleGant, 0.2), gantG = preparerModele(modeleGant, 0.2);
  gantG.scale.x = -1;                     // la main gauche : le même gant, retourné
  gantD.position.x = 0.09; gantG.position.x = -0.09;
  gants.add(gantD, gantG);
  protections = [
    // sur le tableau vert peint (ses crochets sont à x = 1420 et 1510 sur l'image)
    { nom: 'lunettes', mot: 'Lunettes', objet: preparerModele(modeleLunettes, lt * 1.02), depart: mur(1262, 365, -2.36).toArray() },
    { nom: 'casque', mot: 'Casque', objet: preparerModele(modeleCasque, lt * 1.3), depart: mur(1420, 330, -2.32).toArray() },
    { nom: 'gants', mot: 'Gants', objet: gants, depart: mur(1340, 445, -2.4).toArray(), gants: [gantG, gantD] },
  ];
  protections.forEach(p => { scene.add(p.objet); etiquette(p.mot, p.objet, [0, -0.17, 0.05], { couleur: '#2e9a4a', visible: () => nomsProtections && !p.pris && p.objet.parent === scene && p.objet.children.length > 0 }); });
}

/** Où va chaque protection sur l'enfant (dans le repère de l'enfant). */
function placeSurHeros(t, nom) {
  const { centre: c, taille: s } = t.tete;
  if (nom === 'lunettes') return new THREE.Vector3(c.x, c.y + s.y * 0.06, c.z + s.z * 0.5 + 0.012);
  if (nom === 'casque') return new THREE.Vector3(c.x, c.y + s.y * 0.38, c.z);
  return null;
}

/** Les gants vont au bout des bras (la main est au bout de l'os du bras). */
function mettreGants(t, gants) {
  // chaque gant se met sur une main (la main est un point au bout du bras, déjà à l'échelle du personnage)
  [[gants[0], t.mainG], [gants[1], t.mainD]].forEach(([gant, main]) => {
    const miroir = Math.sign(gant.scale.x);
    main.add(gant);
    gant.position.set(0, -0.03, 0);
    gant.rotation.set(0, 0, Math.PI);                // les doigts vers le bas
    gant.scale.set(miroir, 1, 1);
  });
}

let nomsProtections = false;
/** Isole quelques objets sur un fond uni (rien d'autre à l'écran : plus facile pour un enfant de 3 ans).
 *  Rend une fonction qui remet tout comme avant. */
function isoler(gardes, couleur = 'fonds/calme.jpg') {
  const caches = scene.children.filter(o => o.visible && !o.isLight && !gardes.includes(o));
  caches.forEach(o => { o.visible = false; });
  D.uni(couleur);
  return () => { caches.forEach(o => { o.visible = true; }); D.uni(null); };
}

// les protections, bien en vue sur le fond uni : en rangée à gauche de l'enfant, un peu au-dessus du sol
const RANGEE_PROTECTIONS = { lunettes: [1.05, 1.0, -0.7], casque: [1.45, 1.05, -0.7], gants: [1.25, 0.62, -0.7] };

/** Écran 2.2 : l'enfant met ses lunettes, son casque et ses gants (sur un fond uni, comme le quiz de la fin). */
async function mettreProtections() {
  protections.forEach(p => {
    if (p.gants) { p.gants.forEach((g, i) => { p.objet.add(g); g.position.set(i ? 0.09 : -0.09, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(i ? 1 : -1, 1, 1); }); }
    scene.attach(p.objet); p.objet.visible = true; p.objet.position.set(...RANGEE_PROTECTIONS[p.nom]); p.objet.quaternion.identity(); p.objet.scale.setScalar(1.15);
  });
  protections.forEach(p => { p.pris = false; });
  versDecor(D);
  const remettre = isoler([heros.groupe, marche, ...protections.map(p => p.objet)]);
  nomsProtections = true;
  await allerPlan(D.rectAutour(new THREE.Vector3(1.6, 0.9, -0.7), 1300), 1000);
  // elles se dandinent un peu pour attirer l'œil
  const t0 = performance.now();
  const dandine = () => protections.forEach((p, k) => { if (!p.pris) p.objet.rotation.z = Math.sin((performance.now() - t0) / 300 + k) * 0.15; });
  aChaqueImage.push(dandine);
  protections.forEach(p => briller(p.objet, true));
  dire('m1_proteger');
  const restants = new Set(protections);
  let voix = Promise.resolve();
  while (restants.size) {
    const p = await attendreToucher([...restants]);
    restants.delete(p);
    p.pris = true;                                    // son nom s'efface dès qu'on l'a touchée
    p.objet.rotation.z = 0;
    briller(p.objet, false);
    sons.succes();
    montrerMot(p.mot);
    if (p.gants) {
      // les gants volent vers les mains, puis chacun se met au bout d'un bras
      const mains = heros.groupe.localToWorld(new THREE.Vector3(0, 0.35, 0.1));
      await Promise.all([voler(p.objet, mains, heros.groupe.quaternion.clone(), 600, 0.25), animer(600, e => p.objet.scale.setScalar(1.15 - 0.15 * e))]);
      mettreGants(heros, p.gants);
    } else {
      const cible = heros.groupe.localToWorld(placeSurHeros(heros, p.nom));
      await Promise.all([voler(p.objet, cible, heros.groupe.quaternion.clone(), 600, 0.25), animer(600, e => p.objet.scale.setScalar(1.15 - 0.15 * e))]);
      heros.os.attach(p.objet);                        // accroché à la tête : il suit les mouvements de l'enfant
    }
    heros.jouer('emote-yes', { fois: true });
    voix = dire(`m1_${p.nom}`);                        // on peut toucher la suivante sans attendre la fin de la phrase
  }
  aChaqueImage.splice(aChaqueImage.indexOf(dandine), 1);
  await voix;
  nomsProtections = false;
  sons.etoile();
  lancerConfettis(heros.groupe.localToWorld(new THREE.Vector3(0, 1.1, 0)));
  heros.jouer('jump', { fois: true });
  await dire('m1_protege_ok');
  remettre();
}

// ------------------------------------------------------------------ le rangement : la caisse à outils, la prise et le câble

let caisse, prise, fiche, cable;
const POS_CAISSE = new THREE.Vector3(0.9, 1.06, -1.7);
const PRISE_MUR = mur(1560, 560);                         // sur le mur peint, à droite

function installerRangement() {
  caisse = new THREE.Group(); caisse.position.copy(POS_CAISSE); scene.add(caisse);
  const rouge = new THREE.MeshPhysicalMaterial({ color: '#e2474f', roughness: 0.3, clearcoat: 1 });
  const corps = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.32), rouge); corps.position.y = 0.12;
  const couvercle = new THREE.Group(); couvercle.position.set(0, 0.24, -0.16); caisse.add(couvercle);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.04, 0.34), rouge); plaque.position.set(0, 0.02, 0.16); couvercle.add(plaque);
  const poignee = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.016, 10, 24, Math.PI), new THREE.MeshPhysicalMaterial({ color: '#2b2e36', roughness: 0.4 }));
  poignee.position.set(0, 0.04, 0.16); couvercle.add(poignee);
  [-1, 1].forEach(c => { const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: '#d9dde6', metalness: 0.8, roughness: 0.3 })); f.position.set(c * 0.18, 0.2, 0.165); caisse.add(f); });
  caisse.add(corps);
  caisse.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  caisse.userData.couvercle = couvercle;
  // la prise au mur
  prise = new THREE.Group(); prise.position.copy(PRISE_MUR); scene.add(prise);
  const plaqueP = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.03), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 0.6 }));
  prise.add(plaqueP);
  [-1, 1].forEach(c => { const tr = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: '#2b2e36' })); tr.position.set(c * 0.02, 0, 0.016); prise.add(tr); });
  // la fiche (branchée dans la prise au début)
  fiche = new THREE.Group(); scene.add(fiche);
  const corpsF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.06), new THREE.MeshPhysicalMaterial({ color: '#2b2e36', roughness: 0.4, clearcoat: 0.5 }));
  corpsF.position.z = 0.03; fiche.add(corpsF);
  [-1, 1].forEach(c => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 8), new THREE.MeshStandardMaterial({ color: '#cfd4dc', metalness: 0.9, roughness: 0.2 })); b.rotation.x = Math.PI / 2; b.position.set(c * 0.02, 0, -0.012); fiche.add(b); });
  fiche.traverse(o => { if (o.isMesh) o.castShadow = true; });
  cable = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: '#2b2e36', roughness: 0.5, clearcoat: 0.4 }));
  cable.castShadow = true; scene.add(cable);
  caisse.visible = fiche.visible = cable.visible = false;
  etiquette('Caisse à outils', caisse, [0, 0.42, 0.2], { couleur: '#c43b45', visible: () => caisse.visible && caisse.userData.couvercle.rotation.x < -1 });
  etiquette('Prise', prise, [0, 0.13, 0.05], { couleur: '#6b707d', visible: () => fiche.visible });
}

/** Redessine le câble de la perceuse jusqu'à la fiche. */
function majCable() {
  const p = outils.perceuse.pivot;
  const depart = p.localToWorld(p.userData.bas.clone());
  const arrivee = fiche.localToWorld(new THREE.Vector3(0, 0, 0.06));
  const milieu = depart.clone().lerp(arrivee, 0.5); milieu.y = Math.min(depart.y, arrivee.y) - 0.05; milieu.y = Math.max(milieu.y, 1.075);
  const courbe = new THREE.CatmullRomCurve3([depart, depart.clone().add(new THREE.Vector3(0.02, -0.04, 0.05)), milieu, arrivee.clone().add(new THREE.Vector3(0, -0.05, 0.12)), arrivee]);
  cable.geometry.dispose();
  cable.geometry = new THREE.TubeGeometry(courbe, 48, 0.008, 8, false);
}

/** Pose un outil à plat (ou debout) sur l'établi, en bougeant sa hauteur pour qu'il touche le bois. */
function poserSurEtabli(o, x, z, q) {
  const p0 = o.pivot.position.clone(), q0 = o.pivot.quaternion.clone();
  o.pivot.quaternion.copy(q); o.pivot.scale.setScalar(0.85); o.pivot.position.set(x, 1.5, z);
  const b = new THREE.Box3().setFromObject(o.pivot);
  const place = { pos: new THREE.Vector3(x, 1.5 + 1.06 - b.min.y, z), quat: q.clone() };
  o.pivot.position.copy(p0); o.pivot.quaternion.copy(q0);   // l'outil reste au panneau ; il volera jusqu'à cette place
  return place;
}

/** Écran 2.4 : on range les outils dans la caisse, on débranche la perceuse avant de la ranger. */
async function ranger(objet) {
  // l'objet terminé est poussé au fond à gauche, pour faire de la place
  const g0 = objet.groupe.position.clone(), s0 = objet.groupe.scale.x;
  animer(900, e => { objet.groupe.position.lerpVectors(g0, new THREE.Vector3(-1.2, 1.06, -2.0), e); objet.groupe.scale.setScalar(s0 + (0.75 - s0) * e); });
  // les outils sont restés sur l'établi, un peu en désordre ; la perceuse est encore branchée
  const places = {
    marteau: poserSurEtabli(outils.marteau, -1.05, -1.35, quat(Math.PI / 2, 0, 0.3)),
    rouge: poserSurEtabli(outils.rouge, -0.1, -1.12, quat(Math.PI / 2, 0.15, 0)),
    bleu: poserSurEtabli(outils.bleu, 0.25, -1.3, quat(Math.PI / 2, -0.2, 0)),
    perceuse: poserSurEtabli(outils.perceuse, 0.8, -1.85, quat(0, 0.5, 0)),
  };
  caisse.visible = fiche.visible = cable.visible = true;
  caisse.userData.couvercle.rotation.x = -1.9;     // couvercle ouvert
  fiche.position.copy(PRISE_MUR).add(new THREE.Vector3(0, 0, 0.015)); fiche.quaternion.identity();
  await allerPlan({ pos: new THREE.Vector3(0.25, 2.35, 0.75), cible: new THREE.Vector3(0.25, 1.15, -1.6) }, 1400);
  // les outils redescendent du panneau et se posent sur l'établi
  await Promise.all(Object.entries(places).map(([cle, p], i) => attendre(i * 150).then(() => voler(outils[cle].pivot, p.pos, p.quat, 900, 0.2))));
  majCable();
  const rangerOutil = async cle => {
    const o = outils[cle];
    const dedans = POS_CAISSE.clone().add(new THREE.Vector3(0, 0.15, 0));
    await Promise.all([voler(o.pivot, dedans, o.pivot.quaternion, 800, 0.35), retailler(o, 0.35, 800)]);
    o.pivot.visible = false;
    sons.succes();
    animer(400, (e, t) => { caisse.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.08); }, x => x);
    await dire('m1_range');
  };
  // 1. le marteau et les tournevis
  const trois = ['marteau', 'rouge', 'bleu'].map(cle => ({ objet: outils[cle].pivot, cle, decalage: outils[cle].centre.clone() }));
  trois.forEach(x => briller(outils[x.cle].modele, true));
  dire('m1_ranger');
  const restants = new Set(trois);
  while (restants.size) {
    const x = await attendreToucher([...restants]);
    restants.delete(x);
    briller(outils[x.cle].modele, false);
    await rangerOutil(x.cle);
  }
  // 2. on débranche la perceuse
  briller(fiche, true);
  dire('m1_debrancher');
  await attendreToucher([{ objet: fiche }]);
  briller(fiche, false);
  sons.tap();
  const f0 = fiche.position.clone();
  const fin = new THREE.Vector3(0.78, 1.1, -2.05);
  await animer(900, e => { fiche.position.lerpVectors(f0, fin, e); fiche.position.y += Math.sin(e * Math.PI) * 0.12; fiche.rotation.x = -e * 1.3; majCable(); });
  sons.succes();
  await dire('m1_debranche');
  // 3. la perceuse débranchée peut aller dans la caisse
  briller(outils.perceuse.modele, true);
  dire('m1_ranger_perceuse');
  await attendreToucher([{ objet: outils.perceuse.pivot, decalage: outils.perceuse.centre.clone() }]);
  briller(outils.perceuse.modele, false);
  fiche.visible = cable.visible = false;
  await rangerOutil('perceuse');
  // le couvercle se ferme
  await animer(600, e => { caisse.userData.couvercle.rotation.x = -1.9 * (1 - e); });
  sons.choc();
  montrerMot('Rangé !');
  await attendre(900);
  // (pour la prochaine partie, les outils retournent sur le panneau pendant qu'on ne les voit pas)
  Object.entries(outils).forEach(([cle, o]) => { o.pivot.visible = true; accrocher(o, cle); });
}

// ------------------------------------------------------------------ le jeu de sécurité : deux petites scènes, laquelle est la bonne ?

/** Un petit plateau rond posé sur l'établi, avec une petite scène dessus. */
function plateau(x) {
  const g = new THREE.Group(); g.position.set(x, 1.06, -1.4); scene.add(g);
  const disque = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.04, 48), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 1 }));
  disque.position.y = 0.02; disque.receiveShadow = true; g.add(disque);
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 10, 64), new THREE.MeshBasicMaterial({ color: '#4cd27a' }));
  anneau.rotation.x = Math.PI / 2; anneau.position.y = 0.04; anneau.visible = false; g.add(anneau);
  g.userData.anneau = anneau;
  return g;
}

function petitHeros(avecLunettes) {
  const t = creerHeros(0.45);
  t.groupe.position.y = 0.04;
  t.jouer('holding-right');
  if (avecLunettes) {
    const l = preparerModele(modeleLunettes, t.tete.taille.x * 1.02);
    t.groupe.add(l); l.position.copy(placeSurHeros(t, 'lunettes'));
    t.groupe.updateMatrixWorld(true); t.os.attach(l);
  }
  const marteau = outils.marteau.pivot.clone(true); marteau.visible = true; marteau.scale.setScalar(0.32); marteau.quaternion.identity();
  t.mainD.add(marteau); marteau.scale.setScalar(0.32 / t.echelle * 0.7); marteau.position.set(0, 0, 0); marteau.rotation.set(Math.PI / 2, 0, 0);
  return t.groupe;
}

function cloneOutil(cle, pos, rot, taille = 0.6) {
  const c = outils[cle].pivot.clone(true);
  c.visible = true; c.scale.setScalar(taille); c.position.set(...pos); c.rotation.set(...rot);
  return c;
}

const QUESTIONS = [
  { q: 'm1_secu_q1', indice: 'm1_secu_indice1', bonne: () => petitHeros(true), mauvaise: () => petitHeros(false) },
  {
    q: 'm1_secu_q2', indice: 'm1_secu_indice2',
    bonne: () => { const c = caisse.clone(true); c.visible = true; c.position.set(0, 0.04, 0); c.scale.setScalar(0.7); c.traverse(o => { if (o.isGroup && o.position.z === -0.16) o.rotation.x = 0; }); return c; },
    mauvaise: () => {
      const g = new THREE.Group();
      g.add(cloneOutil('marteau', [-0.1, 0.08, 0.02], [Math.PI / 2, 0, 0.4], 0.38));    // tout couché, en désordre
      g.add(cloneOutil('rouge', [0.18, 0.073, -0.1], [0, 0.6, 0], 0.38));
      g.add(cloneOutil('bleu', [0.16, 0.073, 0.12], [0, -0.9, 0], 0.38));
      return g;
    },
  },
  {
    q: 'm1_secu_q3', indice: 'm1_secu_indice3',
    bonne: () => petitePerceuse(false), mauvaise: () => petitePerceuse(true),
  },
];

/** La perceuse sur son plateau, avec une petite prise : branchée ou non. */
function petitePerceuse(branchee) {
  const g = new THREE.Group();
  const p = cloneOutil('perceuse', [0.3, 0.24, 0.05], [0, 0, 0], 0.5); g.add(p);   // (la perceuse est repérée par la pointe de sa mèche)
  const mur = prise.clone(true); mur.position.set(-0.22, 0.18, -0.24); mur.scale.setScalar(1.1); g.add(mur);
  const f = fiche.clone(true); f.visible = true; f.scale.setScalar(0.8); g.add(f);
  if (branchee) f.position.set(-0.22, 0.18, -0.22);
  else { f.position.set(-0.18, 0.07, 0.15); f.rotation.x = -1.3; }
  const debut = new THREE.Vector3(0.05, 0.06, 0.05), fin = f.position.clone().add(new THREE.Vector3(0, branchee ? 0 : 0.02, branchee ? 0.05 : 0));
  const courbe = new THREE.CatmullRomCurve3([debut, debut.clone().lerp(fin, 0.5).setY(0.05), fin]);
  const c = new THREE.Mesh(new THREE.TubeGeometry(courbe, 24, 0.007, 8, false), cable.material); g.add(c);
  return g;
}

/** Écran 2.5 : 3 questions ; on touche la scène où l'on fait bien attention. */
async function jeuSecurite() {
  oiseau.visible = false;                       // l'oiseau du nichoir s'en va (il cachait les petites scènes)
  // un fond uni et rien d'autre que les deux petites scènes : plus facile à comprendre pour un enfant de 3 ans
  const caches = [heros.groupe, prise, fiche, cable, ...Object.values(outils).map(o => o.pivot)].filter(o => o?.visible);
  caches.forEach(o => { o.visible = false; });
  D.uni('fonds/calme.jpg');
  await allerPlan({ pos: new THREE.Vector3(0.05, 1.75, -0.05), cible: new THREE.Vector3(0.05, 1.25, -1.4) }, 1400);
  caisse.visible = false;
  await dire('m1_secu_intro');
  for (const question of QUESTIONS) {
    const bonneAGauche = Math.random() < 0.5;
    const plateaux = [plateau(-0.4), plateau(0.5)];
    const [pBon, pMauvais] = bonneAGauche ? plateaux : [plateaux[1], plateaux[0]];
    pBon.add(question.bonne()); pMauvais.add(question.mauvaise());
    plateaux.forEach(p => { p.scale.setScalar(0.01); animer(500, e => p.scale.setScalar(Math.max(0.01, e))); });
    await attendre(500);
    dire(question.q);
    for (;;) {
      // toute la petite scène est touchable (plusieurs points par plateau), pas seulement son centre
      const points = [[0, 0.05, 0.1], [0, 0.3, 0], [0.22, 0.15, 0], [-0.22, 0.15, 0]];
      const ordre = ESSAI_AUTO ? [pBon, pMauvais] : plateaux;   // (essai auto : la bonne scène d'abord)
      const choix = await attendreToucher(ordre.flatMap(p => points.map(d => ({ objet: p, decalage: new THREE.Vector3(...d) }))));
      if (choix.objet === pBon) break;
      sons.indice();
      animer(600, (e, t) => { pMauvais.rotation.y = Math.sin(t * Math.PI * 4) * 0.2 * (1 - t); }, x => x);
      await dire(question.indice);
    }
    pBon.userData.anneau.visible = true;
    sons.succes();
    animer(500, (e, t) => { pBon.position.y = 1.06 + Math.sin(t * Math.PI) * 0.06; }, x => x);
    lancerConfettis(pBon.localToWorld(new THREE.Vector3(0, 0.4, 0)));
    await dire('m1_secu_oui');
    await attendre(400);
    plateaux.forEach(p => scene.remove(p));
  }
  sons.fanfare();
  montrerMot('Bravo !');
  lancerConfettis(new THREE.Vector3(0.05, 1.6, -1.3));
  await dire('m1_secu_fin');
  D.uni(null);
  caches.forEach(o => { o.visible = true; });
}

// ------------------------------------------------------------------ les gestes des outils

/** Orientation du marteau : la tête frappe le clou (selon son axe), le manche part sur le côté ou vers le haut. */
function orientationMarteau(axe) {
  const x = axe.clone();                                       // l'axe « frappe » du modèle est -x
  const h = Math.abs(axe.y) < 0.7 ? new THREE.Vector3(0.15, 1, 0) : new THREE.Vector3(1, 0.3, 0);
  h.addScaledVector(axe, -h.dot(axe)).normalize();             // le manche, perpendiculaire à la tête
  const y = h.negate();                                        // le manche du modèle est vers -y
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/** Direction de la pointe du tournevis : vers la vis, un peu de biais pour ne pas la cacher. */
const pointeTournevis = axe => axe.clone().negate().add(new THREE.Vector3(-0.45, 0, -0.35)).normalize();
const orientationTournevis = axe => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), pointeTournevis(axe));
const orientationPerceuse = meche => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), meche);

/** Le marteau tape 3 fois : le clou s'enfonce un peu à chaque coup. */
async function clouer(marteau, clou) {
  const axe = clou.userData.axe;
  const tete = () => clou.position.clone();
  await voler(marteau.pivot, tete().addScaledVector(axe, 0.12), orientationMarteau(axe), 500, 0.08);
  for (let k = 0; k < 3; k++) {
    const depart = marteau.pivot.position.clone();
    await animer(140, e => { marteau.pivot.position.lerpVectors(depart, tete(), e); }, x => x * x);
    sons.tap();
    sons.choc();
    const p0 = clou.position.clone();
    await animer(120, e => { clou.position.copy(p0).addScaledVector(axe, -clou.userData.enfonce / 3 * e); });
    const bas = marteau.pivot.position.clone();
    await animer(220, e => { marteau.pivot.position.copy(bas).addScaledVector(axe, 0.12 * e); });
  }
  sons.succes();
}

/** Le tournevis se pose sur la vis, tourne, et la vis s'enfonce dans le bois (la tête reste visible). */
async function visser(t, v) {
  const axeVis = v.userData.axe;
  const pointe = pointeTournevis(axeVis);
  await voler(t.pivot, v.position.clone().addScaledVector(pointe, -0.01), orientationTournevis(axeVis), 650, 0.12);
  const p0 = t.pivot.position.clone(), v0 = v.position.clone(), rot0 = t.tourne.rotation.x;
  const enfonce = v.userData.enfonce;
  sons.tap();
  await animer(1400, (e, tl) => {
    v.position.copy(v0).addScaledVector(axeVis, -enfonce * tl);
    v.children[0].rotation.y = -tl * Math.PI * 6;          // la vis tourne
    t.tourne.rotation.x = rot0 + tl * Math.PI * 6;          // le tournevis tourne avec
    t.pivot.position.copy(p0).addScaledVector(axeVis, -enfonce * tl);
  }, x => x);
  sons.succes();
  const p1 = t.pivot.position.clone();
  await animer(400, e => { t.pivot.position.copy(p1).addScaledVector(pointe, -0.15 * e); });
}

/** La perceuse s'approche, ça vibre, des copeaux volent, et le trou apparaît. */
async function percer(perceuse, rond, meche, quandFini) {
  const cible = rond.position.clone();
  await voler(perceuse.pivot, cible.clone().addScaledVector(meche, -0.04), orientationPerceuse(meche), 600, 0.1);
  const p0 = perceuse.pivot.position.clone();
  sons.vroum();
  const copeaux = [];
  const matCopeau = new THREE.MeshStandardMaterial({ color: '#e9b77a', roughness: 0.8 });
  const sortie = rond.userData.axe;
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.02), matCopeau);
    c.position.copy(cible);
    c.userData.v = new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.8 + 0.4, (Math.random() - 0.5) * 1.2).addScaledVector(sortie, 0.6);
    c.visible = false;
    scene.add(c); copeaux.push(c);
  }
  await animer(1600, (e, t) => {
    perceuse.pivot.position.copy(p0).addScaledVector(meche, 0.05 * Math.min(1, t * 1.5));
    perceuse.pivot.position.x += Math.sin(t * 90) * 0.002;             // ça vibre
    copeaux.forEach((c, i) => {
      const ti = t - i / copeaux.length * 0.7;
      if (ti <= 0) return;
      c.visible = true;
      c.position.set(cible.x + c.userData.v.x * ti * 0.5, cible.y + c.userData.v.y * ti * 0.5 - 1.6 * ti * ti, cible.z + c.userData.v.z * ti * 0.5);
      c.rotation.set(ti * 20, ti * 14, 0);
    });
  }, x => x);
  quandFini();
  rond.removeFromParent();
  sons.succes();
  await animer(500, e => { perceuse.pivot.position.copy(p0).addScaledVector(meche, -0.2 * e); });
  await attendre(400);
  copeaux.forEach(c => scene.remove(c));
}

// ------------------------------------------------------------------ contrôle des chevauchements (pour les essais : atelier.html#verif)
// Place chaque objet dans toutes les positions du parcours et signale :
//  - ce qui s'enfonce dans le dessus de l'établi (ou d'un plateau) ;
//  - deux objets différents qui se rentrent dedans.

const TABLE = { x1: -1.7, x2: 1.7, z1: -2.275, z2: -1.025, y: 1.06 };

function boitesDe(racine) {
  const boites = [];
  racine.traverse(o => {
    if (!o.isMesh || !o.visible || o.userData.decor) return;
    let visible = true; for (let p = o; p; p = p.parent) if (!p.visible) visible = false;
    if (!visible) return;
    boites.push({ mesh: o, b: new THREE.Box3().setFromObject(o) });
  });
  return boites;
}

function controler(nomEtat, elements, rapport, surface = TABLE) {
  scene.updateMatrixWorld(true);   // positions à jour avant de mesurer
  // 1. dans la table
  for (const [nom, racine] of elements) {
    for (const { b } of boitesDe(racine)) {
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      if (cx < surface.x1 || cx > surface.x2 || cz < surface.z1 || cz > surface.z2) continue;
      const enfonce = surface.y - b.min.y;
      if (enfonce > 0.004 && b.max.y > surface.y - 0.4) rapport.push(`${nomEtat} : « ${nom} » s'enfonce de ${(enfonce * 100).toFixed(1)} cm dans la table`);
    }
  }
  // 2. deux éléments qui se rentrent dedans
  for (let i = 0; i < elements.length; i++) {
    for (let j = i + 1; j < elements.length; j++) {
      const A = boitesDe(elements[i][1]), B = boitesDe(elements[j][1]);
      let pire = 0;
      for (const a of A) for (const c of B) {
        const inter = a.b.clone().intersect(c.b);
        if (inter.isEmpty()) continue;
        const s = inter.getSize(new THREE.Vector3());
        const v = s.x * s.y * s.z;
        const va = a.b.getSize(new THREE.Vector3()), vc = c.b.getSize(new THREE.Vector3());
        const petit = Math.min(va.x * va.y * va.z, vc.x * vc.y * vc.z);
        if (v > 2e-6 && v > 0.08 * petit) pire = Math.max(pire, v);
      }
      if (pire) rapport.push(`${nomEtat} : « ${elements[i][0]} » et « ${elements[j][0]} » se rentrent dedans (${(pire * 1e6).toFixed(0)} cm³)`);
    }
  }
}

async function verifierTout() {
  const rapport = [];
  const toutOutil = cle => [cle, outils[cle].pivot];
  // a. les outils accrochés au panneau
  Object.entries(outils).forEach(([cle, o]) => accrocher(o, cle));
  controler('Panneau', Object.keys(outils).map(toutOutil), rapport);
  for (const [cle, o] of Object.entries(outils)) {
    for (const { b } of boitesDe(o.pivot)) if (b.min.z < -2.48 + 0.002) { rapport.push(`Panneau : « ${cle} » rentre dans le panneau`); break; }
  }
  // b. l'écran de choix
  const objets = [construireNichoir(), construireBateau(), construireVoiture()];
  objets.forEach((o, i) => { o.monter(); o.groupe.scale.setScalar(0.8); o.groupe.position.set(-1.05 + i * 1.12, 1.06, -1.6); });
  controler('Choix', objets.map(o => [o.nom, o.groupe]), rapport);
  // c. chaque objet démonté (pièces à plat sur l'établi), avec les protections posées à côté, puis monté
  for (const o of objets) {
    o.groupe.position.copy(CENTRE); o.groupe.scale.setScalar(ECHELLE_NICHOIR);
    o.remettre(); o.poser('depart');
    protections.forEach(p => { scene.attach(p.objet); p.objet.visible = true; p.objet.position.set(...p.depart); p.objet.quaternion.identity(); p.objet.scale.setScalar(TAILLE_MUR); });
    const pieces = o.pieces.map((p, k) => [`${o.nom} pièce ${k + 1}`, p.m]);
    const cache = o.pieces.map(p => p.m);
    const reste = ['corps du ' + o.nom, o.groupe];
    controler(`${o.nom} démonté`, [...pieces, ...protections.map(p => [p.nom, p.objet])], rapport);
    // le corps seul contre chaque pièce
    for (const [nom, m] of pieces) {
      const autres = cache.filter(x => x !== m); autres.forEach(x => { x.visible = false; });
      m.visible = false;
      const bCorps = boitesDe(o.groupe);
      m.visible = true;
      autres.forEach(x => { x.visible = true; });
      for (const a of boitesDe(m)) for (const c of bCorps) {
        const inter = a.b.clone().intersect(c.b);
        if (inter.isEmpty()) continue;
        const s = inter.getSize(new THREE.Vector3()); const v = s.x * s.y * s.z;
        if (v > 2e-6) { rapport.push(`${o.nom} démonté : « ${nom} » rentre dans le corps (${(v * 1e6).toFixed(0)} cm³)`); break; }
      }
    }
    controler(`${o.nom} démonté (table)`, [reste], rapport);
    o.monter();
    controler(`${o.nom} monté`, [reste], rapport);
  }
  objets.forEach(o => scene.remove(o.groupe));
  protections.forEach(p => { p.objet.visible = false; });
  // d. le rangement : objet poussé au fond, outils en désordre, caisse, fiche
  const obj = construireVoiture(); obj.monter(); obj.groupe.position.set(-1.2, 1.06, -2.0); obj.groupe.scale.setScalar(0.75);
  const places = {
    marteau: poserSurEtabli(outils.marteau, -1.05, -1.35, quat(Math.PI / 2, 0, 0.3)),
    rouge: poserSurEtabli(outils.rouge, -0.1, -1.12, quat(Math.PI / 2, 0.15, 0)),
    bleu: poserSurEtabli(outils.bleu, 0.25, -1.3, quat(Math.PI / 2, -0.2, 0)),
    perceuse: poserSurEtabli(outils.perceuse, 0.8, -1.85, quat(0, 0.5, 0)),
  };
  Object.entries(places).forEach(([cle, p]) => { outils[cle].pivot.position.copy(p.pos); outils[cle].pivot.quaternion.copy(p.quat); outils[cle].pivot.scale.setScalar(0.85); });
  caisse.visible = true; caisse.userData.couvercle.rotation.x = -1.9;
  fiche.visible = true; fiche.position.copy(PRISE_MUR).add(new THREE.Vector3(0, 0, 0.015));
  controler('Rangement', [['voiture finie', obj.groupe], ...Object.keys(outils).map(toutOutil), ['caisse', caisse], ['fiche', fiche]], rapport);
  scene.remove(obj.groupe); caisse.visible = false; fiche.visible = false;
  Object.entries(outils).forEach(([cle, o]) => accrocher(o, cle));
  // e. le jeu de sécurité : le contenu de chaque plateau ne doit pas rentrer dans le plateau
  for (const [k, question] of QUESTIONS.entries()) {
    for (const [cote, fabrique] of [['bonne', question.bonne], ['mauvaise', question.mauvaise]]) {
      const p = plateau(0.05);
      const contenu = fabrique(); p.add(contenu);
      controler(`Question ${k + 1} (${cote})`, [['contenu', contenu]], rapport, { x1: -0.3, x2: 0.4, z1: -1.75, z2: -1.05, y: 1.06 + 0.04 });
      scene.remove(p);
    }
  }
  // f. L'enfant et son marchepied à côté de l'établi
  controler('Enfant', [['Enfant', heros.groupe]], rapport);
  window.__rapport = rapport;
  console.log('Contrôle des chevauchements :\n' + (rapport.join('\n') || 'aucun problème'));
  return rapport;
}

demarrer().catch(e => {
  console.error(e);
  const c = document.getElementById('chargement');
  if (c) c.textContent = 'Erreur : ' + e.message;
  else alert('Erreur : ' + e.message);   // pendant les essais : on voit tout de suite s'il y a un problème
});
