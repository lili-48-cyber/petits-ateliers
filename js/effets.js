// Confettis (dessinés sur un canvas).
const canvas = document.getElementById('effets');
const c2d = canvas.getContext('2d');
let particules = [];
let anim = null;

const COULEURS = ['#ff5a6e', '#ffd84a', '#7ab8ff', '#7fdba0', '#a98bff', '#ff8ad1', '#ffa53a'];

export function confettis(x = 800, y = 300, nombre = 140) {
  for (let i = 0; i < nombre; i++) {
    const angle = Math.random() * Math.PI * 2;
    const vitesse = 6 + Math.random() * 12;
    particules.push({
      x, y,
      vx: Math.cos(angle) * vitesse,
      vy: Math.sin(angle) * vitesse - 8,
      taille: 10 + Math.random() * 14,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 0.4,
      couleur: COULEURS[i % COULEURS.length],
      vie: 1,
    });
  }
  if (!anim) anim = requestAnimationFrame(boucle);
}

function boucle() {
  c2d.clearRect(0, 0, canvas.width, canvas.height);
  particules = particules.filter(p => p.vie > 0 && p.y < 1100);
  for (const p of particules) {
    p.vy += 0.45;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vrot;
    p.vie -= 0.006;
    c2d.save();
    c2d.globalAlpha = Math.max(0, Math.min(1, p.vie * 2));
    c2d.translate(p.x, p.y);
    c2d.rotate(p.rot);
    c2d.fillStyle = p.couleur;
    c2d.fillRect(-p.taille / 2, -p.taille / 4, p.taille, p.taille / 2);
    c2d.restore();
  }
  if (particules.length) anim = requestAnimationFrame(boucle);
  else { anim = null; c2d.clearRect(0, 0, canvas.width, canvas.height); }
}

export function animerClasse(el, classe) {
  el.classList.remove(classe);
  void el.offsetWidth; // relance l'animation
  el.classList.add(classe);
  el.addEventListener('animationend', () => el.classList.remove(classe), { once: true });
}
