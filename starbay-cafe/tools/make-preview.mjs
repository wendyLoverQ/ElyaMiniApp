// 星湾咖啡馆 · 本地生成 preview.png（SVG → QuickLook → PNG），不启动浏览器。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sceneSvg, guestFigure, recipeArt, stationArt } from '../scene.mjs';
import { guestById } from '../data.mjs';

const width = 940;
const height = 734;
const root = fileURLToPath(new URL('../', import.meta.url));

const inner = markup => markup.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

function embed(markup, x, y, w, h, viewBox = '0 0 24 24', color = '#b0723f') {
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${viewBox}" color="${color}">${inner(markup)}</svg>`;
}

const cupIcon = recipeArt('cup', '#c9a25f');
const latteIcon = recipeArt('latte', '#c8956a');
const americanoIcon = recipeArt('cup', '#7a4a32');
const mochaIcon = recipeArt('latte', '#8b5a42');
const macchiatoIcon = recipeArt('glass', '#c07a4d');

function bubble(x, y, guest, recipeTitle, price, patience, ready = false) {
  return `
  <g filter="url(#cardShadow)">
    <rect x="${x}" y="${y}" width="150" height="62" rx="11" fill="#fffaf0" stroke="${ready ? '#d9a441' : 'rgba(74,47,36,.14)'}"/>
    <path d="M${x + 18} ${y + 62} l7 8 l7 -8 Z" fill="#fffaf0"/>
    <text x="${x + 10}" y="${y + 17}" font-family="'PingFang SC','Helvetica Neue',sans-serif" font-size="9.5" fill="#74604f">${guest}</text>
    <text x="${x + 140}" y="${y + 17}" text-anchor="end" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="#9c8874">${price} 金币</text>
    <circle cx="${x + 18}" cy="${y + 34}" r="9" fill="#f4e6cf"/>
    ${embed(ready ? cupIcon : latteIcon, x + 10, y + 26, 16, 16)}
    <text x="${x + 33}" y="${y + 38}" font-family="'PingFang SC',sans-serif" font-size="10" font-weight="600" fill="#3b2b22">${recipeTitle}</text>
    <rect x="${x + 10}" y="${y + 47}" width="130" height="3.5" rx="2" fill="#ecdbc1"/>
    <rect x="${x + 10}" y="${y + 47}" width="${Math.round(130 * patience)}" height="3.5" rx="2" fill="${ready ? '#d9a441' : '#9aa87e'}"/>
    <text x="${x + 140}" y="${y + 57}" text-anchor="end" font-family="'PingFang SC',sans-serif" font-size="8" fill="${ready ? '#9a6a2a' : '#9c8874'}">${ready ? '做好了' : '耐心 68s'}</text>
  </g>`;
}

function ticket(y, initial, color, guest, recipe, state, action, actionClass = '') {
  return `
  <g>
    <rect x="26" y="${y}" width="358" height="30" rx="8" fill="#fdf4e3" stroke="#efdfc6"/>
    <circle cx="44" cy="${y + 15}" r="10" fill="${color}"/>
    <text x="44" y="${y + 19}" text-anchor="middle" font-family="'PingFang SC',sans-serif" font-size="9" fill="#fff8e9">${initial}</text>
    <text x="60" y="${y + 12}" font-family="'PingFang SC',sans-serif" font-size="9.5" font-weight="600" fill="#3b2b22">${guest}</text>
    <text x="88" y="${y + 12}" font-family="'PingFang SC',sans-serif" font-size="9.5" fill="#74604f">${recipe}</text>
    <rect x="60" y="${y + 18}" width="216" height="2.5" rx="1.5" fill="#ecdcc2"/>
    <rect x="60" y="${y + 18}" width="${state === '交付' ? 200 : state === '7s' ? 132 : 96}" height="2.5" rx="1.5" fill="${state === '交付' ? '#d9a441' : '#9aa87e'}"/>
    <rect x="306" y="${y + 5}" width="70" height="20" rx="10" fill="${state === '交付' ? '#b9853a' : state === '7s' ? '#ece0cb' : '#3f6862'}"/>
    <text x="341" y="${y + 19}" text-anchor="middle" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="${state === '7s' ? '#9c8874' : '#f8efdc'}">${action}</text>
  </g>`;
}

