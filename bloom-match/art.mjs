// Bloom Match illustration set: six garden pieces, special pieces, moss and icons.
// All artwork is inline SVG so the package has no remote assets.
// Authored with TRAE / DeepSeek / DeepSeek-V4.1-Flash.

const PALETTE = [
  { main: '#dd6285', dark: '#8f2f4c', light: '#f4b3c4', deep: '#b64163' }, // rose
  { main: '#5f92da', dark: '#315d9c', light: '#bad4f4', deep: '#3f74bf' }, // bluebell
  { main: '#63a35c', dark: '#356740', light: '#b4d9a5', deep: '#4a8a4b' }, // leaf
  { main: '#9165c4', dark: '#5a3a86', light: '#d3b6ee', deep: '#7549a9' }, // berry
  { main: '#e3ab3c', dark: '#a06f1c', light: '#f8dc9b', deep: '#c98d24' }, // sun
  { main: '#35a49a', dark: '#1e6663', light: '#a4ded7', deep: '#288579' }, // butterfly
];

function rose() {
  const p = PALETTE[0];
  let petals = '';
  for (let i = 0; i < 5; i++) {
    petals += `<ellipse cx="0" cy="-8.4" rx="7.3" ry="9" transform="rotate(${i * 72})" fill="${p.main}" stroke="${p.dark}" stroke-width="1.15"/>`;
  }
  let inner = '';
  for (let i = 0; i < 5; i++) {
    inner += `<ellipse cx="0" cy="-4.4" rx="4.7" ry="5.8" transform="rotate(${i * 72 + 36})" fill="${p.deep}" stroke="${p.dark}" stroke-width="0.8"/>`;
  }
  return `<g transform="translate(25 26)">
    ${petals}
    ${inner}
    <circle r="3.6" fill="${p.light}" stroke="${p.dark}" stroke-width="1"/>
    <path d="M0.4 -1.2 C2.6 -1 3 1.6 1 2.2 C-1.2 2.8 -2.4 1 -1.2 -0.4" fill="none" stroke="${p.dark}" stroke-width="0.9" stroke-linecap="round"/>
  </g>`;
}

function bell() {
  const p = PALETTE[1];
  return `<g transform="translate(25 27)">
    <path d="M-11 -12 C-4 -18 5 -18 11 -12" fill="none" stroke="${p.dark}" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M-2 -16 C-6 -19 -10 -18 -12 -15 C-8 -15 -5 -14 -3 -12 Z" fill="${p.deep}" stroke="${p.dark}" stroke-width="0.9"/>
    <path d="M3 -16 C7 -20 12 -19 14 -16 C10 -16 6 -14 4 -12 Z" fill="${p.deep}" stroke="${p.dark}" stroke-width="0.9"/>
    <path d="M0 -13 C8 -13 12 -6 12 1 L12 5 L8.5 1.6 L6 6 L3 2 L0 6 L-3 2 L-6 6 L-8.5 1.6 L-12 5 L-12 1 C-12 -6 -8 -13 0 -13 Z" fill="${p.main}" stroke="${p.dark}" stroke-width="1.15" stroke-linejoin="round"/>
    <path d="M-7 -2 C-7 -7 -3 -10 0 -10" fill="none" stroke="${p.light}" stroke-width="2" stroke-linecap="round"/>
    <circle cx="0" cy="8.5" r="1.9" fill="${p.light}" stroke="${p.dark}" stroke-width="0.9"/>
  </g>`;
}

function leaf() {
  const p = PALETTE[2];
  return `<g transform="translate(25 25) rotate(-16)">
    <path d="M0 -15 C11 -8 12 6 0 15 C-12 6 -11 -8 0 -15 Z" fill="${p.main}" stroke="${p.dark}" stroke-width="1.2"/>
    <path d="M0 -12 L0 14" fill="none" stroke="${p.dark}" stroke-width="1.1"/>
    <path d="M0 -7 L6.4 -2 M0 -1 L8 3.4 M0 5 L5.6 8.6 M0 -7 L-6.4 -2 M0 -1 L-8 3.4 M0 5 L-5.6 8.6" fill="none" stroke="${p.light}" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M0 15 L0 19" stroke="${p.dark}" stroke-width="1.8" stroke-linecap="round"/>
  </g>`;
}

