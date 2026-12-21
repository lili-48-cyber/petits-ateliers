// Le chamboule-tout : le stand de fête foraine est une image peinte ; les boîtes et la balle sont en 3D.
// D'abord on choisit le niveau (facile, moyen, difficile). L'enfant touche où il veut : la balle part du bas
// de l'écran (c'est lui qui lance). Une boîte touchée fait un petit saut et disparaît ; celles qui n'ont plus
// rien dessous aussi. Toutes tombées → « Bravo ! », puis une pyramide un peu plus grande et plus variée.
import {
  THREE, surInactivite, rendu, scene, camera, attendre, animer, montrerMot,
  lancerConfettis, aChaqueImage, boucle, eclairageHDRI, ESSAI_AUTO, LEGER,
} from './moteur.js';
import { decorPeint, ombre } from './fond2d.js';
import { sons, debloquer, jouerMusique } from '../js/sons.js';
import { dire, repeter } from '../js/voix.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sansAttendre = p => { p?.catch?.(() => {}); };

// ------------------------------------------------------------------ le stand peint et l'étagère

// Le stand de kermesse peint : les boîtes vont sur le comptoir de devant (son dessus est sur la ligne y = 570
// de l'image, de x = 435 à x = 1265) ; au-dessus, il reste environ 240 pixels avant les fanions.
const D = decorPeint({ url: 'fonds/chamboule.jpg', l: 1672, h: 941, fov: 30, pos: V(0, 0.9, 6) });
const B0 = 0.3;                                   // la taille d'une boîte « normale » (mètres)
D.echelle(836, 570, 906, 570, B0 * 1.04);         // une boîte normale fait environ 70 pixels de large
const ETAGERE = { centre: D.sol(850, 570), gauche: D.sol(435, 570).x, droite: D.sol(1265, 570).x };
const HAUTEUR_LIBRE = 3.3;                        // en boîtes normales : la place sous les fanions
const VUE_STAND = { x: 300, y: 150, w: 1100, h: 619 };   // on se rapproche du stand pendant le jeu

/** Une texture dessinée à la main sur une toile. */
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

function eclairer() {
  eclairageHDRI('essai3d/textures/artist_workshop_1k.hdr', 0.8);
  rendu.shadowMap.enabled = false;              // pas de vraies ombres : une tache douce sous les boîtes
  const lampe = new THREE.DirectionalLight('#fff1d6', 2.4);
  lampe.position.set(1.5, 4, 5);
  scene.add(lampe);
  scene.add(new THREE.HemisphereLight('#fff4e0', '#8a4a2a', 1.0));
  D.appliquerVue();
}

// ------------------------------------------------------------------ les boîtes (matières et formes partagées)

const TEINTES = [['#ff4d5e', '#ffd23f'], ['#2fb8ff', '#ffffff'], ['#7fd65a', '#ffef5a'], ['#a98bff', '#ffc2e0']];
const metal = new THREE.MeshPhysicalMaterial({ color: '#dfe4ec', metalness: 1, roughness: 0.18 });
const cache = new Map();
/** Une seule fois par forme / couleur (sinon la mémoire de la tablette se remplit à chaque pyramide). */
const garder = (cle, fabrique) => { if (!cache.has(cle)) cache.set(cle, fabrique()); return cache.get(cle); };

