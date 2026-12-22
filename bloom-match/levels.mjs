// Bloom Match level list and moss layouts.
// Authored with TRAE / DeepSeek / DeepSeek-V4.1-Flash.

import { startingCovers } from './engine.mjs';

export const MOSS_PATTERNS = {
  corners: (r, c) => (r < 2 || r > 5) && (c < 2 || c > 5),
  center: (r, c) => r >= 2 && r <= 5 && c >= 2 && c <= 5,
  cross: (r, c) => r === 3 || c === 4,
  slash: (r, c) => r === c,
  diagonal: (r, c) => r === c || r + c === 7,
  diamond: (r, c) => Math.abs(r - 3.5) + Math.abs(c - 3.5) <= 2,
  ring: (r, c) => r === 0 || r === 7 || c === 0 || c === 7,
  wells: (r, c) => (r === 1 || r === 2 || r === 5 || r === 6) && (c === 1 || c === 2 || c === 5 || c === 6),
  stripes: (r, c) => r === 2 || r === 5,
  bridges: (r, c) => (r === 1 || r === 2 || r === 5 || r === 6) && (c === 3 || c === 4),
  arches: (r, c) => (r === 0 || r === 7) && c >= 1 && c <= 6,
  buds: (r, c) => (r >= 2 && r <= 3 && c >= 2 && c <= 3) || (r >= 2 && r <= 3 && c >= 5 && c <= 6) || (r >= 5 && r <= 6 && c >= 2 && c <= 3) || (r >= 5 && r <= 6 && c >= 5 && c <= 6),
  bloom: (r, c) => {
    const inBlock = (top, left) => r >= top && r <= top + 1 && c >= left && c <= left + 1;
    return inBlock(3, 3) || inBlock(1, 3) || inBlock(5, 3) || inBlock(3, 1) || inBlock(3, 5);
  },
};

function name(zh, tw, en) {
  return { 'zh-CN': zh, 'zh-TW': tw, en };
}

// 24 levels: new goals are introduced slowly, then layered goals and brighter moss.
export const LEVELS = [
  { id: 1, name: name('露台初绽', '露台初綻', 'Terrace Bloom'), types: 5, moves: 20, collect: [{ type: 0, count: 22 }] },
  { id: 2, name: name('晨露铃兰', '晨露鈴蘭', 'Dewdrop Bells'), types: 5, moves: 20, collect: [{ type: 1, count: 24 }] },
  { id: 3, name: name('叶脉小径', '葉脈小徑', 'Leaf-Veined Path'), types: 5, moves: 22, collect: [{ type: 2, count: 22 }, { type: 0, count: 14 }] },
  { id: 4, name: name('苔石花阶', '苔石花階', 'Mossy Steps'), types: 5, moves: 26, moss: { pattern: 'buds', layer: 1 } },
  { id: 5, name: name('蝶影回廊', '蝶影迴廊', 'Butterfly Gallery'), types: 6, moves: 28, collect: [{ type: 5, count: 18 }, { type: 4, count: 14 }] },
  { id: 6, name: name('浆果篱笆', '漿果籬笆', 'Berry Hedge'), types: 6, moves: 28, moss: { pattern: 'slash', layer: 1 } },
  { id: 7, name: name('白日花房', '白日花房', 'Sunlit Glasshouse'), types: 5, moves: 24, collect: [{ type: 4, count: 26 }, { type: 2, count: 16 }] },
  { id: 8, name: name('苔痕深处', '苔痕深處', 'Deep in the Moss'), types: 6, moves: 20, moss: { pattern: 'center', layer: 1 } },
  { id: 9, name: name('花灵初醒', '花靈初醒', 'First Blossom Spirit'), types: 6, moves: 26, collect: [{ type: 0, count: 16 }, { type: 1, count: 16 }, { type: 2, count: 16 }] },
  { id: 10, name: name('藤蔓长椅', '藤蔓長椅', 'Vine Arbor'), types: 6, moves: 32, moss: { pattern: 'cross', layer: 1 } },
  { id: 11, name: name('蝶舞浆果', '蝶舞漿果', 'Berry Waltz'), types: 6, moves: 32, collect: [{ type: 5, count: 22 }, { type: 3, count: 20 }] },
  { id: 12, name: name('石径苔花', '石徑苔花', 'Moss on the Stones'), types: 6, moves: 38, moss: { pattern: 'stripes', layer: 1 } },
  { id: 13, name: name('金色日光', '金色日光', 'Golden Daylight'), types: 6, moves: 34, collect: [{ type: 4, count: 26 }, { type: 0, count: 18 }] },
  { id: 14, name: name('深篱秘园', '深籬秘園', 'The Hidden Garden'), types: 6, moves: 20, moss: { pattern: 'diamond', layer: 1 } },
  { id: 15, name: name('花灵试炼', '花靈試煉', 'Trial of Petals'), types: 6, moves: 30, collect: [{ type: 0, count: 18 }, { type: 1, count: 18 }, { type: 5, count: 18 }] },
  { id: 16, name: name('苔桥双生', '苔橋雙生', 'Twin Moss Bridges'), types: 6, moves: 24, moss: { pattern: 'bridges', layer: 1 }, collect: [{ type: 0, count: 16 }] },
  { id: 17, name: name('蝶翼长廊', '蝶翼長廊', 'Winged Corridor'), types: 6, moves: 38, collect: [{ type: 5, count: 22 }, { type: 3, count: 20 }] },
  { id: 18, name: name('暮色花厅', '暮色花廳', 'Dusk Parlour'), types: 6, moves: 30, moss: { pattern: 'center', layer: 2 } },
  { id: 19, name: name('花境回声', '花境迴聲', 'Echoes of the Garden'), types: 6, moves: 36, moss: { pattern: 'diamond', layer: 2 }, collect: [{ type: 2, count: 16 }] },
  { id: 20, name: name('苔海花园', '苔海花園', 'Moss Carpet'), types: 6, moves: 32, collect: [{ type: 0, count: 24 }, { type: 4, count: 24 }, { type: 3, count: 20 }] },
  { id: 21, name: name('宝石花圃', '寶石花圃', 'Jewel Bed'), types: 6, moves: 30, moss: { pattern: 'bloom', layer: 1 }, collect: [{ type: 1, count: 16 }] },
  { id: 22, name: name('风铃庭院', '風鈴庭院', 'Windbell Courtyard'), types: 6, moves: 36, collect: [{ type: 1, count: 26 }, { type: 2, count: 22 }, { type: 5, count: 20 }] },
  { id: 23, name: name('花灵花园', '花靈花園', 'Spirit Garden'), types: 6, moves: 34, collect: [{ type: 0, count: 18 }, { type: 2, count: 18 }, { type: 3, count: 18 }, { type: 5, count: 18 }] },
  { id: 24, name: name('花境盛放', '花境盛放', 'Full Bloom'), types: 6, moves: 34, moss: { pattern: 'bloom', layer: 1 }, collect: [{ type: 0, count: 18 }, { type: 4, count: 18 }] },
];

export const LEVEL_COUNT = LEVELS.length;

export function levelById(id) {
  return LEVELS.find(level => level.id === id) || null;
}

export function coversFor(level, rows, cols) {
  return startingCovers(level, rows, cols, MOSS_PATTERNS);
}

export function mossCellCount(level) {
  let total = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const inner = r > 0 && r < 7 && c > 0 && c < 7;
      if (inner && level.moss && MOSS_PATTERNS[level.moss.pattern](r, c, 8, 8)) total += level.moss.layer || 1;
    }
  }
  return total;
}
