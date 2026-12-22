// 月轨跑酷 · 存档模型与 window.elyaPet.storage 持久化
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import { APP, MISSION_TYPES, SKINS, STARTER_MISSIONS, makeMission, levelInfo } from './config.js';

function int(value, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const number = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function num(value, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const number = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function text(value, fallback, max = 120) {
  return typeof value === 'string' && value.length > 0 ? value.slice(0, max) : fallback;
}

export function emptyRecords() {
  return {
    bestDistance: 0,
    bestScore: 0,
    bestCoins: 0,
    bestCombo: 0,
    bestNoHit: 0,
    totalDistance: 0,
    totalRuns: 0,
    totalShards: 0,
    totalPlaySeconds: 0,
  };
}

export function createProfile(now = Date.now()) {
  const missions = STARTER_MISSIONS.map((type) => makeMission(type, 1));
  return {
    v: APP.saveVersion,
    coins: 0,
    xp: 0,
    upgrades: { shield: 0, magnet: 0, shard: 0 },
    skins: ['courier'],
    skin: 'courier',
    missions,
    records: emptyRecords(),
    pendingRun: null,
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeMission(raw, level, index) {
  const type = raw && typeof raw === 'object' && MISSION_TYPES[raw.type] ? MISSION_TYPES[raw.type] : null;
  if (!type) return makeMission(STARTER_MISSIONS[index % STARTER_MISSIONS.length], level);
  const goal = int(raw.goal, type.goal(level), 1, 1000000);
  return {
    type: type.id,
    goal,
    progress: int(raw.progress, 0, 0, goal),
    reward: int(raw.reward, type.reward(level), 1, 100000),
    xp: int(raw.xp, type.xp(level), 1, 100000),
    seed: int(raw.seed, 0, 0, 999999),
  };
}

export function normalizeProfile(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    const error = new Error('保存数据不是有效对象。');
    error.code = 'SAVE_INVALID';
    throw error;
  }
  if (raw.v !== APP.saveVersion) {
    const error = new Error(`保存数据版本 ${String(raw.v)} 与当前 ${APP.saveVersion} 不一致。`);
    error.code = 'SAVE_VERSION';
    throw error;
  }

  const warnings = [];
  const xp = int(raw.xp, 0, 0, 100000000);
  const level = levelInfo(xp).level;

  const upgrades = { shield: 0, magnet: 0, shard: 0 };
  if (raw.upgrades && typeof raw.upgrades === 'object') {
    for (const key of Object.keys(upgrades)) upgrades[key] = int(raw.upgrades[key], 0, 0, 5);
  } else {
    warnings.push('升级数据缺失');
  }

  const missions = [];
  const source = Array.isArray(raw.missions) ? raw.missions : [];
  for (let index = 0; index < 3; index += 1) missions.push(normalizeMission(source[index], level, index));
  if (source.length !== 3) warnings.push('委托数量已校正');

  const validSkins = new Set(SKINS.map((skin) => skin.id));
  const unlocked = new Set(['courier']);
  if (Array.isArray(raw.skins)) for (const id of raw.skins) if (validSkins.has(id)) unlocked.add(id);
  const equipped = validSkins.has(raw.skin) && unlocked.has(raw.skin) ? raw.skin : 'courier';

  const records = emptyRecords();
  if (raw.records && typeof raw.records === 'object') {
    records.bestDistance = int(raw.records.bestDistance, 0, 0, 100000000);
    records.bestScore = int(raw.records.bestScore, 0, 0, 1000000000);
    records.bestCoins = int(raw.records.bestCoins, 0, 0, 1000000);
    records.bestCombo = int(raw.records.bestCombo, 0, 0, 100000);
    records.bestNoHit = num(raw.records.bestNoHit, 0, 0, 100000);
    records.totalDistance = int(raw.records.totalDistance, 0, 0, 1000000000);
    records.totalRuns = int(raw.records.totalRuns, 0, 0, 1000000);
    records.totalShards = int(raw.records.totalShards, 0, 0, 100000000);
    records.totalPlaySeconds = num(raw.records.totalPlaySeconds, 0, 0, 100000000);
  } else {
    warnings.push('记录数据缺失');
  }

  let pendingRun = null;
  if (raw.pendingRun && typeof raw.pendingRun === 'object') {
    const shards = int(raw.pendingRun.shards, 0, 0, 100000);
    const value = int(raw.pendingRun.value, shards, 0, 1000000);
    const distance = int(raw.pendingRun.distance, 0, 0, 1000000);
    if (shards > 0 || value > 0 || distance > 0) pendingRun = { shards, value, distance, elapsed: num(raw.pendingRun.elapsed, 0, 0, 100000), at: int(raw.pendingRun.at, now) };
  }

  return {
    profile: {
      v: APP.saveVersion,
      coins: int(raw.coins, 0, 0, 1000000000),
      xp,
      upgrades,
      skins: [...unlocked],
      skin: equipped,
      missions,
      records,
      pendingRun,
      createdAt: int(raw.createdAt, now),
      updatedAt: int(raw.updatedAt, now),
    },
    warnings,
  };
}

export class SaveStore {
  constructor(host) {
    this.host = host;
    this.key = APP.saveKey;
    this.timer = 0;
    this.next = null;
    this.chain = Promise.resolve();
    this.lastError = null;
  }

  async read() {
    const value = await this.host.storage.get(this.key);
    if (value === undefined) return { profile: createProfile(), status: 'new', warnings: [] };
    const { profile, warnings } = normalizeProfile(value);
    return { profile, status: 'restored', warnings };
  }

  schedule(profile, delays = 500) {
    this.next = profile;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = 0;
      void this.flush();
    }, delays);
  }

  /** 立即写入当前快照；返回的 Promise 会在此次写入成功或失败后结束。 */
  flush(profile = null) {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = 0;
    }
    const target = profile || this.next;
    this.next = null;
    if (!target) return this.chain;
    const snapshot = JSON.parse(JSON.stringify({ ...target, updatedAt: Date.now() }));
    this.chain = this.chain.catch(() => undefined).then(async () => {
      try {
        await this.host.storage.set(this.key, snapshot);
        this.lastError = null;
      } catch (error) {
        this.lastError = error;
        throw error;
      }
    });
    return this.chain;
  }
}