function conserve(B, [c1, c2]) {
  const etiq = garder(`etiq-${c1}-${c2}`, () => new THREE.MeshPhysicalMaterial({
    roughness: 0.3, clearcoat: 0.8, map: toile(512, 256, (c, l, h) => {
      c.fillStyle = c1; c.fillRect(0, 0, l, h);
      c.fillStyle = c2; c.fillRect(0, h * 0.38, l, h * 0.24);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(l * (i + 0.5) / 3, h * 0.5, h * 0.16, 0, 7); c.fill(); }
      c.fillStyle = c1;
      for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(l * (i + 0.5) / 3, h * 0.5, h * 0.08, 0, 7); c.fill(); }
    }),
  }));
  const g = new THREE.Group();
  const r = B * 0.42;
  g.add(new THREE.Mesh(garder(`cyl-${B}`, () => new THREE.CylinderGeometry(r, r, B * 0.86, 36)), etiq));
  [-1, 1].forEach(s => {
    const bord = new THREE.Mesh(garder(`bord-${B}`, () => new THREE.CylinderGeometry(r * 0.97, r * 0.97, B * 0.07, 36)), metal);
    bord.position.y = s * B * 0.465; g.add(bord);
  });
  return g;
}
function carton(B) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(garder(`carton-${B}`, () => new THREE.BoxGeometry(B * 0.92, B * 0.92, B * 0.92)), garder('m-carton', () => new THREE.MeshStandardMaterial({ color: '#d9a066', roughness: 0.85 }))));
  g.add(new THREE.Mesh(garder(`scotch-${B}`, () => new THREE.BoxGeometry(B * 0.2, B * 0.93, B * 0.93)), garder('m-scotch', () => laque('#f2d8a8', { roughness: 0.3, clearcoat: 0.6 }))));
  return g;
}
function cadeau(B) {
  const g = new THREE.Group();
  const ruban = garder('m-ruban', () => laque('#ffd23f'));
  g.add(new THREE.Mesh(garder(`cad-${B}`, () => new THREE.BoxGeometry(B * 0.9, B * 0.9, B * 0.9)), garder('m-cadeau', () => laque('#ff8ad1'))));
  g.add(new THREE.Mesh(garder(`rub1-${B}`, () => new THREE.BoxGeometry(B * 0.16, B * 0.91, B * 0.91)), ruban));
  g.add(new THREE.Mesh(garder(`rub2-${B}`, () => new THREE.BoxGeometry(B * 0.91, B * 0.91, B * 0.16)), ruban));
  [-1, 1].forEach(s => {
    const noeud = new THREE.Mesh(garder(`noeud-${B}`, () => new THREE.TorusGeometry(B * 0.1, B * 0.035, 10, 20)), ruban);
    noeud.position.set(s * B * 0.09, B * 0.5, 0); noeud.rotation.y = Math.PI / 2; noeud.rotation.x = s * 0.5;
    g.add(noeud);
  });
  return g;
}

