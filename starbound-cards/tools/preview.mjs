// 星旅卡牌 · 预览图合成：把真实卡面 SVG 排成 920×1480 宣传图。
// 运行：node tools/preview.mjs（输出 tools/preview.svg，再转成 preview.png）
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { CHARACTER_MAP } from '../data.mjs';
import { portraitSvg } from '../art.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 1480;
const H = 1480;
const POSTER_W = 920;
const POSTER_H = 1480;
const OX = 280;

function inner(svg) {
  return svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
}

function seededStars(count) {
  let h = 20261222;
  const out = [];
  for (let i = 0; i < count; i += 1) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const x = (h % 1000) / 1000 * W;
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const y = (h % 1000) / 1000 * H;
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const r = 0.8 + (h % 100) / 100 * 2.1;
    out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#fff" opacity="${(0.1 + (h % 60) / 100).toFixed(2)}"/>`);
  }
  return out.join('');
}

function card(character, x, y, w, h, rotate) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const art = inner(portraitSvg(character));
  return `<g transform="rotate(${rotate} ${cx} ${cy})">
    <rect x="${x + 7}" y="${y + 12}" width="${w}" height="${h}" rx="26" fill="#000" opacity=".45"/>
    <rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" rx="28" fill="none" stroke="#f6d27c" stroke-opacity=".55" stroke-width="2"/>
    <svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 220 300" preserveAspectRatio="xMidYMid slice">${art}</svg>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="24" fill="none" stroke="#f4c56a" stroke-width="2.4"/>
    <rect x="${x}" y="${y + h - 74}" width="${w}" height="74" fill="#0b0917" opacity=".86"/>
    <text x="${cx}" y="${y + h - 40}" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="27" font-weight="600" fill="#f6e7c6">${character.name}</text>
    <text x="${cx}" y="${y + h - 15}" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="15" fill="#a99cba">${character.title}</text>
    <rect x="${x + 16}" y="${y + 16}" width="58" height="26" rx="8" fill="#0b0917" opacity=".76"/>
    <text x="${x + 45}" y="${y + 34}" text-anchor="middle" font-family="PingFang SC, sans-serif" font-size="14" fill="#f6d27c">${character.rarity}</text>
  </g>`;
}

const luoxing = CHARACTER_MAP.luoxing;
const langes = CHARACTER_MAP.langes;
const yanshu = CHARACTER_MAP.yanshu;

const chips = [
  '14 位原创同行者',
  '18 场星图战斗',
  '元素克制 · 前后排',
  '自动战斗 + 手动星辉',
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="24%" r="80%">
      <stop offset="0%" stop-color="#2a2348"/>
      <stop offset="46%" stop-color="#141026"/>
      <stop offset="100%" stop-color="#070510"/>
    </radialGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#f4c56a" stop-opacity=".28"/>
      <stop offset="100%" stop-color="#f4c56a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fff3d2"/>
      <stop offset="52%" stop-color="#f4c56a"/>
      <stop offset="100%" stop-color="#cf9843"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  ${seededStars(220)}
  <g transform="translate(${OX} 0)">
  <circle cx="${POSTER_W / 2}" cy="300" r="360" fill="url(#halo)"/>
  <circle cx="${POSTER_W / 2}" cy="300" r="248" fill="none" stroke="#f4c56a" stroke-opacity=".22" stroke-width="1.4"/>
  <circle cx="${POSTER_W / 2}" cy="300" r="286" fill="none" stroke="#5fc9f2" stroke-opacity=".14" stroke-width="1"/>

  <text x="${POSTER_W / 2}" y="150" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="20" letter-spacing="14" fill="#c7b6d8">ELYA MINI APP</text>
  <text x="${POSTER_W / 2}" y="268" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="104" font-weight="700" letter-spacing="10" fill="url(#gold)">星旅卡牌</text>
  <text x="${POSTER_W / 2}" y="322" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="26" letter-spacing="8" fill="#9f92b6">STARBOUND CARDS</text>
  <path d="M300 356H620" stroke="#f4c56a" stroke-opacity=".35" stroke-width="1"/>
  <text x="${POSTER_W / 2}" y="398" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="22" fill="#cbbcdd">免费收集 · 三人小队 · 星图推图</text>

  ${card(langes, 66, 496, 246, 334, -7)}
  ${card(yanshu, 608, 496, 246, 334, 7)}
  ${card(luoxing, 330, 452, 264, 358, 0)}

  ${chips.map((label, index) => {
    const width = 30 + label.length * 22;
    const x = POSTER_W / 2 - width / 2;
    const y = 892 + index * 66;
    return `<g>
      <rect x="${x}" y="${y}" width="${width}" height="48" rx="24" fill="#1b1630" stroke="#f4c56a" stroke-opacity=".28"/>
      <circle cx="${x + 28}" cy="${y + 24}" r="5" fill="#f4c56a" opacity=".8"/>
      <text x="${x + 46}" y="${y + 31}" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="21" fill="#efe4d2">${label}</text>
    </g>`;
  }).join('')}

  <path d="M120 1218H800" stroke="#5fc9f2" stroke-opacity=".2"/>
  <text x="${POSTER_W / 2}" y="1282" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="24" fill="#b9a9cc">曜 → 汐 → 苔 → 岚 → 曜</text>
  <text x="${POSTER_W / 2}" y="1322" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="18" fill="#7b708e">元素克制 ×1.25 · 前排承伤 · 后排增伤</text>
  <text x="${POSTER_W / 2}" y="1402" text-anchor="middle" font-family="PingFang SC, Hiragino Sans GB, sans-serif" font-size="17" letter-spacing="3" fill="#6f6484">本地存档 · 无付费招募 · Elya 桌面宠物</text>
  </g>
</svg>`;

fs.writeFileSync(path.join(root, 'tools/preview.svg'), svg);
console.log('已生成 tools/preview.svg');
