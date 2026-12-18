// Le chamboule-tout en 3D : un stand de fête foraine, des pyramides de boîtes sur le comptoir.
// L'enfant touche où il veut : la balle part du bas de l'écran (c'est lui qui lance) vers ce point. Les boîtes touchées
// volent, rebondissent sur le fond du stand et retombent sur l'étagère ou par terre ; celles qui n'ont plus rien dessous tombent aussi.
// Toutes tombées → « Bravo ! », confettis, puis une nouvelle pyramide (5 pyramides, puis d'autres couleurs).
import {
  THREE, surInactivite, rendu, scene, camera, vise, attendre, animer, allerPlan, montrerMot, matiere, boite,
  lancerConfettis, aChaqueImage, boucle, eclairageHDRI,
  LEGER, OMBRE,
} from './moteur.js';
import { sons, debloquer, jouerMusique } from '../js/sons.js';
import { dire, repeter } from '../js/voix.js';

// ------------------------------------------------------------------ le stand

// Un stand profond : on joue depuis l'avant (la caméra = les yeux de l'enfant), les boîtes sont tout au fond, sur une étagère.
const STAND = { x: 1.8, zFond: -3.0, zAvant: 0.9, haut: 2.9 };     // côtés, mur du fond, devant, hauteur
const ETAGERE = { y: 0.9, z1: -2.95, z2: -2.15 };                  // dessus de l'étagère du fond
const Z_PYRAMIDE = -2.55;
const PLAN = { pos: new THREE.Vector3(0, 1.5, 1.7), cible: new THREE.Vector3(0, 1.3, -2.55) };

/** Une texture dessinée à la main sur une toile (rayures, étiquettes…). */
function toile(l, h, dessin) {
  const c = document.createElement('canvas');
  c.width = l; c.height = h;
  dessin(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = LEGER ? 2 : 8;
  return t;
}
const laque = (couleur, extra = {}) => new THREE.MeshPhysicalMaterial({ color: couleur, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.1, ...extra });

function construireStand() {
  eclairageHDRI();
  scene.background = new THREE.Color('#ffe8cc');
  const soleil = new THREE.DirectionalLight('#fff1d6', 2.6);
  soleil.position.set(1.2, 5, 2.5);
  soleil.target.position.set(0, 1, -2.4);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(OMBRE, OMBRE);
  Object.assign(soleil.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -3, near: 0.5, far: 12 });
  soleil.shadow.bias = -0.0004;
  soleil.shadow.radius = 4;
  scene.add(soleil, soleil.target);
  scene.add(new THREE.HemisphereLight('#fff8ee', '#a07850', 0.7));
  const lampe = new THREE.PointLight('#fff0dd', 6, 7, 1.4);
  lampe.position.set(0, 2.5, -1.6);
  scene.add(lampe);

  // le plancher du stand
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), matiere('wood_floor', { repete: 5 }));
  sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);

  // le fond : des rayures rouges et blanches, et le nom du jeu peint en haut
  const rayures = toile(1024, 768, (c, l, h) => {
    for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff5a6e'; c.fillRect(i * l / 12, 0, l / 12, h); }
    c.fillStyle = '#2f5fb3'; c.beginPath(); c.roundRect(212, 40, 600, 110, 55); c.fill();
    c.font = '700 60px Bulle, system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffffff'; c.fillText('CHAMBOULE-TOUT', l / 2, 98);
  });
  const fond = boite(STAND.x * 2, STAND.haut, 0.05, new THREE.MeshPhysicalMaterial({ map: rayures, roughness: 0.6, clearcoat: 0.2 }), [0, STAND.haut / 2, STAND.zFond - 0.025]);
  fond.castShadow = false;
  // les côtés, sur toute la profondeur (les boîtes rebondissent dessus)
  const profondeur = STAND.zAvant - STAND.zFond;
  [-1, 1].forEach(c => {
    const cote = boite(0.05, STAND.haut, profondeur, laque('#ffd23f'), [c * (STAND.x + 0.025), STAND.haut / 2, STAND.zFond + profondeur / 2]);
    cote.castShadow = false;
    boite(0.12, STAND.haut, 0.12, laque('#2f5fb3'), [c * (STAND.x + 0.06), STAND.haut / 2, STAND.zAvant]);
  });
  // l'étagère du fond, avec sa bande peinte
  const bois = matiere('oak_veneer_01', { vernis: 0.6, relief: 1.4 });
  boite(STAND.x * 2, 0.08, ETAGERE.z2 - ETAGERE.z1 + 0.05, bois, [0, ETAGERE.y - 0.04, (ETAGERE.z1 + ETAGERE.z2) / 2]);
  const devant = toile(1024, 128, (c, l, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ffd23f' : '#ff4d5e'; c.fillRect(i * l / 16, 0, l / 16, h); } });
  boite(STAND.x * 2, ETAGERE.y - 0.08, 0.05, new THREE.MeshPhysicalMaterial({ map: devant, roughness: 0.4, clearcoat: 0.5 }), [0, (ETAGERE.y - 0.08) / 2, ETAGERE.z2]);

  // le lambrequin (le bord festonné du toit) et les ampoules, en haut de l'écran
  const couleurs = ['#ff4d5e', '#ffd23f', '#2fb8ff', '#7fd65a'];
  for (let i = 0; i < 16; i++) {
    const x = -1.87 + i * 0.25;
    const feston = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24, Math.PI, Math.PI), laque(couleurs[i % 4], { side: THREE.DoubleSide }));
    feston.position.set(x, 2.25, -0.4);
    scene.add(feston);
    const ampoule = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3b0' }));
    ampoule.position.set(x, 2.12, -0.38);
    scene.add(ampoule);
  }
  boite(STAND.x * 2 + 0.2, 0.3, 0.06, laque('#ff4d5e'), [0, 2.4, -0.4]);
}

