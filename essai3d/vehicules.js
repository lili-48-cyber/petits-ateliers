// Le monde des véhicules en 3D : une petite ville-jouet avec une boucle de route et des lieux tout autour.
// Choisir un véhicule → la sécurité (ceinture, casque, gants) → la mission : le lieu à visiter brille,
// L'enfant le touche, le véhicule y roule tout seul (feu rouge, passage piéton), puis on joue sur place.
import {
  THREE, surInactivite, rendu, scene, camera, vise, attendre, animer, montrerMot, matiere,
  lancerConfettis, aChaqueImage, boucle, eclairageHDRI, charger, etiquette, briller, voler, attendreToucher,
  chargerHeros, creerHeros, preparerModele, ESSAI_AUTO,
  LEGER, OMBRE,
} from './moteur.js';
import { decorPeint, ombre } from './fond2d.js';
import { sons, debloquer, jouerMusique } from '../js/sons.js';
import { dire, repeter } from '../js/voix.js';

// ------------------------------------------------------------------ petites aides

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const laque = (couleur, extra = {}) => new THREE.MeshPhysicalMaterial({ color: couleur, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.12, ...extra });
const mate = (couleur, extra = {}) => new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.8, ...extra });
function maille(geo, m, pos = [0, 0, 0], parent = scene) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...pos);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
function toile(l, h, dessin) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  dessin(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LEGER ? 2 : 8;
  return t;
}
const sansAttendre = p => { p?.catch?.(() => {}); };
/** Ce qui est ajouté pendant une mission (retiré à la fin). */
let temporaires = [];
function temporaire(o, parent = scene) { parent.add(o); temporaires.push(o); return o; }

/** Le centre d'un objet, dans son propre repère (pour le toucher). */
function centreLocal(o) {
  o.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
  return o.worldToLocal(c);
}
/** Un petit bond (pour dire « touche-moi » ou « merci »). */
function sauter(o, h = 0.12) {
  if (o.userData.anneau) lancerConfettis(o.position.clone().add(V(0, 0.5, 0)));   // un endroit peint : des confettis
  const y0 = o.position.y;
  return animer(500, (_, t) => { o.position.y = y0 + Math.sin(t * Math.PI) * h; }, x => x);
}

// ------------------------------------------------------------------ la carte : l'image du village (2D) et le sol 3D qui lui correspond

// Le décor est une image peinte (fonds/village.jpg). La caméra 3D est réglée une fois pour toutes ;
// chaque point de l'image correspond à un point du sol 3D (y = 0) : les véhicules roulent sur les routes peintes.
const IMG = { l: 1672, h: 941, url: 'fonds/village.jpg' };
const D = decorPeint({ ...IMG, fov: 22, pos: V(0, 9, 7) });
// l'échelle : un véhicule (~1,3 m dans le monde 3D) mesure environ 90 pixels sur l'image, en bas de la boucle
D.echelle(800, 568, 890, 568, 1.3);
const { sol, versImage, allerPlan, rectAutour, appliquerVue } = D;
const POS_CAM = D.position();

// La boucle de route, relevée sur l'image (centre de la route), puis lissée
const BOUCLE_IMG = [[700, 302], [850, 303], [1000, 305], [1100, 312], [1160, 335], [1195, 370], [1212, 420], [1212, 470], [1195, 515], [1150, 545],
  [1080, 562], [950, 568], [800, 568], [650, 566], [540, 555], [480, 530], [445, 490], [432, 445], [440, 400], [465, 360], [505, 330], [570, 310]];
const BOUCLE = new THREE.CatmullRomCurve3(BOUCLE_IMG.map(([x, y]) => sol(x, y)), true, 'centripetal').getSpacedPoints(240).slice(0, 240);

// Les lieux : la petite route (du bord de la boucle jusqu'au lieu), l'image et le mot du repère
const LIEUX = {
  champs: { chemin: [[565, 308], [520, 285], [480, 255]], icone: 'img/sheaf_of_rice.png', mot: 'Champs' },
  ferme: { chemin: [[565, 308], [520, 285], [470, 250], [425, 222], [395, 208]], icone: 'img/cow.png', mot: 'Ferme' },
  carriere: { chemin: [[880, 304], [882, 260], [880, 215]], icone: 'img/rock.png', mot: 'Carrière' },
  garage: { chemin: [[730, 568], [732, 620], [712, 690], [660, 742], [600, 765]], icone: 'img/mechanic.png', mot: 'Garage' },
  montagne: { chemin: [[1100, 312], [1150, 290], [1220, 258], [1290, 232], [1340, 215]], icone: 'img/evergreen_tree.png', mot: 'Montagne' },
  ville: { chemin: [[1190, 555], [1240, 595], [1300, 625], [1355, 640]], icone: 'img/bus_stop.png', mot: 'Ville' },
  ecole: { chemin: [[1040, 568], [1040, 612]], icone: 'img/school.png', mot: 'École' },
  station: { chemin: [[432, 440], [380, 432], [320, 430], [285, 428]], icone: 'img/fuel_pump.png', mot: 'Station' },
  magasin: { chemin: [[455, 525], [400, 560], [330, 585], [285, 598]], icone: 'img/convenience_store.png', mot: 'Magasin' },
  chantier: { chemin: [[1212, 420], [1260, 413], [1325, 412]], icone: 'img/brick.png', mot: 'Chantier' },
};
for (const l of Object.values(LIEUX)) {
  l.points = l.chemin.map(([x, y]) => sol(x, y));
  l.bout = l.points[l.points.length - 1].clone();
  l.dehors = l.bout.clone().sub(l.points[l.points.length - 2]).setY(0).normalize();   // la direction qui s'éloigne de la route
}
const DEPART = BOUCLE.reduce((b, p, i) => (p.distanceTo(sol(830, 568)) < BOUCLE[b].distanceTo(sol(830, 568)) ? i : b), 0);

