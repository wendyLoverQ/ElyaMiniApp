// 星旅卡牌 · 美术层：以角色参数生成原创 SVG 卡面、战斗徽章与元素纹章。
// 本文件不接触 DOM，既供界面内联渲染，也供 tools/preview.mjs 离屏合成预览图。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import { ELEMENTS } from './data.mjs';

let seq = 0;

function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function stars(seed, count, width, height) {
  let h = seed || 1;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const x = (h % 1000) / 1000 * width;
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const y = (h % 1000) / 1000 * height;
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const r = 0.5 + (h % 100) / 100 * 1.1;
    out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.12 + (h % 50) / 100).toFixed(2)}"/>`);
  }
  return out.join('');
}

// ---------------------------------------------------------------------------
// 元素纹章
// ---------------------------------------------------------------------------

const SIGIL_GLYPH = {
  glow: '<circle cx="24" cy="24" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M24 4v7M24 37v7M4 24h7M37 24h7M10 10l5 5M33 33l5 5M38 10l-5 5M15 33l-5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  tide: '<path d="M6 30c6-7 10-7 16 0s10 7 16 0" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M6 20c6-7 10-7 16 0s10 7 16 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".68"/>',
  verdant: '<path d="M24 40V14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M24 24c-10 0-14-6-14-12 8 0 14 4 14 12zM24 30c10 0 14-6 14-12-8 0-14 4-14 12z" fill="currentColor" opacity=".85"/>',
  gale: '<path d="M7 18h24a6 6 0 1 0-6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M7 27h17a5 5 0 1 1-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".72"/>',
};

export function sigilSvg(element, size = 20) {
  const meta = ELEMENTS[element] ?? ELEMENTS.glow;
  return `<svg class="sigil" width="${size}" height="${size}" viewBox="0 0 48 48" style="color:${meta.color}" aria-hidden="true">${SIGIL_GLYPH[element] ?? SIGIL_GLYPH.glow}</svg>`;
}

// ---------------------------------------------------------------------------
// 卡面
// ---------------------------------------------------------------------------

function backHair(type, c) {
  const a = c.hairColor;
  const b = c.hairShade;
  switch (type) {
    case 'longwave':
      return `<path d="M56 104c-14 34-18 84-10 156 6 8 18 8 22-2 4-40 4-70 10-70s6 30 10 70c4 10 16 10 22 2 8-72 4-122-10-156-10-18-34-18-44 0z" fill="${b}"/>
        <path d="M64 112c-8 30-10 76-4 132 4 6 10 6 12 0 3-30 3-56 6-56s3 26 6 56c2 6 8 6 12 0 6-56 4-102-4-132-8-14-20-14-28 0z" fill="${a}"/>`;
    case 'longstraight':
      return `<path d="M58 96c-10 40-12 106-6 166h116c6-60 4-126-6-166-12-22-92-22-104 0z" fill="${b}"/>
        <path d="M68 104c-8 36-9 92-4 142h12c-2-48-1-92 3-118 3-14 4-20 4-24zM152 104c8 36 9 92 4 142h-12c2-48 1-92-3-118-3-14-4-20-4-24z" fill="${a}"/>`;
    case 'braid':
      return `<path d="M60 100c-10 36-10 82-2 116 6 8 16 6 18-2 1-18 1-32 3-44z" fill="${b}"/>
        <path d="M150 116c10 26 12 52 8 78" stroke="${b}" stroke-width="16" stroke-linecap="round" fill="none"/>
        <g fill="${a}"><ellipse cx="156" cy="128" rx="11" ry="9"/><ellipse cx="159" cy="146" rx="10" ry="8"/><ellipse cx="160" cy="162" rx="9" ry="7"/><ellipse cx="160" cy="177" rx="7" ry="6"/></g>
        <path d="M156 184l4 14 5-14z" fill="${b}"/>`;
    case 'sidetail':
      return `<path d="M64 100c-12 30-12 62-4 86 6 8 16 6 18-2 2-16 2-30 6-42z" fill="${b}"/>
        <path d="M146 100c18 6 26 26 24 52-2 26-14 46-12 68 2 8-8 12-12 4-6-24 2-44 2-64 0-18-6-34-14-44z" fill="${a}"/>
        <path d="M152 120c12 12 14 30 10 48" stroke="${b}" stroke-width="3" fill="none" opacity=".5"/>`;
    case 'twin':
      return `<path d="M70 108c-20 26-24 60-16 92 4 8 14 8 16 0 3-26 4-46 10-62zM150 108c20 26 24 60 16 92-4 8-14 8-16 0-3-26-4-46-10-62z" fill="${b}"/>
        <path d="M76 118c-12 22-14 46-10 70 2 5 6 5 8 0 2-24 4-40 8-52zM144 118c12 22 14 46 10 70-2 5-6 5-8 0-2-24-4-40-8-52z" fill="${a}"/>`;
    case 'highbun':
      return `<circle cx="110" cy="52" r="22" fill="${b}"/><circle cx="110" cy="52" r="16" fill="${a}"/>
        <path d="M66 104c-8 24-8 48-2 66 6 6 14 4 14-4 1-18 2-32 6-44zM154 104c8 24 8 48 2 66-6 6-14 4-14-4-1-18-2-32-6-44z" fill="${b}"/>`;
    case 'bob':
      return `<path d="M62 100c-8 26-6 52 2 66 4 6 14 6 16-2 3-16 2-28 6-38zM158 100c8 26 6 52-2 66-4 6-14 6-16-2-3-16-2-28-6-38z" fill="${b}"/>
        <path d="M64 108c-4 20-4 42 0 56 2 4 6 4 8 0 2-16 2-30 4-40zM156 108c4 20 4 42 0 56-2 4-6 4-8 0-2-16-2-30-4-40z" fill="${a}"/>`;
    case 'wolfcut':
      return `<path d="M60 96c-12 30-10 54 0 72l10-8 4 12 10-12 6 14 8-16 8 10 10-12 8 12 8-14 6 10 10-10c10-20 10-44 0-58-16-22-72-24-88 0z" fill="${b}"/>
        <path d="M64 102c-6 22-4 42 2 54l8-6 4 8 8-10 6 10 8-12 8 8 8-10 8 10 6-8 8 6c6-12 6-30-2-44-14-18-66-20-72-6z" fill="${a}"/>`;
    case 'ponytail':
      return `<path d="M108 66c26-26 52-10 50 18-2 24-18 34-16 62 2 10-10 16-14 6-6-22 2-40 2-56 0-12-8-22-22-26z" fill="${b}"/>
        <path d="M112 68c18-14 36-4 36 16 0 18-12 28-10 48 1 6-6 8-8 2-4-16 2-32 2-44 0-8-6-16-20-22z" fill="${a}"/>`;
    case 'hood':
      return `<path d="M110 44c-38 0-58 34-54 76 3 30 10 48 14 62h80c4-14 11-32 14-62 4-42-16-76-54-76z" fill="${c.outfit}"/>
        <path d="M110 52c-30 0-46 28-43 64 2 24 8 40 12 54h62c4-14 10-30 12-54 3-36-13-64-43-64z" fill="${c.outfitAlt}" opacity=".9"/>
        <path d="M110 44c-38 0-58 34-54 76" fill="none" stroke="${c.trim}" stroke-width="2.4" opacity=".55"/>`;
    case 'short':
      return `<path d="M62 104c-6 20-4 36 2 46 4 4 10 2 10-4 1-14 2-24 5-32zM158 104c6 20 4 36-2 46-4 4-10 2-10-4-1-14-2-24-5-32z" fill="${b}"/>`;
    case 'crown':
      return `<path d="M62 96c-8 22-6 40 0 52l8-6 4 10 8-12 8 10 8-14 8 12 10-12 6 10 10-10c8-16 8-34 0-48-14-20-66-20-80 0z" fill="${b}"/>
        <path d="M68 46l10-26 12 18 20-26 20 26 12-18 10 26-42 10z" fill="${c.trim}"/>
        <path d="M68 46l42 10 42-10-8 12-34 8-34-8z" fill="${c.accent}" opacity=".65"/>`;
    case 'helm':
      return `<path d="M110 46c-32 0-50 24-50 58 0 18 4 32 8 44h84c4-12 8-26 8-44 0-34-18-58-50-58z" fill="${c.hairColor}"/>
        <path d="M110 52c-26 0-42 20-42 50 0 16 3 28 6 38h72c3-10 6-22 6-38 0-30-16-50-42-50z" fill="${c.hairShade}"/>
        <path d="M78 104h64M110 60v44" stroke="${c.outfit}" stroke-width="8" opacity=".55"/>
        <path d="M72 96l12-10M148 96l-12-10" stroke="${c.trim}" stroke-width="2.4"/>`;
    default:
      return `<path d="M64 104c-8 24-6 44 0 56 4 4 10 4 12-2 3-16 2-28 6-38zM156 104c8 24 6 44 0 56-4 4-10 4-12-2-3-16-2-28-6-38z" fill="${b}"/>`;
  }
}

