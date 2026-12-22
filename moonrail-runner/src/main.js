// 月轨跑酷 · 应用编排（宿主接入、主循环、输入、暂停、结算与存档）
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import { APP, DIFFICULTY, SKINS, difficultyOf, formatNumber, levelInfo } from './config.js';
import { SaveStore, applyRunToProfile, buyUpgrade, claimMission, createProfile, equipSkin, recoverPendingRun, unlockSkin } from './profile.js';
import { Sfx } from './audio.js';
import { Run } from './run.js';
import { Scene } from './scene.js';
import { Ui } from './ui.js';
import { Input } from './input.js';

const host = window.elyaPet;
const sfx = new Sfx();
const stage = document.getElementById('stage');
const scene = new Scene(stage);

let profile = null;
let store = null;
let run = null;
let mode = 'boot';
let resumeTo = 'playing';
let countdownRemaining = 0;
let countdownShown = '';
let lastFrame = performance.now();
let lastCheckpoint = 0;
let resultsShown = false;
let hostWired = false;
let initializing = false;
let disposed = false;
let lastShardSound = 0;
let settings = { sfx: true, difficulty: 'standard', reducedMotion: false };

const ui = new Ui({
  start: () => startRun(),
  pause: () => pause('manual'),
  resume: () => resume(),
  restart: () => startRun(),
  endRun: () => endRun(),
  toMenu: () => toMenu(),
  openSheet: (kind) => openSheet(kind),
  claimMission: (index) => claimMissionAt(index),
  buyUpgrade: (key) => purchaseUpgrade(key),
  skinAction: (id) => handleSkin(id),
  resetProgress: () => resetProgress(),
  retrySave: () => { void commit(true); },
  retryBoot: () => { void initialize(); },
  resetInput: () => input.reset(),
  surfaceChanged: () => syncSurface(),
});

const input = new Input(stage, {
  canPlay: () => !disposed && mode === 'playing' && !ui.sheetKind,
  action,
  unlock: () => sfx.unlock(),
});

// 画布完全不透明；从实际画布矩形中扣除标题拖动区，避免 interactive 覆盖 move。
// 编写：TRAE / GPT-6 / 模型 ID 无法确认
function syncSurface() {
  if (!host || disposed) return;
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (width <= 0 || height <= 0) return;
  const rect = stage.getBoundingClientRect();
  const left = Math.max(0, rect.left);
  const top = Math.max(0, rect.top);
  const right = Math.min(width, rect.right);
  const bottom = Math.min(height, rect.bottom);
  const regions = [];
  const add = (x, y, w, h, action = 'interactive', hostGestures = []) => {
    if (w > 0 && h > 0) regions.push({ shape: 'rect', x, y, width: w, height: h, action, hostGestures });
  };
  const dragbar = document.getElementById('dragbar');
  if (right > left && bottom > top && !ui.sheetKind && !dragbar.closest('[hidden], [inert]')) {
    const drag = dragbar.getBoundingClientRect();
    const x1 = Math.max(left, drag.left);
    const y1 = Math.max(top, drag.top);
    const x2 = Math.min(right, drag.right);
    const y2 = Math.min(bottom, drag.bottom);
    if (x2 > x1 && y2 > y1) {
      add(left, top, right - left, y1 - top);
      add(left, y2, right - left, bottom - y2);
      add(left, y1, x1 - left, y2 - y1);
      add(x2, y1, right - x2, y2 - y1);
      add(x1, y1, x2 - x1, y2 - y1, 'drag', ['move', 'scale-wheel']);
    } else {
      add(left, top, right - left, bottom - top);
    }
  } else {
    add(left, top, right - left, bottom - top);
  }
  host.setInteractionSurface({ width, height, regions });
}

function refreshLayout() {
  input.reset();
  scene.resize();
  syncSurface();
}

function hasApi(path) {
  return Array.isArray(host?.protocol?.api) && host.protocol.api.some((entry) => entry.path === path);
}

function codeOf(error, fallback = 'RUNTIME_ERROR') {
  return (error && (error.code || error.message)) || fallback;
}