function toitPrisme(l, h, p, m) {
  const forme = new THREE.Shape([new THREE.Vector2(-l / 2, 0), new THREE.Vector2(l / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(forme, { depth: p, bevelEnabled: false });
  g.translate(0, 0, -p / 2);
  const o = new THREE.Mesh(g, m);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const VITRE = laque('#9fdcff', { roughness: 0.1 });
function maison(couleur, toit, { l = 0.9, h = 0.7, p = 0.7 } = {}) {
  const g = new THREE.Group();
  maille(new THREE.BoxGeometry(l, h, p), laque(couleur), [0, h / 2, 0], g);
  const t = toitPrisme(l + 0.16, h * 0.6, p + 0.12, laque(toit)); t.position.y = h; g.add(t);
  maille(new THREE.BoxGeometry(0.2, 0.34, 0.03), laque('#8a5a3a'), [0, 0.17, p / 2 + 0.01], g);
  [-1, 1].forEach(c => maille(new THREE.BoxGeometry(0.18, 0.16, 0.03), VITRE, [c * l * 0.3, h * 0.62, p / 2 + 0.01], g));
  return g;
}
function sapin(h = 0.9) {
  const g = new THREE.Group();
  maille(new THREE.CylinderGeometry(0.05, 0.06, h * 0.25, 12), mate('#8a5a3a'), [0, h * 0.12, 0], g);
  const vert = laque('#2fa84f');
  [0, 1, 2].forEach(i => maille(new THREE.ConeGeometry(h * (0.34 - i * 0.08), h * 0.42, 20), vert, [0, h * (0.36 + i * 0.2), 0], g));
  return g;
}
function arbre(h = 0.8) {
  const g = new THREE.Group();
  maille(new THREE.CylinderGeometry(0.05, 0.07, h * 0.5, 12), mate('#8a5a3a'), [0, h * 0.25, 0], g);
  maille(new THREE.SphereGeometry(h * 0.32, 24, 16), laque('#4fc04a'), [0, h * 0.68, 0], g);
  maille(new THREE.SphereGeometry(h * 0.2, 24, 16), laque('#62d05a'), [h * 0.14, h * 0.82, h * 0.08], g);
  return g;
}
const texVache = toile(256, 128, (c, l, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, l, h);
  c.fillStyle = '#2b2e36';
  [[40, 40, 26], [130, 80, 30], [200, 30, 20], [90, 100, 16], [230, 95, 18]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x, y, r * 1.3, r, 0.4, 0, 7); c.fill(); });
});
function vache() {
  const g = new THREE.Group();
  const robe = new THREE.MeshPhysicalMaterial({ map: texVache, roughness: 0.5, clearcoat: 0.3 });
  maille(new THREE.CapsuleGeometry(0.15, 0.3, 8, 20), robe, [0, 0.36, 0], g).rotation.z = Math.PI / 2;
  const tete = maille(new THREE.BoxGeometry(0.2, 0.2, 0.18), robe, [0.3, 0.48, 0], g);
  maille(new THREE.BoxGeometry(0.08, 0.12, 0.2), laque('#ffb3c1'), [0.4, 0.44, 0], g);
  [-1, 1].forEach(s => {
    maille(new THREE.ConeGeometry(0.025, 0.08, 10), laque('#fff4dc'), [0.3, 0.6, s * 0.07], g);
    maille(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: '#1d1d24' }), [0.39, 0.52, s * 0.06], g);
  });
  [[-0.17, -0.08], [-0.17, 0.08], [0.15, -0.08], [0.15, 0.08]].forEach(([x, z]) => maille(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), robe, [x, 0.11, z], g));
  g.userData.tete = tete;
  return g;
}
const texFoin = toile(128, 128, (c, l, h) => {
  c.fillStyle = '#f2c94c'; c.fillRect(0, 0, l, h);
  c.strokeStyle = '#d9a72e'; c.lineWidth = 3;
  for (let i = 0; i < 40; i++) { const y = Math.random() * h; c.beginPath(); c.moveTo(0, y); c.lineTo(l, y + (Math.random() - 0.5) * 20); c.stroke(); }
});
function botte() {
  const o = maille(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 24), new THREE.MeshStandardMaterial({ map: texFoin, roughness: 0.9 }), [0, 0.13, 0], new THREE.Group());
  o.rotation.x = Math.PI / 2;
  return o.parent;
}
function cagette(couleur, forme) {
  const g = new THREE.Group();
  maille(new THREE.BoxGeometry(0.3, 0.12, 0.22), mate('#d9a066'), [0, 0.06, 0], g);
  for (let i = 0; i < 4; i++) {
    const geo = forme === 'carotte' ? new THREE.ConeGeometry(0.03, 0.14, 12) : new THREE.SphereGeometry(0.045, 16, 12);
    const l = maille(geo, laque(couleur), [-0.09 + (i % 2) * 0.18 + (i > 1 ? 0.04 : 0), 0.15, (i > 1 ? 0.05 : -0.05)], g);
    if (forme === 'carotte') l.rotation.z = Math.PI / 2;
  }
  return g;
}
function caillou(t = 1) {
  const o = maille(new THREE.IcosahedronGeometry(0.1 * t, 0), laque('#9aa0ad', { flatShading: true, roughness: 0.6 }), [0, 0.08 * t, 0], new THREE.Group());
  o.rotation.set(Math.random() * 3, Math.random() * 3, 0);
  return o.parent;
}
function tasDe(couleur, r = 0.35) {
  const o = maille(new THREE.ConeGeometry(r, r * 0.8, 24), laque(couleur, { roughness: 0.8 }), [0, r * 0.4, 0], new THREE.Group());
  return o.parent;
}

/** Le soleil souriant (sur la carte, et dans le ciel des champs). */
function soleilSourire() {
  const s = new THREE.Group();
  const visage = toile(256, 256, (c, l) => {
    c.fillStyle = '#ffd23f'; c.fillRect(0, 0, l, l);
    c.fillStyle = '#5a3a1a';
    [[90, 100], [166, 100]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); });
    c.strokeStyle = '#5a3a1a'; c.lineWidth = 12; c.lineCap = 'round';
    c.beginPath(); c.arc(128, 140, 50, 0.2, Math.PI - 0.2); c.stroke();
    c.fillStyle = '#ff9aa8'; [[60, 150], [196, 150]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 18, 0, 7); c.fill(); });
  });
  maille(new THREE.CircleGeometry(0.45, 48), new THREE.MeshBasicMaterial({ map: visage }), [0, 0, 0.02], s);
  for (let i = 0; i < 12; i++) {
    const r = maille(new THREE.ConeGeometry(0.07, 0.25, 12), new THREE.MeshBasicMaterial({ color: '#ffb81f' }), [Math.cos(i / 12 * 6.283) * 0.6, Math.sin(i / 12 * 6.283) * 0.6, 0], s);
    r.rotation.z = i / 12 * 6.283 - Math.PI / 2;
  }
  return s;
}

/** Ce qui vit sur la carte : quelques objets 3D (vaches, soleil). */
function construireCarte() {
  eclairageHDRI('essai3d/textures/artist_workshop_1k.hdr', 0.8);
  scene.background = null;
  rendu.shadowMap.enabled = false;              // pas de vraies ombres : des taches douces sous les objets
  const soleil = new THREE.DirectionalLight('#fff1d6', 2.6);
  soleil.position.set(-6, 12, 7);
  scene.add(soleil);
  scene.add(new THREE.HemisphereLight('#eaf6ff', '#6a8a4a', 1.1));
  appliquerVue();
  [[320, 255, 0.6], [262, 268, -0.4]].forEach(([x, y, r]) => { const v = vache(); v.position.copy(sol(x, y)); v.rotation.y = r; ombre(v, 0.7, 0.4); scene.add(v); });
  // le soleil souriant, qui flotte au-dessus des champs
  const s = soleilSourire();
  s.position.copy(sol(600, 175)).add(V(0, 1.6, 0));
  s.lookAt(POS_CAM);
  scene.add(s);
}

// ------------------------------------------------------------------ les véhicules

const ECHELLE_V = 0.18;          // les modèles Blender font ~7 unités de long : ~1,3 m dans la ville
const TAILLE_HEROS = 0.3;
const A_PIED = 1.6;              // à pied dans les lieux peints, les gens sont plus grands (assis dans un véhicule : taille normale)
const VEHICULES = {
  bus: { mot: 'Bus', securite: ['ceinture'], couleur: '#ff5a5f' },
  voiture: { mot: 'Voiture', securite: ['ceinture'], couleur: '#ff4d5e' },
  pickup: { mot: 'Pick-up', securite: ['ceinture'], couleur: '#3f8fe8' },
  f1: { mot: 'Formule 1', securite: ['casque', 'ceinture'], couleur: '#ff2d3d' },
  moto: { mot: 'Moto', securite: ['casque', 'gants'], couleur: '#2f7de1' },
  camion: { mot: 'Camion', securite: ['ceinture'], couleur: '#ff9b3d' },
  pelleteuse: { mot: 'Pelleteuse', securite: ['ceinture'], couleur: '#e8a10b' },
};
const ORDRE = ['bus', 'voiture', 'pickup', 'f1', 'moto', 'camion', 'pelleteuse'];

/**
 * Prépare un véhicule : tourné vers +z, à la bonne taille ; ses articulations (roues, benne, bras, porte)
 * sont placées dans des poignées alignées sur le véhicule, faciles à faire tourner.
 */
function preparerVehicule(id, gltf) {
  const modele = gltf.scene;
  modele.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  modele.rotation.y = Math.PI / 2;           // les modèles regardent vers -x : on les tourne vers +z
  modele.scale.setScalar(ECHELLE_V);
  const v = new THREE.Group(); v.add(modele);
  v.updateMatrixWorld(true);
  const art = {};
  const liste = [];
  modele.traverse(o => { if (/^(roue|benne|bras1|bras2|godet|porte)/.test(o.name)) liste.push(o); });
  const poignees = new Map();
  for (const o of liste) {
    const p = new THREE.Group();
    o.getWorldPosition(p.position);
    let parent = v;
    for (let a = o.parent; a; a = a.parent) if (poignees.has(a)) { parent = poignees.get(a); break; }
    parent.attach(p);
    p.attach(o);
    poignees.set(o, p);
    const nom = o.name.replace(/[._]\d+$/, '').replace(/\d+$/, n => (o.name.startsWith('bras') ? n : ''));
    if (nom === 'roue') {
      (art.roues ||= []).push(p);
      p.userData.rayon = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()).y / 2;
    } else art[o.name.startsWith('bras') ? o.name.slice(0, 5) : nom] = p;
  }
  const point = nom => { const o = v.getObjectByName(nom); return o ? v.worldToLocal(o.getWorldPosition(new THREE.Vector3())) : null; };
  const places = [];
  for (let i = 1; i <= 8; i++) { const p = point(`place_${i}`); if (p) places.push(p); }
  const taille = new THREE.Box3().setFromObject(v).getSize(new THREE.Vector3());
  return { id, v, art, siege: point('siege'), places, cargaison: v.getObjectByName('cargaison'), taille, def: VEHICULES[id] };
}