function recipeCard(x, icon, title, note, meta, state, ready = false, locked = false) {
  const stateColor = ready ? '#b0723f' : '#efe2cb';
  return `
  <g opacity="${locked ? 0.58 : 1}">
    <rect x="${x}" y="560" width="119" height="108" rx="10" fill="${ready ? '#fff5dd' : '#fff8ea'}" stroke="${ready ? '#d9a441' : '#eeddc2'}"/>
    <circle cx="${x + 19}" cy="579" r="12" fill="#f4e6cf"/>
    ${embed(icon, x + 11, 571, 16, 16)}
    <text x="${x + 8}" y="607" font-family="'PingFang SC',sans-serif" font-size="10" font-weight="600" fill="#3b2b22">${title}</text>
    <text x="${x + 8}" y="620" font-family="'PingFang SC',sans-serif" font-size="8" fill="#9c8874">${note}</text>
    <text x="${x + 8}" y="634" font-family="'PingFang SC',sans-serif" font-size="8" fill="#74604f">${meta}</text>
    <rect x="${x + 8}" y="644" width="103" height="17" rx="8.5" fill="${stateColor}"/>
    <text x="${x + 59.5}" y="656" text-anchor="middle" font-family="'PingFang SC',sans-serif" font-size="8" fill="${ready ? '#fff6e4' : '#74604f'}">${state}</text>
  </g>`;
}

const seatGuest = (guestId, x, y, holding = false) => embed(
  guestFigure(guestById.get(guestId), { holding }),
  x, y, 56, 88, '0 0 64 100',
);

const seatOpen = sceneSvg
  .replace('class="seat seat-0"', 'class="seat seat-0 is-open"')
  .replace('class="seat seat-1"', 'class="seat seat-1 is-open"')
  .replace('class="seat seat-2"', 'class="seat seat-2 is-open"')
  .replace('class="seat seat-3"', 'class="seat seat-3 is-open"')
  .replace('class="decor decor-lights"', 'class="decor decor-lights is-owned"')
  .replace('class="decor decor-plants"', 'class="decor decor-plants is-owned"');