function frontHair(type, c) {
  const a = c.hairColor;
  const b = c.hairShade;
  if (type === 'hood') {
    return `<path d="M72 96c8-26 26-40 38-40s30 14 38 40c-10-12-22-18-38-18s-28 6-38 18z" fill="${c.outfit}" opacity=".92"/>`;
  }
  if (type === 'helm') {
    return `<path d="M82 92c8-18 18-26 28-26s20 8 28 26c-10-8-18-12-28-12s-18 4-28 12z" fill="${c.hairColor}"/>`;
  }
  if (type === 'crown') {
    return `<path d="M74 96c8-30 24-46 36-46s28 16 36 46c-12-18-22-26-36-26s-24 8-36 26z" fill="${a}"/>`;
  }
  const variants = {
    short: `<path d="M70 98c10-28 28-42 40-42s30 14 40 42c-12-18-24-24-40-24s-28 6-40 24z" fill="${a}"/>
      <path d="M130 58c10 0 16 8 18 20-6-8-12-12-18-12z" fill="${b}" opacity=".6"/>`,
    bob: `<path d="M68 102c8-32 26-48 42-48s34 16 42 48c-14-22-26-30-42-30s-28 8-42 30z" fill="${a}"/>
      <path d="M86 82c10-10 34-12 48-2-8 10-20 16-30 16s-14-6-18-14z" fill="${b}" opacity=".45"/>`,
    ponytail: `<path d="M70 96c8-30 26-44 40-44s32 14 40 44c-12-20-24-28-40-28s-28 8-40 28z" fill="${a}"/>
      <path d="M72 92c14-6 24-18 30-34 2 14 10 26 22 30-16 6-36 8-52 4z" fill="${b}" opacity=".4"/>`,
    wolfcut: `<path d="M68 98c6-30 24-46 42-46s36 16 42 46l-12-10-6 12-10-14-8 12-8-14-10 14-8-12-6 12z" fill="${a}"/>
      <path d="M92 64l8 18 10-20 10 20 8-18-6 26-24 4-12-12z" fill="${b}" opacity=".42"/>`,
    longwave: `<path d="M68 104c8-34 26-52 42-52s34 18 42 52c-8-16-16-26-26-32-4 16-14 26-30 28-14 2-22-4-28-12-4 6-6 12-8 16z" fill="${a}"/>`,
    longstraight: `<path d="M68 100c8-30 26-46 42-46s34 16 42 46c-10-20-24-30-42-30s-32 10-42 30z" fill="${a}"/>`,
    braid: `<path d="M70 98c8-30 26-46 40-46s32 16 40 46c-10-22-22-32-34-32-4 0-8 10-18 12-12 4-22 6-28 20z" fill="${a}"/>`,
    sidetail: `<path d="M68 102c8-32 26-50 42-50s34 18 42 50c-12-22-26-32-42-32-10 0-18 10-24 22-4 6-10 8-18 10z" fill="${a}"/>`,
    twin: `<path d="M68 102c8-32 26-48 42-48s34 16 42 48c-14-24-26-32-42-32s-28 8-42 32z" fill="${a}"/>`,
    highbun: `<path d="M70 100c8-30 26-46 40-46s32 16 40 46c-12-22-24-30-40-30s-28 8-40 30z" fill="${a}"/>`,
    hood: '',
  };
  return variants[type] ?? variants.bob;
}