/** Fait tourner les roues d'une distance d. */
function rouler(veh, d) { veh.art.roues?.forEach(r => { r.rotation.x += d / (r.userData.rayon || 0.15); }); }

// ------------------------------------------------------------------ les vues : la carte, et des images peintes pour chaque moment

const VUE_VILLE = { x: 0, y: 0, w: IMG.l, h: IMG.h };
const VUE_CHOIX = { x: 470, y: 250, w: 760, h: 428 };     // le parc au milieu de la boucle

// Les autres décors sont rangés loin de la carte (chacun son coin du monde 3D) : on ne voit que ce qui est posé dessus.
// Vue de côté (la route en bas, le lieu derrière) : les lieux, les gros plans des actions, le stand, l'arrivée.
const COTE = decorPeint({ url: 'fonds/vehicules/lieu-ville.jpg', l: 1600, h: 900, fov: 30, pos: V(60, 1.0, 8), cible: V(60, 0.3, 0) });
COTE.echelle(600, 720, 1000, 720, 1.3);           // un véhicule (~1,3 m) mesure environ 400 pixels sur la route
// Le panorama du village, vu de côté : le trajet d'un lieu à l'autre
const PANO = decorPeint({ url: 'fonds/vehicules/panorama.jpg', l: 1792, h: 1008, fov: 30, pos: V(120, 1.0, 8), cible: V(120, 0.3, 0) });
PANO.echelle(600, 800, 960, 800, 1.3);
const Y_PANO = 800;                                  // la voie du bas
const vuePano = x => ({ x, y: 1008 - 731, w: 1300, h: 731 });
// Vue du conducteur (la route droit devant) : le feu rouge, le passage piéton, la piste de F1, le départ
const DEVANT = decorPeint({ url: 'fonds/vehicules/route-feu.jpg', l: 1600, h: 900, fov: 40, pos: V(200, 1.2, 7), cible: V(200, 0.35, 0) });
// cadré un peu à droite (on roule sur la voie de droite) : le feu, en haut à droite de l'image, ne passe pas sous les boutons
const VUE_ROUTE = { x: 560, y: 0, w: 1040, h: 585 };

/** Un voile blanc pour passer d'une image à l'autre sans à-coup. */
const voile = document.createElement('div');
voile.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .28s;z-index:3';
document.body.appendChild(voile);
/** Ce qui est posé dans la scène en cours (retiré quand on change d'image). */
let locaux = [];
function local(o, parent = scene) { parent.add(o); locaux.push(o); return o; }
/** Garde un objet d'une scène à l'autre (chargé dans la benne, assis dans le bus…). */
function garder(o) { locaux = locaux.filter(x => x !== o); temporaires.push(o); return o; }

/** Une image chargée d'avance (sinon le fond resterait vide un instant). */
const imagesPretes = {};
const prete = url => (imagesPretes[url] ||= new Promise(r => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = url; }));

/** Passe à un autre décor (et une autre image) : voile blanc, on range la scène, on prépare la suivante. */
async function vers(decor, image, rect, preparer) {
  voile.style.opacity = 1;
  await Promise.all([attendre(300), prete(image || decor.url)]);
  locaux.forEach(o => o.removeFromParent());
  locaux = [];
  if (image) decor.changer(image);
  decor.activer();
  decor.cadrer(rect || decor.TOUT);
  await preparer?.();
  voile.style.opacity = 0;
  await attendre(150);
}

/** Le véhicule vu de côté, qui regarde vers la droite. */
function deCote(veh, decor, px, py) {
  veh.v.visible = true;
  veh.v.position.copy(decor.sol(px, py));
  veh.v.rotation.set(0, Math.PI / 2, 0);
}
/** Le véhicule roule de côté, d'un pixel à l'autre de l'image. */
function rouleCote(veh, decor, px0, px1, py, duree, adoucir) {
  let avant = decor.sol(px0, py);
  return animer(duree, e => {
    const p = decor.sol(px0 + (px1 - px0) * e, py);
    rouler(veh, p.distanceTo(avant));
    avant = p;
    veh.v.position.copy(p);
  }, adoucir);
}
/** Un endroit peint qu'on peut toucher : un anneau lumineux, face à nous, apparaît quand il faut le toucher. */
function ciblePeinte(decor, px, py, rpx = 60, dist = 5) {
  const g = local(new THREE.Group());
  const r = rpx * decor.mParPx(dist);
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.09, 10, 40), new THREE.MeshBasicMaterial({ color: '#ffe14d' }));
  anneau.visible = false;
  g.add(anneau);
  g.userData.anneau = anneau;
  g.position.copy(decor.pointVue(px, py, dist));
  g.quaternion.copy(decor.regard());
  return g;
}
/** Une lampe qui s'allume par-dessus une lampe peinte (feu rouge, feux de départ). */
function lampe(decor, px, py, rpx, couleur, dist = 3) {
  const g = local(new THREE.Group());
  const r = rpx * decor.mParPx(dist);
  maille(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color: couleur }), [0, 0, 0], g);
  maille(new THREE.CircleGeometry(r * 1.7, 32), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.35, depthWrite: false }), [0, 0, -0.001], g);
  g.position.copy(decor.pointVue(px, py, dist));
  g.quaternion.copy(decor.regard());
  g.visible = false;
  return g;
}

// ------------------------------------------------------------------ toucher (avec la consigne, la lueur et l'aide)

/** Attend que l'enfant touche l'un des objets (qui brillent) ; renvoie l'objet touché. */
async function toucher(objets, consigne) {
  if (ESSAI_AUTO) console.log('toucher', consigne);
  objets.forEach(o => { if (o.userData.anneau) o.userData.anneau.visible = true; briller(o, true); });
  if (consigne) sansAttendre(dire(consigne));
  const r = await attendreToucher(objets.map(objet => ({ objet, decalage: centreLocal(objet) })), { aide: () => objets.forEach(o => sauter(o)) });
  objets.forEach(o => { briller(o, false); if (o.userData.anneau) o.userData.anneau.visible = false; });
  sons.tap();
  return r.objet;
}
/** Chaque objet doit être touché une fois ; surChaque(objet, i) à chaque toucher. */
async function tous(objets, consigne, surChaque) {
  const restants = [...objets];
  let i = 0;
  if (consigne) sansAttendre(dire(consigne));
  while (restants.length) {
    const o = await toucher(restants, null);
    restants.splice(restants.indexOf(o), 1);
    await surChaque(o, i++);
  }
}

// ------------------------------------------------------------------ le trajet : le véhicule traverse le village (panorama vu de côté)

function feuTricolore() {
  const g = new THREE.Group();
  maille(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 12), mate('#4a4e59'), [0, 0.5, 0], g);
  maille(new THREE.BoxGeometry(0.18, 0.46, 0.14), laque('#2b2e36'), [0, 1.1, 0], g);
  const lampes = ['#ff3b4e', '#ffb81f', '#3fd65a'].map((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: '#333', emissive: c, emissiveIntensity: 0 });
    maille(new THREE.SphereGeometry(0.055, 16, 12), m, [0, 1.25 - i * 0.14, 0.07], g);
    return m;
  });
  g.etat = e => lampes.forEach((m, i) => { const on = ['rouge', 'orange', 'vert'][i] === e; m.emissiveIntensity = on ? 2.2 : 0; m.color.set(on ? m.emissive : '#333'); });
  g.etat('rouge');
  return g;
}
function fleche3d() {
  const g = new THREE.Group();
  const vert = laque('#3fd65a', { emissive: '#3fd65a', emissiveIntensity: 0.3 });
  maille(new THREE.ConeGeometry(0.16, 0.24, 24), vert, [0, 0, 0.2], g).rotation.x = Math.PI / 2;
  maille(new THREE.CylinderGeometry(0.06, 0.06, 0.24, 16), vert, [0, 0, 0], g).rotation.x = Math.PI / 2;
  return g;
}