function saveMessage(error) {
  const code = codeOf(error, 'WRITE_FAILED');
  const labels = {
    WEB_PET_STORAGE_LIMIT: '存档空间或写入频率受限',
    WEB_PET_STORAGE_TIMEOUT: '存档写入超时',
    WEB_PET_RUNTIME_ERROR: '宿主执行存档失败',
  };
  return `存档未写入：${labels[code] || '存储不可用'}（${code}）`;
}

function applySettings(next) {
  settings = {
    sfx: next?.sfx !== false,
    difficulty: DIFFICULTY[next?.difficulty] ? next.difficulty : 'standard',
    reducedMotion: Boolean(next?.reducedMotion),
  };
  sfx.setEnabled(settings.sfx);
  document.getElementById('app').dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
}

async function initialize() {
  if (initializing) return;
  initializing = true;
  ui.setMode('boot');
  ui.setBoot('正在接入月轨…');
  try {
    if (!host) throw Object.assign(new Error('HOST_MISSING'), { code: 'HOST_MISSING' });
    await host.whenReady();
    const version = host.protocolVersion ?? host.protocol?.version;
    if (version !== 2) throw Object.assign(new Error('PROTOCOL_UNSUPPORTED'), { code: 'PROTOCOL_UNSUPPORTED' });
    if (!host.storage || !hasApi('storage.get') || !hasApi('storage.set')) {
      throw Object.assign(new Error('PROTOCOL_UNSUPPORTED'), { code: 'PROTOCOL_UNSUPPORTED' });
    }
    if (typeof host.setHostPresentation === 'function') host.setHostPresentation({ bubble: false, voice: false });
    applySettings(host.settings);

    store = new SaveStore(host);
    const loaded = await store.read();
    profile = loaded.profile;
    const recovered = recoverPendingRun(profile);

    if (!hostWired) {
      hostWired = true;
      if (typeof host.onSettingsChange === 'function') host.onSettingsChange((next) => applySettings(next));
      host.onPresentationChange((state) => {
        input.reset();
        if (state.phase === 'committed') scene.resize();
        syncSurface();
      });
      host.onDragGesture((event) => {
        if (event.phase === 'start') pause('manual');
      });
      if (typeof host.onLifecycle === 'function') {
        host.onLifecycle((event) => {
          if (!event) return;
          if (event.type === 'hidden') pause('hidden');
          else if (event.type === 'paused') pause('system');
        });
      }
      if (typeof host.onDispose === 'function') {
        host.onDispose(() => {
          disposed = true;
          input.destroy();
          layoutObserver.disconnect();
          ui.destroy();
          if (profile && store) store.flush(profile).catch((error) => console.warn('[moonrail] 退出前存档失败', error));
        });
      }
    }

    ui.hideBoot();
    mode = 'menu';
    ui.setMode('menu');
    ui.renderMenu(profile);
    ui.setSaveError(null);
    if (recovered) {
      ui.toast(`上次奔跑中断，已补记 ${formatNumber(recovered.shards)} 枚碎片与 ${formatNumber(recovered.distance)} 米里程`, { duration: 3600, force: true });
      void commit(true);
    }
    if (loaded.warnings.length > 0) ui.toast('存档部分字段已校正，进度仍可继续', { warn: true, duration: 3000, force: true });
    if (loaded.status === 'restored') void commit(false);
  } catch (error) {
    const code = codeOf(error);
    let text;
    if (code === 'HOST_MISSING') text = '未检测到 Elya 运行时。请从 Elya 的 Mini APP 中打开「月轨跑酷」。';
    else if (code === 'PROTOCOL_UNSUPPORTED') text = '当前 Elya 版本缺少所需的 Mini APP 存储协议，无法安全保存进度。';
    else if (code === 'SAVE_VERSION' || code === 'SAVE_INVALID') text = `存档无法读取（${code}）。为避免覆盖已有进度，游戏没有自动重置；可重试，或先在 Elya 中删除本 Mini APP 的存储数据。`;
    else text = `读取存档失败（${code}）。为避免覆盖进度，游戏没有开始。请重试。`;
    ui.setBootError(text);
  } finally {
    initializing = false;
  }
}

