// Le monde des véhicules en 3D : une petite ville-jouet avec une boucle de route et des lieux tout autour.
// Choisir un véhicule → la sécurité (ceinture, casque, gants) → la mission : le lieu à visiter brille,
// L'enfant le touche, le véhicule y roule tout seul (feu rouge, passage piéton), puis on joue sur place.
import {
  THREE, surInactivite, rendu, scene, camera, vise, attendre, animer, montrerMot, matiere,
  lancerConfettis, aChaqueImage, boucle, eclairageHDRI, charger, etiquette, briller, voler, attendreToucher,
  chargerHeros, creerHeros, preparerModele, ESSAI_AUTO,
  LEGER, OMBRE,
} from './moteur.js';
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
const FOV = 22;
const camBase = new THREE.PerspectiveCamera(FOV, IMG.l / IMG.h, 0.05, 400);
let POS_CAM = V(0, 9, 7);
function placerCamBase() { camBase.position.copy(POS_CAM); camBase.lookAt(0, 0, 0); camBase.updateMatrixWorld(true); camBase.updateProjectionMatrix(); }
placerCamBase();
const rayonSol = new THREE.Raycaster(), planSol = new THREE.Plane(V(0, 1, 0), 0);
/** Le point du sol 3D sous un pixel de l'image. */
function sol(px, py) {
  rayonSol.setFromCamera(new THREE.Vector2(px / IMG.l * 2 - 1, -(py / IMG.h * 2 - 1)), camBase);
  const p = new THREE.Vector3();
  rayonSol.ray.intersectPlane(planSol, p);
  return p;
}
/** Le pixel de l'image où se trouve un point 3D. */
function versImage(p) {
  const q = p.clone().project(camBase);
  return { x: (q.x + 1) / 2 * IMG.l, y: (1 - q.y) / 2 * IMG.h };
}
// l'échelle : un véhicule (~1,3 m dans le monde 3D) mesure environ 90 pixels sur l'image, en bas de la boucle
{
  const d = sol(800, 568).distanceTo(sol(890, 568));
  POS_CAM = POS_CAM.multiplyScalar(1.3 / d);
  placerCamBase();
}

// --- ce qu'on voit : un rectangle de l'image (zoom), en remplissant l'écran ; la 3D suit exactement ---
const fond = document.getElementById('fond');
fond.style.backgroundImage = `url(${IMG.url})`;
let vue = { x: 0, y: 0, w: IMG.l, h: IMG.h }, flou = 0;
function appliquerVue() {
  const W = innerWidth, Hh = innerHeight;
  const s = Math.max(W / vue.w, Hh / vue.h);
  const pleineL = IMG.l * s, pleineH = IMG.h * s;
  let x = (vue.x + vue.w / 2) * s - W / 2, y = (vue.y + vue.h / 2) * s - Hh / 2;
  x = Math.max(0, Math.min(pleineL - W, x)); y = Math.max(0, Math.min(pleineH - Hh, y));
  camera.fov = FOV; camera.aspect = IMG.l / IMG.h;
  camera.setViewOffset(pleineL, pleineH, x, y, W, Hh);
  camera.updateProjectionMatrix();
  fond.style.backgroundSize = `${pleineL}px ${pleineH}px`;
  fond.style.backgroundPosition = `${-x}px ${-y}px`;
  fond.style.filter = flou > 0.05 ? `blur(${flou}px)` : '';
}
addEventListener('resize', appliquerVue);
// la caméra reste exactement à sa place (pas de « respiration ») : sinon la 3D glisserait sur l'image
aChaqueImage.push(() => { camera.position.copy(POS_CAM); vise.set(0, 0, 0); });
/** Va doucement vers un rectangle de l'image ; flou : le fond devient flou (gros plan). */
function allerPlan(cible, duree = 1200, { flou: f = 0 } = {}) {
  const v0 = { ...vue }, f0 = flou;
  return animer(duree, t => {
    for (const k of ['x', 'y', 'w', 'h']) vue[k] = v0[k] + (cible[k] - v0[k]) * t;
    flou = f0 + (f - f0) * t;
    appliquerVue();
  });
}
/** Un rectangle de l'image (16/9), centré sur un point 3D. */
function rectAutour(p, largeur = 620) {
  const c = versImage(p);
  return { x: c.x - largeur / 2, y: c.y - largeur * 9 / 32, w: largeur, h: largeur * 9 / 16 };
}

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
  let best = 0;
  BOUCLE.forEach((p, i) => { if (p.distanceTo(l.points[0]) < BOUCLE[best].distanceTo(l.points[0])) best = i; });
  l.jonction = best;
  l.dehors = l.bout.clone().sub(l.points[l.points.length - 2]).setY(0).normalize();   // la direction qui s'éloigne de la route
  l.cote = V(-l.dehors.z, 0, l.dehors.x);
  l.centre = l.bout.clone().addScaledVector(l.dehors, 1.5);
}
const DEPART = BOUCLE.reduce((b, p, i) => (p.distanceTo(sol(830, 568)) < BOUCLE[b].distanceTo(sol(830, 568)) ? i : b), 0);