/** Du lieu où l'on est au lieu suivant : le panorama défile ; en chemin, peut-être un feu rouge ou des piétons. */
async function trajet(m, evenement) {
  const veh = m.veh;
  const avance = (px0, px1, vx0, vx1, duree) => Promise.all([
    PANO.allerPlan(vuePano(vx1), duree),
    rouleCote(veh, PANO, px0, px1, Y_PANO, duree),
  ]);
  const milieu = evenement ? 850 : 1550, vueMilieu = evenement ? 230 : 492;
  await vers(PANO, null, vuePano(0), () => deCote(veh, PANO, 250, Y_PANO));
  sons.vroum();
  await avance(250, milieu, 0, vueMilieu, evenement ? 2200 : 4200);
  if (!evenement) return;
  await evenementRoute(m, evenement);
  await vers(PANO, null, vuePano(vueMilieu), () => deCote(veh, PANO, milieu, Y_PANO));
  sons.vroum();
  await avance(milieu, 1550, vueMilieu, 492, 2400);
}

/** La route vue du conducteur : le feu rouge, ou le passage piéton. */
async function evenementRoute(m, evenement) {
  const veh = m.veh;
  await vers(DEVANT, 'fonds/vehicules/route-feu.jpg', VUE_ROUTE, () => { veh.v.visible = false; });
  if (evenement === 'feu') {
    // les lampes s'allument par-dessus le feu peint
    const [rouge, , vert] = [[120, '#ff3b4e'], [185, '#ffb81f'], [250, '#3fd65a']].map(([y, c]) => lampe(DEVANT, 1285, y, 27, c));
    rouge.visible = true;
    montrerMot('Stop !');
    await dire('m3_feu_rouge');
    let attend = true;
    const attendreVert = e => { if (attend && e.isPrimary) dire('m3_feu_attend', { consigne: false }); };
    rendu.domElement.addEventListener('pointerdown', attendreVert);
    await attendre(3500);
    attend = false;
    rendu.domElement.removeEventListener('pointerdown', attendreVert);
    rouge.visible = false;
    vert.visible = true;
    sons.succes();
    await toucher([vert], 'm3_feu_vert');
  } else {
    // deux piétons traversent sur le passage peint
    montrerMot('Piétons');
    sansAttendre(dire('m3_pietons'));
    const gens = [{ tshirt: '#ff8ad1', short: '#7a4bd6', cheveux: '#e8b04a' }, { tshirt: '#7fd65a', short: '#2f5fb3', cheveux: '#2b1a10', peau: '#c98a5a' }]
      .map(c => local(creerHeros(0.9, { couleurs: c }).groupe));
    const a = DEVANT.sol(560, 515), b = DEVANT.sol(1480, 515);
    await Promise.all(gens.map((g, k) => attendre(k * 700).then(() => animer(3200, e => {
      g.position.lerpVectors(a, b, e);
      g.position.y = Math.abs(Math.sin(e * Math.PI * 10)) * 0.04;
      g.lookAt(V(b.x, g.position.y, b.z));
    }, x => x))));
    gens.forEach(g => { g.visible = false; });
    const fl = local(fleche3d());
    fl.position.copy(DEVANT.sol(1000, 560)).add(V(0, 0.25, 0));
    fl.rotation.x = -Math.PI / 2;            // elle montre le haut : en avant !
    fl.scale.setScalar(1.6);
    await toucher([fl], 'm3_repartir');
    fl.visible = false;
  }
  sons.vroum();
  await DEVANT.allerPlan({ x: 450, y: 180, w: 700, h: 394 }, 900);     // on repart vers le carrefour
}

/** L'arrivée : le lieu vu de côté (ou directement le gros plan de l'action), le véhicule entre et se gare. */
async function arriver(m, lieu, image, [gx, gy]) {
  const veh = m.veh;
  await vers(COTE, `fonds/vehicules/${image || 'lieu-' + lieu}.jpg`, null, () => deCote(veh, COTE, -350, gy));
  sons.vroum();
  await rouleCote(veh, COTE, -350, gx, gy, 1700);
  m.ici = lieu;
  sons.succes();
  montrerMot(LIEUX[lieu].mot);
}

// ------------------------------------------------------------------ le repère du lieu à visiter

const texIcones = {};
function repere(lieu) {
  const l = LIEUX[lieu];
  const g = new THREE.Group();
  const anneau = maille(new THREE.TorusGeometry(0.75, 0.06, 12, 48), new THREE.MeshStandardMaterial({ color: '#ffe14d', emissive: '#ffd21f', emissiveIntensity: 1 }), [0, 0.05, 0], g);
  anneau.rotation.x = Math.PI / 2;
  texIcones[lieu] ||= new THREE.TextureLoader().load(l.icone, t => { t.colorSpace = THREE.SRGBColorSpace; });
  const icone = new THREE.Sprite(new THREE.SpriteMaterial({ map: texIcones[lieu] }));
  icone.scale.setScalar(1.9);
  icone.position.y = 1.4;
  g.add(icone);
  g.position.copy(l.bout);
  scene.add(g);
  const etiq = etiquette(l.mot, g, [0, 0.4, 0], { couleur: '#2f7de1' });
  let t = 0;
  const anim = dt => { t += dt; icone.position.y = 1.4 + Math.sin(t * 3) * 0.12; anneau.scale.setScalar(1 + Math.sin(t * 5) * 0.08); };
  aChaqueImage.push(anim);
  g.enlever = () => { scene.remove(g); etiq.enlever(); aChaqueImage.splice(aChaqueImage.indexOf(anim), 1); };
  return g;
}

// ------------------------------------------------------------------ la mission : outils communs

function outilsMission(veh, heros) {
  const m = {
    veh, heros, ici: null, charge: [],
    /**
     * Va à un lieu : la carte, le lieu brille, l'enfant le touche ; le trajet ; l'arrivée.
     * image : le gros plan de l'action (fonds/vehicules/<image>.jpg) au lieu de la vue du lieu ; gare : où le véhicule s'arrête (pixels).
     */
    async carte(lieu, { evenement = null, image = null, gare = [430, 700] } = {}) {
      if (ESSAI_AUTO) console.log('carte', lieu, evenement);
      const placer = () => {
        veh.v.visible = true;
        if (m.ici) { const l = LIEUX[m.ici]; veh.v.position.copy(l.bout); veh.v.lookAt(l.bout.clone().sub(l.dehors)); }
        else { veh.v.position.copy(BOUCLE[DEPART]); veh.v.lookAt(BOUCLE[(DEPART + 1) % BOUCLE.length]); }
      };
      if (D.actif()) { placer(); await allerPlan(VUE_VILLE, 1500); } else await vers(D, null, VUE_VILLE, placer);
      const r = repere(lieu);
      await toucher([r], `m3_aller_${lieu}`);
      r.enlever();
      await trajet(m, evenement);
      await arriver(m, lieu, image, gare);
    },
    /** Le point du sol sous un pixel de l'image du lieu. */
    sol: (px, py) => COTE.sol(px, py),
    /** Pose un objet sur le sol peint (retiré quand on quitte le lieu). */
    poser(o, px, py) {
      local(o).position.copy(COTE.sol(px, py));
      o.rotation.y = Math.random() * 6;
      return o;
    },
    /** Un objet saute dans la benne (et roule ensuite avec le véhicule). */
    async dansBenne(o) {
      garder(o);
      const k = m.charge.length;
      const cible = veh.cargaison.localToWorld(V(((k % 3) - 1) * 1.0, Math.floor(k / 3) * 0.7, 0));
      await voler(o, cible, o.quaternion.clone(), 600, 0.6);
      veh.cargaison.attach(o);
      m.charge.push(o);
      sons.chargement();
    },
    /** Vide la benne vers un point. */
    async viderVers(point, { garder: rester = false } = {}) {
      const objs = m.charge.splice(0);
      await Promise.all(objs.map((o, k) => attendre(k * 150).then(() => {
        scene.attach(o);
        locaux.push(o);
        return voler(o, point.clone().add(V((k % 3 - 1) * 0.22, 0, Math.floor(k / 3) * 0.2)), o.quaternion.clone(), 650, 0.5);
      }).then(() => { if (!rester) o.visible = false; })));
      return objs;
    },
    async bravo(id = 'commun_bravo') { sons.succes(); await dire(id); },
    async fin(phrase) {
      sons.fanfare();
      montrerMot('Bravo !');
      lancerConfettis(veh.v.position.clone().add(V(0, 0.6, 0)));
      heros.jouer('jump', { fois: true });
      await dire(phrase);
      await attendre(1500);
    },
  };
  return m;
}

// ------------------------------------------------------------------ la sécurité avant de partir