// --- les jouets : ils tiennent chacun dans une « boîte » de côté B, posés sur leur base ---
const feutre = c => garder(`feutre-${c}`, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 }));
const brillant = c => garder(`brillant-${c}`, () => laque(c));
const boule = (B, r) => garder(`boule-${B}-${r}`, () => new THREE.SphereGeometry(B * r, 24, 16));
function piece(g, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m;
}
function yeux(g, B, y, z, ecart) {
  [-1, 1].forEach(s => piece(g, boule(B, 0.045), brillant('#1d1d2b'), s * ecart * B, y, z));
}
/** Un ours en peluche assis. */
function ours(B) {
  const g = new THREE.Group(), poil = feutre('#b9733f'), clair = feutre('#f1c896');
  piece(g, boule(B, 0.3), poil, 0, -B * 0.17, 0, 1, 0.95, 0.9);                    // le ventre
  piece(g, boule(B, 0.17), clair, 0, -B * 0.15, B * 0.2, 1, 1.1, 0.5);
  piece(g, boule(B, 0.24), poil, 0, B * 0.22, 0);                                    // la tête
  piece(g, boule(B, 0.1), clair, 0, B * 0.17, B * 0.2, 1, 0.8, 0.7);                // le museau
  piece(g, boule(B, 0.035), brillant('#3a2216'), 0, B * 0.2, B * 0.28);
  yeux(g, B, B * 0.28, B * 0.2, 0.1);
  [-1, 1].forEach(s => {
    piece(g, boule(B, 0.09), poil, s * B * 0.18, B * 0.42, 0);                       // les oreilles
    piece(g, boule(B, 0.11), poil, s * B * 0.27, -B * 0.13, B * 0.06, 0.8, 1.3, 0.8); // les bras
    piece(g, boule(B, 0.12), poil, s * B * 0.15, -B * 0.4, B * 0.16, 0.9, 0.6, 1.2);  // les pieds
  });
  return g;
}
/** Un lapin en peluche (grandes oreilles). */
function lapin(B) {
  const g = new THREE.Group(), poil = feutre('#f3e9f0'), rose = feutre('#ffb3cf');
  piece(g, boule(B, 0.28), poil, 0, -B * 0.2, 0, 1, 0.95, 0.9);
  piece(g, boule(B, 0.21), poil, 0, B * 0.12, 0);
  piece(g, boule(B, 0.04), rose, 0, B * 0.1, B * 0.21);
  yeux(g, B, B * 0.17, B * 0.17, 0.09);
  [-1, 1].forEach(s => {
    const o = piece(g, boule(B, 0.08), poil, s * B * 0.08, B * 0.38, 0, 0.8, 2.2, 0.6); o.rotation.z = -s * 0.2;
    const i = piece(g, boule(B, 0.05), rose, s * B * 0.08, B * 0.38, B * 0.035, 0.7, 2.4, 0.4); i.rotation.z = -s * 0.2;
    piece(g, boule(B, 0.1), poil, s * B * 0.15, -B * 0.42, B * 0.14, 0.9, 0.55, 1.3);
  });
  return g;
}
/** Un canard de bain. */
function canard(B) {
  const g = new THREE.Group(), jaune = brillant('#ffd23f'), orange = brillant('#ff8a1f');
  piece(g, boule(B, 0.3), jaune, 0, -B * 0.22, 0, 1.25, 0.8, 1);                     // le corps
  piece(g, boule(B, 0.1), jaune, -B * 0.34, -B * 0.1, 0, 1, 0.8, 0.8);                 // la queue
  piece(g, boule(B, 0.2), jaune, B * 0.12, B * 0.17, 0);                               // la tête
  piece(g, boule(B, 0.09), orange, B * 0.3, B * 0.13, 0, 1.3, 0.5, 1);                // le bec
  [-1, 1].forEach(s => piece(g, boule(B, 0.035), brillant('#1d1d2b'), B * 0.22, B * 0.23, s * B * 0.13));
  g.rotation.y = -0.9;                                                                  // il nous regarde un peu
  return g;
}
/** Un cube en bois à lettres, une couleur par face. */
const LETTRES = ['A', 'B', 'C', 'D', 'E', 'F'];
const COUL_CUBE = ['#ff4d5e', '#2fb8ff', '#7fd65a', '#ffb020', '#a98bff', '#ff7ac0'];
function cubeLettres(B, n) {
  const faces = LETTRES.map((L, i) => garder(`face-${L}`, () => new THREE.MeshStandardMaterial({
    roughness: 0.6, map: toile(256, 256, (c, l, h) => {
      c.fillStyle = '#f3d7a6'; c.fillRect(0, 0, l, h);
      c.fillStyle = COUL_CUBE[i]; c.fillRect(18, 18, l - 36, h - 36);
      c.fillStyle = '#ffffff'; c.font = 'bold 170px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(L, l / 2, h / 2 + 10);
    }),
  })));
  const tourne = n % 6;
  const ordre = faces.map((_, i) => faces[(i + tourne) % 6]);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(garder(`cube-${B}`, () => new THREE.BoxGeometry(B * 0.9, B * 0.9, B * 0.9)), ordre));
  return g;
}
const JOUETS = { o: ours, l: lapin, k: canard };   // les peluches et le canard vont seulement en haut (rien dessus)

// ------------------------------------------------------------------ les pyramides : de plus en plus grandes et variées

// Une boîte : [colonne (en largeurs de boîte, 0 = centre), rangée (0 = posée sur l'étagère), type]
// type : c = conserve, p = carton, s = surprise (un cadeau)
const pyramide = (n, x0 = 0, type = 'c', r0 = 0) => {
  const b = [];
  for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) b.push([x0 - (n - r - 1) / 2 + i, r0 + r, type === 'mix' ? ((i + r) % 3 ? 'c' : 'p') : type]);
  return b;
};
const mur = (larg, haut, x0, type = 'p') => {
  const b = [];
  for (let r = 0; r < haut; r++) for (let i = 0; i < larg; i++) b.push([x0 - (larg - 1) / 2 + i, r, type === 'mix' ? ((i + r) % 2 ? 'c' : 'p') : type]);
  return b;
};
/** Une tour : h boîtes empilées en colonne x. */
const tour = (x, h, type = 'c') => Array.from({ length: h }, (_, r) => [x, r, type === 'mix' ? (r % 2 ? 'p' : 'c') : type]);
/** Des tours côte à côte, de hauteurs données (un escalier, une montagne, une ville…). */
const tours = (hauteurs, x0 = 0, type = 'c', ecart = 1) =>
  hauteurs.flatMap((h, k) => tour(x0 + (k - (hauteurs.length - 1) / 2) * ecart, h, type));