function startRun() {
  if (!profile || disposed || ui.sheetKind || !['menu', 'paused', 'results'].includes(mode)) return;
  sfx.unlock();
  ui.closeSheet();
  run = new Run({ difficulty: difficultyOf(settings.difficulty), upgrades: profile.upgrades, skinId: profile.skin });
  lastCheckpoint = 0;
  resultsShown = false;
  countdownRemaining = 3.35;
  countdownShown = '';
  mode = 'countdown';
  resumeTo = 'playing';
  ui.setMode('countdown');
  ui.countdownLabel('3', false);
  countdownShown = '3';
  sfx.countdown(false);
}

function beginPlaying() {
  if (!run) return;
  mode = 'playing';
  resumeTo = 'playing';
  ui.hideCountdown();
  ui.setMode('playing');
  run.start();
  lastFrame = performance.now();
}

function pause(reason = 'manual') {
  input.reset();
  if (mode !== 'playing' && mode !== 'countdown' && mode !== 'crashing') return;
  if (!run) return;
  if (mode === 'crashing') return;
  resumeTo = mode;
  mode = 'paused';
  ui.closeSheet();
  ui.hideCountdown();
  ui.setMode('paused');
  ui.showPause(reason, run);
}

function resume() {
  if (mode !== 'paused' || !run) return;
  if (resumeTo === 'countdown') {
    mode = 'countdown';
    ui.setMode('countdown');
    ui.countdownLabel(countdownShown === 'GO' ? 'GO' : countdownShown || '3', countdownShown === 'GO');
    lastFrame = performance.now();
  } else {
    mode = 'playing';
    ui.setMode('playing');
    lastFrame = performance.now();
  }
}

function endRun() {
  if (!run || !profile) {
    toMenu();
    return;
  }
  if (run.state === 'run' || run.state === 'crash') {
    run.state = 'done';
    void finishRun(true);
  } else {
    toMenu();
  }
}

function toMenu() {
  mode = 'menu';
  run = null;
  ui.hideCountdown();
  ui.setMode('menu');
  ui.renderMenu(profile);
  scene.render(null, 'menu', 0, { reducedMotion: settings.reducedMotion, skinId: profile?.skin });
}

function refreshSkins() {
  const info = levelInfo(profile.xp);
  const unlocked = [];
  for (const skin of SKINS) {
    if (info.level >= skin.level && !profile.skins.includes(skin.id)) {
      profile.skins.push(skin.id);
      unlocked.push(skin.name);
    }
  }
  return unlocked;
}

async function finishRun(aborted = false) {
  if (resultsShown || !profile || !run) return;
  resultsShown = true;
  const delta = applyRunToProfile(profile, run);
  const unlocks = refreshSkins(profile);
  const info = levelInfo(profile.xp);
  const record = delta.records.length > 0;

  const badges = [];
  for (const name of delta.records) badges.push({ text: `${name}刷新` });
  if (info.level > delta.levelBefore) badges.push({ text: `升级 Lv ${info.level}`, tone: 'cyan' });
  if (unlocks.length > 0) badges.push({ text: `解锁 ${unlocks.join('、')}`, tone: 'violet' });
  if (run.shieldT > 0) badges.push({ text: '护盾未消耗', tone: 'cyan' });

  const lines = [];
  for (const change of delta.missions) {
    lines.push({
      text: `委托 · ${change.title}${change.completed ? ' 已完成' : ''}`,
      value: `${formatNumber(change.progress)}/${formatNumber(change.goal)}`,
      gold: change.completed,
    });
  }
  lines.push({
    text: `轨道等级 Lv ${info.level} · ${aborted ? '主动结束' : '本局经验'}`,
    value: `+${formatNumber(delta.xp)} XP`,
  });
  if (delta.coins > 0) lines.push({ text: '本局获得碎片价值', value: `${formatNumber(delta.coins)} ◇` });
  if (unlocks.length > 0) lines.push({ text: '新增装扮', value: unlocks.join('、'), gold: true });

  mode = 'results';
  ui.setMode('results');
  ui.showResults({
    distance: run.distance,
    score: run.score,
    shards: run.shards * run.shardValue,
    bestCombo: run.bestCombo,
    bestNoHit: run.bestNoHit,
    record,
    badges,
    lines,
  });
  ui.renderMenu(profile);
  const saved = await commit(true);
  if (!saved) ui.toast('本次结算未能写入存档，请检查存储权限后重试', { warn: true, force: true, duration: 3600 });
  sfx.gameOver();
  if (info.level > delta.levelBefore) setTimeout(() => sfx.levelUp(), 420);
  void aborted;
}

