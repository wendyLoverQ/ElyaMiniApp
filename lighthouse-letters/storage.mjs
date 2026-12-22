// 《灯塔来信》持久化：只使用 window.elyaPet.storage，明确区分“没有存过”和“读取失败”。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

const PREFIX = 'lighthouse.';
export const KEYS = {
  meta: `${PREFIX}meta`,
  auto: `${PREFIX}save.auto`,
  settings: `${PREFIX}settings`,
  slot: (index) => `${PREFIX}save.${index}`,
};
export const MANUAL_SLOTS = 3;
const MAX_VALUE_BYTES = 60000;

function api() {
  const pet = window.elyaPet;
  if (!pet || !pet.storage) return null;
  return pet.storage;
}

export function storageAvailable() {
  return Boolean(api());
}

export function describeError(error) {
  const code = error && error.code ? error.code : 'STORAGE_UNKNOWN';
  const table = {
    WEB_PET_STORAGE_LIMIT: { code, text: '存档空间已满，未能写入。请删除一个旧存档后重试。' },
    WEB_PET_STORAGE_TIMEOUT: { code, text: '存档写入超时，改动可能没有保存。' },
    STORAGE_UNAVAILABLE: { code, text: '宿主存储不可用，本局进度无法保存。' },
    STORAGE_CORRUPT: { code, text: '存档内容已损坏，无法读取这一格。' },
    STORAGE_TOO_LARGE: { code, text: '存档体积超过宿主上限，未能写入。' },
    STORAGE_UNKNOWN: { code, text: `存档操作失败：${error && error.message ? error.message : '未知错误'}` },
  };
  return table[code] || table.STORAGE_UNKNOWN;
}

// 读取结果区分三种情况：ok 有值、missing 从未写入、error 读取失败。
export async function readJson(key) {
  const store = api();
  if (!store) return { status: 'error', error: describeError({ code: 'STORAGE_UNAVAILABLE' }) };
  try {
    const value = await store.get(key);
    if (value === undefined) return { status: 'missing', value: undefined };
    return { status: 'ok', value };
  } catch (error) {
    return { status: 'error', error: describeError(error) };
  }
}

export async function writeJson(key, value) {
  const store = api();
  if (!store) return { ok: false, error: describeError({ code: 'STORAGE_UNAVAILABLE' }) };
  const payload = JSON.stringify(value);
  if (new TextEncoder().encode(payload).length > MAX_VALUE_BYTES) {
    return { ok: false, error: describeError({ code: 'STORAGE_TOO_LARGE' }) };
  }
  try {
    await store.set(key, value);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

export async function removeKey(key) {
  const store = api();
  if (!store) return { ok: false, error: describeError({ code: 'STORAGE_UNAVAILABLE' }) };
  try {
    await store.delete(key);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

export async function clearAll() {
  const store = api();
  if (!store) return { ok: false, error: describeError({ code: 'STORAGE_UNAVAILABLE' }) };
  try {
    const keys = await store.keys();
    for (const key of keys) {
      if (key.startsWith(PREFIX)) await store.delete(key);
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}
