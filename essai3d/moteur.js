// Le moteur 3D commun aux trois mondes : rendu, caméra, matières, confettis, toucher tolérant,
// noms posés sur les objets, l'enfant, boutons et réglage du son.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { sons } from '../js/sons.js';
import { dire, repeter } from '../js/voix.js';
import { etat, sauver } from '../js/etat.js';

// ------------------------------------------------------------------ moteur

// Sur tablette (écran tactile), ou avec page.html#leger pour essayer sur l'ordinateur : un rendu plus léger.
const LEGER = matchMedia('(pointer: coarse)').matches || location.hash.includes('leger');
/** Taille des cartes d'ombre : plus petite sur tablette. */
const OMBRE = LEGER ? 1024 : 2048;
// <body data-fond="2d"> : le décor est une image peinte derrière la 3D (le fond du canvas est transparent)
const FOND_2D = document.body.dataset.fond === '2d';
const rendu = new THREE.WebGLRenderer({ antialias: true, alpha: FOND_2D, powerPreference: 'high-performance' });
if (FOND_2D) rendu.setClearColor(0x000000, 0);
// la finesse de l'image : au plus 1 pixel calculé par pixel d'écran sur tablette ; elle baisse toute seule si ça rame
const RATIO_MAX = Math.min(window.devicePixelRatio, LEGER ? 1 : 1.75);
let ratio = RATIO_MAX;
rendu.setPixelRatio(ratio);
rendu.setSize(innerWidth, innerHeight);
rendu.shadowMap.enabled = true;
rendu.shadowMap.type = LEGER ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
rendu.toneMapping = THREE.NeutralToneMapping;   // garde les couleurs vives
rendu.toneMappingExposure = 1.0;
document.body.appendChild(rendu.domElement);

const scene = new THREE.Scene();
scene.background = FOND_2D ? null : new THREE.Color('#f3e6d3');
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.05, 50);

/** Sur un écran plus « carré » que 16/10 (iPad), on élargit l'angle pour que rien ne soit coupé sur les côtés. */
function ajusterCamera() {
  camera.aspect = innerWidth / innerHeight;
  const largeur = Math.tan(THREE.MathUtils.degToRad(21)) * Math.max(1, 1.6 / camera.aspect);
  camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(largeur));
  camera.updateProjectionMatrix();
  rendu.setSize(innerWidth, innerHeight);
}
ajusterCamera();
addEventListener('resize', ajusterCamera);

/** Le point que la caméra regarde (chaque monde le place). */
const vise = new THREE.Vector3();

// ------------------------------------------------------------------ petites aides

const attendre = ms => new Promise(r => setTimeout(r, ms));
const douce = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // départ et arrivée en douceur

/** Anime de 0 à 1 pendant « duree » ms ; f(t) reçoit le temps adouci. */
function animer(duree, f, adoucir = douce) {
  return new Promise(resolve => {
    const t0 = performance.now();
    const pas = () => {
      const t = Math.min(1, (performance.now() - t0) / duree);
      f(adoucir(t), t);
      if (t < 1) requestAnimationFrame(pas); else resolve();
    };
    requestAnimationFrame(pas);
  });
}

/** Déplace la caméra vers un plan, en douceur. */
function allerPlan(plan, duree = 1600) {
  const p0 = camera.position.clone(), c0 = vise.clone();
  return animer(duree, t => {
    camera.position.lerpVectors(p0, plan.pos, t);
    vise.lerpVectors(c0, plan.cible, t);
  });
}

function montrerMot(texte) {
  const m = document.getElementById('mot');
  m.textContent = texte;
  m.classList.remove('montre');
  void m.offsetWidth;
  m.classList.add('montre');
}

// ------------------------------------------------------------------ matières (textures libres Poly Haven, CC0)