function brows(type, mood) {
  const color = '#3a3346';
  if (mood === 'sharp' || mood === 'cold' || mood === 'resolve') {
    return `<path d="M87 104l15 4M133 104l-15 4" stroke="${color}" stroke-width="2.4" stroke-linecap="round" opacity=".78"/>`;
  }
  if (mood === 'worried') {
    return `<path d="M87 106l15-4M133 106l-15-4" stroke="${color}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`;
  }
  if (mood === 'smirk') {
    return `<path d="M87 106l15 3M133 103l-15 6" stroke="${color}" stroke-width="2.2" stroke-linecap="round" opacity=".7"/>`;
  }
  return `<path d="M87 105h15M133 105h-15" stroke="${color}" stroke-width="2.2" stroke-linecap="round" opacity=".58"/>`;
}

function eyes(c, mood) {
  const narrow = mood === 'cold' || mood === 'sharp' || mood === 'stoic';
  const ry = narrow ? 4.9 : 6.4;
  const eye = c.eye;
  const lash = '#2e2838';
  return `<g>
    <ellipse cx="94" cy="120" rx="8.4" ry="${ry}" fill="#fff"/>
    <ellipse cx="126" cy="120" rx="8.4" ry="${ry}" fill="#fff"/>
    <ellipse cx="95" cy="120" rx="4.9" ry="${ry - 0.7}" fill="${eye}"/>
    <ellipse cx="125" cy="120" rx="4.9" ry="${ry - 0.7}" fill="${eye}"/>
    <ellipse cx="95" cy="120" rx="2.1" ry="${ry - 1.8}" fill="#241f30"/>
    <ellipse cx="125" cy="120" rx="2.1" ry="${ry - 1.8}" fill="#241f30"/>
    <circle cx="96.6" cy="117.6" r="1.5" fill="#fff" opacity=".92"/>
    <circle cx="126.6" cy="117.6" r="1.5" fill="#fff" opacity=".92"/>
    <path d="M84 116c6-5 13-6 20-2M116 114c7-4 14-3 20 2" stroke="${lash}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  </g>`;
}

function mouth(mood) {
  if (mood === 'smirk') return `<path d="M104 140c4 3 9 3 12 0" stroke="#a05e58" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if (mood === 'warm' || mood === 'gentle') return `<path d="M104 139c4 4 8 4 12 0" stroke="#b0675f" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  if (mood === 'worried') return `<path d="M104 141c4-3 8-3 12 0" stroke="#a05e58" stroke-width="1.9" fill="none" stroke-linecap="round"/>`;
  return `<path d="M105 140h10" stroke="#a05e58" stroke-width="2" stroke-linecap="round"/>`;
}