const SECU = {
  ceinture: { mot: 'Ceinture' },
  casque: { mot: 'Casque' },
  gants: { mot: 'Gants' },
};
let modeleGant;
function casqueMoto(couleur) {
  const g = new THREE.Group();
  const coque = maille(new THREE.SphereGeometry(0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.62), laque(couleur, { clearcoat: 1 }), [0, 0, 0], g);
  coque.scale.set(1, 1.05, 1.1);
  const visiere = maille(new THREE.SphereGeometry(0.505, 40, 16, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.22), laque('#2b2e36', { roughness: 0.05, clearcoat: 1 }), [0, 0, 0], g);
  visiere.rotation.y = Math.PI; visiere.scale.set(1, 1.05, 1.1);
  maille(new THREE.TorusGeometry(0.5, 0.04, 10, 40), laque('#ffffff'), [0, 0, 0], g).rotation.x = Math.PI / 2;
  return g;
}

/** Un objet de sécurité, posé à côté de l'enfant, qui brille ; un mauvais toucher (l'enfant, le véhicule) : « on a oublié… ». */
async function securite(veh, heros) {
  const moto = veh.id === 'moto';
  const lt = heros.tete.taille.x * heros.groupe.scale.x;
  // plan de 3/4 sur le côté de l'enfant
  const cote = V(1, 0, 0).applyQuaternion(veh.v.quaternion);
  const tete = heros.groupe.localToWorld(heros.tete.centre.clone());
  const avantV = V(0, 0, 1).applyQuaternion(veh.v.quaternion);
  await allerPlan(rectAutour(tete.clone().addScaledVector(cote, 0.25), 300), 1200, { flou: 3 });
  for (const nom of veh.def.securite) {
    let objet;
    if (nom === 'ceinture') {
      objet = new THREE.Group();
      maille(new THREE.BoxGeometry(0.1, 0.06, 0.04), laque('#ff3b4e'), [0, 0, 0], objet);
      maille(new THREE.BoxGeometry(0.03, 0.2, 0.02), laque('#3c404b'), [0, 0.12, 0], objet);
    } else if (nom === 'casque') {
      objet = casqueMoto(veh.def.couleur === '#2f7de1' ? '#ffd23f' : '#ffffff');
      objet.scale.setScalar(lt * 1.25);
    } else {
      objet = new THREE.Group();
      [-1, 1].forEach(s => { const gt = preparerModele(modeleGant, 0.07); gt.position.x = s * 0.05; if (s < 0) gt.scale.x = -1; gt.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.set('#2b2e36'); } }); objet.add(gt); });
    }
    temporaire(objet);
    objet.position.copy(tete).addScaledVector(cote, 0.4 + veh.taille.x / 2).add(V(0, -0.05, 0));
    const etiq = etiquette(SECU[nom].mot, objet, [0, -0.12, 0], { couleur: '#2e9a4a' });
    briller(objet, true);
    sansAttendre(dire(`m3_secu_${nom}${moto ? '_moto' : ''}`));
    // le bon toucher : l'objet ; un toucher sur l'enfant ou le véhicule : « on a oublié… »
    await new Promise(resolve => {
      const r = attendreToucher([{ objet, decalage: centreLocal(objet) }, { objet: heros.groupe, decalage: heros.tete.centre }], { aide: () => sauter(objet, 0.05) });
      r.then(async c => {
        if (c.objet === objet) resolve();
        else { sons.indice(); await dire(`m3_oubli_${nom}`); securite_rejouer = resolve; }
      });
    }).catch(() => {});
    while (securite_rejouer) {
      const fini = securite_rejouer; securite_rejouer = null;
      const c = await attendreToucher([{ objet, decalage: centreLocal(objet) }, { objet: heros.groupe, decalage: heros.tete.centre }]);
      if (c.objet === objet) fini();
      else { sons.indice(); await dire(`m3_oubli_${nom}`); securite_rejouer = fini; }
    }
    briller(objet, false);
    etiq.enlever();
    sons.succes();
    if (nom === 'ceinture') {
      // la sangle traverse l'enfant, de l'épaule à la hanche, et se clipse
      objet.visible = false;
      const sangle = maille(new THREE.BoxGeometry(0.05, 0.4, 0.012), laque('#3c404b'), [0, 0, 0], new THREE.Group());
      const s = sangle.parent;
      heros.groupe.add(s);
      s.position.set(0, 0.42 / 0.85 * (heros.tete.centre.y / 0.75) * 0.0 + heros.tete.centre.y * 0.6, 0.2 * heros.tete.taille.z + 0.02);
      s.rotation.z = 0.7;
      temporaires.push(s);
      s.scale.y = 0.01;
      await animer(700, e => { s.scale.y = e; });
      sons.clic();
      montrerMot('Clic !');
    } else if (nom === 'casque') {
      const cible = heros.groupe.localToWorld(heros.tete.centre.clone().add(V(0, heros.tete.taille.y * 0.12, 0)));
      await voler(objet, cible, heros.groupe.getWorldQuaternion(new THREE.Quaternion()), 700, 0.2);
      heros.os.attach(objet);
      montrerMot('Casque');
    } else {
      // un gant sur chaque main
      const gants = [...objet.children];
      gants.forEach((gt, i) => {
        const main = i ? heros.mainD : heros.mainG;
        main.attach(gt);
        animer(500, e => gt.position.lerp(V(0, -0.03, 0), e));
      });
      await attendre(500);
      montrerMot('Gants');
    }
    heros.jouer('emote-yes', { fois: true });
    await dire(`m3_ok_${nom}`);
  }
  sons.vroum();
  await dire('m3_cest_parti');
}
let securite_rejouer = null;

// ------------------------------------------------------------------ les 7 missions

