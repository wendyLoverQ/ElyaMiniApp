// 生成真实 preview.png：用与运行时相同的关卡数据与几何绘制已解棋盘，再由 ImageMagick 叠加文字。
// 不启动浏览器、不截图。用法：node tools/build-preview.mjs
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { execFileSync } from 'node:child_process';
import { copyFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { levels } from '../levels.mjs';
import { DIRECTIONS, normalizeLevel } from '../engine.mjs';

const FONT = '/Library/Fonts/Arial Unicode.ttf';
const WIDTH = 480;
const HEIGHT = 780;
const root = fileURLToPath(new URL('../', import.meta.url));

const level = normalizeLevel(levels.find((item) => item.id === 21) ?? levels[20]);
const board = { x: 30, y: 152, size: 420 };
const cell = board.size / level.size;
const center = (index) => {
  const x = index % level.size;
  const y = Math.floor(index / level.size);
  return [board.x + (x + 0.5) * cell, board.y + (y + 0.5) * cell];
};

const parts = [];
parts.push(`<rect width="${WIDTH}" height="${HEIGHT}" rx="22" fill="#0b1524"/>`);
parts.push(`<ellipse cx="${WIDTH / 2}" cy="-70" rx="270" ry="170" fill="#7ef0cf" opacity="0.055"/>`);
parts.push(`<line x1="0" y1="58" x2="${WIDTH}" y2="58" stroke="#96bef0" stroke-opacity="0.08"/>`);

parts.push(`<circle cx="36" cy="30" r="11" fill="#7ef0cf" opacity="0.10"/>`);
parts.push(`<circle cx="36" cy="30" r="9.6" fill="none" stroke="#7ef0cf" stroke-opacity="0.4" stroke-dasharray="2.4 3.2"/>`);
parts.push(`<circle cx="36" cy="30" r="4.2" fill="#7ef0cf"/>`);

for (const [index, x] of [[0, 30], [1, 174], [2, 318]]) {
  parts.push(`<rect x="${x}" y="104" width="132" height="34" rx="11" fill="#ffffff" fill-opacity="0.03" stroke="#8cafe1" stroke-opacity="0.1"/>`);
}

parts.push(`<rect x="${board.x}" y="${board.y}" width="${board.size}" height="${board.size}" rx="20" fill="#0e1a2e" stroke="#82aadc" stroke-opacity="0.14"/>`);

// 底板
level.cells.forEach((piece, index) => {
  if (piece.arms === 0) return;
  const x = index % level.size;
  const y = Math.floor(index / level.size);
  const px = board.x + x * cell + 4;
  const py = board.y + y * cell + 4;
  const lit = index !== level.source ? '#16283f' : '#1a2b41';
  parts.push(`<rect x="${px}" y="${py}" width="${cell - 8}" height="${cell - 8}" rx="13" fill="${lit}" stroke="#2a4a5c" stroke-opacity="0.55"/>`);
});

// 光路
level.cells.forEach((piece, index) => {
  if (piece.arms === 0) return;
  const [cx, cy] = center(index);
  for (const direction of DIRECTIONS) {
    if ((piece.arms & direction.bit) === 0) continue;
    const ex = cx + direction.dx * (cell / 2);
    const ey = cy + direction.dy * (cell / 2);
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="#7ef0cf" stroke-opacity="0.18" stroke-width="${(cell * 0.2).toFixed(1)}" stroke-linecap="round"/>`);
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${ex}" y2="${ey}" stroke="#a6ffe8" stroke-width="${(cell * 0.075).toFixed(1)}" stroke-linecap="round"/>`);
  }
});

level.cells.forEach((piece, index) => {
  if (piece.arms === 0) return;
  const [cx, cy] = center(index);
  if (index === level.source) {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(cell * 0.2).toFixed(1)}" fill="none" stroke="#ffd68a" stroke-opacity="0.4" stroke-dasharray="3 4"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${(cell * 0.12).toFixed(1)}" fill="#ffe6b0"/>`);
    return;
  }
  if (level.sinks.includes(index)) {
    const half = cell * 0.2;
    const points = `${cx},${cy - half} ${cx + half},${cy} ${cx},${cy + half} ${cx - half},${cy}`;
    const inner = half * 0.44;
    const innerPoints = `${cx},${cy - inner} ${cx + inner},${cy} ${cx},${cy + inner} ${cx - inner},${cy}`;
    parts.push(`<polygon points="${points}" fill="#0c1a2a" stroke="#c8fff0" stroke-width="2.2"/>`);
    parts.push(`<polygon points="${innerPoints}" fill="#c8fff0"/>`);
    return;
  }
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${(cell * 0.055).toFixed(1)}" fill="#c8fff0"/>`);
});