const surprise = (b, k = 1) => { b.filter(x => x[1] === Math.max(...b.map(y => y[1]))).slice(0, k).forEach(x => { x[2] = 's'; }); return b; };
const FORMES = [
  () => pyramide(2),                                                    // 3 boîtes
  () => tours([1, 2, 1], 0, 'c', 1.6),                                  // trois petites tours
  () => pyramide(3),                                                    // 6
  () => [...tours([1, 2, 3], -1.2, 'mix'), ...tour(2.2, 2, 'p')],       // un escalier et une tour
  () => [...mur(3, 2, 0, 'p'), ...surprise(pyramide(3, 0, 'c', 2))],    // une maison avec son toit
  () => tours([1, 2, 3, 2, 1], 0, 'mix'),                               // une montagne
  () => [...tour(-2.2, 3, 'p'), ...mur(3, 2, 0, 'c'), ...tour(2.2, 3, 'p')],   // un château
  () => [...pyramide(3, -2.1), ...surprise(pyramide(3, 2.1, 'p'))],     // deux pyramides
  () => tours([2, 4, 1, 3, 2], 0, 'mix', 1.35),                         // une ville de tours
  () => [...mur(2, 3, -3.4, 'p'), ...pyramide(4), ...mur(1, 4, 3.4, 'c')],
  () => surprise(pyramide(5, 0, 'mix'), 1),                             // 15, mélangées
  () => [...mur(4, 2, 0, 'mix'), ...surprise(pyramide(4, 0, 'c', 2))],  // une grande maison
  () => [...tours([1, 2, 3], -2.6, 'p'), ...surprise(pyramide(3, 0.4)), ...tours([3, 2, 1], 3.4, 'p')],   // deux escaliers et une pyramide
  () => surprise(pyramide(6, 0, 'mix'), 2),                             // 21
];
const GRANDES = [
  () => [...surprise(pyramide(4, -2.6, 'mix')), ...surprise(pyramide(4, 2.6, 'mix'))],
  () => [...mur(5, 2, 0, 'mix'), ...surprise(pyramide(5, 0, 'c', 2), 2)],
  () => tours([1, 3, 2, 5, 2, 3, 1], 0, 'mix'),
  () => [...tour(-3, 4, 'p'), ...mur(4, 2, 0, 'c'), ...surprise(pyramide(2, 0, 'p', 2)), ...tour(3, 4, 'p')],
  () => surprise(pyramide(6, 0, 'mix'), 3),
];
/** La forme numéro n : d'abord la liste, ensuite de grandes formes au hasard. */
function forme(n) {
  if (n < FORMES.length) return FORMES[n]();
  return GRANDES[Math.floor(Math.random() * GRANDES.length)]();
}
/** Des jouets à la place de certaines boîtes : de plus en plus au fil des pyramides et selon le niveau.
 *  Cubes à lettres n'importe où ; peluches et canards seulement là où rien n'est posé dessus. */
function avecJouets(liste, n) {
  const part = Math.min(0.75, 0.15 + n * 0.06 + reglage.jouets);
  const dessus = b => liste.some(x => x[1] === b[1] + 1 && Math.abs(x[0] - b[0]) < 1);
  for (const b of liste) {
    if (b[2] === 's' || Math.random() > part) continue;
    b[2] = dessus(b) || Math.random() < 0.3 ? 'd' : 'olk'[Math.floor(Math.random() * 3)];
  }
  return liste;
}

// ------------------------------------------------------------------ les niveaux de difficulté