const MISSIONS = {
  // 🚚 « Construisons la maison » : 3 livraisons (cailloux, briques, planches)
  async camion(m) {
    const mats = [
      { id: 'cailloux', mot: 'Cailloux', fab: () => caillou(1.7) },
      { id: 'briques', mot: 'Briques', fab: () => maille(new THREE.BoxGeometry(0.2, 0.1, 0.1), laque('#d9573f'), [0, 0.05, 0], new THREE.Group()).parent },
      { id: 'planches', mot: 'Planches', fab: () => maille(new THREE.BoxGeometry(0.4, 0.04, 0.12), matiere('plywood'), [0, 0.02, 0], new THREE.Group()).parent },
    ];
    // la maison grandit sur la dalle peinte du chantier (elle reste d'une visite à l'autre)
    const maisonChantier = new THREE.Group();
    maisonChantier.scale.setScalar(1.2);
    const couleurs = ['#ff8a7a', '#ffd166', '#7ab8ff'];
    let etages = 0;
    for (const [i, mat] of mats.entries()) {
      await m.carte('carriere', { evenement: i === 0 ? 'feu' : null, image: 'action-charger', gare: [480, 790] });
      const pile = [850, 1010, 1170].map(x => m.poser(mat.fab(), x, 790));
      const etiq = etiquette(mat.mot, pile[1], [0, -0.1, 0], { couleur: '#8a5a3a' });
      await toucher(pile, `m3_camion_charger_${mat.id}`);
      etiq.enlever();
      montrerMot(mat.mot);
      for (const o of pile) await m.dansBenne(o);
      await dire('m3_camion_charge');

      await m.carte('chantier', { image: 'action-construire', gare: [440, 690] });
      local(maisonChantier).position.copy(m.sol(1020, 520));
      await toucher([m.veh.v], 'm3_camion_vider');
      // la benne se lève, le chargement glisse vers la maison, puis la benne redescend
      const benne = m.veh.art.benne;
      await animer(700, e => { benne.rotation.x = -0.9 * e; });
      sons.chargement();
      await m.viderVers(maisonChantier.localToWorld(V(0, 0.2 + etages * 0.35, 0)));
      animer(700, e => { benne.rotation.x = -0.9 * (1 - e); });
      const etage = maille(new THREE.BoxGeometry(0.9, 0.35, 0.7), laque(couleurs[etages]), [0, 0.175 + etages * 0.35, 0], maisonChantier);
      [-0.25, 0.25].forEach(x => maille(new THREE.BoxGeometry(0.16, 0.14, 0.02), VITRE, [x, 0, 0.36], etage));
      etages++;
      etage.scale.setScalar(0.01);
      await animer(500, e => etage.scale.setScalar(0.01 + e * 0.99));
      sons.succes();
      await dire('m3_camion_vide');
    }
    // la maison est finie : un toit et un drapeau
    const toit = toitPrisme(1.05, 0.4, 0.85, laque('#e2474f'));
    toit.position.y = etages * 0.35;
    maisonChantier.add(toit);
    const drapeau = new THREE.Group();
    maille(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), mate('#4a4e59'), [0, 0.25, 0], drapeau);
    maille(new THREE.PlaneGeometry(0.25, 0.16), new THREE.MeshStandardMaterial({ color: '#3fd65a', side: THREE.DoubleSide }), [0.13, 0.42, 0], drapeau);
    drapeau.position.y = toit.position.y + 0.38;
    maisonChantier.add(drapeau);
    sauter(maisonChantier);
    lancerConfettis(maisonChantier.localToWorld(V(0, 1.4, 0)));
    const etiq = etiquette('Maison', maisonChantier, [0, 1.6, 0], { couleur: '#e2474f' });
    await m.fin('m3_camion_fin');
    etiq.enlever();
  },

  // 🚌 « Le tour des villages »
  async bus(m) {
    await dire('m3_bus_assis');
    const arrets = [
      { lieu: 'ville', image: 'action-bus', gare: [500, 770], places: [[1040, 625], [1180, 625]], gens: [{ tshirt: '#ff8ad1', short: '#7a4bd6', cheveux: '#e8b04a' }, { tshirt: '#ffd23f', short: '#4a4e59', cheveux: '#2b1a10', peau: '#c98a5a' }], evenement: 'pieton' },
      { lieu: 'montagne', places: [[860, 600], [1000, 600]], gens: [{ tshirt: '#ffffff', short: '#2f5fb3', cheveux: '#d9d9d9' }, { tshirt: '#a98bff', short: '#ff8ad1', cheveux: '#a8552a' }], evenement: null },
      { lieu: 'champs', places: [[820, 600]], gens: [{ tshirt: '#7fd65a', short: '#8a5a3a', cheveux: '#c9c9c9', peau: '#f0c08a' }], evenement: 'feu' },
    ];
    const passagers = [];
    for (const a of arrets) {
      await m.carte(a.lieu, { evenement: a.evenement, image: a.image, gare: a.gare });
      const gens = a.gens.map((c, k) => {
        const p = creerHeros(TAILLE_HEROS, { couleurs: c });
        m.poser(p.groupe, ...a.places[k]);
        p.groupe.scale.setScalar(A_PIED);
        p.groupe.lookAt(m.veh.v.position.clone().setY(0));
        p.groupe.userData.perso = p;
        return p.groupe;
      });
      await tous(gens, gens.length > 1 ? 'm3_bus_monter' : 'm3_bus_monter_un', async g => {
        const p = g.userData.perso;
        const place = m.veh.places[passagers.length];
        const hanche = p.asseoir(true);
        const cible = m.veh.v.localToWorld(place.clone().add(V(0, -hanche, 0)));
        await Promise.all([voler(g, cible, m.veh.v.getWorldQuaternion(new THREE.Quaternion()), 700, 0.4), animer(700, e => g.scale.setScalar(A_PIED + (1 - A_PIED) * e))]);
        garder(g);
        m.veh.v.attach(g);
        passagers.push(p);
        p.jouer('coucou', { fois: true });
        sons.succes();
        await dire('m3_bonjour');
      });
    }
    await m.carte('ville', { image: 'action-bus', gare: [500, 770] });
    await toucher([m.veh.v], 'm3_bus_porte');
    const porte = m.veh.art.porte;
    await animer(500, e => { porte.position.z += (-0.17 * e - (porte.userData.ouv || 0)); porte.userData.ouv = -0.17 * e; });
    sansAttendre(dire('m3_bus_merci'));
    await Promise.all(passagers.map((p, k) => attendre(k * 250).then(async () => {
      scene.attach(p.groupe);
      p.asseoir(false);
      await Promise.all([voler(p.groupe, m.sol(930 + k * 110, 625), p.groupe.quaternion.clone(), 700, 0.4), animer(700, e => p.groupe.scale.setScalar(1 + (A_PIED - 1) * e))]);
      p.groupe.lookAt(m.veh.v.position.clone().setY(0));
      p.jouer('coucou', { fois: true });
    })));
    await m.fin('m3_bus_fin');
  },

  // 🚜 « Creuser et faire des montagnes »
  async pelleteuse(m) {
    const { bras1, bras2, godet } = m.veh.art;
    const creuser = async () => {
      await animer(450, e => { bras1.rotation.x = 0.35 * e; bras2.rotation.x = 0.3 * e; godet.rotation.x = 0.6 * e; });
      sons.chargement();
      await animer(450, e => { bras1.rotation.x = 0.35 * (1 - e); bras2.rotation.x = 0.3 * (1 - e); godet.rotation.x = 0.6 * (1 - e) - 0.4 * Math.sin(e * Math.PI); });
    };
    await m.carte('chantier', { evenement: 'feu', image: 'action-creuser', gare: [470, 760] });
    await dire('m3_pelle_attention');
    // le sol à creuser, devant la pelleteuse ; la terre s'entasse sur le tas peint
    const zone = local(new THREE.Group());
    zone.position.copy(m.sol(930, 585));
    const terrain = maille(new THREE.CircleGeometry(0.6, 40), mate('#c49a6c'), [0, 0.012, 0], zone);
    terrain.rotation.x = -Math.PI / 2; terrain.castShadow = false;
    const terre = m.poser(tasDe('#a8703f', 0.25), 690, 585);
    sansAttendre(dire('m3_pelle_creuser'));
    for (let trous = 1; trous <= 5; trous++) {
      surInactivite(() => { repeter(); sauter(m.veh.v, 0.05); });
      await new Promise(r => {
        const f = e => {
          const souris = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
          const ray = new THREE.Raycaster(); ray.setFromCamera(souris, camera);
          const p = new THREE.Vector3();
          if (!ray.ray.intersectPlane(new THREE.Plane(V(0, 1, 0), 0), p)) return;
          if (p.distanceTo(zone.position) > 1.4) return;       // tolérant : tout près du terrain compte
          rendu.domElement.removeEventListener('pointerdown', f);
          const ici = zone.worldToLocal(p.clone());
          ici.clampLength(0, 0.5);
          const trou = maille(new THREE.CircleGeometry(0.09, 24), mate('#5a3a1a'), [ici.x, 0.016, ici.z], zone);
          trou.rotation.x = -Math.PI / 2; trou.castShadow = false;
          r();
        };
        rendu.domElement.addEventListener('pointerdown', f);
        if (ESSAI_AUTO) setTimeout(() => { rendu.domElement.removeEventListener('pointerdown', f); r(); }, 400);
      });
      surInactivite(null);
      await creuser();
      terre.scale.setScalar(1 + trous * 0.3);
      montrerMot(String(trous));
      await attendre(300);
    }
    await m.bravo();

    await m.carte('carriere', { gare: [400, 720] });
    const cailloux = [830, 980, 1130].map(x => m.poser(caillou(1.4), x, 665));
    const montagne = m.poser(tasDe('#9aa0ad', 0.25), 1330, 650);
    for (let k = 0; k < 3; k++) {
      const c = await toucher(cailloux.filter(o => o.visible), k === 0 ? 'm3_pelle_tas' : null);
      await creuser();
      await voler(c, montagne.position.clone().add(V(0, 0.3 + k * 0.1, 0)), c.quaternion.clone(), 600, 0.5);
      c.visible = false;
      await animer(400, e => montagne.scale.setScalar(1 + (k + e) * 0.7));
    }
    await m.fin('m3_pelle_fin');
  },

  // 🛻 « Aider à la ferme »
  async pickup(m) {
    await m.carte('champs', { evenement: 'feu' });
    const foin = [780, 960, 1140].map(x => m.poser(botte(), x, 600));
    await tous(foin, 'm3_pick_foin', async o => { await m.dansBenne(o); sons.succes(); });
    await m.carte('ferme', { image: 'action-foin', gare: [330, 800] });
    const vaches = [[600, 640, -0.3], [1480, 700, 0.4]].map(([x, y, r]) => { const v = m.poser(vache(), x, y); v.rotation.y = r; return v; });
    await toucher([m.veh.v], 'm3_pick_livrer_foin');
    await m.viderVers(m.sol(1060, 650), { garder: true });
    vaches.forEach(v => sauter(v));
    await dire('m3_pick_meuh');

    await m.carte('champs');
    const legumes = [['#ff8a1f', 'carotte'], ['#ff3b4e', 'tomate'], ['#c9a46a', 'patate']].map(([c, f], k) => m.poser(cagette(c, f), 780 + k * 180, 600));
    await tous(legumes, 'm3_pick_legumes', async o => { await m.dansBenne(o); sons.succes(); });
    await m.carte('magasin', { image: 'action-legumes', gare: [1150, 800] });
    await toucher([m.veh.v], 'm3_pick_livrer_legumes');
    const etal = m.sol(420, 610);
    await m.viderVers(etal, { garder: true });
    lancerConfettis(etal.clone().add(V(0, 0.4, 0)));
    await dire('m3_pick_merci');
    await m.fin('m3_pick_fin');
  },

  // 🚗 « La journée en voiture »
  async voiture(m) {
    await m.carte('station', { evenement: 'feu', image: 'action-essence', gare: [330, 800] });
    const pompe = ciblePeinte(COTE, 860, 260, 110);
    await toucher([pompe], 'm3_voit_pompe');
    sons.glouglou();
    await attendre(500);
    sons.glouglou();
    montrerMot('Glou glou');
    await dire('m3_voit_plein');

    await m.carte('ecole', { evenement: 'pieton', image: 'action-ecole', gare: [330, 790] });
    await toucher([m.veh.v], 'm3_voit_porte');
    const enfant = creerHeros(TAILLE_HEROS * A_PIED, { couleurs: { tshirt: '#ff8ad1', short: '#ffd23f', cheveux: '#a8552a' } });
    const depart = m.sol(560, 760), porte = m.sol(1055, 505);
    local(enfant.groupe).position.copy(depart);
    enfant.groupe.lookAt(porte.clone().setY(0));
    await animer(2200, e => { enfant.groupe.position.lerpVectors(depart, porte, e); enfant.groupe.position.y = Math.abs(Math.sin(e * Math.PI * 9)) * 0.03; });
    enfant.groupe.lookAt(COTE.position().setY(0));
    enfant.jouer('coucou', { fois: true });
    lancerConfettis(porte.clone().add(V(0, 0.5, 0)));
    await dire('m3_voit_bonne_journee');

    await m.carte('magasin');
    // les courses vont dans le caddie peint, devant le magasin
    const caddie = m.sol(1450, 560).add(V(0, 0.25, 0));
    const courses = [
      maille(new THREE.ConeGeometry(0.04, 0.18, 12), laque('#ff8a1f'), [0, 0.04, 0], new THREE.Group()).parent,
      maille(new THREE.SphereGeometry(0.07, 20, 14), laque('#ff3b4e'), [0, 0.07, 0], new THREE.Group()).parent,
      maille(new THREE.CapsuleGeometry(0.05, 0.14, 6, 14), laque('#e0a860'), [0, 0.05, 0], new THREE.Group()).parent,
    ];
    courses[0].children[0].rotation.z = Math.PI / 2;
    courses[2].children[0].rotation.z = Math.PI / 2;
    courses.forEach((c, k) => { m.poser(c, 820 + k * 150, 615); c.scale.setScalar(1.5); });
    await tous(courses, 'm3_voit_courses', async c => {
      await voler(c, caddie, c.quaternion.clone(), 650, 0.5);
      c.visible = false;
      lancerConfettis(caddie.clone());
      sons.succes();
    });
    await m.bravo();

    await m.carte('garage', { image: 'action-roue', gare: [820, 770] });
    const meca = creerHeros(TAILLE_HEROS * A_PIED, { couleurs: { tshirt: '#2f5fb3', short: '#2f5fb3', cheveux: '#2b2e36' } });
    local(meca.groupe).position.copy(m.sol(420, 700));
    meca.groupe.lookAt(m.veh.v.position.clone().setY(0));
    const roue = m.veh.art.roues[0];
    roue.scale.y = 0.65;
    await toucher([roue], 'm3_voit_roue');
    meca.jouer('emote-yes', { fois: true });
    sons.lancer();
    await animer(800, e => { roue.scale.y = 0.65 + 0.35 * e; });
    await dire('m3_voit_roue_ok');
    await m.fin('m3_voit_fin');
  },

  // 🏍️ « La balade »
  async moto(m) {
    await m.carte('montagne', { evenement: 'feu' });
    const s = ciblePeinte(COTE, 1232, 320, 70);
    const oiseau = local(new THREE.Group());
    maille(new THREE.SphereGeometry(0.06, 16, 12), laque('#4aa8ff'), [0, 0, 0], oiseau);
    maille(new THREE.ConeGeometry(0.015, 0.04, 8), laque('#ffa53a'), [0, 0, 0.07], oiseau).rotation.x = Math.PI / 2;
    oiseau.position.copy(COTE.pointVue(1215, 245, 5));
    oiseau.scale.setScalar(1.6);
    await toucher([s], 'm3_moto_sapin');
    sons.etoile();
    lancerConfettis(s.position.clone());
    const p0 = oiseau.position.clone();
    sansAttendre(animer(1600, e => { oiseau.position.copy(p0).add(V(e * 2, e * 1.6, -e)); oiseau.scale.y = 1.6 + Math.sin(e * 40) * 0.5; }));
    await dire('m3_moto_oiseau');

    await m.carte('ferme');
    const vache1 = m.poser(vache(), 820, 590);
    vache1.rotation.y = 0.3;
    vache1.scale.setScalar(1.4);
    await toucher([vache1], 'm3_moto_vache');
    sauter(vache1);
    await dire('m3_moto_meuh');

    await m.carte('champs');
    // le soleil souriant, dans le ciel peint
    const soleil = local(soleilSourire());
    soleil.position.copy(COTE.pointVue(330, 170, 7));
    soleil.quaternion.copy(COTE.regard());
    await toucher([soleil], 'm3_moto_soleil');
    sauter(soleil, 0.2);
    lancerConfettis(soleil.position.clone());
    sons.etoile();
    await dire('m3_moto_soleil_ok');

    await m.carte('ville');
    const maisonV = ciblePeinte(COTE, 1300, 360, 110);
    await toucher([maisonV], 'm3_moto_maison');
    sauter(maisonV);
    lancerConfettis(maisonV.position.clone());
    await dire('m3_moto_maison_ok');
    await m.fin('m3_moto_fin');
  },

  // 🏎️ « La grande course » : le circuit, les feux de départ, la piste (doubler), le stand, l'arrivée
  async f1(m) {
    const veh = m.veh;
    await vers(COTE, 'fonds/vehicules/f1-circuit.jpg', null, () => { veh.v.visible = false; });
    montrerMot('La course');
    await attendre(1800);

    // 1. les feux de départ : la voiture sur la ligne, vue de derrière
    const X = DEVANT.position().x;
    const placerPiste = x => { veh.v.visible = true; veh.v.position.set(x, 0, 3.2); veh.v.rotation.set(0, Math.PI, 0); };
    let lampes;
    await vers(DEVANT, 'fonds/vehicules/f1-depart.jpg', { x: 160, y: 0, w: 1440, h: 810 }, () => {
      placerPiste(X);
      lampes = [500, 655, 812, 970, 1128].map(x => lampe(DEVANT, x, 145, 42, '#ff3b4e'));
    });
    await toucher([lampes[2]], 'm3_f1_feux');
    for (const l of lampes) { l.visible = true; sons.bip(); await attendre(650); }
    lampes.forEach(l => l.traverse(o => o.material?.color.set('#3fd65a')));
    sons.bip(true);
    montrerMot('Partez !');
    sansAttendre(dire('m3_f1_partez'));
    sons.vroum();
    await DEVANT.allerPlan({ x: 500, y: 250, w: 600, h: 338 }, 900);

    // 2. la piste : une voiture devant, on la double (flèche à gauche ou à droite)
    const rivale = veh.v.clone();
    rivale.children[veh.v.children.indexOf(heros.groupe)]?.removeFromParent();     // sans l'enfant
    rivale.traverse(o => { if (o.isMesh && o.material?.color) { o.material = o.material.clone(); const hsl = {}; o.material.color.getHSL(hsl); if (hsl.s > 0.4 && (hsl.h < 0.08 || hsl.h > 0.9)) o.material.color.set('#2f7de1'); } });
    const VOIE = 1.25;
    let voie = 1;                       // 1 : à droite, -1 : à gauche
    const course = async doublages => {
      await vers(DEVANT, 'fonds/vehicules/f1-piste.jpg', null, () => placerPiste(X + VOIE * voie));
      sons.vroum();
      for (let k = 0; k < doublages; k++) {
        // la voiture bleue arrive devant, sur notre voie
        local(rivale).position.set(X + VOIE * voie, 0, -30);
        rivale.rotation.set(0, Math.PI, 0);
        await animer(1800, e => { rivale.position.z = -30 + e * 27; });
        const libre = -voie;
        const fl = local(fleche3d());
        fl.position.set(X + VOIE * libre * 0.9, 0.35, 1.4);
        fl.rotation.y = libre * Math.PI / 2;
        fl.scale.setScalar(1.5);
        await toucher([fl], 'm3_f1_doubler');
        fl.visible = false;
        sons.vroum();
        const x0 = veh.v.position.x, x1 = X + VOIE * libre;
        // on change de voie, et la voiture bleue reste derrière
        await Promise.all([
          animer(700, e => { veh.v.position.x = x0 + (x1 - x0) * e; veh.v.rotation.y = Math.PI - libre * Math.sin(e * Math.PI) * 0.35; rouler(veh, 0.1); }),
          animer(1600, e => { rivale.position.z = -3 + e * 14; }, x => x * x),
        ]);
        voie = libre;
        montrerMot('Doublée !');
        sons.succes();
        await dire('m3_f1_double_ok');
      }
    };
    await course(2);

    // 3. au stand : changer les 4 pneus
    await dire('m3_f1_stand');
    await vers(COTE, 'fonds/vehicules/f1-stand.jpg', null, () => deCote(veh, COTE, -350, 740));
    sons.vroum();
    await rouleCote(veh, COTE, -350, 700, 740, 1600);
    let n = 0;
    await tous(veh.art.roues, 'm3_f1_pneus', async r => {
      montrerMot(String(++n));
      await animer(500, e => { r.rotation.x += 0.4; r.scale.setScalar(1 + Math.sin(e * Math.PI) * 0.3); });
      sons.succes();
    });
    const feu = local(feuTricolore());
    feu.position.copy(COTE.sol(1250, 690));
    feu.etat('vert');
    await toucher([feu], 'm3_f1_sortie');
    sons.vroum();
    await rouleCote(veh, COTE, 700, 1900, 740, 1200, x => x * x);

    // 4. le dernier tour, puis l'arrivée : le drapeau à damier et la coupe
    await course(1);
    await vers(COTE, 'fonds/vehicules/f1-arrivee.jpg', null, () => deCote(veh, COTE, -350, 800));
    sons.vroum();
    await rouleCote(veh, COTE, -350, 640, 800, 1500);
    lancerConfettis(COTE.pointVue(1050, 300, 5));
    await m.fin('m3_f1_fin');
  },
};

