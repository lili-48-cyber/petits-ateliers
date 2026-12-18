// Les 3 objets à construire dans l'atelier, dessinés en SVG (dessins originaux).
// Chaque objet est dans une boîte de 600 × 400, posée sur l'établi.
// Chaque étape fait apparaître une pièce et des points à toucher (clous, vis ou trous).

const DEFS = `
<defs>
  <linearGradient id="bois" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b673"/><stop offset="1" stop-color="#cf8a47"/></linearGradient>
  <linearGradient id="boisF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d69350"/><stop offset="1" stop-color="#ad6b31"/></linearGradient>
  <linearGradient id="voile" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#e8eef8"/></linearGradient>
  <linearGradient id="eau" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fd4ff"/><stop offset="1" stop-color="#3aa8f0"/></linearGradient>
</defs>`;

const TRAIT = 'stroke="#9e5f2b" stroke-width="6" stroke-linejoin="round"';
const FANTOME = 'fill="none" stroke="#ffffff" stroke-width="5" stroke-dasharray="16 12" opacity="0.8"';

export const OBJETS = {
  nichoir: {
    mot: 'Nichoir',
    image: 'img/bird.png',
    fantome: `<path d="M150 180 L300 55 L450 180 L420 180 L420 360 L180 360 L180 180 Z" ${FANTOME}/>`,
    etapes: [
      {
        action: 'clouer',
        piece: `<rect x="165" y="170" width="22" height="190" rx="8" fill="url(#boisF)" ${TRAIT}/>
                <rect x="413" y="170" width="22" height="190" rx="8" fill="url(#boisF)" ${TRAIT}/>
                <rect x="180" y="165" width="240" height="195" rx="12" fill="url(#bois)" ${TRAIT}/>
                <g stroke="#c27c3c" stroke-width="3" opacity="0.6"><line x1="200" y1="230" x2="400" y2="230"/><line x1="200" y1="295" x2="400" y2="295"/></g>`,
        points: [[205, 330], [395, 330]],
      },
      {
        action: 'visser',
        vis: 'cruciforme',
        piece: `<path d="M140 186 L300 50 L312 72 L160 204 Z" fill="url(#boisF)" ${TRAIT}/>
                <path d="M460 186 L300 50 L288 72 L440 204 Z" fill="url(#bois)" ${TRAIT}/>`,
        points: [[220, 128], [380, 128]],
      },
      {
        action: 'percer',
        piece: '',
        points: [[300, 245]],
        trou: `<circle cx="300" cy="245" r="40" fill="#5a3416"/><circle cx="300" cy="245" r="40" fill="none" stroke="#9e5f2b" stroke-width="5"/>
               <rect x="290" y="300" width="20" height="40" rx="8" fill="url(#boisF)" ${TRAIT} transform="rotate(90 300 320)"/>`,
      },
    ],
  },

  bateau: {
    mot: 'Bateau',
    image: null,
    fantome: `<path d="M110 250 L490 250 L430 340 L170 340 Z M300 250 L300 60 M312 75 L312 230 L440 230 Z" ${FANTOME}/>`,
    etapes: [
      {
        action: 'clouer',
        piece: `<path d="M110 250 L490 250 L430 340 L170 340 Z" fill="url(#bois)" ${TRAIT}/>
                <g stroke="#c27c3c" stroke-width="3" opacity="0.6"><line x1="135" y1="280" x2="465" y2="280"/><line x1="155" y1="310" x2="445" y2="310"/></g>
                <rect x="100" y="240" width="400" height="20" rx="8" fill="url(#boisF)" ${TRAIT}/>`,
        points: [[175, 292], [425, 292]],
      },
      {
        action: 'percer',
        piece: '',
        points: [[300, 250]],
        trou: `<ellipse cx="300" cy="250" rx="18" ry="9" fill="#5a3416"/>`,
      },
      {
        action: 'visser',
        vis: 'torx',
        piece: `<rect x="291" y="58" width="18" height="194" rx="8" fill="url(#boisF)" ${TRAIT}/>
                <path d="M318 76 L318 226 L448 226 Z" fill="url(#voile)" stroke="#c3cad8" stroke-width="5" stroke-linejoin="round"/>
                <path d="M309 58 L309 92 L262 75 Z" fill="#ff5a6e"/>`,
        points: [[262, 236], [338, 236]],
      },
    ],
  },

  voiture: {
    mot: 'Voiture',
    image: null,
    fantome: `<path d="M120 200 L480 200 L480 290 L120 290 Z" ${FANTOME}/><circle cx="200" cy="300" r="55" ${FANTOME}/><circle cx="400" cy="300" r="55" ${FANTOME}/>`,
    etapes: [
      {
        action: 'percer',
        piece: `<rect x="120" y="195" width="360" height="100" rx="34" fill="url(#bois)" ${TRAIT}/>
                <rect x="150" y="210" width="80" height="20" rx="10" fill="#ffffff" opacity="0.25"/>
                <circle cx="470" cy="235" r="12" fill="#ffd84a" stroke="#c79a2a" stroke-width="4"/>`,
        points: [[200, 292], [400, 292]],
        trou: `<circle cx="200" cy="292" r="15" fill="#5a3416"/><circle cx="400" cy="292" r="15" fill="#5a3416"/>`,
        trouParPoint: true,
      },
      {
        action: 'visser',
        vis: 'cruciforme',
        piece: `<circle cx="200" cy="300" r="56" fill="url(#boisF)" ${TRAIT}/><circle cx="200" cy="300" r="30" fill="url(#bois)" ${TRAIT}/>
                <circle cx="400" cy="300" r="56" fill="url(#boisF)" ${TRAIT}/><circle cx="400" cy="300" r="30" fill="url(#bois)" ${TRAIT}/>`,
        points: [[200, 300], [400, 300]],
      },
      {
        action: 'clouer',
        piece: `<rect x="300" y="112" width="34" height="96" rx="12" fill="url(#boisF)" ${TRAIT}/>
                <rect x="236" y="176" width="108" height="30" rx="12" fill="url(#bois)" ${TRAIT}/>`,
        points: [[317, 140], [262, 191]],
      },
    ],
  },
};

/** Fabrique le SVG d'un objet. Renvoie l'élément et des fonctions pour le faire avancer. */
export function creerObjet(id) {
  const o = OBJETS[id];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 600 400');
  svg.innerHTML = DEFS
    + `<g class="vagues" opacity="0"><path d="M60 330 Q120 300 180 330 T300 330 T420 330 T540 330 V400 H60 Z" fill="url(#eau)"/></g>`
    + `<g class="fantome">${o.fantome}</g>`
    + o.etapes.map((e, i) => `<g class="etape" data-i="${i}" opacity="0">${e.piece}</g><g class="trous" data-i="${i}"></g><g class="fixations" data-i="${i}"></g>`).join('');
  return { svg, def: o };
}