/** Une ombre douce sous un objet (une tache sombre, bien moins coûteuse que de vraies ombres). */
const texOmbre = toile(128, 128, (c, l, h) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, l, h);
});
const matOmbre = new THREE.MeshBasicMaterial({ map: texOmbre, transparent: true, depthWrite: false });
function ombre(parent, lx, lz = lx) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(lx, lz), matOmbre);
  o.rotation.x = -Math.PI / 2; o.position.y = 0.01; o.renderOrder = -1;
  parent.add(o);
  return o;
}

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

/** Un endroit peint sur l'image qu'on peut toucher : un anneau lumineux apparaît quand il faut le toucher. */
function cible2D(px, py, r = 0.5) {
  const g = new THREE.Group();
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 10, 40), new THREE.MeshStandardMaterial({ color: '#ffe14d', emissive: '#ffd21f', emissiveIntensity: 1 }));
  anneau.rotation.x = Math.PI / 2; anneau.position.y = 0.05; anneau.visible = false;
  g.add(anneau);
  g.userData.anneau = anneau;
  g.position.copy(sol(px, py));
  scene.add(g);
  return g;
}

/** Ce qui vit sur la carte : des choses peintes à toucher, et quelques objets 3D (vaches, soleil, maison du chantier). */
const DECORS = {};
function construireCarte() {
  eclairageHDRI('essai3d/textures/artist_workshop_1k.hdr', 0.8);
  scene.background = null;
  rendu.shadowMap.enabled = false;              // pas de vraies ombres : des taches douces sous les objets
  const soleil = new THREE.DirectionalLight('#fff1d6', 2.6);
  soleil.position.set(-6, 12, 7);
  scene.add(soleil);
  scene.add(new THREE.HemisphereLight('#eaf6ff', '#6a8a4a', 1.1));
  appliquerVue();
  DECORS.ville = { maisons: [cible2D(1395, 520, 0.6)] };
  DECORS.ecole = { batiment: cible2D(1010, 700, 0.7) };
  DECORS.station = { pompe: cible2D(230, 385, 0.4) };
  DECORS.magasin = { batiment: cible2D(150, 560, 0.6) };
  DECORS.garage = { batiment: cible2D(470, 720, 0.6) };
  DECORS.montagne = { sapin: cible2D(1235, 140, 0.4) };
  DECORS.ferme = { vaches: [[320, 255, 0.6], [262, 268, -0.4]].map(([x, y, r]) => { const v = vache(); v.position.copy(sol(x, y)); v.rotation.y = r; ombre(v, 0.7, 0.4); scene.add(v); return v; }) };
  const dalle = new THREE.Group();
  maille(new THREE.BoxGeometry(1.0, 0.06, 0.8), mate('#c9ccd3'), [0, 0.03, 0], dalle);
  dalle.position.copy(sol(1420, 385)); scene.add(dalle);
  DECORS.chantier = { maison: dalle };
  // le soleil souriant, qui flotte au-dessus des champs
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
  s.position.copy(sol(600, 175)).add(V(0, 1.6, 0));
  s.lookAt(POS_CAM);
  scene.add(s);
  DECORS.champs = { soleil: s };
}

// ------------------------------------------------------------------ les véhicules

const ECHELLE_V = 0.18;          // les modèles Blender font ~7 unités de long : ~1,3 m dans la ville
const TAILLE_HEROS = 0.3;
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

// ------------------------------------------------------------------ les vues