function berry() {
  const p = PALETTE[3];
  return `<g transform="translate(25 26)">
    <path d="M-2 -11 C-7 -16 -13 -15 -15 -12 C-10 -12 -5 -10 -2 -8 Z" fill="${p.deep}" stroke="${p.dark}" stroke-width="0.9"/>
    <path d="M2 -12 C5 -18 11 -18 14 -15 C9 -15 5 -13 3 -10 Z" fill="${p.deep}" stroke="${p.dark}" stroke-width="0.9"/>
    <circle cx="-7" cy="3" r="7.6" fill="${p.main}" stroke="${p.dark}" stroke-width="1.15"/>
    <circle cx="7" cy="3" r="7.6" fill="${p.main}" stroke="${p.dark}" stroke-width="1.15"/>
    <circle cx="0" cy="-6" r="7.8" fill="${p.main}" stroke="${p.dark}" stroke-width="1.15"/>
    <circle cx="-2.4" cy="-8.4" r="2.2" fill="${p.light}"/>
    <circle cx="-9.2" cy="0.8" r="1.9" fill="${p.light}"/>
    <circle cx="4.8" cy="0.8" r="1.9" fill="${p.light}"/>
    <circle cx="-9.6" cy="6.4" r="0.9" fill="${p.dark}" opacity=".7"/>
    <circle cx="4.6" cy="6.4" r="0.9" fill="${p.dark}" opacity=".7"/>
    <circle cx="0" cy="-6" r="0.9" fill="${p.dark}" opacity=".7"/>
  </g>`;
}

function sun() {
  const p = PALETTE[4];
  let rays = '';
  for (let i = 0; i < 10; i++) {
    rays += `<path d="M0 -9 L3.4 -16.6 L0 -18.8 L-3.4 -16.6 Z" transform="rotate(${i * 36})" fill="${p.main}" stroke="${p.dark}" stroke-width="0.85" stroke-linejoin="round"/>`;
  }
  return `<g transform="translate(25 26)">
    ${rays}
    <circle r="10.6" fill="${p.main}" stroke="${p.dark}" stroke-width="1.2"/>
    <circle r="6.4" fill="${p.light}" stroke="${p.dark}" stroke-width="0.9"/>
    <circle cx="0" cy="-3.4" r="1" fill="${p.deep}"/>
    <circle cx="3.2" cy="0.4" r="1" fill="${p.deep}"/>
    <circle cx="1.4" cy="3.8" r="1" fill="${p.deep}"/>
    <circle cx="-2.8" cy="2.6" r="1" fill="${p.deep}"/>
    <circle cx="-2.6" cy="-2.2" r="1" fill="${p.deep}"/>
  </g>`;
}

function butterfly() {
  const p = PALETTE[5];
  return `<g transform="translate(25 26)">
    <path d="M-1.5 -8 C-8 -18 -20 -17 -19 -8 C-18.2 -2 -11 0 -2 1 Z" fill="${p.main}" stroke="${p.dark}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M1.5 -8 C8 -18 20 -17 19 -8 C18.2 -2 11 0 2 1 Z" fill="${p.main}" stroke="${p.dark}" stroke-width="1.1" stroke-linejoin="round"/>
    <path d="M-1.8 1 C-9 2 -14 7 -11 11 C-7.5 15 -3 11 -1 6 Z" fill="${p.deep}" stroke="${p.dark}" stroke-width="1" stroke-linejoin="round"/>
    <path d="M1.8 1 C9 2 14 7 11 11 C7.5 15 3 11 1 6 Z" fill="${p.deep}" stroke="${p.dark}" stroke-width="1" stroke-linejoin="round"/>
    <ellipse cx="-10.5" cy="-8.2" rx="3.1" ry="2.2" fill="${p.light}" transform="rotate(-24 -10.5 -8.2)"/>
    <ellipse cx="10.5" cy="-8.2" rx="3.1" ry="2.2" fill="${p.light}" transform="rotate(24 10.5 -8.2)"/>
    <rect x="-1.8" y="-9" width="3.6" height="17" rx="1.8" fill="${p.dark}"/>
    <path d="M-1 -9 C-3 -13 -6 -14 -7.5 -14.6 M1 -9 C3 -13 6 -14 7.5 -14.6" fill="none" stroke="${p.dark}" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="-7.5" cy="-14.8" r="1" fill="${p.dark}"/>
    <circle cx="7.5" cy="-14.8" r="1" fill="${p.dark}"/>
  </g>`;
}

const FACES = [rose, bell, leaf, berry, sun, butterfly];

function rainbow() {
  return `<g transform="translate(25 26)">
    <circle r="17" fill="#fdf7e8" stroke="#a67c3a" stroke-width="1.2"/>
    <circle r="13.4" fill="none" stroke="#d4557a" stroke-width="1.6" stroke-dasharray="4 3.2"/>
    <circle r="10.4" fill="none" stroke="#5f92da" stroke-width="1.4" stroke-dasharray="3 3"/>
    <g>
      ${[0, 1, 2, 3, 4, 5].map(i => `<ellipse cx="0" cy="-5.2" rx="4.2" ry="5.4" transform="rotate(${i * 60})" fill="${['#f6b6c8', '#f8dc9b', '#b4d9a5', '#bad4f4', '#d3b6ee', '#a4ded7'][i]}" stroke="#a67c3a" stroke-width="0.7"/>`).join('')}
    </g>
    <circle r="3.4" fill="#fffaf0" stroke="#a67c3a" stroke-width="0.9"/>
    <path d="M0 -2.4 L0.9 -0.7 L2.7 -0.2 L1.4 1.2 L1.7 3 L0 2.1 L-1.7 3 L-1.4 1.2 L-2.7 -0.2 L-0.9 -0.7 Z" fill="#d9a94e"/>
  </g>`;
}