const chargeurTex = new THREE.TextureLoader();
function matiere(nom, { repete = 1, couleur = '#ffffff', rugosite = null, vernis = 0, relief = 1 } = {}) {
  const tex = suffixe => {
    const t = chargeurTex.load(`essai3d/textures/${nom}_${suffixe}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repete, repete);
    t.anisotropy = LEGER ? 2 : 8;
    if (suffixe === 'diff') t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // MeshPhysicalMaterial : permet un vernis (couche brillante) par-dessus le bois
  const m = new THREE.MeshPhysicalMaterial({
    map: tex('diff'), normalMap: tex('nor'), roughnessMap: tex('rough'), color: couleur,
    clearcoat: vernis, clearcoatRoughness: 0.18,
  });
  m.normalScale.set(relief, relief);
  if (rugosite !== null) { m.roughnessMap = null; m.roughness = rugosite; }
  return m;
}

function boite(l, h, p, m, pos) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), m);
  b.position.set(...pos);
  b.castShadow = b.receiveShadow = true;
  scene.add(b);
  return b;
}

/** Matières plus riches pour les modèles : métal miroir, plastique laqué. */
function embellir(o) {
  const m0 = o.material;
  if (!m0 || m0.userData.embelli) return;
  const m = new THREE.MeshPhysicalMaterial({ color: m0.color, map: m0.map || null });
  if (m0.metalness > 0.5) {                     // acier : très réfléchissant
    m.metalness = 1; m.roughness = 0.12; m.envMapIntensity = 1.6;
  } else {                                      // plastique, caoutchouc, peinture : laqué
    m.metalness = 0; m.roughness = Math.min(m0.roughness, 0.4);
    m.clearcoat = 0.8; m.clearcoatRoughness = 0.08; m.sheen = 0.2;
  }
  m.transparent = m0.transparent; m.opacity = m0.opacity; m.depthWrite = !m0.transparent;   // visière transparente
  m.userData.embelli = true;
  o.material = m;
}

const chargeur = new GLTFLoader();
const charger = url => new Promise((ok, ko) => chargeur.load(url, ok, undefined, ko));

// ------------------------------------------------------------------ confettis en 3D

const NB_CONF = 260;
const confettis = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.018), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4 }), NB_CONF);
const etatConf = [];
const COULEURS = ['#ff5a6e', '#ffd84a', '#7ab8ff', '#7fdba0', '#a98bff', '#ff8ad1', '#ffa53a'].map(c => new THREE.Color(c));
for (let i = 0; i < NB_CONF; i++) {
  confettis.setColorAt(i, COULEURS[i % COULEURS.length]);
  etatConf.push({ p: new THREE.Vector3(0, -10, 0), v: new THREE.Vector3(), r: new THREE.Euler(), vr: new THREE.Vector3(), vie: 0 });
}
confettis.frustumCulled = false;
scene.add(confettis);
const tmp = new THREE.Object3D();

function lancerConfettis(centre) {
  confettisActifs = true;
  etatConf.forEach(c => {
    c.p.copy(centre);
    const a = Math.random() * Math.PI * 2, f = 1.2 + Math.random() * 1.8;
    c.v.set(Math.cos(a) * f * 0.6, 1.8 + Math.random() * 2.2, Math.sin(a) * f * 0.4 + 0.6);
    c.vr.set(Math.random() * 12, Math.random() * 12, Math.random() * 12);
    c.vie = 1;
  });
}

let confettisActifs = false;
function majConfettis(dt) {
  if (!confettisActifs) return;            // rien à faire quand il n'y a pas de confettis
  let encore = false;
  etatConf.forEach((c, i) => {
    if (c.vie > 0) encore = true;
    if (c.vie > 0) {
      c.v.y -= 3.2 * dt; c.v.multiplyScalar(1 - 1.4 * dt);
      c.p.addScaledVector(c.v, dt);
      c.r.x += c.vr.x * dt; c.r.y += c.vr.y * dt; c.r.z += c.vr.z * dt;
      c.vie -= dt * 0.28;
      if (c.p.y < 0.02) c.p.y = 0.02;
    }
    tmp.position.copy(c.vie > 0 ? c.p : new THREE.Vector3(0, -10, 0));
    tmp.rotation.copy(c.r);
    tmp.updateMatrix();
    confettis.setMatrixAt(i, tmp.matrix);
  });
  confettis.instanceMatrix.needsUpdate = true;
  confettisActifs = encore;
}

// ------------------------------------------------------------------ toucher tolérant

const cibles = [];   // { objet, centre local, action }
function ajouterCible(objet, action, decalage = new THREE.Vector3()) {
  const c = { objet, action, decalage };
  cibles.push(c);
  return () => { const i = cibles.indexOf(c); if (i >= 0) cibles.splice(i, 1); };
}
rendu.domElement.addEventListener('pointerdown', e => {
  e.preventDefault();
  sons.tap();
  // l'objet dont le centre est le plus proche du doigt, jusqu'à 18 % de la hauteur de l'écran
  let meilleur = null, dist = innerHeight * 0.18;
  for (const c of cibles) {
    const p = c.objet.localToWorld(c.decalage.clone()).project(camera);
    const x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight;
    const d = Math.hypot(x - e.clientX, y - e.clientY);
    if (d < dist) { dist = d; meilleur = c; }
  }
  if (meilleur) meilleur.action();
});

// ------------------------------------------------------------------ les noms écrits sur les objets (police « bulle »)

const etiquettes = [];
/** Écrit un nom sous (ou sur) un objet 3D. visible() dit quand l'afficher. */
function etiquette(texte, objet, decalage, { couleur = '#2f5fb3', visible = () => true } = {}) {
  const el = document.createElement('div');
  el.className = 'etiquette3d';
  el.textContent = texte;
  el.style.setProperty('--c', couleur);
  document.body.appendChild(el);
  const e = { el, objet, decalage: new THREE.Vector3(...decalage), visible };
  etiquettes.push(e);
  e.enlever = () => { el.remove(); etiquettes.splice(etiquettes.indexOf(e), 1); };
  return e;
}
const tmpV = new THREE.Vector3();
function majEtiquettes() {
  for (const e of etiquettes) {
    let vu = e.visible();
    for (let p = e.objet; p && vu; p = p.parent) if (!p.visible) vu = false;
    if (vu) {
      tmpV.copy(e.objet.getWorldPosition(tmpV)).add(e.decalage).project(camera);
      vu = tmpV.z < 1 && Math.abs(tmpV.x) < 1.1 && Math.abs(tmpV.y) < 1.1;
      e.el.style.left = ((tmpV.x + 1) / 2 * innerWidth) + 'px';
      e.el.style.top = ((1 - tmpV.y) / 2 * innerHeight) + 'px';
    }
    e.el.classList.toggle('cachee', !vu);
  }
}

// ------------------------------------------------------------------ la boucle d'affichage

const horloge = new THREE.Clock();
const brillants = new Set();   // matières qui pulsent pour dire « touche-moi »
/** Ce que chaque monde veut faire à chaque image (dt en secondes). */
const aChaqueImage = [];
// --- tablette : matières plus simples (le vernis « clearcoat » coûte cher) et finesse qui s'adapte ---
const simplifiees = new Map();
function simplifier(m0) {
  if (!m0?.isMeshPhysicalMaterial) return m0;
  if (!simplifiees.has(m0)) {
    const m = new THREE.MeshStandardMaterial();
    for (const k of ['color', 'map', 'normalMap', 'normalScale', 'roughnessMap', 'roughness', 'metalness', 'metalnessMap', 'emissive',
      'emissiveIntensity', 'emissiveMap', 'alphaMap', 'transparent', 'opacity', 'depthWrite', 'side', 'flatShading', 'envMapIntensity', 'name']) {
      if (m0[k] === undefined) continue;
      if (m0[k]?.isColor || m0[k]?.isVector2) m[k].copy(m0[k]); else m[k] = m0[k];
    }
    // le vernis rendait l'objet brillant : on garde un peu de cet éclat en le rendant un peu plus lisse
    if (m0.clearcoat > 0.3) m.roughness = Math.min(m.roughness, 0.3);
    m.userData = { ...m0.userData };
    simplifiees.set(m0, m);
  }
  return simplifiees.get(m0);
}
function simplifierScene() {
  scene.traverse(o => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    if (o.userData.matOrig) return;                // un objet qui brille : on le simplifiera quand il aura fini
    if (Array.isArray(o.material)) o.material = o.material.map(simplifier); else o.material = simplifier(o.material);
  });
}
let images = 0, depuis = performance.now(), dernierTour = 0;
function adapterFinesse() {
  images++;
  const now = performance.now();
  if (now - depuis < 2000) return;
  const fps = images * 1000 / (now - depuis);
  images = 0; depuis = now;
  if (document.hidden) return;
  // trop lent : on calcule moins de pixels ; très fluide : on remonte doucement
  const avant = ratio;
  if (fps < 40) ratio = Math.max(0.55, ratio * 0.85);
  else if (fps > 56) ratio = Math.min(RATIO_MAX, ratio * 1.08);
  if (Math.abs(ratio - avant) > 0.01) rendu.setPixelRatio(ratio);
}

let erreursAffichage = 0;
function boucle() {
  // l'image suivante est demandée d'abord : même si quelque chose plante, l'affichage ne se fige jamais
  requestAnimationFrame(boucle);
  try { imageSuivante(); } catch (e) {
    if (erreursAffichage++ < 3) console.error('Affichage :', e);
  }
}
function imageSuivante() {
  const dt = Math.min(horloge.getDelta(), 0.05);
  const t = horloge.elapsedTime;
  if (LEGER && ++dernierTour % 30 === 0) simplifierScene();   // les objets ajoutés en cours de jeu aussi
  adapterFinesse();
  // la caméra « respire » un tout petit peu : la scène paraît vivante
  camera.position.y += Math.sin(t * 0.8) * 0.0004;
  brillants.forEach(m => { m.emissiveIntensity = 0.35 + 0.35 * Math.sin(t * 5); });
  majConfettis(dt);
  melangeurs.forEach(m => m.update(dt));
  aChaqueImage.forEach(f => f(dt, t));
  camera.lookAt(vise);          // après les mises à jour : la caméra vise là où sont les choses à cette image
  majEtiquettes();
  rendu.render(scene, camera);
}

// Si la tablette coupe la 3D (mémoire pleine), on relance la page proprement au lieu de rester figé.
rendu.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  console.error('La 3D a été coupée par la tablette');
  setTimeout(() => location.reload(), 1500);
});

// ------------------------------------------------------------------ petits gestes communs

function briller(objet, oui) {
  objet.traverse(o => {
    if (!o.isMesh) return;
    // seules les matières éclairées savent briller (une matière « simple » sans lumière ferait planter l'affichage)
    if (oui && !(o.material?.isMeshStandardMaterial || o.material?.isMeshPhongMaterial || o.material?.isMeshLambertMaterial)) return;
    if (oui) {
      if (!o.userData.matOrig) { o.userData.matOrig = o.material; o.material = o.material.clone(); }
      o.material.emissive = new THREE.Color('#fff2a0');
      brillants.add(o.material);
    } else if (o.userData.matOrig) {
      brillants.delete(o.material);
      o.material = o.userData.matOrig;
      delete o.userData.matOrig;
    }
  });
}

async function voler(pivot, posFin, quatFin, duree = 1100, hauteur = 0.5) {
  const p0 = pivot.position.clone(), q0 = pivot.quaternion.clone();
  const ctrl = p0.clone().lerp(posFin, 0.5); ctrl.y += hauteur;
  await animer(duree, t => {
    const a = p0.clone().lerp(ctrl, t), b = ctrl.clone().lerp(posFin, t);
    pivot.position.copy(a.lerp(b, t));
    pivot.quaternion.slerpQuaternions(q0, quatFin, t);
  });
}

const quat = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

// ------------------------------------------------------------------ inactivité : si l'enfant ne touche rien, on l'aide

let dernierToucher = performance.now();
let aideInactivite = null;
/** Ce qu'on fait si l'enfant ne touche rien pendant 9 secondes (null = rien). */
function surInactivite(f) { aideInactivite = f; }
addEventListener('pointerdown', () => { dernierToucher = performance.now(); }, true);
setInterval(() => {
  if (aideInactivite && performance.now() - dernierToucher > 9000) {
    dernierToucher = performance.now();
    aideInactivite();
  }
}, 1000);

/** Attend que l'enfant touche l'un des objets ; renvoie celui qui est touché. */
function attendreToucher(objets, { aide } = {}) {
  return new Promise(resolve => {
    aideInactivite = () => { repeter(); aide?.(); };
    const retraits = objets.map(o => ajouterCible(o.objet || o, () => {
      retraits.forEach(r => r());
      aideInactivite = null;
      resolve(o);
    }, o.decalage || new THREE.Vector3()));
    // pour les essais (page#auto=…) : le jeu touche tout seul le premier objet
    if (ESSAI_AUTO) setTimeout(() => { if (aideInactivite) { retraits.forEach(r => r()); aideInactivite = null; resolve(objets[0]); } }, 400);
  });
}
/** Mode d'essai automatique (pour vérifier les missions sans les jouer à la main). */
const ESSAI_AUTO = new URLSearchParams(location.hash.slice(1)).get('auto');

// ------------------------------------------------------------------ L'enfant : personnage fait dans Blender (outils/blender/modeles.py), animé ici

let modeleHeros;
/** Charge le modèle de l'enfant (une fois, avant creerHeros). */
async function chargerHeros() { modeleHeros = await charger('essai3d/modeles/personnages/heros.glb'); }
const melangeurs = [];      // les animations des personnages, mises à jour à chaque image

/**
 * Crée un personnage. hauteur : sa taille en mètres.
 * Renvoie le groupe, la tête (os), les bras, les mains, les infos de la tête, et jouer(animation).
 * Animations : 'idle' (respire, cligne des yeux), 'emote-yes' (oui de la tête), 'jump' (saute, bras en l'air),
 * 'holding-right' (tient quelque chose dans la main droite).
 */
function creerHeros(hauteur = 1.0, { couleurs = null } = {}) {
  const corps = modeleHeros.scene.clone(true);
  corps.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    // couleurs = { tshirt, short, cheveux, peau, chaussure } : un autre personnage (passager, piéton…)
    if (couleurs && couleurs[o.material.name]) { o.material = o.material.clone(); o.material.color.set(couleurs[o.material.name]); }
  });
  const g = new THREE.Group(); g.add(corps);
  const b = new THREE.Box3().setFromObject(corps);
  const echelle = hauteur / (b.max.y - b.min.y);
  corps.scale.setScalar(echelle);
  corps.position.y = -b.min.y * echelle;
  g.updateMatrixWorld(true);
  const n = nom => corps.getObjectByName(nom);
  const os = n('tete'), brasG = n('bras_g'), brasD = n('bras_d'), yeux = n('yeux');
  // la tête, mesurée dans le repère de l'enfant (pour y poser lunettes et casque)
  const bt = new THREE.Box3().setFromObject(os);
  const tete = { centre: bt.getCenter(new THREE.Vector3()), taille: bt.getSize(new THREE.Vector3()) };
  const y0 = corps.position.y;
  let anim = 'idle', temps = 0, tenir = false, fin = null, clin = 2 + Math.random() * 2;
  const doux = x => x * x * (3 - 2 * x);
  melangeurs.push({ update(dt) {
    temps += dt;
    // il respire et cligne des yeux de temps en temps
    corps.position.y = y0;
    corps.scale.setScalar(echelle);
    corps.scale.y = echelle * (1 + Math.sin(temps * 2.2) * 0.012);
    os.rotation.set(0, 0, Math.sin(temps * 0.9) * 0.05);
    clin -= dt;
    yeux.scale.y = clin < 0.12 ? 0.15 : 1;
    if (clin < 0) clin = 2.5 + Math.random() * 2.5;
    let bg = 0.08, bd = -0.08, avantD = 0;
    if (anim === 'emote-yes') {                                // deux petits « oui » de la tête
      const u = Math.min(temps / 0.9, 1);
      os.rotation.x = Math.sin(u * Math.PI * 4) * 0.28 * (1 - u);
      if (u === 1) fin();
    } else if (anim === 'coucou') {                             // il fait coucou de la main
      const u = Math.min(temps / 1.4, 1);
      bd = -2.5 + Math.sin(u * Math.PI * 6) * 0.35;
      if (u === 1) fin();
    } else if (anim === 'jump') {                               // un saut de joie, les bras en l'air
      const u = Math.min(temps / 0.75, 1), h = Math.sin(u * Math.PI);
      corps.position.y = y0 + h * hauteur * 0.25;
      corps.scale.y = echelle * (1 - Math.sin(u * Math.PI * 2) * 0.06);
      bg = 0.08 + h * 2.4; bd = -bg;
      if (u === 1) fin();
    }
    if (tenir) avantD = -1.1;                                   // le bras droit tendu devant, pour tenir l'outil
    brasG.rotation.set(0, 0, bg);
    brasD.rotation.set(avantD, 0, bd);
  } });
  /** Joue une animation ; une fois = elle revient ensuite à « idle ». */
  const jouer = (nom, { fois = false } = {}) => {
    if (nom === 'holding-right') { tenir = true; return; }
    anim = nom; temps = 0;
    fin = () => { anim = 'idle'; };
  };
  const jambes = n('jambes');
  /** Assis : les jambes à l'horizontale, vers l'avant. Renvoie la hauteur de la hanche (pour le poser sur un siège). */
  const asseoir = (oui = true) => {
    jambes.rotation.x = oui ? -Math.PI / 2 : 0;
    g.updateMatrixWorld(true);
    return g.worldToLocal(jambes.getWorldPosition(new THREE.Vector3())).y;
  };
  return { groupe: g, os, brasG, brasD, mainG: n('main_g'), mainD: n('main_d'), tete, echelle, jouer, asseoir };
}

/** Prépare un modèle de protection (centré, à la bonne taille). */
function preparerModele(gltf, largeur) {
  const m = gltf.scene.clone(true);
  m.traverse(o => { if (o.isMesh) { o.castShadow = true; embellir(o); } });
  const b = new THREE.Box3().setFromObject(m);
  m.scale.setScalar(largeur / (b.max.x - b.min.x));
  const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
  m.position.sub(c);
  const g = new THREE.Group(); g.add(m);
  return g;
}

// ------------------------------------------------------------------ boutons

document.getElementById('retour').addEventListener('pointerdown', () => { location.href = './'; });
document.getElementById('repeter').addEventListener('pointerdown', e => { e.stopPropagation(); sons.tap(); repeter(); });

// ------------------------------------------------------------------ réglage du son : volume et coupure (gardés sur la tablette)
{
  const bouton = document.getElementById('son'), panneau = document.getElementById('panneau-son');
  const muet = document.getElementById('muet'), curseur = document.getElementById('volume');
  const volume = () => etat.volVoix;                          // la voix sert de référence ; les sons suivent
  const appliquer = v => {
    etat.volVoix = v; etat.volMusique = 0.6 * v; sauver();
    curseur.value = v; curseur.style.setProperty('--v', (v * 100) + '%');
    [bouton, muet].forEach(b => b.classList.toggle('coupe', v === 0));
  };
  appliquer(volume());
  bouton.addEventListener('pointerdown', e => { e.stopPropagation(); panneau.classList.toggle('ouvert'); });
  muet.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (volume() > 0) { etat.volAvantMuet = volume(); appliquer(0); }
    else { appliquer(etat.volAvantMuet || 1); sons.tap(); }
  });
  curseur.addEventListener('input', () => appliquer(Number(curseur.value)));
  curseur.addEventListener('change', () => { sons.tap(); dire('commun_bravo', { consigne: false }); });   // on entend le nouveau volume
  // on ferme le panneau dès qu'on touche ailleurs
  rendu.domElement.addEventListener('pointerdown', () => panneau.classList.remove('ouvert'), true);
}


/** L'éclairage d'ambiance (HDRI Poly Haven), partagé par les mondes. */
function eclairageHDRI(url = 'essai3d/textures/artist_workshop_1k.hdr', intensite = 1.0) {
  new RGBELoader().load(url, hdr => {
    const pmrem = new THREE.PMREMGenerator(rendu);
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    scene.environmentIntensity = intensite;
    hdr.dispose();
  });
}

export {
  THREE, LEGER, OMBRE, ESSAI_AUTO, surInactivite, rendu, scene, camera, ajusterCamera, vise, attendre, douce, animer, allerPlan, montrerMot, matiere, boite, embellir, charger, lancerConfettis, ajouterCible, etiquette, horloge, brillants, aChaqueImage, boucle, briller, voler, quat, aideInactivite, attendreToucher, chargerHeros, melangeurs, creerHeros, preparerModele, eclairageHDRI,
};