// ------------------------------------------------------------------ les boîtes

// Chaque boîte : [colonne (en largeurs de boîte, 0 = centre), rangée (0 = posée sur le comptoir), type]
// type : c = conserve, p = carton, s = surprise
const PYRAMIDES = [
  { taille: 150, boites: [[-0.5, 0, 'c'], [0.5, 0, 'c'], [0, 1, 'c']] },
  { taille: 140, boites: [[-1, 0, 'c'], [0, 0, 'c'], [1, 0, 'c'], [-0.5, 1, 'c'], [0.5, 1, 'c'], [0, 2, 'c']] },
  { taille: 140, boites: [[-2, 0, 'p'], [-1, 0, 'p'], [-2, 1, 'p'], [-1, 1, 'p'], [1.5, 0, 'c'], [1.5, 1, 'c']] },
  { taille: 120, boites: [[-1.5, 0, 'c'], [-0.5, 0, 'c'], [0.5, 0, 'c'], [1.5, 0, 'c'], [-1, 1, 'c'], [0, 1, 'c'], [1, 1, 'c'], [-0.5, 2, 'c'], [0.5, 2, 'c'], [0, 3, 's']] },
  { taille: 120, boites: [[-1.5, 0, 'p'], [-0.5, 0, 'c'], [0.5, 0, 's'], [1.5, 0, 'p'], [-1, 1, 'c'], [0, 1, 'p'], [1, 1, 'c'], [-0.5, 2, 's'], [0.5, 2, 'c'], [0, 3, 'p']] },
];
const TEINTES = [['#ff4d5e', '#ffd23f'], ['#2fb8ff', '#ffffff'], ['#7fd65a', '#ffef5a'], ['#a98bff', '#ffc2e0']];

const metal = new THREE.MeshPhysicalMaterial({ color: '#dfe4ec', metalness: 1, roughness: 0.18 });
function conserve(B, [c1, c2]) {
  const etiq = toile(512, 256, (c, l, h) => {
    c.fillStyle = c1; c.fillRect(0, 0, l, h);
    c.fillStyle = c2; c.fillRect(0, h * 0.38, l, h * 0.24);
    c.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(l * (i + 0.5) / 3, h * 0.5, h * 0.16, 0, 7); c.fill(); }
    c.fillStyle = c1;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(l * (i + 0.5) / 3, h * 0.5, h * 0.08, 0, 7); c.fill(); }
  });
  const g = new THREE.Group();
  const r = B * 0.42;
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(r, r, B * 0.86, 40), new THREE.MeshPhysicalMaterial({ map: etiq, roughness: 0.3, clearcoat: 0.8 }));
  g.add(corps);
  [-1, 1].forEach(s => {
    const bord = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r * 0.97, B * 0.07, 40), metal);
    bord.position.y = s * B * 0.465; g.add(bord);
  });
  return g;
}
function carton(B) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(B * 0.92, B * 0.92, B * 0.92), new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.85 })));
  const scotch = new THREE.Mesh(new THREE.BoxGeometry(B * 0.2, B * 0.93, B * 0.93), new THREE.MeshPhysicalMaterial({ color: '#f2d8a8', roughness: 0.3, clearcoat: 0.6 }));
  g.add(scotch);
  return g;
}
function cadeau(B) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(B * 0.9, B * 0.9, B * 0.9), laque('#ff8ad1')));
  const ruban = laque('#ffd23f');
  g.add(new THREE.Mesh(new THREE.BoxGeometry(B * 0.16, B * 0.91, B * 0.91), ruban));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(B * 0.91, B * 0.91, B * 0.16), ruban));
  [-1, 1].forEach(s => {
    const noeud = new THREE.Mesh(new THREE.TorusGeometry(B * 0.1, B * 0.035, 12, 24), ruban);
    noeud.position.set(s * B * 0.09, B * 0.5, 0); noeud.rotation.y = Math.PI / 2; noeud.rotation.x = s * 0.5;
    g.add(noeud);
  });
  return g;
}