const VUE_VILLE = { x: 0, y: 0, w: IMG.l, h: IMG.h };
const VUE_CHOIX = { x: 470, y: 250, w: 760, h: 428 };     // le parc au milieu de la boucle
let suivi = null;            // (la caméra ne suit plus le véhicule : on voit tout le village)
/** Plan sur un lieu : le véhicule garé et le décor, en plus grand. */
function planLieu(lieu) {
  const l = LIEUX[lieu];
  return rectAutour(l.bout.clone().addScaledVector(l.dehors, 0.6), 640);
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

// ------------------------------------------------------------------ le trajet sur la route

/** Les points du trajet : du lieu où l'on est (ou d'un point de la boucle) jusqu'au lieu d'arrivée. */
function cheminVers(depuis, lieu) {
  const pts = [];
  let i0;
  if (typeof depuis === 'string') { pts.push(...LIEUX[depuis].points.map(p => p.clone()).reverse()); i0 = LIEUX[depuis].jonction; } else i0 = depuis;
  const i1 = LIEUX[lieu].jonction, n = BOUCLE.length;
  const avant = (i1 - i0 + n) % n, arriere = (i0 - i1 + n) % n;
  const pas = avant <= arriere ? 1 : -1;
  for (let k = 0, i = i0; k <= Math.min(avant, arriere); k++, i = (i + pas + n) % n) pts.push(BOUCLE[i].clone());
  pts.push(...LIEUX[lieu].points.map(p => p.clone()));
  // on enlève les points trop proches (jonctions), sinon la courbe fait des boucles
  const propres = pts.filter((p, k) => k === 0 || p.distanceTo(pts[k - 1]) > 0.05);
  return new THREE.CatmullRomCurve3(propres, false, 'centripetal', 0.3);
}

/** Avance le véhicule le long de la courbe, de la distance d0 à d1 (en mètres). */
function avancerSur(veh, courbe, d0, d1, vitesse = 2.4) {
  const L = courbe.getLength();
  const duree = Math.abs(d1 - d0) / vitesse * 1000;
  let avant = d0, t0 = performance.now();
  return animer(Math.max(duree, 300), e => {
    const d = d0 + (d1 - d0) * e;
    const u = Math.min(0.9999, Math.max(0, d / L));
    courbe.getPointAt(u, veh.v.position);
    veh.v.position.y = 0;
    // il regarde un peu plus loin sur la route, et tourne en douceur (pas de saut dans les virages)
    const loin = Math.min(1, u + 0.45 / L);
    const cible = courbe.getPointAt(loin).setY(0);
    if (loin >= 1) cible.add(courbe.getTangentAt(1).setY(0).normalize().multiplyScalar(0.45));
    const maintenant = performance.now(), dt = Math.min(0.05, (maintenant - t0) / 1000); t0 = maintenant;
    if (cible.distanceToSquared(veh.v.position) > 1e-6) {
      const q0 = veh.v.quaternion.clone();
      veh.v.lookAt(cible);
      const q1 = veh.v.quaternion.clone();
      veh.v.quaternion.copy(q0).slerp(q1, 1 - Math.exp(-10 * dt));
    }
    rouler(veh, d - avant); avant = d;
  });
}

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

/** Le trajet vers un lieu, avec un feu rouge ou un passage piéton en chemin. */
async function rouler_vers(m, lieu, evenement) {
  const veh = m.veh;
  const courbe = cheminVers(m.ici ?? DEPART, lieu);
  const L = courbe.getLength();
  suivi = veh;
  sons.vroum();
  let d = 0;
  const aRetirer = [];
  if (evenement) {
    const dEv = L * 0.5;
    const u = dEv / L;
    const p = courbe.getPointAt(u), t = courbe.getTangentAt(u).setY(0).normalize();
    const droite = V(-t.z, 0, t.x);
    if (evenement === 'feu') {
      const feu = temporaire(feuTricolore());
      aRetirer.push(feu);
      feu.position.copy(p).addScaledVector(droite, 0.75);
      feu.lookAt(feu.position.clone().sub(t));
      await avancerSur(veh, courbe, d, dEv - 0.9); d = dEv - 0.9;
      await allerPlan(rectAutour(p, 700), 800);
      montrerMot('Stop !');
      await dire('m3_feu_rouge');
      let rouge = true;
      const attendreVert = e => { if (rouge && e.isPrimary) dire('m3_feu_attend', { consigne: false }); };
      rendu.domElement.addEventListener('pointerdown', attendreVert);
      await attendre(3500);
      rouge = false;
      rendu.domElement.removeEventListener('pointerdown', attendreVert);
      feu.etat('vert');
      sons.succes();
      await toucher([feu], 'm3_feu_vert');
      sons.vroum();
    } else {
      // le passage piéton : des bandes blanches sur la route, deux piétons traversent
      const zebre = temporaire(new THREE.Group());
      aRetirer.push(zebre);
      for (let k = -3; k <= 3; k++) {
        const b = maille(new THREE.BoxGeometry(0.1, 0.012, 0.5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0, 0.02, 0], zebre);
        b.position.addScaledVector(droite, k * 0.15);
      }
      zebre.position.copy(p);
      zebre.lookAt(p.clone().add(t));
      await avancerSur(veh, courbe, d, dEv - 1.0); d = dEv - 1.0;
      await allerPlan(rectAutour(p, 700), 800);
      montrerMot('Piétons');
      sansAttendre(dire('m3_pietons'));
      const gens = [{ tshirt: '#ff8ad1', short: '#7a4bd6', cheveux: '#e8b04a' }, { tshirt: '#7fd65a', short: '#2f5fb3', cheveux: '#2b1a10', peau: '#c98a5a' }]
        .map(c => temporaire(creerHeros(TAILLE_HEROS, { couleurs: c }).groupe));
      await Promise.all(gens.map((g, k) => attendre(k * 500).then(() => {
        const a = p.clone().addScaledVector(droite, -1.1), b = p.clone().addScaledVector(droite, 1.1);
        g.lookAt(b.clone().setY(g.position.y));
        return animer(2600, e => {
          g.position.lerpVectors(a, b, e);
          g.position.y = Math.abs(Math.sin(e * Math.PI * 8)) * 0.03;
          g.lookAt(V(b.x, g.position.y, b.z));
        }, x => x);
      })));
      gens.forEach(g => { g.visible = false; });
      const fl = temporaire(fleche3d(), veh.v);
      fl.position.set(0, veh.taille.y + 0.25, 0.2);
      await toucher([fl], 'm3_repartir');
      fl.visible = false;
      sons.vroum();
    }
  }
  if (evenement) sansAttendre(allerPlan(VUE_VILLE, 900));
  await avancerSur(veh, courbe, d, L);
  aRetirer.forEach(o => o.removeFromParent());
  suivi = null;
  // garé, tourné vers la route (prêt à repartir)
  m.ici = lieu;
  sons.succes();
  montrerMot(LIEUX[lieu].mot);
  await allerPlan(planLieu(lieu), 1200);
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
    /** Va à un lieu : vue de la ville, le lieu brille, l'enfant le touche, le véhicule y roule. */
    async carte(lieu, { evenement = null } = {}) {
      if (ESSAI_AUTO) console.log('carte', lieu, evenement);
      await allerPlan(VUE_VILLE, 1500);
      const r = repere(lieu);
      await toucher([r], `m3_aller_${lieu}`);
      r.enlever();
      await rouler_vers(m, lieu, evenement);
    },
    /** Un point près du véhicule garé (avant = vers le décor, cote = sur le côté). */
    pres(avant, cote = 0, y = 0) {
      const l = LIEUX[m.ici];
      return l.bout.clone().addScaledVector(l.dehors, avant).addScaledVector(l.cote, cote).add(V(0, y, 0));
    },
    /** Pose un objet près du véhicule garé (retiré à la fin de la mission). */
    poserPres(o, avant, cote = 0) {
      temporaire(o).position.copy(m.pres(avant, cote));
      o.rotation.y = Math.random() * 6;
      return o;
    },
    /** Un objet saute dans la benne (et roule ensuite avec le véhicule). */
    async dansBenne(o) {
      const k = m.charge.length;
      const cible = veh.cargaison.localToWorld(V(((k % 3) - 1) * 1.0, Math.floor(k / 3) * 0.7, 0));
      await voler(o, cible, o.quaternion.clone(), 600, 0.6);
      veh.cargaison.attach(o);
      m.charge.push(o);
      sons.chargement();
    },
    /** Vide la benne vers un point. */
    async viderVers(point, { garder = false } = {}) {
      const objs = m.charge.splice(0);
      await Promise.all(objs.map((o, k) => attendre(k * 150).then(() => {
        scene.attach(o);
        return voler(o, point.clone().add(V((k % 3 - 1) * 0.22, 0, Math.floor(k / 3) * 0.2)), o.quaternion.clone(), 650, 0.5);
      }).then(() => { if (!garder) o.visible = false; })));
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
    const maisonChantier = DECORS.chantier.maison;
    const couleurs = ['#ff8a7a', '#ffd166', '#7ab8ff'];
    let etages = 0;
    for (const [i, mat] of mats.entries()) {
      await m.carte('carriere', { evenement: i === 0 ? 'feu' : null });
      const pile = [0, 1, 2].map(k => m.poserPres(mat.fab(), 1.0, 0.9 + (k - 1) * 0.3));
      const etiq = etiquette(mat.mot, pile[1], [0, -0.1, 0], { couleur: '#8a5a3a' });
      await toucher(pile, `m3_camion_charger_${mat.id}`);
      etiq.enlever();
      montrerMot(mat.mot);
      for (const o of pile) await m.dansBenne(o);
      await dire('m3_camion_charge');

      await m.carte('chantier');
      await toucher([m.veh.v], 'm3_camion_vider');
      // la benne se lève, le chargement glisse vers la maison, puis la benne redescend
      const benne = m.veh.art.benne;
      await animer(700, e => { benne.rotation.x = -0.9 * e; });
      sons.chargement();
      await m.viderVers(maisonChantier.localToWorld(V(0, 0.2 + etages * 0.35, 0)));
      animer(700, e => { benne.rotation.x = -0.9 * (1 - e); });
      const etage = maille(new THREE.BoxGeometry(0.9, 0.35, 0.7), laque(couleurs[etages]), [0, 0.06 + 0.175 + etages * 0.35, 0], maisonChantier);
      [-0.25, 0.25].forEach(x => maille(new THREE.BoxGeometry(0.16, 0.14, 0.02), VITRE, [x, 0, 0.36], etage));
      temporaires.push(etage);
      etages++;
      etage.scale.setScalar(0.01);
      await animer(500, e => etage.scale.setScalar(0.01 + e * 0.99));
      sons.succes();
      await dire('m3_camion_vide');
    }
    // la maison est finie : un toit et un drapeau
    const toit = toitPrisme(1.05, 0.4, 0.85, laque('#e2474f'));
    toit.position.y = 0.06 + etages * 0.35;
    maisonChantier.add(toit); temporaires.push(toit);
    const drapeau = new THREE.Group();
    maille(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), mate('#4a4e59'), [0, 0.25, 0], drapeau);
    maille(new THREE.PlaneGeometry(0.25, 0.16), new THREE.MeshStandardMaterial({ color: '#3fd65a', side: THREE.DoubleSide }), [0.13, 0.42, 0], drapeau);
    drapeau.position.y = toit.position.y + 0.38;
    maisonChantier.add(drapeau); temporaires.push(drapeau);
    sauter(maisonChantier);
    const etiq = etiquette('Maison', maisonChantier, [0, 1.6, 0], { couleur: '#e2474f' });
    await m.fin('m3_camion_fin');
    etiq.enlever();
  },

  // 🚌 « Le tour des villages »
  async bus(m) {
    await dire('m3_bus_assis');
    const arrets = [
      { lieu: 'ville', gens: [{ tshirt: '#ff8ad1', short: '#7a4bd6', cheveux: '#e8b04a' }, { tshirt: '#ffd23f', short: '#4a4e59', cheveux: '#2b1a10', peau: '#c98a5a' }], evenement: 'pieton' },
      { lieu: 'montagne', gens: [{ tshirt: '#ffffff', short: '#2f5fb3', cheveux: '#d9d9d9' }, { tshirt: '#a98bff', short: '#ff8ad1', cheveux: '#a8552a' }], evenement: null },
      { lieu: 'champs', gens: [{ tshirt: '#7fd65a', short: '#8a5a3a', cheveux: '#c9c9c9', peau: '#f0c08a' }], evenement: 'feu' },
    ];
    const passagers = [];
    for (const a of arrets) {
      await m.carte(a.lieu, { evenement: a.evenement });
      const gens = a.gens.map((c, k) => {
        const p = creerHeros(TAILLE_HEROS, { couleurs: c });
        m.poserPres(p.groupe, 0.2, 0.9 + k * 0.4);
        p.groupe.lookAt(m.veh.v.position.clone().setY(0));
        p.groupe.userData.perso = p;
        return p.groupe;
      });
      await tous(gens, gens.length > 1 ? 'm3_bus_monter' : 'm3_bus_monter_un', async g => {
        const p = g.userData.perso;
        const place = m.veh.places[passagers.length];
        const hanche = p.asseoir(true);
        const cible = m.veh.v.localToWorld(place.clone().add(V(0, -hanche, 0)));
        await voler(g, cible, m.veh.v.getWorldQuaternion(new THREE.Quaternion()), 700, 0.4);
        m.veh.v.attach(g);
        passagers.push(p);
        p.jouer('coucou', { fois: true });
        sons.succes();
        await dire('m3_bonjour');
      });
    }
    await m.carte('ville');
    await toucher([m.veh.v], 'm3_bus_porte');
    const porte = m.veh.art.porte;
    await animer(500, e => { porte.position.z += (-0.17 * e - (porte.userData.ouv || 0)); porte.userData.ouv = -0.17 * e; });
    sansAttendre(dire('m3_bus_merci'));
    await Promise.all(passagers.map((p, k) => attendre(k * 250).then(async () => {
      scene.attach(p.groupe);
      p.asseoir(false);
      await voler(p.groupe, m.pres(0.3, 0.8 + k * 0.35), p.groupe.quaternion.clone(), 700, 0.4);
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
    await m.carte('chantier', { evenement: 'feu' });
    await dire('m3_pelle_attention');
    // le sol à creuser, devant la pelleteuse
    const zone = m.poserPres(new THREE.Group(), 0.9, -0.2);
    zone.rotation.y = 0;
    const terrain = maille(new THREE.CircleGeometry(0.6, 40), mate('#c49a6c'), [0, 0.012, 0], zone);
    terrain.rotation.x = -Math.PI / 2; terrain.castShadow = false;
    const terre = m.poserPres(tasDe('#a8703f', 0.25), 1.6, 0.7);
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
          const local = zone.worldToLocal(p.clone());
          local.clampLength(0, 0.5);
          const trou = maille(new THREE.CircleGeometry(0.09, 24), mate('#5a3a1a'), [local.x, 0.016, local.z], zone);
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

    await m.carte('carriere');
    const cailloux = [0, 1, 2].map(k => m.poserPres(caillou(1.4), 1.0, 0.8 + (k - 1) * 0.35));
    const montagne = m.poserPres(tasDe('#9aa0ad', 0.25), 1.6, 0.2);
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
    const foin = [0, 1, 2].map(k => m.poserPres(botte(), 0.9, -0.6 + k * 0.6));
    await tous(foin, 'm3_pick_foin', async o => { await m.dansBenne(o); sons.succes(); });
    await m.carte('ferme');
    await toucher([m.veh.v], 'm3_pick_livrer_foin');
    await m.viderVers(m.pres(0.9, 0.8), { garder: true });
    DECORS.ferme.vaches.forEach(v => sauter(v));
    await dire('m3_pick_meuh');

    await m.carte('champs');
    const legumes = [['#ff8a1f', 'carotte'], ['#ff3b4e', 'tomate'], ['#c9a46a', 'patate']].map(([c, f], k) => m.poserPres(cagette(c, f), 0.9, -0.6 + k * 0.6));
    await tous(legumes, 'm3_pick_legumes', async o => { await m.dansBenne(o); sons.succes(); });
    await m.carte('magasin');
    await toucher([m.veh.v], 'm3_pick_livrer_legumes');
    await m.viderVers(DECORS.magasin.batiment.position.clone().add(V(0, 0.2, 0)));
    sauter(DECORS.magasin.batiment);
    await dire('m3_pick_merci');
    await m.fin('m3_pick_fin');
  },

  // 🚗 « La journée en voiture »
  async voiture(m) {
    await m.carte('station', { evenement: 'feu' });
    await toucher([DECORS.station.pompe], 'm3_voit_pompe');
    sons.glouglou();
    await attendre(500);
    sons.glouglou();
    montrerMot('Glou glou');
    await dire('m3_voit_plein');

    await m.carte('ecole', { evenement: 'pieton' });
    await toucher([m.veh.v], 'm3_voit_porte');
    const enfant = creerHeros(TAILLE_HEROS, { couleurs: { tshirt: '#ff8ad1', short: '#ffd23f', cheveux: '#a8552a' } });
    temporaire(enfant.groupe).position.copy(m.pres(0, 0.5));
    const porte = DECORS.ecole.batiment.position.clone();
    enfant.groupe.lookAt(porte.clone().setY(0));
    await animer(1300, e => { enfant.groupe.position.lerpVectors(m.pres(0, 0.5), porte.clone().lerp(m.pres(0, 0.5), 0.35), e); enfant.groupe.position.y = Math.abs(Math.sin(e * Math.PI * 6)) * 0.03; });
    enfant.jouer('coucou', { fois: true });
    sauter(DECORS.ecole.batiment, 0.06);
    await dire('m3_voit_bonne_journee');

    await m.carte('magasin');
    const caddie = new THREE.Group();
    maille(new THREE.BoxGeometry(0.34, 0.2, 0.24), laque('#c9d6ea', { metalness: 0.6, roughness: 0.3 }), [0, 0.26, 0], caddie);
    [[-0.13, -0.09], [0.13, -0.09], [-0.13, 0.09], [0.13, 0.09]].forEach(([x, z]) => maille(new THREE.SphereGeometry(0.03, 12, 8), mate('#2b2e36'), [x, 0.03, z], caddie));
    maille(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), laque('#ff4d5e'), [-0.2, 0.36, 0], caddie).rotation.x = Math.PI / 2;
    m.poserPres(caddie, 0.3, 1.1);
    const courses = [
      maille(new THREE.ConeGeometry(0.04, 0.18, 12), laque('#ff8a1f'), [0, 0.04, 0], new THREE.Group()).parent,
      maille(new THREE.SphereGeometry(0.07, 20, 14), laque('#ff3b4e'), [0, 0.07, 0], new THREE.Group()).parent,
      maille(new THREE.CapsuleGeometry(0.05, 0.14, 6, 14), laque('#e0a860'), [0, 0.05, 0], new THREE.Group()).parent,
    ];
    courses[0].children[0].rotation.z = Math.PI / 2;
    courses[2].children[0].rotation.z = Math.PI / 2;
    courses.forEach((c, k) => m.poserPres(c, 1.0, -0.2 + k * 0.4));
    await tous(courses, 'm3_voit_courses', async (c, k) => {
      await voler(c, caddie.position.clone().add(V((k - 1) * 0.08, 0.36, 0)), c.quaternion.clone(), 550, 0.4);
      sauter(caddie, 0.05);
      sons.succes();
    });
    await m.bravo();

    await m.carte('garage');
    const meca = creerHeros(TAILLE_HEROS, { couleurs: { tshirt: '#2f5fb3', short: '#2f5fb3', cheveux: '#2b2e36' } });
    temporaire(meca.groupe).position.copy(m.pres(0.4, 0.8));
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
    const s = DECORS.montagne.sapin;
    const oiseau = temporaire(new THREE.Group());
    maille(new THREE.SphereGeometry(0.06, 16, 12), laque('#4aa8ff'), [0, 0, 0], oiseau);
    maille(new THREE.ConeGeometry(0.015, 0.04, 8), laque('#ffa53a'), [0, 0, 0.07], oiseau).rotation.x = Math.PI / 2;
    oiseau.position.copy(s.position).add(V(0.1, 0.75, 0.15));
    await toucher([s], 'm3_moto_sapin');
    animer(800, (_, t) => { s.rotation.z = Math.sin(t * Math.PI * 4) * 0.12 * (1 - t); }, x => x);
    sons.etoile();
    const p0 = oiseau.position.clone();
    sansAttendre(animer(1600, e => { oiseau.position.copy(p0).add(V(e * 2, e * 2.5, -e)); oiseau.scale.y = 1 + Math.sin(e * 40) * 0.3; }));
    await dire('m3_moto_oiseau');

    await m.carte('ferme');
    const vache1 = DECORS.ferme.vaches[0];
    await toucher([vache1], 'm3_moto_vache');
    sauter(vache1);
    await dire('m3_moto_meuh');

    await m.carte('champs');
    await allerPlan(rectAutour(DECORS.champs.soleil.position, 760), 900);
    await toucher([DECORS.champs.soleil], 'm3_moto_soleil');
    sauter(DECORS.champs.soleil, 0.2);
    lancerConfettis(DECORS.champs.soleil.position.clone());
    sons.etoile();
    await dire('m3_moto_soleil_ok');

    await m.carte('ville');
    const maisonV = DECORS.ville.maisons[0];
    await toucher([maisonV], 'm3_moto_maison');
    sauter(maisonV);
    lancerConfettis(maisonV.position.clone().add(V(0, 0.8, 0)));
    await dire('m3_moto_maison_ok');
    await m.fin('m3_moto_fin');
  },

  // 🏎️ « La grande course » (sur la boucle de la ville)
  async f1(m) {
    const veh = m.veh;
    const iDepart = DEPART;
    const pD = BOUCLE[iDepart];
    // la ligne de départ à damier, le portique et ses 5 feux
    const damier = toile(256, 64, (c, l, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#ffffff' : '#2b2e36'; c.fillRect(x * 16, y * 16, 16, 16); } });
    const ligne = temporaire(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.25), new THREE.MeshBasicMaterial({ map: damier })));
    ligne.rotation.x = -Math.PI / 2; ligne.position.copy(pD).setY(0.025);
    const portique = temporaire(new THREE.Group());
    [-0.75, 0.75].forEach(x => maille(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 12), laque('#ffffff'), [x, 0.8, 0], portique));
    maille(new THREE.BoxGeometry(1.7, 0.22, 0.14), laque('#2b2e36'), [0, 1.55, 0], portique);
    const lampes = [0, 1, 2, 3, 4].map(k => {
      const mt = new THREE.MeshStandardMaterial({ color: '#444', emissive: '#ff3b4e', emissiveIntensity: 0 });
      maille(new THREE.SphereGeometry(0.06, 16, 12), mt, [-0.5 + k * 0.25, 1.55, 0.08], portique);
      return mt;
    });
    portique.position.copy(pD).add(V(0, 0, -0.6));
    portique.lookAt(pD.clone().add(V(0, 0, 3)));
    // le stand : une tente rayée, à l'intérieur de la boucle
    const stand = temporaire(new THREE.Group());
    const rayures = toile(256, 64, (c, l, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff2d3d'; c.fillRect(i * l / 8, 0, l / 8, h); } });
    maille(new THREE.BoxGeometry(1.3, 0.06, 0.9), new THREE.MeshStandardMaterial({ map: rayures }), [0, 0.9, 0], stand);
    [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]].forEach(([x, z]) => maille(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), laque('#ffffff'), [x, 0.45, z], stand));
    const posStand = pD.clone().add(V(-2.0, 0, -1.3));
    stand.position.copy(posStand);
    // la voiture sur la ligne
    veh.v.position.copy(pD).add(V(0.7, 0, 0));
    veh.v.lookAt(pD.clone().add(V(-1, 0, 0)));
    await allerPlan(rectAutour(pD, 640), 1400);

    // 1. les feux de départ
    await toucher([portique], 'm3_f1_feux');
    for (const l of lampes) { l.emissiveIntensity = 2.5; l.color.set('#ff3b4e'); sons.bip(); await attendre(650); }
    lampes.forEach(l => { l.emissive.set('#3fd65a'); l.color.set('#3fd65a'); });
    sons.bip(true);
    montrerMot('Partez !');
    sansAttendre(dire('m3_f1_partez'));
    sons.vroum();

    // 2. un tour de piste : toucher la voiture la fait accélérer
    const tour = (vitesse = 4.2) => {
      const n = BOUCLE.length;
      const pts = [];
      for (let k = 0; k <= n; k += 2) pts.push(BOUCLE[(iDepart - k + n * 2) % n].clone());   // dans le sens où elle regarde
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3);
      suivi = veh;
      const vroum = e => { if (e.isPrimary) { sons.vroum(); lancerConfettis(veh.v.position.clone().add(V(0, 0.3, 0))); } };
      rendu.domElement.addEventListener('pointerdown', vroum);
      return avancerSur(veh, c, 0, c.getLength(), vitesse).then(() => { rendu.domElement.removeEventListener('pointerdown', vroum); suivi = null; });
    };
    veh.v.position.copy(pD);
    await allerPlan(VUE_VILLE, 900);
    await tour();

    // 3. au stand : changer les 4 pneus
    await dire('m3_f1_stand');
    await allerPlan(rectAutour(posStand, 600), 1000);
    await toucher([stand], 'm3_f1_stand_touche');
    sons.vroum();
    const p0 = veh.v.position.clone();
    await animer(1300, e => { veh.v.position.lerpVectors(p0, posStand.clone().add(V(0, 0, 0.9)), e); rouler(veh, 0.05); });
    veh.v.lookAt(veh.v.position.clone().add(V(1, 0, 0)));
    let n = 0;
    await tous(veh.art.roues, 'm3_f1_pneus', async r => {
      montrerMot(String(++n));
      await animer(500, e => { r.rotation.x += 0.4; r.scale.setScalar(1 + Math.sin(e * Math.PI) * 0.3); });
      sons.succes();
    });
    const feu = temporaire(feuTricolore());
    feu.position.copy(posStand).add(V(0.9, 0, 0.6));
    feu.etat('vert');
    await toucher([feu], 'm3_f1_sortie');
    sons.vroum();
    const p1 = veh.v.position.clone();
    await animer(1000, e => { veh.v.position.lerpVectors(p1, pD, e); rouler(veh, 0.05); });
    veh.v.lookAt(pD.clone().add(V(-1, 0, 0)));

    // 4. le dernier tour, le drapeau à damier et la coupe
    await allerPlan(VUE_VILLE, 900);
    await tour(4.8);
    const coupe = temporaire(new THREE.Group());
    const profil = [[0, 0], [0.12, 0], [0.12, 0.03], [0.04, 0.06], [0.03, 0.18], [0.06, 0.22], [0.14, 0.3], [0.16, 0.42], [0.14, 0.44]].map(([x, y]) => new THREE.Vector2(x, y));
    maille(new THREE.LatheGeometry(profil, 40), new THREE.MeshPhysicalMaterial({ color: '#ffcc33', metalness: 1, roughness: 0.18 }), [0, 0, 0], coupe);
    coupe.position.copy(pD).add(V(0, 1.6, -0.6));
    coupe.scale.setScalar(1.6);
    const drapeau = temporaire(new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshStandardMaterial({ map: damier, side: THREE.DoubleSide })));
    drapeau.position.copy(pD).add(V(-0.9, 1.3, -0.6));
    animer(3000, (_, t) => { drapeau.rotation.y = Math.sin(t * 30) * 0.4; coupe.rotation.y = t * 6; }, x => x);
    await allerPlan(rectAutour(pD.clone().add(V(0, 1.0, 0)), 640), 900);
    await m.fin('m3_f1_fin');
  },
};

// ------------------------------------------------------------------ l'écran du choix

const vehicules = {};
let heros;
async function choisir() {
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
  temporaires.forEach(o => o.removeFromParent());
  temporaires = [];
  [heros.os, heros.mainG, heros.mainD].forEach(n => [...n.children].forEach(c => { if (!c.name && c.type === 'Group' && !c.isMesh && c.userData.protection !== false) { /* rien */ } }));
  heros.groupe.visible = false;
  scene.attach(heros.groupe);
  veh.art.roues?.forEach(r => { r.scale.setScalar(1); });
  if (veh.art.porte) { veh.art.porte.position.z -= veh.art.porte.userData.ouv || 0; veh.art.porte.userData.ouv = 0; }
  suivi = null;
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
