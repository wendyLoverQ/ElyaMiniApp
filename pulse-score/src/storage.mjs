// 存档快照：成绩、设置与选择都放在同一个对象里，通过 Elya 管理的
// window.elyaPet.storage 读写。这里只接受当前版本，损坏的数据会明确报错。

export const STORAGE_KEY = 'pulse-score.snapshot.v1';
export const SPEEDS = ['relaxed', 'normal', 'fast'];
const DIFFICULTIES = ['standard', 'expert'];

function invalid(message) {
  const error = new Error(`INVALID_SNAPSHOT:${message}`);
  error.code = 'INVALID_SNAPSHOT';
  return error;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function freshSnapshot() {
  return {
    version: 1,
    settings: { volume: 0.8, offsetMs: 0, speed: 'normal', hitSound: true },
    records: {},
    selection: { songId: 'neon-pulse', difficulty: 'standard' },
    plays: 0,
  };
}

function parseRecord(value, where) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid(where);
  const fields = ['score', 'accuracy', 'maxCombo', 'perfect', 'good', 'miss', 'plays', 'updatedAt'];
  for (const field of fields) {
    if (!isFiniteNumber(value[field]) || value[field] < 0) throw invalid(`${where}.${field}`);
  }
  if (typeof value.grade !== 'string' || !/^(SSS|S|A|B|C|D)$/.test(value.grade)) throw invalid(`${where}.grade`);
  if (value.accuracy > 1) throw invalid(`${where}.accuracy`);
  return {
    score: Math.round(value.score),
    accuracy: value.accuracy,
    maxCombo: Math.round(value.maxCombo),
    grade: value.grade,
    perfect: Math.round(value.perfect),
    good: Math.round(value.good),
    miss: Math.round(value.miss),
    plays: Math.round(value.plays),
    updatedAt: Math.round(value.updatedAt),
  };
}

export function parseSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid('root');
  if (raw.version !== 1) throw invalid('version');
  const snapshot = freshSnapshot();

  const settings = raw.settings;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw invalid('settings');
  if (!isFiniteNumber(settings.volume) || settings.volume < 0 || settings.volume > 1) throw invalid('settings.volume');
  if (!isFiniteNumber(settings.offsetMs) || settings.offsetMs < -200 || settings.offsetMs > 200) throw invalid('settings.offsetMs');
  if (!SPEEDS.includes(settings.speed)) throw invalid('settings.speed');
  if (typeof settings.hitSound !== 'boolean') throw invalid('settings.hitSound');
  snapshot.settings = {
    volume: settings.volume,
    offsetMs: settings.offsetMs,
    speed: settings.speed,
    hitSound: settings.hitSound,
  };

  if (!raw.records || typeof raw.records !== 'object' || Array.isArray(raw.records)) throw invalid('records');
  for (const [songId, value] of Object.entries(raw.records)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid(`records.${songId}`);
    for (const [difficulty, record] of Object.entries(value)) {
      if (!DIFFICULTIES.includes(difficulty)) throw invalid(`records.${songId}.${difficulty}`);
      snapshot.records[songId] = snapshot.records[songId] || {};
      snapshot.records[songId][difficulty] = parseRecord(record, `records.${songId}.${difficulty}`);
    }
  }

  if (raw.selection) {
    if (typeof raw.selection.songId !== 'string') throw invalid('selection.songId');
    if (!DIFFICULTIES.includes(raw.selection.difficulty)) throw invalid('selection.difficulty');
    snapshot.selection = { songId: raw.selection.songId, difficulty: raw.selection.difficulty };
  }

  if (!isFiniteNumber(raw.plays) || raw.plays < 0) throw invalid('plays');
  snapshot.plays = Math.round(raw.plays);
  return snapshot;
}

export function recordOf(snapshot, songId, difficulty) {
  return snapshot.records[songId]?.[difficulty] || null;
}

// 只在分数更高时替换最佳成绩；游玩次数始终累加。
export function applyResult(snapshot, songId, difficulty, stats) {
  const current = recordOf(snapshot, songId, difficulty);
  const entry = {
    score: stats.score,
    accuracy: stats.accuracy,
    maxCombo: stats.maxCombo,
    grade: stats.grade,
    perfect: stats.perfect,
    good: stats.good,
    miss: stats.miss,
    plays: (current?.plays ?? 0) + 1,
    updatedAt: Date.now(),
  };
  const isNew = !current || entry.score > current.score;
  const record = isNew ? entry : { ...current, plays: entry.plays, updatedAt: entry.updatedAt };
  snapshot.records[songId] = { ...(snapshot.records[songId] || {}), [difficulty]: record };
  snapshot.plays += 1;
  return { record, isNew };
}
