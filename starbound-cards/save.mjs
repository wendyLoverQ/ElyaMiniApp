// 星旅卡牌 · 存档层：只通过 window.elyaPet.storage 读写完整快照。
// 明确区分「没有存档」与「读取失败」，禁止用 localStorage 或静默默认值掩盖错误。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import {
  CHARACTER_MAP, RECRUIT, SAVE_FORMAT, SAVE_VERSION, STARTER_IDS,
} from './data.mjs';

export const STORAGE_KEY = 'starbound-cards.save';

export function createDefaultSave() {
  const roster = {};
  for (const id of STARTER_IDS) roster[id] = { level: 1, ascension: 0 };
  return {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    currencies: {
      sand: RECRUIT.starterSand,
      luster: RECRUIT.starterLuster,
      essence: RECRUIT.starterEssence,
    },
    roster,
    team: STARTER_IDS.map((id, index) => ({ id, row: index === 2 ? 'back' : 'front' })),
    stages: {},
    storySeen: {},
    recruit: { pulls: 0, pitySSR: 0, pitySR: 0 },
    stats: { battles: 0, wins: 0, bestStage: 0 },
    createdAt: Date.now(),
  };
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function validateSave(raw) {
  const problems = [];
  if (!isPlainObject(raw)) return { ok: false, problems: ['not-object'] };
  if (raw.format !== SAVE_FORMAT) problems.push('format');
  if (raw.version !== SAVE_VERSION) problems.push('version');
  if (!isPlainObject(raw.currencies)) problems.push('currencies');
  else {
    for (const key of ['sand', 'luster', 'essence']) {
      if (!Number.isFinite(raw.currencies[key]) || raw.currencies[key] < 0) problems.push(`currency:${key}`);
    }
  }
  if (!isPlainObject(raw.roster)) problems.push('roster');
  else {
    for (const [id, entry] of Object.entries(raw.roster)) {
      if (!CHARACTER_MAP[id]) problems.push(`roster:unknown:${id}`);
      if (!isPlainObject(entry) || !Number.isFinite(entry.level) || !Number.isFinite(entry.ascension)) problems.push(`roster:${id}`);
    }
  }
  if (!Array.isArray(raw.team)) problems.push('team');
  else {
    if (raw.team.length !== 3) problems.push('team:length');
    const seen = new Set();
    for (const slot of raw.team) {
      if (!isPlainObject(slot) || typeof slot.id !== 'string' || !raw.roster?.[slot.id]) problems.push('team:slot');
      else if (!['front', 'back'].includes(slot.row)) problems.push('team:row');
      if (slot?.id) {
        if (seen.has(slot.id)) problems.push('team:duplicate');
        seen.add(slot.id);
      }
    }
  }
  if (!isPlainObject(raw.stages)) problems.push('stages');
  if (!isPlainObject(raw.storySeen)) problems.push('storySeen');
  if (!isPlainObject(raw.recruit)) problems.push('recruit');
  if (!isPlainObject(raw.stats)) problems.push('stats');
  return { ok: problems.length === 0, problems };
}

function runtimeStorage() {
  const storage = window.elyaPet?.storage;
  if (!storage || typeof storage.get !== 'function' || typeof storage.set !== 'function') {
    const error = new Error('Mini App 存储接口不可用');
    error.code = 'STORAGE_UNAVAILABLE';
    throw error;
  }
  return storage;
}

// 返回 { status: 'new' } | { status: 'ok', data } | { status: 'invalid', problems }
// 读取被拒绝时直接抛出，由界面显示错误与重试，不伪装成新存档。
export async function readSave() {
  const storage = runtimeStorage();
  const raw = await storage.get(STORAGE_KEY);
  if (raw === undefined || raw === null) return { status: 'new' };
  const check = validateSave(raw);
  if (!check.ok) return { status: 'invalid', problems: check.problems, raw };
  return { status: 'ok', data: raw };
}

export async function writeSave(data) {
  const storage = runtimeStorage();
  await storage.set(STORAGE_KEY, data);
}

export async function clearSave() {
  const storage = runtimeStorage();
  if (typeof storage.delete === 'function') {
    await storage.delete(STORAGE_KEY);
    return;
  }
  await storage.set(STORAGE_KEY, null);
}

export function totalPower(save, powerOf, characterById) {
  let power = 0;
  for (const slot of save.team) {
    const character = characterById(slot.id);
    const entry = save.roster[slot.id];
    if (!character || !entry) continue;
    power += powerOf(character, entry.level, entry.ascension);
  }
  return power;
}