function ornament(kind, c) {
  const t = c.trim;
  const a = c.accent;
  const map = {
    sun: `<circle cx="110" cy="118" r="70" fill="none" stroke="${a}" stroke-width="1.2" opacity=".5"/>${Array.from({ length: 12 }, (_, i) => { const ang = i * Math.PI / 6; const x1 = 110 + Math.cos(ang) * 76; const y1 = 118 + Math.sin(ang) * 76; const x2 = 110 + Math.cos(ang) * 86; const y2 = 118 + Math.sin(ang) * 86; return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${a}" stroke-width="1.6" opacity=".38"/>`; }).join('')}`,
    wave: `<path d="M28 190c16-14 26-14 42 0s26 14 42 0 26-14 42 0" fill="none" stroke="${a}" stroke-width="1.8" opacity=".35"/><path d="M28 206c16-14 26-14 42 0s26 14 42 0 26-14 42 0" fill="none" stroke="${a}" stroke-width="1.4" opacity=".22"/>`,
    feather: `<path d="M168 58c-22 10-34 32-34 58 20-6 32-26 34-58z" fill="${a}" opacity=".35"/><path d="M166 62c-14 14-22 30-28 50" stroke="${t}" stroke-width="1.4" opacity=".5"/>`,
    root: `<path d="M110 214c-18 8-30 26-34 54M110 214c18 8 30 26 34 54M110 214v54" stroke="${a}" stroke-width="2" opacity=".3" stroke-linecap="round"/>`,
    eclipse: `<circle cx="110" cy="118" r="72" fill="none" stroke="${a}" stroke-width="2" opacity=".4"/><circle cx="110" cy="118" r="80" fill="none" stroke="${a}" stroke-width="1" opacity=".22"/>`,
    leaf: `<path d="M160 190c-24 0-36-14-36-34 22 0 36 12 36 34z" fill="${a}" opacity=".3"/><path d="M158 188c-12-8-20-16-28-28" stroke="${t}" stroke-width="1.4" opacity=".45"/>`,
    thorn: `<path d="M34 226l10-18 8 14 6-20 8 16 8-14 6 18" stroke="${a}" stroke-width="2" fill="none" opacity=".35" stroke-linecap="round"/>`,
    mirror: `<ellipse cx="110" cy="118" rx="84" ry="94" fill="none" stroke="${a}" stroke-width="1.4" opacity=".34"/><ellipse cx="110" cy="118" rx="90" ry="100" fill="none" stroke="${t}" stroke-width="1" opacity=".2"/>`,
    flame: `<path d="M160 210c-8-18 4-26 2-40 12 10 16 26 8 38-4 6-8 8-10 2z" fill="${a}" opacity=".3"/>`,
    frost: `<g stroke="${a}" stroke-width="1.4" opacity=".32" fill="none">${Array.from({ length: 6 }, (_, i) => { const ang = i * Math.PI / 3; const x = 110 + Math.cos(ang) * 80; const y = 118 + Math.sin(ang) * 80; return `<path d="M110 118L${x.toFixed(1)} ${y.toFixed(1)}"/>`; }).join('')}</g>`,
    sand: `${Array.from({ length: 26 }, (_, i) => { const h = hash(`sand${i}${c.hairColor}`); const x = 30 + h % 160; const y = 70 + (h >> 8) % 170; return `<circle cx="${x}" cy="${y}" r="${1 + (h % 2)}" fill="${a}" opacity=".25"/>`; }).join('')}`,
    mirage: `<path d="M30 214c14-12 24-12 38 0s24 12 38 0 24-12 38 0 24 12 38 0" fill="none" stroke="${a}" stroke-width="1.4" opacity=".22"/>`,
    starvine: `<path d="M34 240c22-40 30-80 26-120M186 240c-22-40-30-80-26-120" fill="none" stroke="${a}" stroke-width="1.8" opacity=".28"/><circle cx="52" cy="168" r="2.4" fill="${a}" opacity=".7"/><circle cx="168" cy="150" r="2" fill="${a}" opacity=".6"/><circle cx="58" cy="208" r="1.8" fill="${a}" opacity=".5"/>`,
    plume: `<path d="M166 58c-18 16-26 40-24 66 16-14 24-38 24-66z" fill="${a}" opacity=".3"/>`,
    spore: `${Array.from({ length: 9 }, (_, i) => { const h = hash(`spore${i}${c.hairColor}`); return `<circle cx="${40 + h % 140}" cy="${60 + (h >> 9) % 190}" r="${2 + h % 3}" fill="${a}" opacity=".22"/>`; }).join('')}`,
    web: `<g stroke="${a}" stroke-width="1.2" opacity=".22" fill="none"><path d="M110 40l60 100-60 100-60-100z"/><path d="M110 70l36 70-36 70-36-70z"/><path d="M50 140h120M80 90l60 100M140 90l-60 100"/></g>`,
    moon: `<path d="M150 56a46 46 0 1 0 0 92 52 52 0 1 1 0-92z" fill="${a}" opacity=".28"/>`,
  };
  return map[kind] ?? '';
}

function weapon(kind, c) {
  const steel = '#d9dcea';
  const dark = '#4b4658';
  const glow = c.accent;
  switch (kind) {
    case 'sword':
      return `<g transform="translate(186 202) rotate(22)">
        <rect x="-4" y="-88" width="8" height="120" rx="3" fill="${steel}"/>
        <rect x="-4" y="-88" width="3" height="120" fill="#fff" opacity=".55"/>
        <rect x="-16" y="26" width="32" height="7" rx="3" fill="${c.trim}"/>
        <rect x="-3" y="33" width="6" height="26" rx="3" fill="${dark}"/>
        <circle cx="0" cy="64" r="6" fill="${glow}"/>
      </g>`;
    case 'spear':
      return `<g transform="translate(190 198) rotate(9)">
        <rect x="-2.5" y="-80" width="5" height="200" fill="${dark}"/>
        <path d="M0-118l9 28-9 14-9-14z" fill="${steel}"/>
        <path d="M0-108l4 16-4 8-4-8z" fill="${glow}" opacity=".85"/>
      </g>`;
    case 'bow':
      return `<g transform="translate(186 188)">
        <path d="M0-70c26 40 26 100 0 140" fill="none" stroke="${c.trim}" stroke-width="5" stroke-linecap="round"/>
        <path d="M0-70c-6 40-6 100 0 140" fill="none" stroke="${glow}" stroke-width="1.4" opacity=".8"/>
        <path d="M0-64v128" stroke="#f4f2ff" stroke-width="1.2" opacity=".65"/>
      </g>`;
    case 'daggers':
      return `<g transform="translate(32 236) rotate(-16)"><path d="M0 0l6-44 4 44-4 8z" fill="${steel}"/><rect x="-2" y="6" width="14" height="5" rx="2" fill="${c.trim}"/></g>
        <g transform="translate(190 236) rotate(14)"><path d="M0 0l6-44 4 44-4 8z" fill="${steel}"/><rect x="-2" y="6" width="14" height="5" rx="2" fill="${c.trim}"/></g>`;
    case 'staff':
      return `<g transform="translate(188 198) rotate(6)">
        <rect x="-2.5" y="-70" width="5" height="190" fill="${dark}"/>
        <circle cx="0" cy="-82" r="13" fill="${glow}" opacity=".28"/>
        <circle cx="0" cy="-82" r="8" fill="${glow}" opacity=".85"/>
        <circle cx="0" cy="-82" r="3" fill="#fff"/>
      </g>`;
    case 'harp':
      return `<g transform="translate(32 198)">
        <path d="M0 60c-16-40-14-92 6-120 6 30 6 74 12 120z" fill="${c.trim}" opacity=".9"/>
        <path d="M6-52c4 28 6 62 8 102M2-40c8 34 10 72 8 96M-2-20c8 26 10 54 8 72" stroke="${glow}" stroke-width="1.2" opacity=".75"/>
        <circle cx="10" cy="-56" r="5" fill="${glow}"/>
      </g>`;
    case 'shield':
      return `<g transform="translate(44 242)">
        <path d="M0-56l40 14v34c0 26-18 46-40 56-22-10-40-30-40-56v-34z" fill="${c.outfitAlt}" stroke="${c.trim}" stroke-width="3"/>
        <path d="M0-38l24 8v24c0 18-11 32-24 40-13-8-24-22-24-40v-24z" fill="${c.outfit}" opacity=".8"/>
        <circle cx="0" cy="0" r="10" fill="${glow}" opacity=".55"/>
      </g>`;
    case 'orb':
      return `<g transform="translate(34 212)">
        <circle cx="0" cy="0" r="22" fill="${glow}" opacity=".18"/>
        <circle cx="0" cy="0" r="13" fill="${glow}" opacity=".7"/>
        <circle cx="-4" cy="-4" r="4" fill="#fff" opacity=".8"/>
        <circle cx="0" cy="0" r="30" fill="none" stroke="${c.trim}" stroke-width="1" opacity=".45"/>
      </g>`;
    case 'chain':
      return `<g transform="translate(190 224) rotate(12)" fill="none" stroke="${c.trim}" stroke-width="3" opacity=".9">
        <ellipse cx="0" cy="0" rx="9" ry="6"/><ellipse cx="0" cy="16" rx="6" ry="9"/><ellipse cx="0" cy="34" rx="9" ry="6"/>
        <ellipse cx="0" cy="52" rx="6" ry="9"/><ellipse cx="0" cy="70" rx="9" ry="6"/>
      </g>`;
    case 'tablet':
      return `<g transform="translate(36 214) rotate(-6)">
        <rect x="-20" y="-40" width="40" height="80" rx="6" fill="${c.outfitAlt}" stroke="${c.trim}" stroke-width="2.4"/>
        <ellipse cx="0" cy="-6" rx="12" ry="20" fill="${glow}" opacity=".45"/>
        <path d="M0 26v-56" stroke="${c.trim}" stroke-width="1.2" opacity=".6"/>
      </g>`;
    case 'fan':
      return `<g transform="translate(34 224) rotate(-18)">
        <path d="M0 0L-34-54A64 64 0 0 1 34-54z" fill="${c.trim}" opacity=".85"/>
        <path d="M0 0L-20-54M0 0L0-60M0 0L20-54" stroke="${glow}" stroke-width="1.2" opacity=".7"/>
        <circle cx="0" cy="2" r="4" fill="${glow}"/>
      </g>`;
    case 'trident':
      return `<g transform="translate(190 198)">
        <rect x="-2.5" y="-70" width="5" height="196" fill="${dark}"/>
        <path d="M0-72v-30M-16-88v-22M16-88v-22M-16-92c0-8 8-14 16-8 8-6 16 0 16 8" fill="none" stroke="${steel}" stroke-width="5" stroke-linecap="round"/>
        <circle cx="0" cy="-104" r="4" fill="${glow}"/>
      </g>`;
    case 'scythe':
      return `<g transform="translate(190 198) rotate(6)">
        <rect x="-2" y="-80" width="5" height="200" fill="${dark}"/>
        <path d="M-2-76c-30-6-58 6-70 34 26-14 48-16 70-8z" fill="${steel}" opacity=".9"/>
        <path d="M-2-76c-24-2-46 8-58 28" stroke="${glow}" stroke-width="1.6" fill="none" opacity=".6"/>
      </g>`;
    case 'claw':
    case 'shell':
      return '';
    default:
      return '';
  }
}

export function portraitSvg(character, options = {}) {
  const c = character.art;
  const element = ELEMENTS[character.element] ?? ELEMENTS.glow;
  const id = `p${++seq}`;
  const seed = hash(character.id);
  const w = 220;
  const h = 300;
  const face = c.skin ?? '#f0d6c0';
  const shadow = `${c.hairShade}`;
  return `<svg class="portrait-svg${options.className ? ` ${options.className}` : ''}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(character.name)}">
    <defs>
      <radialGradient id="${id}bg" cx="50%" cy="34%" r="78%">
        <stop offset="0%" stop-color="${element.color}" stop-opacity=".34"/>
        <stop offset="58%" stop-color="${element.deep}" stop-opacity=".5"/>
        <stop offset="100%" stop-color="#0b0a16"/>
      </radialGradient>
      <linearGradient id="${id}hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${c.hairColor}"/>
        <stop offset="100%" stop-color="${c.hairShade}"/>
      </linearGradient>
      <linearGradient id="${id}cloth" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c.outfitAlt}"/>
        <stop offset="100%" stop-color="${c.outfit}"/>
      </linearGradient>
      <linearGradient id="${id}skin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${face}"/>
        <stop offset="100%" stop-color="${shadowSkin(face)}"/>
      </linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#${id}bg)"/>
    ${stars(seed, 26, w, h)}
    <circle cx="110" cy="116" r="86" fill="none" stroke="${element.color}" stroke-width="1" opacity=".28"/>
    ${ornament(c.ornament, c)}
    ${weapon(c.weapon, c)}
    <path d="M26 300C30 234 58 184 110 176 162 184 190 234 194 300Z" fill="url(#${id}cloth)"/>
    <path d="M64 300C68 252 84 216 110 208 136 216 152 252 156 300Z" fill="${c.outfit}" opacity=".94"/>
    <path d="M26 300C28 252 40 216 64 196l16 14c-14 16-22 46-24 90zM194 300c-2-44-10-74-24-90l16-14c24 20 36 56 38 104z" fill="${c.outfitAlt}" opacity=".9"/>
    <path d="M92 184l18 24 18-24" fill="none" stroke="${c.trim}" stroke-width="3" opacity=".85"/>
    <path d="M110 208v92" stroke="${c.trim}" stroke-width="2" opacity=".28"/>
    <circle cx="110" cy="242" r="11" fill="none" stroke="${c.accent}" stroke-width="2" opacity=".75"/>
    <circle cx="110" cy="242" r="4" fill="${c.accent}" opacity=".9"/>
    <path d="M99 144h22l5 40c-10 7-22 7-32 0z" fill="url(#${id}skin)"/>
    <path d="M99 144h22v12c-8 5-15 5-22 0z" fill="${shadowSkin(face, 0.35)}" opacity=".55"/>
    ${backHair(c.hair, { ...c, hairColor: `url(#${id}hair)` })}
    <path d="M110 68c-23 0-38 19-38 46 0 24 16 41 38 43 22-2 38-19 38-43 0-27-15-46-38-46z" fill="url(#${id}skin)"/>
    <ellipse cx="70" cy="116" rx="6" ry="9" fill="${face}"/>
    <ellipse cx="150" cy="116" rx="6" ry="9" fill="${face}"/>
    ${frontHair(c.hair, { ...c, hairColor: `url(#${id}hair)`, hairShade: c.hairShade })}
    ${brows(c.hair, c.mood)}
    ${eyes(c, c.mood)}
    <path d="M110 122v9l-3 3" stroke="${shadowSkin(face, 0.5)}" stroke-width="2" fill="none" opacity=".55"/>
    ${mouth(c.mood)}
    <ellipse cx="88" cy="134" rx="8" ry="4" fill="${c.accent}" opacity=".12"/>
    <ellipse cx="132" cy="134" rx="8" ry="4" fill="${c.accent}" opacity=".12"/>
    <path d="M110 74c-24 2-38 20-41 44" fill="none" stroke="#fff" stroke-width="1.4" opacity=".16"/>
    <rect width="${w}" height="${h}" fill="none" stroke="${element.color}" stroke-width="1" opacity=".2"/>
  </svg>`;
}

function shadowSkin(hex, amount = 0.18) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = Math.round(((n >> 16) & 255) * (1 - amount));
  const g = Math.round(((n >> 8) & 255) * (1 - amount * 0.85));
  const b = Math.round((n & 255) * (1 - amount * 0.7));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

// ---------------------------------------------------------------------------
// 敌人徽记
// ---------------------------------------------------------------------------

export function enemySvg(template) {
  const c = template.art;
  const element = ELEMENTS[template.element] ?? ELEMENTS.glow;
  const id = `e${++seq}`;
  const kind = c.kind ?? 'beast';
  const eye = c.eye ?? '#ffd98a';
  let body = '';
  if (kind === 'beast') {
    body = `<path d="M60 22l16 14 18-4 6 18 12 14-8 16 6 20-18 12-16 18-18-8-16 8-16-18-18-12 6-20-8-16 12-14 6-18 18 4z" fill="${c.hairColor}" opacity=".9"/>
      <path d="M60 38l10 10 12-6 4 14 8 10-6 12 4 14-12 8-10 12-10-6-10 6-8-12-10-6 4-14-6-12 8-10 4-14 12 6z" fill="${c.outfit}" opacity=".85"/>
      <path d="M40 66l-8-10M80 66l8-10" stroke="${c.hairColor}" stroke-width="6" stroke-linecap="round"/>
      <ellipse cx="48" cy="72" rx="7" ry="5" fill="${eye}"/><ellipse cx="72" cy="72" rx="7" ry="5" fill="${eye}"/>
      <ellipse cx="48" cy="72" rx="2.6" ry="4" fill="#221c30"/><ellipse cx="72" cy="72" rx="2.6" ry="4" fill="#221c30"/>
      <path d="M52 92l8 6 8-6" stroke="${eye}" stroke-width="2" fill="none" opacity=".8"/>
      <path d="M36 84l8 4M84 84l-8 4" stroke="#fff" stroke-width="1.2" opacity=".35"/>`;
  } else if (kind === 'blob') {
    body = `<path d="M60 18c26 0 42 18 42 42 0 20-10 32-16 46H34c-6-14-16-26-16-46 0-24 16-42 42-42z" fill="${c.hairColor}" opacity=".88"/>
      <path d="M60 30c18 0 30 13 30 30 0 15-8 24-12 34H42c-4-10-12-19-12-34 0-17 12-30 30-30z" fill="${c.outfit}" opacity=".85"/>
      <circle cx="46" cy="62" r="7" fill="${eye}"/><circle cx="74" cy="62" r="7" fill="${eye}"/>
      <circle cx="46" cy="62" r="3" fill="#211c2e"/><circle cx="74" cy="62" r="3" fill="#211c2e"/>
      <circle cx="30" cy="36" r="4" fill="${eye}" opacity=".5"/><circle cx="88" cy="44" r="3" fill="${eye}" opacity=".45"/><circle cx="84" cy="24" r="2.4" fill="${eye}" opacity=".4"/>`;
  } else if (kind === 'spirit') {
    body = `<path d="M60 16c24 0 38 18 38 40 0 16-6 26-6 40l8 26-14-8-6 14-10-10-10 10-6-14-14 8 8-26c0-14-6-24-6-40 0-22 14-40 38-40z" fill="${c.hairColor}" opacity=".72"/>
      <path d="M60 28c16 0 26 12 26 28 0 12-4 20-4 30l4 18-8-6-4 10-6-8-6 8-4-10-8 6 4-18c0-10-4-18-4-30 0-16 10-28 26-28z" fill="${c.outfit}" opacity=".9"/>
      <ellipse cx="50" cy="58" rx="6" ry="4" fill="${eye}"/><ellipse cx="70" cy="58" rx="6" ry="4" fill="${eye}"/>
      <path d="M20 44c6-10 12-12 18-10M100 44c-6-10-12-12-18-10" stroke="${c.hairColor}" stroke-width="2" fill="none" opacity=".5"/>`;
  } else if (kind === 'knight') {
    body = `<path d="M60 18l30 14 6 34-8 34H32l-8-34 6-34z" fill="${c.outfit}" opacity=".92"/>
      <path d="M60 26l22 11 4 26-6 26H40l-6-26 4-26z" fill="${c.hairColor}" opacity=".8"/>
      <rect x="40" y="54" width="40" height="8" rx="3" fill="${eye}" opacity=".85"/>
      <path d="M60 24v52M36 44l48 0" stroke="${c.outfit}" stroke-width="4" opacity=".6"/>
      <path d="M60 10v-6M60 4l8 4-8 4z" fill="${c.trim}"/>
      <path d="M30 96h60" stroke="${c.trim}" stroke-width="1.4" opacity=".4"/>`;
  } else {
    body = `<path d="M60 12l12 18 22 4 4 22 14 16-10 24 4 24-22 10-14 18-22-10-22 10-14-18-22-10 4-24-10-24 14-16 4-22 22-4z" fill="${c.outfit}" opacity=".9"/>
      <path d="M60 26l10 14 16 3 3 16 10 12-7 18 3 18-16 7-10 14-16-7-16 7-10-14-16-7 3-18-7-18 10-12 3-16 16-3z" fill="${c.hairColor}" opacity=".75"/>
      <ellipse cx="48" cy="62" rx="8" ry="5" fill="${eye}"/><ellipse cx="72" cy="62" rx="8" ry="5" fill="${eye}"/>
      <ellipse cx="48" cy="62" rx="2.6" ry="4.5" fill="#1d1728"/><ellipse cx="72" cy="62" rx="2.6" ry="4.5" fill="#1d1728"/>
      <path d="M44 88c6 6 26 6 32 0" stroke="${eye}" stroke-width="2" fill="none" opacity=".65"/>
      <path d="M60 20l-10-8 10-4 10 4z" fill="${c.trim}" opacity=".85"/>
      <path d="M26 96l10-10M94 96l-10-10" stroke="${c.trim}" stroke-width="1.6" opacity=".5"/>`;
  }
  return `<svg class="enemy-svg" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(template.name)}">
    <defs><radialGradient id="${id}g" cx="50%" cy="46%" r="60%"><stop offset="0%" stop-color="${element.color}" stop-opacity=".3"/><stop offset="100%" stop-color="${element.color}" stop-opacity="0"/></radialGradient></defs>
    <rect width="120" height="120" rx="18" fill="#0d0b1a"/>
    <circle cx="60" cy="60" r="56" fill="url(#${id}g)"/>
    ${stars(hash(template.id), 10, 120, 120)}
    ${body}
    <rect width="120" height="120" rx="18" fill="none" stroke="${element.color}" stroke-width="1" opacity=".3"/>
  </svg>`;
}

// ---------------------------------------------------------------------------
// 战斗特效：按技能 fx 生成一组可动画的形状
// ---------------------------------------------------------------------------

export function fxSvg(kind, color) {
  const tint = color ?? '#f4c56a';
  const shapes = {
    slash: `<path d="M14 78L82 18M22 88L90 28" stroke="${tint}" stroke-width="5" stroke-linecap="round"/>`,
    solarlance: `<circle cx="52" cy="52" r="16" fill="none" stroke="${tint}" stroke-width="3"/><path d="M52 6v18M52 80v18M6 52h18M80 52h18M20 20l12 12M72 72l12 12M84 20L72 32M32 72L20 84" stroke="${tint}" stroke-width="3" stroke-linecap="round"/>`,
    arrow: `<path d="M12 84L90 20M78 18l14 0 0 14" stroke="${tint}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    frostarrow: `<path d="M12 84L90 20" stroke="${tint}" stroke-width="4" stroke-linecap="round"/><path d="M70 24l18-4 2 18" stroke="${tint}" stroke-width="2" fill="none"/><circle cx="34" cy="62" r="3" fill="${tint}"/><circle cx="48" cy="50" r="2" fill="${tint}"/>`,
    froststar: `<g stroke="${tint}" stroke-width="3" stroke-linecap="round"><path d="M52 8v88M8 52h88M20 20l64 64M84 20L20 84"/></g><circle cx="52" cy="52" r="10" fill="none" stroke="${tint}" stroke-width="2"/>`,
    note: `<path d="M40 76V26l28-8v50" stroke="${tint}" stroke-width="4" fill="none"/><ellipse cx="34" cy="78" rx="9" ry="7" fill="${tint}"/><ellipse cx="62" cy="70" rx="9" ry="7" fill="${tint}"/>`,
    tidecho: `<path d="M8 64c12-14 20-14 32 0s20 14 32 0 20-14 32 0" stroke="${tint}" stroke-width="4" fill="none"/><path d="M8 44c12-14 20-14 32 0s20 14 32 0 20-14 32 0" stroke="${tint}" stroke-width="2.5" fill="none" opacity=".7"/>`,
    leafmend: `<path d="M52 84V32" stroke="${tint}" stroke-width="3"/><path d="M52 48c-20 0-28-12-28-24 16 0 28 8 28 24zM52 60c20 0 28-12 28-24-16 0-28 8-28 24z" fill="${tint}" opacity=".8"/>`,
    spring: `<circle cx="52" cy="52" r="30" fill="none" stroke="${tint}" stroke-width="2.5"/><path d="M52 22v60M22 52h60M32 32l40 40M72 32L32 72" stroke="${tint}" stroke-width="2" opacity=".7"/>`,
    root: `<path d="M52 84V44M52 58c-14 4-20 14-22 26M52 50c14 4 20 14 22 26M52 40c-8-6-12-14-10-24M52 40c8-6 12-14 10-24" stroke="${tint}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    rootwall: `<path d="M16 88V32M34 88V22M52 88V16M70 88V22M88 88V32" stroke="${tint}" stroke-width="5" stroke-linecap="round"/><path d="M10 92h84" stroke="${tint}" stroke-width="3" opacity=".6"/>`,
    galebind: `<path d="M10 34h56a10 10 0 1 0-10-10M10 52h44a9 9 0 1 1-9 9M10 70h62" stroke="${tint}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    twinblade: `<path d="M20 20l64 64M84 20L20 84" stroke="${tint}" stroke-width="4" stroke-linecap="round"/><path d="M28 14l10 10M76 14L66 24" stroke="${tint}" stroke-width="2"/>`,
    shadowdance: `<path d="M14 66c14-30 26 20 40-10s26 18 38-8" stroke="${tint}" stroke-width="4" fill="none"/><circle cx="24" cy="34" r="4" fill="${tint}"/><circle cx="82" cy="30" r="4" fill="${tint}"/>`,
    chain: `<g fill="none" stroke="${tint}" stroke-width="4"><ellipse cx="24" cy="34" rx="10" ry="7"/><ellipse cx="40" cy="48" rx="7" ry="10"/><ellipse cx="56" cy="62" rx="10" ry="7"/><ellipse cx="72" cy="76" rx="7" ry="10"/></g>`,
    sandcage: `<path d="M18 84l8-64h52l8 64z" fill="none" stroke="${tint}" stroke-width="3"/><path d="M28 32v40M42 26v48M58 26v48M72 32v40" stroke="${tint}" stroke-width="2" opacity=".7"/>`,
    mirage: `<path d="M10 40c14-16 24-16 38 0s24 16 38 0 16-12 8-4" stroke="${tint}" stroke-width="3.4" fill="none"/><path d="M10 64c14-16 24-16 38 0s24 16 38 0" stroke="${tint}" stroke-width="2.4" fill="none" opacity=".6"/>`,
    miragefield: `<ellipse cx="52" cy="52" rx="40" ry="26" fill="none" stroke="${tint}" stroke-width="3"/><ellipse cx="52" cy="52" rx="26" ry="16" fill="none" stroke="${tint}" stroke-width="2" opacity=".7"/>`,
    mirrorwave: `<path d="M14 78c14-30 24 10 38-20s24 12 38-18" stroke="${tint}" stroke-width="4" fill="none"/><path d="M18 26l68 52" stroke="${tint}" stroke-width="1.6" opacity=".5"/>`,
    mirrorwall: `<rect x="22" y="18" width="60" height="68" rx="8" fill="none" stroke="${tint}" stroke-width="3"/><path d="M34 28l36 48M70 28L34 76" stroke="${tint}" stroke-width="2" opacity=".6"/>`,
    spear: `<path d="M18 88L84 16M76 14l10 2 2 10" stroke="${tint}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    firelance: `<path d="M16 88L86 18" stroke="${tint}" stroke-width="6" stroke-linecap="round"/><path d="M86 18c-10 2-18-4-22-14 10 2 18 6 22 14z" fill="${tint}"/>`,
    thorn: `<path d="M52 84V40M52 56l-18-12M52 50l18-14M52 42l-14-20M52 42l14-20" stroke="${tint}" stroke-width="4" stroke-linecap="round"/>`,
    thornarmor: `<path d="M52 14l28 12v22c0 20-12 32-28 40-16-8-28-20-28-40V26z" fill="none" stroke="${tint}" stroke-width="3"/><path d="M38 30l6 10 6-10M60 30l6 10 6-10" stroke="${tint}" stroke-width="2"/>`,
    vinewhip: `<path d="M12 86c26-6 20-30 34-40S72 32 88 18" stroke="${tint}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M70 26c8-2 14 2 18 8-8 2-14 0-18-8z" fill="${tint}"/>`,
    starbloom: `<g fill="${tint}"><path d="M52 12l8 24 24-10-14 22 26 4-24 12 14 22-24-10-8 24-8-24-24 10 14-22-26-4 24-12-14-22 24 10z" opacity=".85"/></g><circle cx="52" cy="52" r="10" fill="#fff" opacity=".7"/>`,
    plumewind: `<path d="M84 20c-26 6-40 24-48 52M76 34c-10 2-18 8-24 16M70 46c-8 2-14 6-18 12" stroke="${tint}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    purewind: `<path d="M14 34h54a9 9 0 1 0-9-9M14 52h42a8 8 0 1 1-8 8M14 70h58" stroke="${tint}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M84 30l6 10-10 4z" fill="${tint}"/>`,
    starvine: `<path d="M52 88V30M52 62c-18-4-26-16-26-30 16 2 26 12 26 26M52 54c18-4 26-16 26-30-16 2-26 12-26 26" stroke="${tint}" stroke-width="3.4" fill="none"/><circle cx="52" cy="24" r="6" fill="${tint}"/>`,
  };
  return `<svg viewBox="0 0 104 104" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${shapes[kind] ?? shapes.slash}</svg>`;
}

// 星图地标：章节节点使用的小型纹样
export function stageSigil(index, element, boss) {
  const meta = ELEMENTS[element] ?? ELEMENTS.glow;
  const r = boss ? 22 : 16;
  return `<svg viewBox="0 0 64 64" class="stage-sigil" aria-hidden="true">
    <circle cx="32" cy="32" r="${r}" fill="${meta.deep}" opacity=".55"/>
    <circle cx="32" cy="32" r="${r}" fill="none" stroke="${meta.color}" stroke-width="1.4"/>
    ${boss ? `<path d="M18 26l6-8 8 6 8-6 6 8-4 12-10 6-10-6z" fill="${meta.color}" opacity=".5"/>` : `<circle cx="32" cy="32" r="5" fill="${meta.color}"/>`}
    <text x="32" y="58" text-anchor="middle" font-size="9" fill="#f6e6c4" opacity=".7">${index}</text>
  </svg>`;
}
