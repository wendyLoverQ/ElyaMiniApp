// 月轨跑酷 · 常量、成长曲线、任务与装扮定义
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export const APP = {
  saveKey: 'moonrail.profile.v1',
  saveVersion: 1,
  viewWidth: 480,
  viewHeight: 760,
  checkpointSeconds: 10,
};

export const LANES = [-1, 0, 1];

export const DIFFICULTY = {
  relaxed: { id: 'relaxed', label: '悠游', start: 7.4, max: 16.5, rampSeconds: 72, gapSeconds: 0.98 },
  standard: { id: 'standard', label: '标准', start: 9.0, max: 21.0, rampSeconds: 58, gapSeconds: 0.8 },
  swift: { id: 'swift', label: '疾行', start: 10.6, max: 25.0, rampSeconds: 48, gapSeconds: 0.65 },
};

export const LEVEL_NAMES = [
  [1, '初入轨道'],
  [3, '夜轨学徒'],
  [5, '月面信使'],
  [8, '星际邮差'],
  [12, '环月领航'],
  [16, '银轨守望'],
  [21, '月轨传说'],
];

export function levelName(level) {
  let name = LEVEL_NAMES[0][1];
  for (const [from, label] of LEVEL_NAMES) if (level >= from) name = label;
  return name;
}

export function xpForNext(level) {
  return 140 + (level - 1) * 110;
}

export function levelInfo(xp) {
  let level = 1;
  let rest = Math.max(0, Math.floor(xp));
  while (rest >= xpForNext(level) && level < 60) {
    rest -= xpForNext(level);
    level += 1;
  }
  const need = xpForNext(level);
  return { level, into: rest, need, ratio: Math.min(1, rest / need), name: levelName(level) };
}

export const UPGRADES = [
  {
    key: 'shield',
    name: '护盾延展',
    icon: '◇',
    tone: 'shield',
    desc: (level) => `护盾持续 ${shieldDuration(level).toFixed(1)} 秒`,
    detail: (level) => level >= 5 ? '已达最高等级' : '下一级 +1.2 秒',
    max: 5,
    cost: (level) => 140 + level * 110,
  },
  {
    key: 'magnet',
    name: '磁力增幅',
    icon: 'U',
    tone: 'magnet',
    desc: (level) => `磁铁持续 ${magnetDuration(level).toFixed(1)} 秒`,
    detail: (level) => level >= 5 ? '已达最高等级' : '下一级 +1.0 秒',
    max: 5,
    cost: (level) => 160 + level * 120,
  },
  {
    key: 'shard',
    name: '碎光亲和',
    icon: '◆',
    tone: 'shard',
    desc: (level) => `每枚碎片价值 ${shardValue(level)}`,
    detail: (level) => level >= 5 ? '已达最高等级' : '每 2 级 +1 枚价值',
    max: 5,
    cost: (level) => 130 + level * 100,
  },
];

export function shieldDuration(level) {
  return 6 + Math.max(0, Math.min(5, level)) * 1.2;
}

export function magnetDuration(level) {
  return 6.5 + Math.max(0, Math.min(5, level)) * 1.0;
}

export function shardValue(level) {
  return 1 + Math.floor(Math.max(0, Math.min(5, level)) / 2);
}

export const SKINS = [
  {
    id: 'courier',
    name: '夜航信使',
    desc: '月轨标准制服',
    level: 1,
    price: 0,
    swatch: { a: '#6fe6d6', b: '#2b3f5c', c: '#16243a' },
    palette: { coat: '#2b3f5c', coatDark: '#19283e', trim: '#7fe3ff', scarf: '#5fe0d0', hair: '#e3ecf8', skin: '#e8c9ae', glow: '#7fe3ff' },
  },
  {
    id: 'aurora',
    name: '极光巡游',
    desc: '青绿反光披风',
    level: 3,
    price: 0,
    swatch: { a: '#8cffc4', b: '#1f6b5f', c: '#0d2b2b' },
    palette: { coat: '#1f6b5f', coatDark: '#10362f', trim: '#a8ffe0', scarf: '#8cffc4', hair: '#e8fff6', skin: '#eccdb2', glow: '#8cffc4' },
  },
  {
    id: 'ember',
    name: '余烬守望',
    desc: '暖橙护目镜与斗篷',
    level: 6,
    price: 520,
    swatch: { a: '#ffb066', b: '#6b3320', c: '#2b150d' },
    palette: { coat: '#6b3320', coatDark: '#3a1a10', trim: '#ffc07a', scarf: '#ff9a5c', hair: '#f2e2d0', skin: '#ecc3a0', glow: '#ffb066' },
  },
  {
    id: 'void',
    name: '深空行者',
    desc: '紫黑星纹外袍',
    level: 10,
    price: 900,
    swatch: { a: '#c0a6ff', b: '#3a2a6a', c: '#16112e' },
    palette: { coat: '#3a2a6a', coatDark: '#1d1538', trim: '#c9b2ff', scarf: '#a98cff', hair: '#ded6ff', skin: '#e6c6b4', glow: '#c0a6ff' },
  },
];