function lineMark(vertical) {
  const rotate = vertical ? ' rotate(90 25 25)' : '';
  return `<g transform="translate(25 25)${rotate} translate(-25 -25)">
    <path d="M9 25 H41" stroke="#fff4d6" stroke-width="4.4" stroke-linecap="round" opacity=".92"/>
    <path d="M9 25 H41" stroke="#b8862f" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M7 25 L13 21 L13 29 Z" fill="#fff4d6" stroke="#b8862f" stroke-width="0.9" stroke-linejoin="round"/>
    <path d="M43 25 L37 21 L37 29 Z" fill="#fff4d6" stroke="#b8862f" stroke-width="0.9" stroke-linejoin="round"/>
  </g>`;
}

function bombMark() {
  return `<g>
    <circle cx="25" cy="26" r="16.6" fill="none" stroke="#fff4d6" stroke-width="2.2" stroke-dasharray="7 4.2" opacity=".9"/>
    <path d="M25 6 L27 11 L32 12 L28 16 L29 21 L25 18 L21 21 L22 16 L18 12 L23 11 Z" fill="#fff4d6" stroke="#b8862f" stroke-width="0.8" stroke-linejoin="round"/>
    <circle cx="25" cy="26" r="4.1" fill="#fff4d6" opacity=".85"/>
    <circle cx="25" cy="26" r="2.1" fill="#b8862f"/>
  </g>`;
}

export function pieceInner(type, special) {
  if (special === 4) return rainbow();
  const face = FACES[type] ? FACES[type]() : '';
  if (special === 1) return face + lineMark(false);
  if (special === 2) return face + lineMark(true);
  if (special === 3) return face + bombMark();
  return face;
}

export function pieceSvg(type, special, extraClass = '') {
  return `<svg class="piece-svg ${extraClass}" viewBox="0 0 50 50" aria-hidden="true">${pieceInner(type, special)}</svg>`;
}

export function mossSvg(layers) {
  const dark = layers > 1;
  return `<svg viewBox="0 0 50 50" aria-hidden="true">
    <rect x="2.5" y="2.5" width="45" height="45" rx="11" fill="${dark ? '#54724b' : '#6f8d5c'}" opacity=".92"/>
    <path d="M8 18 C12 10 20 12 21 18 C22 25 14 26 11 22 Z" fill="#8aa873" opacity=".8"/>
    <path d="M42 16 C44 24 37 28 33 24 C29 20 33 12 39 12 Z" fill="#7f9d66" opacity=".85"/>
    <path d="M12 40 C16 34 23 35 24 40 C25 45 17 46 14 43 Z" fill="#83a06c" opacity=".8"/>
    <path d="M31 39 C33 33 41 34 42 39 C43 44 34 45 32 42 Z" fill="#7a9a62" opacity=".85"/>
    <path d="M18 22 C20 16 27 17 28 21 C29 26 21 27 19 24 Z" fill="#9ab884" opacity=".75"/>
    <path d="M24 9 C27 6 31 8 31 11 C31 14 26 15 24 12 Z" fill="#a9c491" opacity=".8"/>
    <path d="M14 30 C16 28 19 29 19 31 C19 33 15 34 14 33 Z" fill="#b3cc99" opacity=".7"/>
    <path d="M35 30 C37 28 40 29 40 31 C40 33 36 34 35 33 Z" fill="#b3cc99" opacity=".7"/>
  </svg>`;
}