// ------------------------------------------------------------------ la balle

const texBalle = toile(256, 128, (c, l, h) => {
  ['#ff4d5e', '#ffffff', '#2fb8ff', '#ffd23f', '#ffffff', '#7fd65a'].forEach((coul, i) => { c.fillStyle = coul; c.fillRect(i * l / 6, 0, l / 6 + 1, h); });
});
function balle() {
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 20), new THREE.MeshPhysicalMaterial({ map: texBalle, roughness: 0.3, clearcoat: 0.8 }));
  b.castShadow = true;
  return b;
}

// ------------------------------------------------------------------ le jeu

let niveau = 0, boites = [], balles = [], tombees = 0, rates = 0, fini = true;

function nouvellePyramide() {
  const p = PYRAMIDES[niveau % PYRAMIDES.length];
  const teinte = TEINTES[Math.floor(niveau / PYRAMIDES.length) % TEINTES.length];
  const B = p.taille / 150 * 0.36;
  boites.forEach(b => scene.remove(b.objet));
  boites = p.boites.map(([col, rang, type], i) => {
    const objet = type === 'c' ? conserve(B, teinte) : type === 'p' ? carton(B) : cadeau(B);
    objet.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const ty = ETAGERE.y + rang * B * 0.93 + B * 0.465;
    const b = {
      objet, type, rang, B, x: col * B * 1.04, ty,
      v: new THREE.Vector3(), w: new THREE.Vector3(), etat: 'arrivee', repos: 0,
    };
    objet.position.set(b.x, ty + 1.2 + rang * 0.25 + i * 0.08, Z_PYRAMIDE);
    objet.rotation.y = (Math.random() - 0.5) * 0.3;
    scene.add(objet);
    return b;
  });
  tombees = 0;
  fini = false;
}

// Une boîte qui n'a plus rien dessous tombe aussi.
function verifierAppuis() {
  let change = true;
  while (change) {
    change = false;
    for (const b of boites) {
      if (b.etat !== 'pose' || b.rang === 0) continue;
      const dessous = boites.filter(d => d.etat === 'pose' && d.rang === b.rang - 1 && Math.abs(d.x - b.x) < b.B * 0.95);
      const appui = dessous.some(d => Math.abs(d.x - b.x) < b.B * 0.3)
        || (dessous.some(d => d.x < b.x) && dessous.some(d => d.x > b.x));
      if (!appui) { faireTomber(b, new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.6, -0.8)); change = true; }
    }
  }
}

function faireTomber(b, v) {
  b.etat = 'tombe';
  b.v.copy(v);
  b.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14);
}

/** Lance une balle vers le point touché (x, y à l'écran). */
const rayon = new THREE.Raycaster();
const planPyramide = new THREE.Plane(new THREE.Vector3(0, 0, 1), -Z_PYRAMIDE);
function lancer(e) {
  if (fini || balles.filter(b => b.etat === 'vole').length >= 4) return;   // seulement les balles encore en l'air
  const souris = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayon.setFromCamera(souris, camera);
  const cible = new THREE.Vector3();
  // là où le doigt vise : une boîte (si le rayon en traverse une), sinon le plan de la pyramide
  const posees = boites.filter(b => b.etat === 'pose' || b.etat === 'arrivee');
  const vise3d = rayon.intersectObjects(posees.map(b => b.objet), true)[0];
  if (vise3d) cible.copy(vise3d.point);
  else if (!rayon.ray.intersectPlane(planPyramide, cible)) return;
  // Aide discrète : après 3 balles ratées, la suivante va vers la boîte la plus proche
  if (rates >= 3 && posees.length) cible.copy(plusProche(posees, cible).objet.position);
  // la balle part du bas de l'écran, comme si c'était l'enfant qui la lançait
  const depart = camera.localToWorld(new THREE.Vector3(0.12, -0.32, -0.45));
  const m = balle();
  m.position.copy(depart);
  scene.add(m);
  const duree = Math.max(0.28, depart.distanceTo(cible) / 11);   // vite : environ 11 m/s
  balles.push({ m, depart, cible, t: 0, duree, etat: 'vole', v: new THREE.Vector3() });
  sons.lancer();
}

