// 云岛跃迁 · 存档结构与星级计算
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { LEVELS, LEVEL_COUNT } from './levels.mjs';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'cloud-isles.save.v1';

const isInt = value => Number.isInteger(value) && Number.isFinite(value);

export function emptySave() {
  return { version: SAVE_VERSION, levels: {}, lastLevel: 1, runs: 0 };
}

// 严格校验存档结构；损坏的记录直接报错，绝不以默认值覆盖真实进度。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function normalizeSave(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('INVALID_SAVE');
  if (raw.version !== SAVE_VERSION) throw new Error('UNSUPPORTED_SAVE_VERSION');
  if (raw.levels === null || typeof raw.levels !== 'object' || Array.isArray(raw.levels)) throw new Error('INVALID_SAVE');
  const save = emptySave();
  for (const [key, record] of Object.entries(raw.levels)) {
    const id = Number(key);
    if (!isInt(id) || id < 1 || id > LEVEL_COUNT) throw new Error('INVALID_SAVE_LEVEL');
    if (!record || typeof record !== 'object') throw new Error('INVALID_SAVE_RECORD');
    const { stars, bestMs, bestDeaths, wisps } = record;
    if (!isInt(stars) || stars < 1 || stars > 3) throw new Error('INVALID_SAVE_STARS');
    if (!isInt(bestMs) || bestMs < 1000) throw new Error('INVALID_SAVE_TIME');
    if (!isInt(bestDeaths) || bestDeaths < 0) throw new Error('INVALID_SAVE_DEATHS');
    if (!isInt(wisps) || wisps < 0 || wisps > 3) throw new Error('INVALID_SAVE_WISPS');
    save.levels[id] = { stars, bestMs, bestDeaths, wisps };
  }
  if (raw.lastLevel !== undefined) {
    if (!isInt(raw.lastLevel) || raw.lastLevel < 1 || raw.lastLevel > LEVEL_COUNT) throw new Error('INVALID_SAVE_LEVEL');
    save.lastLevel = raw.lastLevel;
  }
  if (raw.runs !== undefined) {
    if (!isInt(raw.runs) || raw.runs < 0) throw new Error('INVALID_SAVE_RUNS');
    save.runs = raw.runs;
  }
  return save;
}

export function starsFor({ ms, wisps, totalWisps, parSeconds }) {
  return 1 + (wisps >= totalWisps ? 1 : 0) + (ms <= parSeconds * 1000 ? 1 : 0);
}

export function recordOf(save, levelId) {
  return save.levels[levelId] ?? null;
}

// 汇总一次完成：保留历史最佳，返回本次星级与是否刷新纪录。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function completeLevel(save, level, result) {
  const totalWisps = level.wisps.length;
  const stars = starsFor({ ms: result.ms, wisps: result.wisps, totalWisps, parSeconds: level.par });
  const previous = save.levels[level.id] ?? null;
  const bestMs = previous ? Math.min(previous.bestMs, Math.max(1000, Math.round(result.ms))) : Math.max(1000, Math.round(result.ms));
  const bestDeaths = previous ? Math.min(previous.bestDeaths, result.deaths) : result.deaths;
  const wisps = previous ? Math.max(previous.wisps, result.wisps) : result.wisps;
  const bestStars = previous ? Math.max(previous.stars, stars) : stars;
  save.levels[level.id] = { stars: bestStars, bestMs, bestDeaths, wisps };
  save.lastLevel = Math.min(LEVEL_COUNT, Math.max(save.lastLevel, level.id));
  save.runs += 1;
  return {
    stars,
    bestStars,
    newStarRecord: !previous || stars > previous.stars,
    newTimeRecord: !previous || Math.round(result.ms) < previous.bestMs,
  };
}

export function unlockedCount(save) {
  let unlocked = 1;
  for (const level of LEVELS) {
    if (save.levels[level.id]) unlocked = Math.min(LEVEL_COUNT, level.id + 1);
    else break;
  }
  return unlocked;
}

export function isUnlocked(save, levelId) {
  return levelId <= unlockedCount(save);
}

export function totalStars(save) {
  return Object.values(save.levels).reduce((sum, record) => sum + record.stars, 0);
}

export function completedCount(save) {
  return Object.keys(save.levels).length;
}

export function levelById(id) {
  return LEVELS.find(level => level.id === id) ?? LEVELS[0];
}

export function nextLevelId(save, levelId) {
  return levelId < LEVEL_COUNT && isUnlocked(save, levelId + 1) ? levelId + 1 : null;
}

export function formatTime(ms) {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatClock(seconds) {
  return formatTime(seconds * 1000);
}