function openSheet(kind) {
  if (!profile) return;
  ui.openSheet(kind, profile);
}

function claimMissionAt(index) {
  if (!profile) return;
  const reward = claimMission(profile, index);
  if (!reward) {
    ui.toast('该委托尚未完成', { warn: true });
    return;
  }
  const unlocks = refreshSkins(profile);
  sfx.missionDone();
  ui.toast(`委托完成 · +${formatNumber(reward.coins)} 碎片 · +${formatNumber(reward.xp)} XP`, { force: true });
  if (unlocks.length > 0) ui.toast(`解锁装扮：${unlocks.join('、')}`, { duration: 2400 });
  ui.renderMenu(profile);
  ui.renderSheet(profile);
  void commit(true);
}

function purchaseUpgrade(key) {
  if (!profile) return;
  const result = buyUpgrade(profile, key);
  if (!result.ok) {
    if (result.reason === 'COINS') ui.toast(`碎片不足，还需要 ${formatNumber(result.cost - profile.coins)} ◇`, { warn: true });
    else if (result.reason === 'MAX') ui.toast('该强化已满级');
    return;
  }
  sfx.power();
  ui.toast('强化完成', { force: true });
  ui.renderMenu(profile);
  ui.renderSheet(profile);
  void commit(true);
}

function handleSkin(id) {
  if (!profile) return;
  if (profile.skin === id) {
    ui.toast('正在使用这套装扮');
    return;
  }
  if (!profile.skins.includes(id)) {
    const unlock = unlockSkin(profile, id);
    if (!unlock.ok) {
      const skin = SKINS.find((entry) => entry.id === id);
      ui.toast(`需要 Lv ${skin.level} 或 ${formatNumber(skin.price)} ◇ 才能解锁`, { warn: true });
      return;
    }
    ui.toast(`已解锁 ${SKINS.find((entry) => entry.id === id).name}`, { force: true });
    sfx.missionDone();
    if (!equipSkin(profile, id)) return;
    ui.renderSheet(profile);
    ui.renderMenu(profile);
    void commit(true);
    return;
  }
  if (!equipSkin(profile, id)) return;
  sfx.ui();
  ui.renderSheet(profile);
  ui.renderMenu(profile);
  void commit(true);
}

function resetProgress() {
  if (!host || !host.storage || !store) return;
  profile = createProfile(Date.now());
  ui.closeSheet();
  ui.renderMenu(profile);
  ui.toast('进度已清空，重新从初入轨道开始', { force: true });
  void commit(true);
}

async function commit(immediate) {
  if (!store || !profile) return false;
  try {
    if (immediate) await store.flush(profile);
    else store.schedule(profile, 450);
    ui.setSaveError(null);
    return true;
  } catch (error) {
    const message = saveMessage(error);
    ui.setSaveError(message);
    ui.toast(message, { warn: true, force: true, duration: 3200 });
    return false;
  }
}

function handleRunEvents() {
  if (!run) return;
  for (const event of run.drainEvents()) {
    switch (event.type) {
      case 'jump':
        sfx.jump();
        break;
      case 'slide':
        sfx.slide();
        break;
      case 'lane':
        sfx.lane();
        break;
      case 'shard': {
        const now = performance.now();
        if (now - lastShardSound > 55) {
          lastShardSound = now;
          sfx.shard();
        }
        break;
      }
      case 'power':
        sfx.power();
        ui.toast(event.kind === 'shield' ? '护盾展开 · 可抵挡一次撞击' : '磁铁启动 · 自动吸取附近碎片', { force: true });
        break;
      case 'shield-break':
        sfx.shieldBreak();
        ui.toast('护盾抵挡了一次撞击', { warn: true, force: true });
        break;
      case 'crash':
        sfx.hit();
        mode = 'crashing';
        ui.setMode('crashing');
        break;
      case 'done':
        void finishRun(false);
        break;
      default:
        break;
    }
  }
}