const NIVEAUX = {
  facile: { mot: 'Facile', debut: 0, portee: 3.0, aide: 2, jouets: 0 },        // presque chaque balle touche
  moyen: { mot: 'Moyen', debut: 2, portee: 1.7, aide: 3, jouets: 0.1 },
  difficile: { mot: 'Difficile', debut: 4, portee: 0.9, aide: 5, jouets: 0.2 },   // il faut bien viser
};
let reglage = NIVEAUX.facile;

/** L'écran du début : trois gros boutons (une, trois ou six conserves). */
function choisirNiveau() {
  return new Promise(resolve => {
    const ecran = document.createElement('div');
    ecran.className = 'choix-niveau';
    const piles = { facile: [1], moyen: [1, 2], difficile: [1, 2, 3] };
    for (const [cle, rangs] of Object.entries(piles)) {
      const b = document.createElement('button');
      b.className = 'niveau ' + cle;
      b.innerHTML = `<div class="pile">${rangs.map(k => `<div>${'<img src="img/canned_food.png" alt="">'.repeat(k)}</div>`).join('')}</div><span>${NIVEAUX[cle].mot}</span>`;
      b.addEventListener('pointerdown', e => {
        e.stopPropagation();
        sons.succes();
        surInactivite(null);
        ecran.remove();
        resolve(cle);
      });
      ecran.appendChild(b);
    }
    document.body.appendChild(ecran);
    sansAttendre(dire('m2_niveau'));
    surInactivite(() => { repeter(); });
    if (ESSAI_AUTO) setTimeout(() => ecran.querySelector('.' + (NIVEAUX[ESSAI_AUTO] ? ESSAI_AUTO : 'facile')).dispatchEvent(new PointerEvent('pointerdown')), 300);
  });
}

// ------------------------------------------------------------------ le jeu

let numero = 0, boites = [], balles = [], tombees = 0, rates = 0, fini = true;

function nouvellePyramide() {
  const liste = avecJouets(forme(numero), numero);
  const teinte = TEINTES[Math.floor(numero / 3) % TEINTES.length];
  // la taille des boîtes : la pyramide doit tenir sur l'étagère, et ne pas monter jusqu'au toit
  const largeur = Math.max(...liste.map(b => b[0])) - Math.min(...liste.map(b => b[0])) + 1;
  const hauteur = Math.max(...liste.map(b => b[1])) + 1;
  // (au plus la taille des conserves peintes sur le stand)
  const B = Math.min(B0 * 0.85, (ETAGERE.droite - ETAGERE.gauche) * 0.94 / (largeur * 1.04), B0 * HAUTEUR_LIBRE / (hauteur * 0.93));
  const Bq = Math.round(B * 100) / 100;           // arrondi : les formes se partagent mieux
  boites.forEach(b => scene.remove(b.objet));     // formes et matières sont partagées : rien à jeter
  boites = liste.map(([col, rang, type], i) => {
    const objet = type === 'c' ? conserve(Bq, teinte) : type === 'p' ? carton(Bq) : type === 's' ? cadeau(Bq)
      : type === 'd' ? cubeLettres(Bq, i) : JOUETS[type](Bq * 1.3);   // les peluches un peu plus grosses (rien n'est posé dessus)
    if (JOUETS[type]) objet.children.forEach(m => { m.position.y += Bq * 0.135; });   // plus grosse : posée sur sa base, pas dans la boîte d'en dessous
    if (rang === 0) ombre(objet, Bq * 1.15, Bq * 0.8).position.y = -Bq * 0.46;
    const ty = ETAGERE.centre.y + rang * Bq * 0.93 + Bq * 0.465;
    const b = { objet, type, rang, B: Bq, x: ETAGERE.centre.x + col * Bq * 1.04, ty, v: 0, etat: 'arrivee' };
    objet.position.set(b.x, ty + 0.8 + rang * 0.2 + i * 0.04, ETAGERE.centre.z);
    objet.rotation.y += (Math.random() - 0.5) * 0.3;
    scene.add(objet);
    return b;
  });
  tombees = 0;
  fini = false;
}