export function mossGoalSvg() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2.4" y="3.6" width="19.2" height="17.2" rx="5.2" fill="#6f8d5c" stroke="#4c6a42" stroke-width="1.1"/>
    <path d="M6 12 C7.4 8.6 11 9 11.4 11.4 C11.8 14 8 14.8 6.4 13.2 Z" fill="#93b17c"/>
    <path d="M13.2 9.4 C14.2 6.6 18 7.2 18.2 9.8 C18.4 12.4 14.6 13 13.6 11 Z" fill="#a9c491"/>
    <path d="M9 16.6 C10.2 14.2 13.8 14.6 14 16.8 C14.2 19 10.2 19.2 9 17.8 Z" fill="#84a26c"/>
    <path d="M15.2 15.4 C16.8 13.4 19.8 14.4 19.6 16.4 C19.4 18.4 16.2 18.4 15.2 17.2 Z" fill="#b7cf9e"/>
  </svg>`;
}

export function layerBadge(layers) {
  return layers > 1 ? `<span class="moss-badge">${layers}</span>` : '';
}

const ICONS = {
  map: '<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20Z"/><path d="M9 4v13.5M15 6.5V20"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/>',
  hint: '<path d="M9.2 18.2h5.6M10 21h4"/><path d="M12 3.2a6 6 0 0 0-3.4 10.9c.6.5.9 1.2.9 1.9h5c0-.7.3-1.4.9-1.9A6 6 0 0 0 12 3.2Z"/><path d="M12 7.2v3.2"/>',
  restart: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.6h-4.6"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  star: '<path d="M12 3.4 14.6 9l6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.8 9.4 9Z"/>',
  lock: '<rect x="5" y="10" width="14" height="10.5" rx="2.4"/><path d="M8.4 10V7.6a3.6 3.6 0 0 1 7.2 0V10"/>',
  play: '<path d="M8.5 5.4 19 12 8.5 18.6Z"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  flower: '<circle cx="12" cy="12" r="2.6"/><path d="M12 2.6c2.6 0 3.9 3 2.6 5M12 21.4c-2.6 0-3.9-3-2.6-5M2.6 12c0-2.6 3-3.9 5-2.6M21.4 12c0 2.6-3 3.9-5 2.6M5.6 5.6c1.8-1.8 4.6-.6 4.9 1.8M18.4 18.4c-1.8 1.8-4.6.6-4.9-1.8M18.4 5.6c1.8 1.8.6 4.6-1.8 4.9M5.6 18.4c-1.8-1.8-.6-4.6 1.8-4.9"/>',
  leaf: '<path d="M20 4C9 4 4 9.5 4 15.5 4 19 6.4 21 9.5 21 15.5 21 20 15 20 4Z"/><path d="M5 20C8 15 12 11 17 8"/>',
  sparkle: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6.2 6.2l3 3M14.8 14.8l3 3M17.8 6.2l-3 3M9.2 14.8l-3 3"/>',
  sound: '<path d="M5 10v4h3l4 3.5v-11L8 10Z"/><path d="M15.5 9.5a3.6 3.6 0 0 1 0 5M17.8 7a7 7 0 0 1 0 10"/>',
};

export function icon(name, size = 20) {
  const body = ICONS[name] || '';
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

export function crestSvg() {
  return `<svg viewBox="0 0 64 64" aria-hidden="true" class="crest-svg">
    <circle cx="32" cy="32" r="29" fill="#f6eeda" stroke="#b9904e" stroke-width="1.4"/>
    <circle cx="32" cy="32" r="24.5" fill="none" stroke="#d8c39a" stroke-width="1"/>
    ${[0, 1, 2, 3, 4].map(i => `<ellipse cx="0" cy="-11" rx="8" ry="11.4" transform="translate(32 34) rotate(${i * 72 + 18})" fill="#e086a0" stroke="#a05568" stroke-width="0.9"/>`).join('')}
    <circle cx="32" cy="34" r="6.4" fill="#f7d7c6" stroke="#a05568" stroke-width="0.9"/>
    <circle cx="32" cy="34" r="2.6" fill="#c98a3f"/>
    <path d="M32 6.2 C33.4 8.6 36.4 9.4 38.8 8.6" fill="none" stroke="#8fa377" stroke-width="1.2" stroke-linecap="round"/>
  </svg>`;
}

export function vineCornerSvg() {
  return `<svg viewBox="0 0 140 140" aria-hidden="true">
    <path d="M2 138C2 96 18 62 52 44 80 29 112 24 138 26" fill="none" stroke="#9aae83" stroke-width="1.6"/>
    <path d="M18 112C24 96 36 88 50 86 42 98 34 106 18 112Z" fill="#a9bd90" opacity=".85"/>
    <path d="M46 82C50 66 62 58 76 58 68 70 58 78 46 82Z" fill="#9fb583" opacity=".85"/>
    <path d="M78 54C86 42 100 38 112 42 102 52 90 56 78 54Z" fill="#b3c69a" opacity=".8"/>
    <path d="M110 34C118 28 128 28 134 32 126 38 118 39 110 34Z" fill="#a2b788" opacity=".9"/>
    <circle cx="34" cy="100" r="3.2" fill="#e0a5b4" opacity=".9"/>
    <circle cx="70" cy="66" r="2.8" fill="#e0a5b4" opacity=".85"/>
    <circle cx="104" cy="46" r="2.4" fill="#e0a5b4" opacity=".8"/>
  </svg>`;
}

export const PIECE_NAMES = ['rose', 'bell', 'leaf', 'berry', 'sun', 'butterfly'];