export function skinById(id) {
  return SKINS.find((skin) => skin.id === id) || SKINS[0];
}

// 任务模板：mode=max 取单局最好成绩，mode=sum 跨局累计
export const MISSION_TYPES = {
  run_distance: {
    id: 'run_distance', title: '单局里程', mode: 'max', unit: '米',
    goal: (level) => 520 + Math.min(level, 22) * 45,
    reward: (level) => 70 + level * 8,
    xp: (level) => 46 + level * 5,
  },
  run_shards: {
    id: 'run_shards', title: '单局碎片', mode: 'max', unit: '枚',
    goal: (level) => 26 + Math.min(level, 22) * 3,
    reward: (level) => 64 + level * 7,
    xp: (level) => 42 + level * 4,
  },
  run_slides: {
    id: 'run_slides', title: '单局滑行', mode: 'max', unit: '次',
    goal: (level) => 5 + Math.floor(Math.min(level, 20) / 2),
    reward: (level) => 58 + level * 6,
    xp: (level) => 38 + level * 4,
  },
  run_jumps: {
    id: 'run_jumps', title: '单局跳跃', mode: 'max', unit: '次',
    goal: (level) => 6 + Math.floor(Math.min(level, 20) / 2),
    reward: (level) => 58 + level * 6,
    xp: (level) => 38 + level * 4,
  },
  run_combo: {
    id: 'run_combo', title: '单局连击', mode: 'max', unit: '连',
    goal: (level) => 8 + Math.min(level, 20),
    reward: (level) => 78 + level * 8,
    xp: (level) => 50 + level * 5,
  },
  run_nohit: {
    id: 'run_nohit', title: '单局无伤', mode: 'max', unit: '秒',
    goal: (level) => 24 + Math.min(level, 20) * 2,
    reward: (level) => 84 + level * 9,
    xp: (level) => 54 + level * 6,
  },
  magnet_shards: {
    id: 'magnet_shards', title: '磁铁吸取', mode: 'max', unit: '枚',
    goal: (level) => 8 + Math.min(level, 20),
    reward: (level) => 72 + level * 7,
    xp: (level) => 46 + level * 5,
  },
  runs_total: {
    id: 'runs_total', title: '累计奔跑', mode: 'sum', unit: '次',
    goal: (level) => 2 + Math.floor(Math.min(level, 18) / 3),
    reward: (level) => 66 + level * 6,
    xp: (level) => 44 + level * 4,
  },
};

export const STARTER_MISSIONS = ['run_distance', 'run_shards', 'run_slides'];

function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

export function makeMission(typeId, level, rng = Math.random) {
  const type = MISSION_TYPES[typeId] || MISSION_TYPES.run_distance;
  return {
    type: type.id,
    goal: type.goal(level),
    progress: 0,
    reward: type.reward(level),
    xp: type.xp(level),
    seed: Math.floor(rng() * 1e6),
  };
}

export function rollMission(profile, rng = Math.random) {
  const used = new Set((profile.missions || []).map((mission) => mission.type));
  const pool = Object.keys(MISSION_TYPES).filter((id) => !used.has(id));
  const level = levelInfo(profile.xp).level;
  return makeMission(pick(pool.length > 0 ? pool : Object.keys(MISSION_TYPES), rng), level, rng);
}

export function difficultyOf(id) {
  return DIFFICULTY[id] || DIFFICULTY.standard;
}

export function speedAt(seconds, difficulty) {
  const base = difficulty.start;
  const span = difficulty.max - difficulty.start;
  return base + span * (1 - Math.exp(-seconds / difficulty.rampSeconds));
}

export function comboMultiplier(combo) {
  return 1 + Math.min(combo, 40) * 0.05;
}

export function formatNumber(value) {
  return Math.max(0, Math.round(value)).toLocaleString('zh-CN');
}
