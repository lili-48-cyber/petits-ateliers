// Le décor peint : une image fixe derrière la 3D (léger pour la tablette).
// La caméra 3D est réglée une fois pour toutes ; chaque pixel de l'image correspond à un point d'un plan 3D
// (le sol, ou le dessus d'une étagère) : les objets 3D se posent exactement sur ce qui est peint.
// La page doit avoir <body data-fond="2d"> et un <div id="fond">.
import { THREE, camera, vise, animer, aChaqueImage } from './moteur.js';

// Une page peut avoir plusieurs décors (par exemple une vue large et un gros plan) : un seul est « actif » à la fois.
let actif = null, couleurUnie = null;

export function decorPeint({ url, l, h, fov = 22, pos, cible = new THREE.Vector3(), plan = 0 }) {
  const camBase = new THREE.PerspectiveCamera(fov, l / h, 0.05, 400);
  const POS = pos.clone();
  const placer = () => { camBase.position.copy(POS); camBase.lookAt(cible); camBase.updateMatrixWorld(true); camBase.updateProjectionMatrix(); };
  placer();
  const rayon = new THREE.Raycaster();

  /** Le point 3D sous un pixel de l'image, sur le plan horizontal y (par défaut le plan de référence). */
  function sol(px, py, y = plan) {
    rayon.setFromCamera(new THREE.Vector2(px / l * 2 - 1, -(py / h * 2 - 1)), camBase);
    const p = new THREE.Vector3();
    rayon.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p);
    return p;
  }
  /** Le point 3D sous un pixel de l'image, sur un plan vertical z (un mur). */
  function surMur(px, py, z) {
    rayon.setFromCamera(new THREE.Vector2(px / l * 2 - 1, -(py / h * 2 - 1)), camBase);
    const p = new THREE.Vector3();
    rayon.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), p);
    return p;
  }
  /** Le pixel de l'image où se trouve un point 3D. */
  function versImage(p) {
    const q = p.clone().project(camBase);
    return { x: (q.x + 1) / 2 * l, y: (1 - q.y) / 2 * h };
  }
  /** Règle l'échelle du monde 3D : entre ces deux pixels, il y aura « longueur » mètres. */
  function echelle(x1, y1, x2, y2, longueur) {
    const d = sol(x1, y1).distanceTo(sol(x2, y2));
    POS.sub(cible).multiplyScalar(longueur / d).add(cible);
    placer();
  }

  // --- ce qu'on voit : un rectangle de l'image (zoom), qui remplit l'écran ; la 3D suit exactement ---
  const fond = document.getElementById('fond');
  const vue = { x: 0, y: 0, w: l, h }; let flou = 0;
  function appliquerVue() {
    if (actif !== moi) return;
    const W = innerWidth, H = innerHeight;
    const s = Math.max(W / vue.w, H / vue.h);
    const pleineL = l * s, pleineH = h * s;
    let x = (vue.x + vue.w / 2) * s - W / 2, y = (vue.y + vue.h / 2) * s - H / 2;
    x = Math.max(0, Math.min(pleineL - W, x)); y = Math.max(0, Math.min(pleineH - H, y));
    camera.fov = fov; camera.aspect = l / h;
    camera.setViewOffset(pleineL, pleineH, x, y, W, H);
    camera.updateProjectionMatrix();
    if (!couleurUnie) {               // (un fond calme garde son propre cadrage)
      fond.style.backgroundSize = `${pleineL}px ${pleineH}px`;
      fond.style.backgroundPosition = `${-x}px ${-y}px`;
    }
    fond.style.filter = flou > 0.05 ? `blur(${flou}px)` : '';
  }
  addEventListener('resize', appliquerVue);
  // la caméra reste exactement à sa place (pas de « respiration ») : sinon la 3D glisserait sur l'image
  aChaqueImage.push(() => { if (actif === moi) { camera.position.copy(POS); vise.copy(cible); } });
  /** Ce décor devient celui qu'on voit (son image, sa caméra). */
  function activer() {
    if (actif === moi) return;
    actif = moi;
    if (!couleurUnie) fond.style.backgroundImage = `url(${url})`;
    camera.position.copy(POS); vise.copy(cible); camera.lookAt(vise);
    appliquerVue();
  }

  /** Va doucement vers un rectangle de l'image ; flou : le fond devient flou (gros plan). */
  function allerPlan(rect, duree = 1200, { flou: f = 0 } = {}) {
    const v0 = { ...vue }, f0 = flou;
    return animer(duree, t => {
      for (const k of ['x', 'y', 'w', 'h']) vue[k] = v0[k] + (rect[k] - v0[k]) * t;
      flou = f0 + (f - f0) * t;
      appliquerVue();
    });
  }
  /** Un rectangle de l'image (16/9), centré sur un point 3D. */
  function rectAutour(p, largeur = 620) {
    const c = versImage(p);
    return { x: c.x - largeur / 2, y: c.y - largeur * 9 / 32, w: largeur, h: largeur * 9 / 16 };
  }

  /** Fond uni (couleur) à la place de l'image, pour une scène sans distraction ; null : l'image revient. */
  function uni(couleur) {
    couleurUnie = couleur;
    fond.style.transition = 'background-color .6s';
    const image = couleur && /\.(jpg|png|webp)$/.test(couleur);     // une image calme (fonds/calme.jpg) ou une couleur
    fond.style.backgroundImage = image ? `url(${couleur})` : couleur ? 'none' : `url(${actif?.url || url})`;
    if (image) { fond.style.backgroundSize = 'cover'; fond.style.backgroundPosition = 'center'; }
    if (couleur && !image) fond.style.backgroundColor = couleur; else fond.style.removeProperty('background-color');
    if (!couleur) (actif || moi).appliquerVue();
  }

  /** Un point 3D sur le rayon d'un pixel, à « dist » mètres de la caméra (pour poser quelque chose devant ce qui est peint). */
  function pointVue(px, py, dist) {
    rayon.setFromCamera(new THREE.Vector2(px / l * 2 - 1, -(py / h * 2 - 1)), camBase);
    return rayon.ray.at(dist, new THREE.Vector3());
  }
  /** Combien de mètres fait un pixel de l'image, à « dist » mètres de la caméra. */
  const mParPx = dist => 2 * dist * Math.tan(fov * Math.PI / 360) / h;
  /** Montre tout de suite un rectangle de l'image (sans glisser). */
  function cadrer(rect) { Object.assign(vue, rect); flou = 0; appliquerVue(); }
  /** Change l'image (une autre image peinte avec la même vue : un autre lieu vu de côté…). */
  function changer(u) {
    url = u; moi.url = u;
    if (actif === moi && !couleurUnie) fond.style.backgroundImage = `url(${u})`;
  }

  const moi = { url, l, h, sol, pointVue, mParPx, cadrer, changer, regard: () => camBase.quaternion.clone(), surMur, versImage, echelle, appliquerVue, allerPlan, rectAutour, uni, activer, actif: () => actif === moi, position: () => POS.clone(), TOUT: { x: 0, y: 0, w: l, h } };
  if (!actif) { actif = moi; fond.style.backgroundImage = `url(${url})`; }   // le premier décor créé est celui qu'on voit
  return moi;
}

/** Une ombre douce sous un objet (une tache sombre, bien moins coûteuse que de vraies ombres). */
let matOmbre = null;
export function ombre(parent, lx, lz = lx) {
  if (!matOmbre) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    matOmbre = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(lx, lz), matOmbre);
  o.rotation.x = -Math.PI / 2; o.position.y = 0.005; o.renderOrder = -1;
  parent.add(o);
  return o;
}
