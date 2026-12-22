// 存档读写：只用宿主 window.elyaPet.storage；读取失败与「没有存档」严格区分。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

export const SNAPSHOT_KEY = 'lumen-path.snapshot.v1';
export const SNAPSHOT_VERSION = 1;

export class SnapshotError extends Error {
  constructor(code, message) {
    super(message ?? code);
    this.name = 'SnapshotError';
    this.code = code;
  }
}

const isInt = (value) => Number.isInteger(value);
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

function parseRecord(entry, levelCount) {
  if (!entry || typeof entry !== 'object') return null;
  const moves = Number(entry.moves);
  const stars = Number(entry.stars);
  const hints = Number(entry.hints);
  if (!isInt(moves) || moves < 0) return null;
  if (!isInt(stars) || stars < 1 || stars > 3) return null;
  if (!isInt(hints) || hints < 0) return null;
  if (!isInt(entry.at) && typeof entry.at !== 'number') return null;
  if (levelCount > 0 && (entry.levelId !== undefined && (!isInt(entry.levelId) || entry.levelId < 1 || entry.levelId > levelCount))) {
    return null;
  }
  return { moves, stars, hints, at: Number(entry.at) || 0 };
}

/**
 * 解析存档快照。返回 null 表示内容无法识别（调用方需明确提示，不能静默当作新玩家后继续覆盖）。
 */
export function parseSnapshot(raw, levelCount) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.version !== SNAPSHOT_VERSION) return null;
  if (!isInt(raw.unlocked) || raw.unlocked < 1 || raw.unlocked > levelCount) return null;

  const records = {};
  if (raw.records !== undefined) {
    if (!raw.records || typeof raw.records !== 'object' || Array.isArray(raw.records)) return null;
    for (const [key, value] of Object.entries(raw.records)) {
      const id = Number(key);
      if (!isInt(id) || id < 1 || id > levelCount) return null;
      const record = parseRecord(value, levelCount);
      if (!record) return null;
      records[id] = record;
    }
  }

  const history = [];
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history)) return null;
    for (const entry of raw.history.slice(0, 40)) {
      if (!entry || typeof entry !== 'object') return null;
      const levelId = Number(entry.levelId);
      if (!isInt(levelId) || levelId < 1 || levelId > levelCount) return null;
      const record = parseRecord({ ...entry, levelId: undefined }, 0);
      if (!record) return null;
      history.push({ levelId, moves: record.moves, stars: record.stars, hints: record.hints, at: record.at });
    }
  }

  let current = null;
  if (raw.current !== null && raw.current !== undefined) {
    const source = raw.current;
    if (typeof source !== 'object') return null;
    const levelId = Number(source.levelId);
    if (!isInt(levelId) || levelId < 1 || levelId > levelCount) return null;
    if (!Array.isArray(source.rotations) || source.rotations.length === 0) return null;
    const rotations = [];
    for (const value of source.rotations) {
      if (!isInt(value) || value < 0 || value > 3) return null;
      rotations.push(value);
    }
    if (!Array.isArray(source.undo)) return null;
    const undo = [];
    for (const value of source.undo.slice(-256)) {
      if (!value || typeof value !== 'object') return null;
      const index = Number(value.index);
      const direction = Number(value.direction);
      if (!isInt(index) || index < 0 || index >= rotations.length) return null;
      if (direction !== 1 && direction !== -1) return null;
      undo.push({ index, direction });
    }
    const moves = Number(source.moves);
    const hints = Number(source.hints);
    if (!isInt(moves) || moves < 0 || !isInt(hints) || hints < 0) return null;
    current = { levelId, rotations, moves, hints, undo };
  }

  return {
    version: SNAPSHOT_VERSION,
    unlocked: clamp(raw.unlocked, 1, levelCount),
    records,
    history,
    current,
  };
}

export function emptyStore(levelCount) {
  return { version: SNAPSHOT_VERSION, unlocked: 1, records: {}, history: [], current: null, levelCount };
}

export async function readSnapshot(host, levelCount) {
  const raw = await host.storage.get(SNAPSHOT_KEY);
  if (raw === undefined) return { status: 'empty' };
  const parsed = parseSnapshot(raw, levelCount);
  if (!parsed) return { status: 'invalid' };
  return { status: 'ok', store: parsed };
}

export async function writeSnapshot(host, store) {
  const payload = {
    version: SNAPSHOT_VERSION,
    unlocked: store.unlocked,
    records: store.records,
    history: store.history.slice(0, 40),
    current: store.current,
  };
  const size = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (size > 65536) throw new SnapshotError('SNAPSHOT_TOO_LARGE');
  await host.storage.set(SNAPSHOT_KEY, payload);
}