const toolbarY = 606;
for (const x of [30, 174, 318]) {
  parts.push(`<rect x="${x}" y="${toolbarY}" width="132" height="42" rx="12" fill="#ffffff" fill-opacity="0.035" stroke="#8cafe1" stroke-opacity="0.16"/>`);
}
parts.push(`<rect x="318" y="${toolbarY}" width="132" height="42" rx="12" fill="#7ef0cf" fill-opacity="0.09" stroke="#7ef0cf" stroke-opacity="0.3"/>`);
parts.push(`<line x1="30" y1="690" x2="450" y2="690" stroke="#96bef0" stroke-opacity="0.07"/>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">${parts.join('')}</svg>`;

const work = await mkdtemp(join(tmpdir(), 'lumen-preview-'));
let counter = 0;
const textLayer = (text, { pointsize, color, width, height, gravity }) => {
  const file = join(work, `text-${counter++}.png`);
  execFileSync('magick', [
    '-background', 'none', '-font', FONT, '-fill', color,
    '-pointsize', String(pointsize), '-gravity', gravity,
    '-size', `${width}x${height}`, `label:${text}`, file,
  ]);
  return file;
};

try {
  const svgPath = join(work, 'base.svg');
  const basePath = join(work, 'base.png');
  await writeFile(svgPath, svg, 'utf8');
  execFileSync('magick', [svgPath, basePath]);

  let current = basePath;
  const stamp = async (text, options, x, y) => {
    const layer = textLayer(text, options);
    const next = join(work, `layer-${counter++}.png`);
    execFileSync('magick', [current, layer, '-geometry', `+${x}+${y}`, '-composite', next]);
    current = next;
  };

  await stamp('流光谜径', { pointsize: 16, color: '#e8effc', width: 240, height: 24, gravity: 'West' }, 52, 18);
  await stamp('LUMEN PATH', { pointsize: 9, color: '#7488ac', width: 240, height: 14, gravity: 'West' }, 52, 42);
  await stamp(`第 ${level.id} 关 · 棱镜`, { pointsize: 12, color: '#a7b8d4', width: 220, height: 20, gravity: 'West' }, 30, 68);
  await stamp('点亮 3 座光庭 · 含三通', { pointsize: 10, color: '#7488ac', width: 240, height: 20, gravity: 'East' }, 210, 68);
  await stamp('步数 33', { pointsize: 11, color: '#e8effc', width: 132, height: 34, gravity: 'Center' }, 30, 104);
  await stamp('目标 36', { pointsize: 11, color: '#e8effc', width: 132, height: 34, gravity: 'Center' }, 174, 104);
  await stamp('提示 0', { pointsize: 11, color: '#e8effc', width: 132, height: 34, gravity: 'Center' }, 318, 104);
  await stamp('光庭 3 / 3 · 漏光 0', { pointsize: 11, color: '#a7b8d4', width: 420, height: 20, gravity: 'Center' }, 30, 580);
  await stamp('撤销', { pointsize: 12, color: '#a7b8d4', width: 132, height: 42, gravity: 'Center' }, 30, toolbarY);
  await stamp('重置', { pointsize: 12, color: '#a7b8d4', width: 132, height: 42, gravity: 'Center' }, 174, toolbarY);
  await stamp('提示', { pointsize: 12, color: '#d9fff6', width: 132, height: 42, gravity: 'Center' }, 318, toolbarY);
  await stamp('32 关 · 旋转光路 · 点亮光庭', { pointsize: 10, color: '#5f7397', width: 420, height: 18, gravity: 'Center' }, 30, 708);

  await copyFile(current, join(root, 'preview.png'));
  const info = execFileSync('magick', ['identify', '-format', '%wx%h %b', join(root, 'preview.png')]).toString();
  console.log(info);
} finally {
  await rm(work, { recursive: true, force: true });
}