const poster = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#f7ead4"/><stop offset="0.55" stop-color="#f5e6cd"/><stop offset="1" stop-color="#efdcc0"/>
    </linearGradient>
    <filter id="cardShadow" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#4a2f24" flood-opacity=".2"/>
    </filter>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#4a2f24" flood-opacity=".14"/>
    </filter>
    <style>
      .seat { display: none; } .seat.is-open { display: block; }
      .decor { display: none; } .decor.is-owned { display: block; }
    </style>
  </defs>
  <rect width="${width}" height="${height}" rx="26" fill="url(#bg)"/>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="25.5" fill="none" stroke="rgba(255,255,255,.55)"/>

  <!-- 顶栏 -->
  <circle cx="37" cy="42" r="19" fill="#3f6862"/>
  <circle cx="37" cy="42" r="17.6" fill="none" stroke="rgba(255,245,226,.35)" stroke-width="2"/>
  ${embed(cupIcon, 27, 32, 20, 20, '0 0 24 24', '#fdf3de')}
  <text x="66" y="40" font-family="'Songti SC','Noto Serif SC',Georgia,serif" font-size="19" font-weight="600" letter-spacing="1" fill="#3b2b22">星湾咖啡馆</text>
  <text x="67" y="55" font-family="Georgia,serif" font-size="8" letter-spacing="2" fill="#9c8874">STARBAY CAFÉ · 第 6 天</text>

  <g filter="url(#soft)">
    <rect x="546" y="27" width="116" height="30" rx="15" fill="#fffaf0" stroke="rgba(74,47,36,.13)"/>
    <circle cx="564" cy="42" r="9" fill="none" stroke="#e2cfb0" stroke-width="3"/>
    <path d="M564 33 a9 9 0 0 1 9 9" stroke="#c9a25f" stroke-width="3" fill="none"/>
    <text x="579" y="46" font-family="'PingFang SC',sans-serif" font-size="10" fill="#74604f">今日 4/6</text>
    <rect x="670" y="27" width="82" height="30" rx="15" fill="#fff7e6" stroke="rgba(201,162,95,.5)"/>
    <circle cx="686" cy="42" r="8" fill="none" stroke="#b98a3d" stroke-width="1.6"/>
    <text x="686" y="45" text-anchor="middle" font-family="Georgia,serif" font-size="8" fill="#b98a3d">◈</text>
    <text x="700" y="46" font-family="'PingFang SC',sans-serif" font-size="12" font-weight="700" fill="#7a5528">86</text>
    <rect x="760" y="27" width="98" height="30" rx="15" fill="#4a2f24"/>
    ${embed(cupIcon, 772, 35, 14, 14, '0 0 24 24', '#f9ecd5')}
    <text x="792" y="46" font-family="'PingFang SC',sans-serif" font-size="10" fill="#f9ecd5">店铺手册</text>
    <circle cx="872" cy="42" r="15" fill="#fffaf0" stroke="rgba(74,47,36,.13)"/>
    <path d="M868 35v14M876 35v14" stroke="#74604f" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="904" cy="42" r="15" fill="#fffaf0" stroke="rgba(74,47,36,.13)"/>
    <circle cx="904" cy="42" r="8" fill="none" stroke="#74604f" stroke-width="1.5"/>
    <path d="M901 39.5a3 3 0 1 1 4.4 2.7c-.5.3-.8.8-.8 1.3v.4M904 47h.01" stroke="#74604f" stroke-width="1.5" fill="none" stroke-linecap="round"/>
  </g>

  <!-- 场景 -->
  <clipPath id="sceneClip"><rect x="16" y="70" width="908" height="414" rx="18"/></clipPath>
  <g clip-path="url(#sceneClip)">
    <svg x="16" y="70" width="908" height="414" viewBox="0 0 900 410">${inner(seatOpen)}</svg>
    ${seatGuest('lin', 16 + 578 * 908 / 900 - 28, 70 + 306 * 414 / 410 - 88)}
    ${seatGuest('yue', 16 + 812 * 908 / 900 - 28, 70 + 404 * 414 / 410 - 88, true)}
    ${bubble(16 + 508, 70 + 152, '林', '海盐云顶拿铁', 14, 0.62)}
    ${bubble(16 + 744, 70 + 248, '阿月', '黄油可颂', 13, 1, true)}
    <rect x="16" y="70" width="908" height="414" rx="18" fill="none" stroke="rgba(120,86,58,.18)"/>
  </g>

  <!-- 订单面板 -->
  <g>
    <rect x="16" y="492" width="374" height="182" rx="14" fill="rgba(255,250,240,.86)" stroke="rgba(74,47,36,.13)"/>
    <text x="26" y="509" font-family="'Songti SC','Noto Serif SC',serif" font-size="12" font-weight="600" letter-spacing="2" fill="#74604f">订单</text>
    <text x="62" y="509" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="#9c8874">3 位</text>
    ${ticket(516, '林', '#b9776e', '林', '海盐云顶拿铁', '制作', '制作')}
    ${ticket(550, '月', '#7f9a8d', '阿月', '黄油可颂', '交付', '交付')}
    ${ticket(584, '诺', '#8b7fa8', '诺亚', '雾湾手冲', '7s', '7s')}
    <rect x="26" y="618" width="358" height="30" rx="8" fill="#fdf4e3" stroke="#efdfc6"/>
    <circle cx="44" cy="633" r="10" fill="#c9a24a"/>
    <text x="44" y="637" text-anchor="middle" font-family="'PingFang SC',sans-serif" font-size="9" fill="#fff8e9">夏</text>
    <text x="60" y="630" font-family="'PingFang SC',sans-serif" font-size="9.5" font-weight="600" fill="#3b2b22">小夏</text>
    <text x="88" y="630" font-family="'PingFang SC',sans-serif" font-size="9.5" fill="#74604f">柠檬气泡饮</text>
    <rect x="60" y="636" width="216" height="2.5" rx="1.5" fill="#ecdcc2"/>
    <rect x="60" y="636" width="168" height="2.5" rx="1.5" fill="#9aa87e"/>
    <rect x="306" y="623" width="70" height="20" rx="10" fill="#3f6862"/>
    <text x="341" y="637" text-anchor="middle" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="#f8efdc">制作</text>
  </g>

  <!-- 吧台面板 -->
  <g>
    <rect x="398" y="492" width="526" height="182" rx="14" fill="rgba(255,250,240,.86)" stroke="rgba(74,47,36,.13)"/>
    <text x="410" y="509" font-family="'Songti SC','Noto Serif SC',serif" font-size="12" font-weight="600" letter-spacing="2" fill="#74604f">吧台</text>
    <g font-family="'PingFang SC',sans-serif" font-size="8.5">
      <rect x="458" y="497" width="80" height="21" rx="10.5" fill="#4f7d76"/>
      ${embed(stationArt('espresso'), 464, 502, 12, 12, '0 0 24 24', '#f8efdc')}
      <text x="480" y="512" fill="#f8efdc">咖啡机</text>
      <text x="518" y="511" fill="#d9e6df" font-size="7.5">Lv2</text>
      <rect x="544" y="497" width="80" height="21" rx="10.5" fill="none" stroke="#e6d6bd"/>
      ${embed(stationArt('brew'), 550, 502, 12, 12, '0 0 24 24', '#74604f')}
      <text x="566" y="512" fill="#74604f">手冲台</text>
      <rect x="630" y="497" width="74" height="21" rx="10.5" fill="none" stroke="#e6d6bd"/>
      ${embed(stationArt('oven'), 636, 502, 12, 12, '0 0 24 24', '#74604f')}
      <text x="652" y="512" fill="#74604f">烤箱</text>
      <rect x="710" y="497" width="80" height="21" rx="10.5" fill="none" stroke="#e6d6bd"/>
      ${embed(stationArt('cold'), 716, 502, 12, 12, '0 0 24 24', '#74604f')}
      <text x="732" y="512" fill="#74604f">冰饮台</text>
      <circle cx="802" cy="507" r="3" fill="#d9a441"/>
      <text x="810" y="511" fill="#9c8874" font-size="7.5">制作中</text>
    </g>
    ${recipeCard(410, latteIcon, '海盐云顶拿铁', '咸奶盖与双份浓缩', '6 秒 · 14 金币', '制作', false)}
    ${recipeCard(537, americanoIcon, '晨光美式', '清爽的长黑', '4 秒 · 11 金币', '制作', false)}
    ${recipeCard(664, mochaIcon, '黑糖可可', '可可与黑糖的拥抱', '8 秒 · 17 金币', '制作中 3s', false)}
    ${recipeCard(791, macchiatoIcon, '榛果玛奇朵', '焦糖榛果香', '9 秒 · 19 金币', 'Lv3 解锁', false, true)}
  </g>

  <!-- 底栏 -->
  <text x="20" y="700" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="#9c8874">已保存</text>
  <text x="72" y="700" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="#9c8874">看订单，去对应吧台制作，再把饮品交给客人</text>
  <text x="922" y="700" text-anchor="end" font-family="'PingFang SC',sans-serif" font-size="8.5" fill="#9c8874">今日 4/6 · 收入 58</text>