function tickCheckpoint() {
  if (!run || !profile || run.elapsed - lastCheckpoint < APP.checkpointSeconds) return;
  lastCheckpoint = run.elapsed;
  profile.pendingRun = {
    shards: run.shards,
    value: run.shards * run.shardValue,
    distance: Math.floor(run.distance),
    elapsed: run.elapsed,
    at: Date.now(),
  };
  store.schedule(profile, 900);
}

function frame(now) {
  if (disposed) return;
  const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;

  if (mode === 'playing' || mode === 'crashing') {
    if (run) {
      run.step(dt);
      handleRunEvents();
      ui.updateHud(run, now);
      if (mode === 'playing') tickCheckpoint();
      else if (run.state === 'done' && !resultsShown) void finishRun(false);
    }
  } else if (mode === 'countdown' && run) {
    countdownRemaining -= dt;
    run.player.phase += dt * 7;
    const n = Math.ceil(countdownRemaining - 0.35);
    const label = n >= 1 ? String(Math.min(3, n)) : 'GO';
    if (label !== countdownShown) {
      countdownShown = label;
      ui.countdownLabel(label, label === 'GO');
      sfx.countdown(label === 'GO');
    }
    if (countdownRemaining <= -0.28) beginPlaying();
  }

  scene.render(mode === 'menu' || mode === 'boot' ? null : run, mode, dt, {
    reducedMotion: settings.reducedMotion,
    skinId: profile?.skin || 'courier',
  });
  requestAnimationFrame(frame);
}

function action(name) {
  if (disposed || mode !== 'playing' || !run || ui.sheetKind) return;
  sfx.unlock();
  if (name === 'left') run.moveLane(-1);
  else if (name === 'right') run.moveLane(1);
  else if (name === 'jump') run.jump();
  else if (name === 'slide') run.slide();
}

const keyMap = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump',
  ArrowDown: 'slide', s: 'slide', S: 'slide',
};

document.addEventListener('keydown', (event) => {
  if (disposed || event.defaultPrevented || ui.sheetKind || event.repeat) return;
  const onButton = Boolean(event.target?.closest?.('button'));
  const key = event.key;
  if (onButton && (key === ' ' || key === 'Enter')) return;

  if (mode === 'menu') {
    if ((key === ' ' || key === 'Enter') && !onButton) {
      event.preventDefault();
      startRun();
    }
    return;
  }
  if (mode === 'countdown') {
    if (key === 'Escape' || key === 'p' || key === 'P') {
      event.preventDefault();
      pause('manual');
    }
    return;
  }
  if (mode === 'playing') {
    if (key === 'Escape' || key === 'p' || key === 'P') {
      event.preventDefault();
      pause('manual');
      return;
    }
    const mapped = keyMap[key];
    if (mapped) {
      event.preventDefault();
      if (!(onButton && (key === ' ' || key === 'Enter'))) action(mapped);
    }
    return;
  }
  if (mode === 'paused') {
    if (key === 'Escape' || key === 'p' || key === 'P' || key === 'Enter') {
      event.preventDefault();
      resume();
    } else if (key === 'r' || key === 'R') {
      event.preventDefault();
      startRun();
    }
    return;
  }
  if (mode === 'results') {
    if (key === 'Enter' || key === 'r' || key === 'R' || key === ' ') {
      if (onButton) return;
      event.preventDefault();
      startRun();
    } else if (key === 'Escape') {
      event.preventDefault();
      toMenu();
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause('hidden');
});
window.addEventListener('blur', () => pause('blur'));

const layoutObserver = new ResizeObserver(refreshLayout);
layoutObserver.observe(stage);
layoutObserver.observe(document.getElementById('dragbar'));

requestAnimationFrame(frame);
void initialize();

window.addEventListener('resize', refreshLayout);
window.addEventListener('beforeunload', () => {
  input.destroy();
  layoutObserver.disconnect();
  if (profile && store && !disposed) {
    store.flush(profile).catch((error) => console.warn('[moonrail] 关闭前存档失败', error));
  }
});