// ------------------------------------------------------------------ l'écran du choix

const vehicules = {};
let heros;
async function choisir() {
  if (!D.actif()) await vers(D, null, VUE_VILLE);
  const positions = [[590, 395], [700, 350], [700, 470], [830, 500], [960, 470], [960, 350], [1070, 395]].map(([x, y]) => sol(x, y));
  const etiqs = ORDRE.map((id, i) => {
    const veh = vehicules[id];
    veh.v.visible = true;
    veh.v.position.copy(positions[i]);
    veh.v.rotation.set(0, 0.5, 0);
    return etiquette(veh.def.mot, veh.v, [0, -0.05, 0.4], { couleur: '#2f5fb3' });
  });
  await allerPlan(VUE_CHOIX, 1500);
  const liste = ORDRE.map(id => vehicules[id].v);
  if (ESSAI_AUTO) liste.unshift(vehicules[ESSAI_AUTO].v);
  const choisi = await toucher(liste, 'm3_choix');
  etiqs.forEach(e => e.enlever());
  const id = ORDRE.find(k => vehicules[k].v === choisi);
  sons.klaxon();
  sauter(choisi, 0.2);
  montrerMot(VEHICULES[id].mot);
  await dire(`m3_nom_${id}`);
  ORDRE.forEach(k => { if (k !== id) vehicules[k].v.visible = false; });
  return vehicules[id];
}

