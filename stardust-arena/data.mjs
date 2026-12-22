// 星尘竞技场的对手阵容与外观解锁定义。所有数值都是本机 AI 参数，不涉及联网。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

/**
 * 9 个离线电脑对手。aggression 决定追击权重，caution 决定躲避半径与逃跑权重，
 * greed 决定觅食权重，dashiness 决定冲刺倾向，reaction 越高转向越准、反应越快，
 * wander 控制无目标时更换游荡方向的间隔，throttle 是巡航油门（越低越好躲）。
 */
export const BOT_ROSTER = [
  {
    key: 'botFirefly', color: '#7ef0b8', glow: '#d9fff1', trait: 'grazer',
    aggression: 0.2, caution: 0.94, greed: 1.2, dashiness: 0.28, reaction: 0.6,
    wander: 2.8, patience: 0.5, throttle: 0.95, aimNoise: 0.34, seed: 1.7,
  },
  {
    key: 'botAnvil', color: '#ff8a5c', glow: '#ffd9c6', trait: 'brawler',
    aggression: 0.97, caution: 0.24, greed: 0.6, dashiness: 0.8, reaction: 0.56,
    wander: 3.6, patience: 0.85, throttle: 0.98, aimNoise: 0.4, seed: 4.2,
  },
  {
    key: 'botCompass', color: '#7fb4ff', glow: '#d8e7ff', trait: 'balanced',
    aggression: 0.54, caution: 0.58, greed: 0.9, dashiness: 0.44, reaction: 0.76,
    wander: 2.4, patience: 0.65, throttle: 0.95, aimNoise: 0.26, seed: 7.9,
  },
  {
    key: 'botNightfall', color: '#b48cff', glow: '#e9ddff', trait: 'ambusher',
    aggression: 0.74, caution: 0.5, greed: 0.68, dashiness: 0.68, reaction: 0.82,
    wander: 3.2, patience: 0.92, throttle: 0.93, aimNoise: 0.18, seed: 11.3,
  },
  {
    key: 'botDandelion', color: '#ffe07a', glow: '#fff7d3', trait: 'scout',
    aggression: 0.28, caution: 0.56, greed: 1.32, dashiness: 0.4, reaction: 0.7,
    wander: 1.5, patience: 0.3, throttle: 1, aimNoise: 0.44, seed: 15.4,
  },
  {
    key: 'botFrostring', color: '#9fe8ff', glow: '#e6fbff', trait: 'guard',
    aggression: 0.16, caution: 1, greed: 0.94, dashiness: 0.86, reaction: 0.88,
    wander: 3, patience: 0.4, throttle: 0.94, aimNoise: 0.2, seed: 19.8,
  },
  {
    key: 'botScavenger', color: '#c9d08a', glow: '#f2f6d2', trait: 'scavenger',
    aggression: 0.6, caution: 0.68, greed: 0.82, dashiness: 0.5, reaction: 0.74,
    wander: 3.8, patience: 0.76, throttle: 0.92, aimNoise: 0.3, seed: 23.1,
  },
  {
    key: 'botNeedle', color: '#ff6f91', glow: '#ffdce5', trait: 'hunter',
    aggression: 0.92, caution: 0.4, greed: 0.54, dashiness: 0.9, reaction: 0.9,
    wander: 3.4, patience: 0.95, throttle: 0.99, aimNoise: 0.14, seed: 27.6,
  },
  {
    key: 'botSeafog', color: '#8fa9c9', glow: '#e4eef9', trait: 'drifter',
    aggression: 0.1, caution: 0.88, greed: 0.74, dashiness: 0.22, reaction: 0.48,
    wander: 2, patience: 0.35, throttle: 0.88, aimNoise: 0.52, seed: 31.2,
  },
];

/** 外观解锁条件按累计记录判定；none 表示初始可用。 */
export const SKINS = [
  { key: 'skinAzure', core: '#5fd0ff', glow: '#c9f4ff', ring: '#9fe8ff', unlock: { type: 'none' } },
  { key: 'skinMint', core: '#6ff0c4', glow: '#d3ffef', ring: '#a5ffe0', unlock: { type: 'bestRank', rank: 5 } },
  { key: 'skinCitrine', core: '#ffd76a', glow: '#fff3c8', ring: '#ffe6a1', unlock: { type: 'bestRank', rank: 3 } },
  { key: 'skinAmethyst', core: '#b58cff', glow: '#e7dbff', ring: '#d3beff', unlock: { type: 'matches', count: 3 } },
  { key: 'skinAurum', core: '#ffb45f', glow: '#ffe6c6', ring: '#ffd39a', unlock: { type: 'wins', count: 1 } },
  { key: 'skinHalo', core: '#89a8ff', glow: '#e2eaff', ring: '#c3d4ff', halo: true, unlock: { type: 'dust', count: 260 } },
];

export function skinByKey(key) {
  return SKINS.find((skin) => skin.key === key) ?? SKINS[0];
}

export function isSkinUnlocked(skin, record) {
  const unlock = skin.unlock;
  if (unlock.type === 'none') return true;
  if (unlock.type === 'bestRank') return record.bestRank !== null && record.bestRank <= unlock.rank;
  if (unlock.type === 'matches') return record.matches >= unlock.count;
  if (unlock.type === 'wins') return record.wins >= unlock.count;
  if (unlock.type === 'dust') return record.dustEaten >= unlock.count;
  return false;
}

export function unlockText(skin) {
  const unlock = skin.unlock;
  if (unlock.type === 'bestRank') return { key: 'unlockBestRank', params: { rank: unlock.rank } };
  if (unlock.type === 'matches') return { key: 'unlockMatches', params: { count: unlock.count } };
  if (unlock.type === 'wins') return { key: 'unlockWins', params: {} };
  if (unlock.type === 'dust') return { key: 'unlockDust', params: { count: unlock.count } };
  return null;
}