/** Une boîte touchée : un petit saut en arrière, elle bascule, puis disparaît. */
function faireTomber(b, delai = 0) {
  if (b.etat === 'tombe' || b.etat === 'partie') return;
  b.etat = 'tombe';
  const o = b.objet, p0 = o.position.clone(), r0 = o.rotation.clone();
  const sens = Math.random() < 0.5 ? -1 : 1;
  setTimeout(() => {
    animer(450, (e, t) => {
      o.position.set(p0.x + sens * 0.08 * t, p0.y + Math.sin(t * Math.PI) * b.B * 0.7, p0.z - 0.25 * t);
      o.rotation.set(r0.x - 1.2 * t, r0.y, r0.z + sens * 0.8 * t);
      o.scale.setScalar(t < 0.6 ? 1 : Math.max(0.001, 1 - (t - 0.6) / 0.4));
    }, x => x).then(() => { o.visible = false; b.etat = 'partie'; });
    compter(b);
  }, delai);
}

// Une boîte qui n'a plus rien dessous tombe aussi (un peu après).
function verifierAppuis() {
  let change = true;
  while (change) {
    change = false;
    for (const b of boites) {
      if (b.etat !== 'pose' || b.rang === 0) continue;
      const dessous = boites.filter(d => d.etat === 'pose' && d.rang === b.rang - 1 && Math.abs(d.x - b.x) < b.B * 0.95);
      const appui = dessous.some(d => Math.abs(d.x - b.x) < b.B * 0.3)
        || (dessous.some(d => d.x < b.x) && dessous.some(d => d.x > b.x));
      if (!appui) { faireTomber(b, 150 + Math.random() * 200); change = true; }
    }
  }
}

function compter(b) {
  tombees++;
  sons.plouf();
  montrerMot(String(tombees));
  if (b.type === 's') sortirSurprise(b);
  if (tombees === boites.length) victoire();
}

const SURPRISES = ['img/teddy_bear.png', 'img/clown_face.png'].map(u => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; }));
const BRUITS = ['boing', 'pouet', 'coincoin'];
function sortirSurprise(b) {
  sons[BRUITS[Math.floor(Math.random() * BRUITS.length)]]();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SURPRISES[Math.floor(Math.random() * SURPRISES.length)], transparent: true }));
  const p0 = b.objet.position.clone();
  scene.add(s);
  animer(2400, (_, t) => {
    const monte = Math.min(t / 0.35, 1);
    s.scale.setScalar(0.6 * (0.2 + 0.8 * Math.sin(monte * Math.PI / 2)));
    s.position.set(p0.x, p0.y + 0.2 + 0.4 * Math.sin(monte * Math.PI / 2), p0.z + 0.3);
    s.material.opacity = t > 0.85 ? (1 - t) / 0.15 : 1;
  }, x => x).then(() => { scene.remove(s); s.material.dispose(); });
  dire('m2_surprise', { consigne: false });
}

// --- la balle : elle part du bas de l'écran ---
const texBalle = toile(256, 128, (c, l, h) => {
  ['#ff4d5e', '#ffffff', '#2fb8ff', '#ffd23f', '#ffffff', '#7fd65a'].forEach((coul, i) => { c.fillStyle = coul; c.fillRect(i * l / 6, 0, l / 6 + 1, h); });
});
const geoBalle = new THREE.SphereGeometry(0.07, 28, 18), matBalle = new THREE.MeshPhysicalMaterial({ map: texBalle, roughness: 0.3, clearcoat: 0.8 });