/** L'enfant monte dans le véhicule : il saute sur le siège et s'assoit. */
async function monter(veh) {
  const assis = veh.id !== 'moto';
  const hanche = heros.asseoir(false);
  heros.groupe.visible = true;
  scene.attach(heros.groupe);
  heros.groupe.position.copy(veh.v.localToWorld(V(-0.7, 0, 0.3)));
  heros.groupe.quaternion.copy(veh.v.quaternion);
  sansAttendre(dire('m3_installe'));
  await allerPlan(rectAutour(veh.v.position, 420), 1100, { flou: 2 });
  const h = assis ? heros.asseoir(true) : hanche;
  const cible = veh.v.localToWorld(veh.siege.clone().add(V(0, -h, 0)));
  await voler(heros.groupe, cible, veh.v.getWorldQuaternion(new THREE.Quaternion()), 800, 0.5);
  veh.v.attach(heros.groupe);
  heros.jouer('emote-yes', { fois: true });
}

/** Remet tout en place après une mission. */
function ranger(veh) {
  locaux.forEach(o => o.removeFromParent());
  locaux = [];
  temporaires.forEach(o => o.removeFromParent());
  temporaires = [];
  [heros.os, heros.mainG, heros.mainD].forEach(n => [...n.children].forEach(c => { if (!c.name && c.type === 'Group' && !c.isMesh && c.userData.protection !== false) { /* rien */ } }));
  heros.groupe.visible = false;
  scene.attach(heros.groupe);
  veh.art.roues?.forEach(r => { r.scale.setScalar(1); });
  if (veh.art.porte) { veh.art.porte.position.z -= veh.art.porte.userData.ouv || 0; veh.art.porte.userData.ouv = 0; }
}

// ------------------------------------------------------------------ démarrage

async function demarrer() {
  construireCarte();
  const fichiers = { bus: 'v-bus', voiture: 'v-voiture', pickup: 'v-pickup', f1: 'v-f1', moto: 'v-moto', camion: 'v-camion', pelleteuse: 'v-pelleteuse' };
  const [gGant, ...gltfs] = await Promise.all([
    charger('essai3d/modeles/gant-travail.glb'),
    ...ORDRE.map(id => charger(`essai3d/modeles/vehicules/${fichiers[id]}.glb`)),
    chargerHeros(),
  ]);
  modeleGant = gGant;
  ORDRE.forEach((id, i) => {
    vehicules[id] = preparerVehicule(id, gltfs[i]);
    ombre(vehicules[id].v, vehicules[id].taille.x * 1.2, vehicules[id].taille.z * 1.1);
    scene.add(vehicules[id].v);
  });
  heros = creerHeros(TAILLE_HEROS);
  heros.groupe.visible = false;
  scene.add(heros.groupe);
  document.getElementById('chargement').remove();
  boucle();
  if (!ESSAI_AUTO) await new Promise(r => document.getElementById('demarrer').addEventListener('pointerdown', r, { once: true }));
  document.getElementById('demarrer').remove();
  debloquer();
  jouerMusique('vehicules');
  ['panorama', 'route-feu', ...Object.keys(LIEUX).map(l => 'lieu-' + l), ...['bus', 'charger', 'construire', 'creuser', 'ecole', 'essence', 'foin', 'legumes', 'roue'].map(a => 'action-' + a),
    ...['circuit', 'depart', 'piste', 'stand', 'arrivee'].map(f => 'f1-' + f)].forEach(n => prete(`fonds/vehicules/${n}.jpg`));
  await allerPlan(VUE_VILLE, 1800);
  for (;;) {
    const veh = await choisir();
    await monter(veh);
    await securite(veh, heros);
    const m = outilsMission(veh, heros);
    veh.v.position.copy(BOUCLE[DEPART]);
    veh.v.lookAt(BOUCLE[(DEPART + 1) % BOUCLE.length]);
    await MISSIONS[veh.id](m);
    console.log('mission finie :', veh.id);
    if (ESSAI_AUTO) { window.__fini = veh.id; return; }
    ranger(veh);
  }
}

demarrer().catch(e => {
  console.error(e);
  const c = document.getElementById('chargement');
  if (c) c.textContent = 'Erreur : ' + e.message;
  else alert('Erreur : ' + e.message);
});