</svg>`;

const dir = await mkdtemp(join(tmpdir(), 'starbay-preview-'));
const svgPath = join(dir, 'preview.svg');
// QuickLook 对非正方形 SVG 的缩放/裁切不稳定；先放进 2000 × 2000 的正方形画布，再按已知偏移裁出。
const canvasSize = 2000;
const scale = canvasSize / width;
const contentHeight = Math.round(height * scale);
const offsetY = Math.round((canvasSize - contentHeight) / 2);
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvasSize}" height="${canvasSize}" viewBox="0 0 ${canvasSize} ${canvasSize}"><g transform="translate(0 ${offsetY}) scale(${scale})">${inner(poster)}</g></svg>`;
await writeFile(svgPath, sheet, 'utf8');
execFileSync('qlmanage', ['-t', '-s', String(canvasSize), '-o', dir, svgPath], { stdio: 'ignore' });
const rawPath = join(dir, 'preview.svg.png');
const cropped = join(dir, 'cropped.png');
execFileSync('magick', [rawPath, '-crop', `${canvasSize}x${contentHeight}+0+${offsetY}`, '+repage', '-resize', '1720x', cropped]);
await copyFile(cropped, new URL('../preview.png', import.meta.url));
console.log('preview.png generated from local SVG');
if (process.env.KEEP_PREVIEW_DIR === '1') {
  console.log(dir);
} else {
  await rm(dir, { recursive: true, force: true });
}