const rayon = new THREE.Raycaster();
function lancer(e) {
  if (fini || balles.length >= 4) return;
  const souris = new THREE.Vector2(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayon.setFromCamera(souris, camera);
  viser(rayon);
}
function viser(r) {
  const posees = boites.filter(b => b.etat === 'pose' || b.etat === 'arrivee');
  const cible = new THREE.Vector3();
  const touchee = r.intersectObjects(posees.map(b => b.objet), true)[0];
  if (touchee) cible.copy(touchee.point);
  else if (!r.ray.intersectPlane(new THREE.Plane(V(0, 0, 1), -ETAGERE.centre.z), cible)) return;
  // aide discrète : après quelques balles ratées, la suivante va vers la boîte la plus proche
  if (rates >= reglage.aide && posees.length) cible.copy(plusProche(posees, cible).objet.position);
  const depart = camera.localToWorld(V(0.1, -0.3, -0.6));
  const m = new THREE.Mesh(geoBalle, matBalle);
  m.position.copy(depart);
  scene.add(m);
  balles.push({ m, depart, cible, t: 0, duree: Math.max(0.25, depart.distanceTo(cible) / 11) });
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
  let touchees = posees.filter(b => b.objet.position.distanceTo(p) < b.B * 0.75);
  if (!touchees.length) {
    // toucher tolérant : selon le niveau, une balle qui passe près compte quand même
    const proche = plusProche(posees, p);
    if (proche && proche.objet.position.distanceTo(p) < proche.B * reglage.portee) touchees = [proche];
  }
  if (!touchees.length) { rates++; return; }
  rates = 0;
  sons.choc();
  touchees.forEach(b => faireTomber(b));
  verifierAppuis();
}

async function victoire() {
  if (fini) return;
  fini = true;
  surInactivite(null);
  await attendre(700);
  sons.fanfare();
  montrerMot('Bravo !');
  lancerConfettis(ETAGERE.centre.clone().add(V(0, 0.6, 0.3)));
  const n = boites.length;
  await dire([3, 6, 10].includes(n) ? `m2_bravo_${n}` : 'commun_bravo', { consigne: false });
  await attendre(900);
  numero++;
  nouvellePyramide();
  dire('m2_nouvelle', { consigne: false });
  aideSiInactif();
  if (ESSAI_AUTO) console.log('pyramide', numero, boites.length, 'boîtes');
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

aChaqueImage.push(dt => {
  for (const b of boites) {
    if (b.etat !== 'arrivee') continue;
    // la pyramide arrive d'en haut et se pose en rebondissant
    b.v -= 7.5 * dt;
    b.objet.position.y += b.v * dt;
    if (b.objet.position.y <= b.ty) {
      b.objet.position.y = b.ty;
      if (b.v < -1.2) b.v = -b.v * 0.3; else { b.v = 0; b.etat = 'pose'; }
    }
  }
  for (const ba of balles) {
    ba.t = Math.min(1, ba.t + dt / ba.duree);
    ba.m.position.lerpVectors(ba.depart, ba.cible, ba.t);
    ba.m.position.y += Math.sin(Math.PI * ba.t) * 0.08 * ba.depart.distanceTo(ba.cible) / 4;
    ba.m.rotation.x -= dt * 25;
    if (ba.t >= 1) { impact(ba); scene.remove(ba.m); ba.finie = true; }
  }
  balles = balles.filter(b => !b.finie);
});

// pour les essais (chamboule.html#auto=facile) : le jeu lance tout seul vers une boîte
function essaiAuto() {
  setInterval(() => {
    if (fini) return;
    const posees = boites.filter(b => b.etat === 'pose');
    if (!posees.length) return;
    const b = posees[Math.floor(Math.random() * posees.length)];
    rayon.set(camera.position.clone(), b.objet.position.clone().sub(camera.position).normalize());
    viser(rayon);
  }, 500);
}

// ------------------------------------------------------------------ démarrage

async function demarrer() {
  eclairer();
  document.getElementById('chargement').remove();
  boucle();
  if (!ESSAI_AUTO) await new Promise(r => document.getElementById('demarrer').addEventListener('pointerdown', r, { once: true }));
  document.getElementById('demarrer').remove();
  debloquer();
  jouerMusique('chamboule');
  const cle = await choisirNiveau();
  reglage = NIVEAUX[cle];
  montrerMot(reglage.mot);
  await dire(`m2_${cle}`);
  numero = reglage.debut;
  await D.allerPlan(VUE_STAND, 1200);
  nouvellePyramide();
  rendu.domElement.addEventListener('pointerdown', lancer);
  dire('m2_consigne');
  aideSiInactif();
  if (ESSAI_AUTO) essaiAuto();
}

demarrer().catch(e => {
  console.error(e);
  const c = document.getElementById('chargement');
  if (c) c.textContent = 'Erreur : ' + e.message;
});