export function applyRunToProfile(profile, run) {
  const delta = {
    coins: 0,
    xp: 0,
    levelBefore: levelInfo(profile.xp).level,
    levelAfter: 0,
    missions: [],
    records: [],
  };
  const records = profile.records;
  const value = run.shards * run.shardValue;

  profile.coins += value + Math.floor(run.distance / 30);
  delta.coins = value + Math.floor(run.distance / 30);

  const xpGain = Math.floor(run.distance / 12) + run.shards * 2 + run.bestCombo * 3;
  profile.xp += xpGain;
  delta.xp = xpGain;

  if (run.distance > records.bestDistance) {
    records.bestDistance = Math.round(run.distance);
    delta.records.push('最远里程');
  }
  if (run.score > records.bestScore) {
    records.bestScore = Math.round(run.score);
    delta.records.push('最高得分');
  }
  if (value + Math.floor(run.distance / 30) > records.bestCoins) {
    records.bestCoins = value + Math.floor(run.distance / 30);
    delta.records.push('单局碎片');
  }
  if (run.bestCombo > records.bestCombo) {
    records.bestCombo = run.bestCombo;
    delta.records.push('最高连击');
  }
  if (run.bestNoHit > records.bestNoHit) {
    records.bestNoHit = Math.round(run.bestNoHit);
    delta.records.push('最长无伤');
  }
  records.totalDistance += Math.round(run.distance);
  records.totalRuns += 1;
  records.totalShards += run.shards;
  records.totalPlaySeconds += run.elapsed;

  const level = levelInfo(profile.xp).level;
  profile.missions.forEach((mission, index) => {
    const type = MISSION_TYPES[mission.type];
    if (!type) return;
    const raw = type.mode === 'sum' ? 1 : run.metric(type.id);
    const before = mission.progress;
    const next = type.mode === 'sum' ? Math.min(mission.goal, mission.progress + raw) : Math.min(mission.goal, Math.max(mission.progress, raw));
    mission.progress = next;
    if (next > before) {
      delta.missions.push({ index, title: type.title, progress: next, goal: mission.goal, completed: next >= mission.goal });
    }
  });
  profile.pendingRun = null;
  profile.updatedAt = Date.now();
  delta.levelAfter = level;
  return delta;
}

export function claimMission(profile, index) {
  const mission = profile.missions[index];
  if (!mission) return null;
  const type = MISSION_TYPES[mission.type];
  if (!type || mission.progress < mission.goal) return null;
  profile.coins += mission.reward;
  profile.xp += mission.xp;
  const reward = { coins: mission.reward, xp: mission.xp, title: type.title };
  profile.missions[index] = makeMission(rollDifferent(profile, index), levelInfo(profile.xp).level);
  profile.updatedAt = Date.now();
  return reward;
}

function rollDifferent(profile, index) {
  const used = new Set(profile.missions.map((mission, i) => (i === index ? null : mission.type)));
  const pool = Object.keys(MISSION_TYPES).filter((id) => !used.has(id));
  const source = pool.length > 0 ? pool : Object.keys(MISSION_TYPES);
  return source[Math.floor(Math.random() * source.length)];
}

export function recoverPendingRun(profile) {
  const pending = profile.pendingRun;
  if (!pending) return null;
  const value = Number.isFinite(pending.value) ? pending.value : pending.shards;
  profile.coins += value;
  profile.xp += Math.floor(pending.distance / 24);
  profile.records.totalShards += pending.shards;
  profile.records.totalDistance += pending.distance;
  profile.pendingRun = null;
  profile.updatedAt = Date.now();
  return { shards: pending.shards, value, distance: pending.distance, xp: Math.floor(pending.distance / 24) };
}

export function buyUpgrade(profile, key) {
  const upgrade = profile.upgrades[key];
  if (!['shield', 'magnet', 'shard'].includes(key)) return { ok: false, reason: 'UNKNOWN' };
  const level = Math.max(0, Math.min(5, Math.round(upgrade || 0)));
  if (level >= 5) return { ok: false, reason: 'MAX' };
  const cost = key === 'shield' ? 140 + level * 110 : key === 'magnet' ? 160 + level * 120 : 130 + level * 100;
  if (profile.coins < cost) return { ok: false, reason: 'COINS', cost };
  profile.coins -= cost;
  profile.upgrades[key] = level + 1;
  profile.updatedAt = Date.now();
  return { ok: true, level: level + 1, cost };
}

export function unlockSkin(profile, id) {
  const skin = SKINS.find((entry) => entry.id === id);
  if (!skin) return { ok: false, reason: 'UNKNOWN' };
  const level = levelInfo(profile.xp).level;
  if (profile.skins.includes(id)) return { ok: true, already: true };
  if (level >= skin.level) {
    profile.skins.push(id);
    profile.updatedAt = Date.now();
    return { ok: true, free: true };
  }
  if (profile.coins < skin.price) return { ok: false, reason: 'COINS', price: skin.price };
  profile.coins -= skin.price;
  profile.skins.push(id);
  profile.updatedAt = Date.now();
  return { ok: true, price: skin.price };
}

export function equipSkin(profile, id) {
  if (!profile.skins.includes(id)) return false;
  profile.skin = id;
  profile.updatedAt = Date.now();
  return true;
}