function plusProche(liste, p) {
  let m = null, md = Infinity;
  for (const b of liste) { const d = b.objet.position.distanceTo(p); if (d < md) { md = d; m = b; } }
  return m;
}

function impact(balle) {
  const p = balle.m.position;
  const posees = boites.filter(b => b.etat === 'pose');
  let touchees = posees.filter(b => b.objet.position.distanceTo(p) < b.B * 0.8);
  if (!touchees.length) {
    // toucher tolérant : une balle qui passe tout près compte quand même
    const proche = plusProche(posees, p);
    if (proche && proche.objet.position.distanceTo(p) < proche.B * 1.7) touchees = [proche];
  }
  if (!touchees.length) { rates++; return false; }
  rates = 0;
  sons.choc();
  for (const b of touchees) {
    const cote = Math.sign(b.objet.position.x - p.x || Math.random() - 0.5);
    faireTomber(b, new THREE.Vector3(cote * (0.7 + Math.random() * 0.9), 2.0 + Math.random() * 1.2, -2.4 - Math.random() * 1.2));
  }
  verifierAppuis();
  return true;
}

function auSol(b) {
  tombees++;
  sons.plouf();
  montrerMot(String(tombees));
  if (b.type === 's') surprise(b);
  if (tombees === boites.length) victoire();
}

const SURPRISES = ['img/teddy_bear.png', 'img/clown_face.png'].map(u => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; }));
const BRUITS = ['boing', 'pouet', 'coincoin'];
function surprise(b) {
  sons[BRUITS[Math.floor(Math.random() * BRUITS.length)]]();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SURPRISES[Math.floor(Math.random() * SURPRISES.length)], transparent: true }));
  const p0 = b.objet.position.clone();
  scene.add(s);
  animer(2600, (_, t) => {
    const monte = Math.min(t / 0.35, 1);
    const taille = 0.45 * (monte < 1 ? 0.2 + 1.0 * Math.sin(monte * Math.PI / 2) * 1.1 : 1);
    s.scale.setScalar(taille);
    s.position.set(p0.x, p0.y + 0.15 + 0.35 * Math.sin(monte * Math.PI / 2), p0.z + 0.2);
    s.material.opacity = t > 0.85 ? (1 - t) / 0.15 : 1;
  }, x => x).then(() => scene.remove(s));
  dire('m2_surprise', { consigne: false });
}

async function victoire() {
  if (fini) return;
  fini = true;
  surInactivite(null);
  await attendre(900);
  sons.fanfare();
  montrerMot('Bravo !');
  lancerConfettis(new THREE.Vector3(0, 1.4, -2.0));
  await dire(`m2_bravo_${boites.length}`, { consigne: false });
  await attendre(1200);
  niveau++;
  nouvellePyramide();
  dire('m2_nouvelle', { consigne: false });
  aideSiInactif();
}

function aideSiInactif() {
  surInactivite(() => {
    repeter();
    // les boîtes encore debout se trémoussent pour dire « touche-moi »
    boites.filter(b => b.etat === 'pose').forEach(b => {
      animer(600, (_, t) => { b.objet.rotation.z = Math.sin(t * Math.PI * 4) * 0.12 * (1 - t); }, x => x);
    });
  });
}

// ------------------------------------------------------------------ la physique (simple et rigolote)

const GRAVITE = 7.5;
const bb = new THREE.Box3();
/** Une boîte qui tombe : gravité, rebond sur le fond et les côtés du stand, puis sur le comptoir (ou le sol). */
function bougerBoite(b, dt) {
  const o = b.objet;
  b.v.y -= GRAVITE * dt;
  o.position.addScaledVector(b.v, dt);
  o.rotation.x += b.w.x * dt; o.rotation.y += b.w.y * dt; o.rotation.z += b.w.z * dt;
  bb.setFromObject(o);
  // le mur du fond et les côtés du stand renvoient les boîtes
  if (bb.min.z < STAND.zFond) { o.position.z += STAND.zFond - bb.min.z; b.v.z = Math.abs(b.v.z) * 0.3; b.w.multiplyScalar(0.8); }
  if (bb.max.x > STAND.x) { o.position.x -= bb.max.x - STAND.x; b.v.x = -Math.abs(b.v.x) * 0.5; }
  if (bb.min.x < -STAND.x) { o.position.x += -STAND.x - bb.min.x; b.v.x = Math.abs(b.v.x) * 0.5; }
  // elles retombent sur l'étagère, ou par terre devant
  const surEtagere = o.position.z > ETAGERE.z1 && o.position.z < ETAGERE.z2 && o.position.y > ETAGERE.y - 0.05;
  const surface = surEtagere ? ETAGERE.y : 0;
  if (bb.min.y < surface && b.v.y < 0) {
    o.position.y += surface - bb.min.y;
    if (b.etat === 'tombe') { b.etat = 'sol'; auSol(b); }
    b.v.y = -b.v.y * 0.35;
    b.v.x *= 0.6; b.v.z *= 0.6;
    b.w.multiplyScalar(0.55);
    if (Math.abs(b.v.y) < 0.5) {
      // elle se couche bien à plat (sur un côté ou debout), puis s'efface
      b.etat = 'repos';
      const plat = a => Math.round(a / (Math.PI / 2)) * (Math.PI / 2);
      o.rotation.set(plat(o.rotation.x), o.rotation.y, plat(o.rotation.z));
      bb.setFromObject(o);
      o.position.y += surface - bb.min.y;
    }
  }
  if (o.position.y < -1) b.etat = 'repos';
}

aChaqueImage.push(dt => {
  for (const b of boites) {
    if (b.etat === 'arrivee') {
      // la pyramide arrive d'en haut et se pose en rebondissant
      b.v.y -= GRAVITE * dt;
      b.objet.position.y += b.v.y * dt;
      if (b.objet.position.y <= b.ty) {
        b.objet.position.y = b.ty;
        if (b.v.y < -1.2) b.v.y = -b.v.y * 0.3; else { b.v.y = 0; b.etat = 'pose'; }
      }
    } else if (b.etat === 'tombe' || b.etat === 'sol') {
      bougerBoite(b, dt);
    } else if (b.etat === 'repos') {
      b.repos += dt;
      if (b.repos > 1.4) b.objet.scale.setScalar(Math.max(0, 1 - (b.repos - 1.4) * 2.5));
    }
  }
  for (const ba of balles) {
    if (ba.etat === 'vole') {
      ba.t = Math.min(1, ba.t + dt / ba.duree);
      ba.m.position.lerpVectors(ba.depart, ba.cible, ba.t);
      ba.m.position.y += Math.sin(Math.PI * ba.t) * 0.12 * ba.depart.distanceTo(ba.cible) / 4;
      ba.m.rotation.x -= dt * 25;
      if (ba.t >= 1) {
        const touche = impact(ba);
        ba.etat = 'retombe';
        ba.v.set((Math.random() - 0.5) * 0.8, touche ? 1.2 : 0, touche ? 1.2 : -3);
        ba.t = 0;
      }
    } else {
      ba.v.y -= GRAVITE * dt;
      ba.m.position.addScaledVector(ba.v, dt);
      if (ba.m.position.z < STAND.zFond + 0.07) ba.v.z = Math.abs(ba.v.z) * 0.5;
      const sol = ba.m.position.z > ETAGERE.z1 && ba.m.position.z < ETAGERE.z2 && ba.m.position.y > ETAGERE.y - 0.05 ? ETAGERE.y : 0;
      if (ba.m.position.y < sol + 0.07 && ba.v.y < 0) { ba.v.y = -ba.v.y * 0.5; ba.m.position.y = sol + 0.07; }
      ba.t += dt;
      if (ba.t > 1.6) { ba.etat = 'finie'; scene.remove(ba.m); }
    }
  }
  balles = balles.filter(b => b.etat !== 'finie');
});

// ------------------------------------------------------------------ démarrage

async function demarrer() {
  await document.fonts.load('700 84px Bulle').catch(() => {});   // pour le nom peint sur le stand
  construireStand();
  vise.copy(PLANS_INTRO.cible);
  camera.position.copy(PLANS_INTRO.pos);
  document.getElementById('chargement').remove();
  boucle();
  await new Promise(r => document.getElementById('demarrer').addEventListener('pointerdown', r, { once: true }));
  document.getElementById('demarrer').remove();
  debloquer();
  jouerMusique('chamboule');
  await allerPlan(PLAN, 1800);
  nouvellePyramide();
  rendu.domElement.addEventListener('pointerdown', lancer);
  dire('m2_consigne');
  aideSiInactif();
}
const PLANS_INTRO = { pos: new THREE.Vector3(0, 2.0, 3.6), cible: new THREE.Vector3(0, 1.3, -2.5) };

demarrer().catch(e => {
  console.error(e);
  const c = document.getElementById('chargement');
  if (c) c.textContent = 'Erreur : ' + e.message;
});
