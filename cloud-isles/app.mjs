// 云岛跃迁 · 应用层：流程、输入、宿主存档、界面与音效
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { LEVELS, LEVEL_COUNT } from './levels.mjs';
import { PHYS, VIEW, createWorld, createRun, step, queueJump, retryFromCheckpoint } from './engine.mjs';
import { createRenderer } from './render.mjs';
import {
  SAVE_KEY,
  emptySave,
  normalizeSave,
  completeLevel,
  recordOf,
  unlockedCount,
  isUnlocked,
  totalStars,
  completedCount,
  levelById,
  nextLevelId,
  starsFor,
  formatClock,
  formatTime,
} from './state.mjs';
import { encodeSnapshot, decodeSnapshot } from './storage.mjs';
import { t, setLocale, isChinese, currentLocale } from './i18n.mjs';

const $ = id => document.getElementById(id);
const host = window.elyaPet;
const app = $('app');

const icons = {
  restart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.6 5.9"/><path d="M20 5v6h-6"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5 8 12l7 7"/></svg>',
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5 7 12l7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m10 5 7 7-7 7"/></svg>',
};

const screens = {
  title: $('screen-title'),
  levels: $('screen-levels'),
  pause: $('screen-pause'),
  result: $('screen-result'),
  help: $('screen-help'),
  error: $('screen-error'),
};

const renderer = createRenderer($('game'));
let save = emptySave();
let ready = false;
let storageOk = false;
let mode = 'boot';
let level = LEVELS[0];
let world = createWorld(level);
let run = createRun(world);
let accum = 0;
let lastFrame = performance.now();
let hudClock = 0;
let hostVisible = true;
let systemAwake = true;
let bound = false;
let helpReturn = 'title';
let lastResult = null;
let dirty = false;
let saveBlocked = false;
let saveState = 'idle';
let saveQueue = Promise.resolve();
let toastTimer = 0;
let bannerTimer = 0;
let resultTimer = 0;
let checkpointTimer = 0;
let saveFadeTimer = 0;
const camera = { x: 0, y: 0 };
const keys = { left: false, right: false, jump: false };
const pads = { left: false, right: false, jump: false };
const holds = new Map();
const input = { left: false, right: false, jump: false };
const settings = { sound: true, reducedMotion: false, screenButtons: true };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// 轻量合成音效：只用 WebAudio 短音，不加载外部资源，失败时明确降级并提示。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
const audio = {
  ctx: null,
  failed: false,
  fail() {
    if (this.failed) return;
    this.failed = true;
    toast(t('audioError'));
  },
  ensure() {
    if (!settings.sound || this.failed) return null;
    try {
      if (!this.ctx) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) throw new Error('AUDIO_UNSUPPORTED');
        this.ctx = new Context();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => this.fail());
      return this.ctx;
    } catch (error) {
      this.fail();
      return null;
    }
  },
  note(freq, duration, options = {}) {
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + (options.delay ?? 0);
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = options.type ?? 'sine';
      oscillator.frequency.setValueAtTime(freq, start);
      if (options.slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, freq + options.slide), start + duration);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(options.gain ?? 0.05, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch (error) {
      this.fail();
    }
  },
  play(kind) {
    if (!settings.sound || this.failed) return;
    switch (kind) {
      case 'jump': this.note(520, 0.15, { type: 'triangle', slide: 180, gain: 0.035 }); break;
      case 'land': this.note(190, 0.08, { gain: 0.025 }); break;
      case 'spring': this.note(330, 0.3, { type: 'triangle', slide: 420, gain: 0.045 }); break;
      case 'wisp': this.note(880, 0.22, { gain: 0.035 }); this.note(1320, 0.24, { gain: 0.02, delay: 0.06 }); break;
      case 'checkpoint': this.note(660, 0.3, { gain: 0.03 }); this.note(880, 0.32, { gain: 0.025, delay: 0.06 }); this.note(1100, 0.34, { gain: 0.02, delay: 0.12 }); break;
      case 'death': this.note(220, 0.32, { type: 'sawtooth', slide: -150, gain: 0.03 }); break;
      case 'respawn': this.note(440, 0.2, { type: 'triangle', slide: 160, gain: 0.03 }); break;
      case 'goal': [523, 659, 784, 1046].forEach((freq, index) => this.note(freq, 0.4, { gain: 0.03, delay: index * 0.1 })); break;
      case 'crumble': this.note(150, 0.14, { type: 'square', gain: 0.02 }); break;
      default: break;
    }
  },
};

function surface() {
  host?.invalidateInteractionSurface?.();
}

function localizedName(item) {
  return isChinese() ? item.name.zh : item.name.en;
}

function toast(message) {
  clearTimeout(toastTimer);
  const element = $('toast');
  element.textContent = message;
  element.hidden = false;
  toastTimer = setTimeout(() => { element.hidden = true; }, 3200);
}

function clampCamera() {
  camera.x = clamp(camera.x, 0, Math.max(0, world.widthPx - VIEW.width));
  camera.y = clamp(camera.y, 0, Math.max(0, world.heightPx - VIEW.height));
}

function snapCamera() {
  const player = run.player;
  camera.x = player.x + player.w / 2 - VIEW.width / 2 + player.vx * 0.12;
  camera.y = player.y + player.h / 2 - VIEW.height * 0.56;
  clampCamera();
}

function updateCamera(dt) {
  const player = run.player;
  const targetX = player.x + player.w / 2 + player.vx * 0.14 - VIEW.width / 2;
  const targetY = player.y + player.h / 2 - VIEW.height * 0.56;
  camera.x += (targetX - camera.x) * Math.min(1, dt * 7);
  camera.y += (targetY - camera.y) * Math.min(1, dt * 5.5);
  clampCamera();
}

function setControlDisabled(disabled) {
  for (const id of ['left-button', 'right-button', 'jump-button']) $(id).disabled = disabled;
}

function applyMode(next) {
  mode = next;
  app.dataset.mode = next;
  for (const [key, element] of Object.entries(screens)) element.hidden = key !== next;
  $('screen-loading').hidden = next !== 'boot';
  $('game').style.pointerEvents = next === 'playing' ? 'auto' : 'none';
  const inRun = next === 'playing' || next === 'paused' || next === 'result';
  $('restart-run').disabled = !inRun;
  $('pause-run').disabled = next !== 'playing';
  setControlDisabled(next !== 'playing');
  app.dataset.controls = next === 'playing' ? 'on' : 'off';
  if (next !== 'playing') {
    clearInput();
    if (run) run.player.buffer = 0;
  }
  surface();
}

// 合并键盘与屏幕按钮的按住状态，任一来源松开都不会误判为持续输入。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
function syncInput() {
  input.left = keys.left || pads.left;
  input.right = keys.right || pads.right;
  input.jump = keys.jump || pads.jump;
}

function clearInput() {
  keys.left = false;
  keys.right = false;
  keys.jump = false;
  pads.left = false;
  pads.right = false;
  pads.jump = false;
  for (const state of holds.values()) {
    state.pointers.clear();
    state.element.dataset.active = 'false';
  }
  syncInput();
}

function paintHud() {
  $('hud-level').textContent = `${t('levelLabel', { n: level.id })} · ${localizedName(level)}`;
  $('hud-wisp-count').textContent = `${run.wisps.size}/${level.wisps.length}`;
  $('hud-time').textContent = formatClock(run.elapsed);
}

function paintTitle() {
  $('title-stars').textContent = t('bestSummary', { stars: totalStars(save), max: LEVEL_COUNT * 3 });
  $('title-cleared').textContent = t('clearedCount', { done: completedCount(save), total: LEVEL_COUNT });
  const target = Math.min(LEVEL_COUNT, unlockedCount(save));
  $('play-button').textContent = completedCount(save) > 0 ? t('continueJourney', { n: target }) : t('start');
}

function starMarkup(count) {
  let markup = '';
  for (let index = 0; index < 3; index++) {
    markup += `<span class="${index < count ? 'on' : 'off'}">★</span>`;
  }
  return markup;
}

// 选关卡片：星级、最佳时间与解锁状态都来自真实存档。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
function paintLevels() {
  const grid = $('level-grid');
  const target = Math.min(LEVEL_COUNT, unlockedCount(save));
  grid.replaceChildren(...LEVELS.map(item => {
    const record = recordOf(save, item.id);
    const locked = !isUnlocked(save, item.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'level-card';
    card.dataset.level = String(item.id);
    card.dataset.current = String(item.id === target);
    card.disabled = locked;
    card.setAttribute('aria-label', `${t('levelLabel', { n: item.id })} ${localizedName(item)}`);
    const meta = locked
      ? t('unlockHint')
      : record
        ? `${t('starsLabel', { n: record.stars })} · ${t('bestLabel', { time: formatTime(record.bestMs) })}`
        : t('noRecord');
    card.innerHTML = `<span class="level-number">${String(item.id).padStart(2, '0')}</span>` +
      `<span class="level-name">${localizedName(item)}</span>` +
      `<span class="level-stars">${locked ? '···' : starMarkup(record?.stars ?? 0)}</span>` +
      `<span class="level-meta">${meta}</span>`;
    return card;
  }));
}

function paintBanner() {
  $('banner-title').textContent = `${t('levelLabel', { n: level.id })} · ${localizedName(level)}`;
  $('banner-text').textContent = isChinese() ? level.hint.zh : level.hint.en;
}

function showBanner() {
  paintBanner();
  $('banner').hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { $('banner').hidden = true; }, 4600);
}

function showCheckpointChip() {
  $('checkpoint-chip').hidden = false;
  clearTimeout(checkpointTimer);
  checkpointTimer = setTimeout(() => { $('checkpoint-chip').hidden = true; }, 3200);
}

function paintSaveState() {
  const element = $('save-state');
  if (saveState === 'failed') {
    element.hidden = false;
    element.dataset.state = 'failed';
    element.textContent = t('saveFailed');
  } else if (saveState === 'saving') {
    element.hidden = false;
    element.dataset.state = 'saving';
    element.textContent = t('saving');
  } else if (saveState === 'saved') {
    element.hidden = false;
    element.dataset.state = 'saved';
    element.textContent = t('saved');
    clearTimeout(saveFadeTimer);
    saveFadeTimer = setTimeout(() => { if (saveState === 'saved') element.hidden = true; }, 2400);
  } else {
    element.hidden = true;
  }
}

function paintResultSave() {
  const line = $('result-save');
  if (saveBlocked) {
    line.dataset.state = 'failed';
    line.textContent = t('resultSaveFailed');
  } else if (saveState === 'saving') {
    line.dataset.state = 'saving';
    line.textContent = t('resultSaving');
  } else {
    line.dataset.state = 'saved';
    line.textContent = t('resultSaved');
  }
}

function paintResult() {
  if (!lastResult) return;
  const result = lastResult;
  $('result-kicker').textContent = `${t('levelLabel', { n: level.id })} · ${localizedName(level)}${result.newBest ? ` · ${t('newBest')}` : ''}`;
  $('result-title').textContent = result.allComplete ? t('allComplete') : t('completeTitle');
  $('result-text').textContent = result.allComplete ? t('allCompleteText') : t('completeText');
  $('result-stars').innerHTML = starMarkup(result.stars);
  $('result-time').textContent = formatTime(result.ms);
  $('result-best').textContent = formatTime(result.bestMs);
  $('result-wisps').textContent = `${result.wisps}/${result.totalWisps}`;
  $('result-deaths').textContent = String(result.deaths);
  $('result-par').textContent = t('resultPar', { time: formatClock(level.par) });
  $('result-next').hidden = result.nextId === null;
  paintResultSave();
}

function localizeAll() {
  document.querySelectorAll('[data-text]').forEach(element => {
    element.textContent = t(element.dataset.text);
  });
  document.querySelectorAll('[data-label]').forEach(element => {
    const label = t(element.dataset.label);
    element.setAttribute('aria-label', label);
    element.title = label;
  });
  document.querySelectorAll('[data-icon]').forEach(element => {
    element.innerHTML = icons[element.dataset.icon] ?? '';
  });
  $('game').setAttribute('aria-label', t('boardLabel'));
  document.documentElement.lang = currentLocale.startsWith('zh') ? currentLocale : 'en';
  paintTitle();
  paintLevels();
  paintHud();
  paintBanner();
  paintSaveState();
  if (mode === 'result') paintResult();
  if (mode === 'error' && lastError) showErrorText(lastError);
  surface();
}

function applySettings(next) {
  settings.sound = next?.sound !== false;
  settings.reducedMotion = next?.reducedMotion === true;
  settings.screenButtons = next?.screenButtons !== false;
  document.body.dataset.motion = settings.reducedMotion ? 'reduced' : 'full';
  document.body.dataset.buttons = settings.screenButtons ? 'on' : 'off';
  renderer.resize();
  surface();
}

function startLevel(id) {
  level = levelById(id);
  world = createWorld(level);
  run = createRun(world);
  clearTimeout(resultTimer);
  lastResult = null;
  clearInput();
  accum = 0;
  lastFrame = performance.now();
  snapCamera();
  paintHud();
  $('checkpoint-chip').hidden = true;
  $('banner').hidden = true;
  showBanner();
  applyMode('playing');
  audio.ensure();
}

function retryLevel() {
  startLevel(level.id);
}

function startFromTitle() {
  startLevel(Math.min(LEVEL_COUNT, unlockedCount(save)));
}

function pauseGame() {
  if (mode !== 'playing') return;
  clearInput();
  applyMode('paused');
}

function resumeGame() {
  if (mode !== 'paused') return;
  accum = 0;
  lastFrame = performance.now();
  applyMode('playing');
  if (run.status === 'complete') showResult();
}

function openLevels() {
  clearInput();
  paintLevels();
  applyMode('levels');
}

function openHelp(origin) {
  helpReturn = origin;
  applyMode('help');
}

function closeHelp() {
  applyMode(helpReturn === 'pause' ? 'paused' : helpReturn === 'result' ? 'result' : 'title');
}

function handleEvents() {
  const events = run.events;
  run.events = [];
  for (const event of events) {
    renderer.emit(event);
    switch (event.type) {
      case 'jump': audio.play('jump'); break;
      case 'land': audio.play('land'); break;
      case 'spring': audio.play('spring'); break;
      case 'respawn': audio.play('respawn'); break;
      case 'death': clearInput(); audio.play('death'); break;
      case 'crumbleStart': audio.play('crumble'); break;
      case 'wisp': {
        audio.play('wisp');
        paintHud();
        const total = level.wisps.length;
        toast(run.wisps.size === total ? t('allWisps') : t('wispToast', { n: run.wisps.size, total }));
        break;
      }
      case 'checkpoint': {
        audio.play('checkpoint');
        paintHud();
        showCheckpointChip();
        break;
      }
      case 'goal': {
        audio.play('goal');
        clearTimeout(resultTimer);
        resultTimer = setTimeout(() => {
          if (mode === 'playing' && run.status === 'complete') showResult();
        }, 1050);
        break;
      }
      default: break;
    }
  }
}

function showResult() {
  const ms = Math.max(1000, Math.round(run.elapsed * 1000));
  const totalWisps = level.wisps.length;
  const wisps = run.wisps.size;
  const stars = starsFor({ ms, wisps, totalWisps, parSeconds: level.par });
  const previous = recordOf(save, level.id);
  const outcome = completeLevel(save, level, { ms, deaths: run.deaths, wisps });
  lastResult = {
    ms,
    wisps,
    totalWisps,
    deaths: run.deaths,
    stars,
    bestMs: save.levels[level.id].bestMs,
    newBest: outcome.newTimeRecord || outcome.newStarRecord,
    allComplete: completedCount(save) === LEVEL_COUNT,
    nextId: nextLevelId(save, level.id),
  };
  paintResult();
  paintTitle();
  paintLevels();
  applyMode('result');
  saveState = 'saving';
  paintSaveState();
  void commitSave().then(() => paintResult());
}

// 序列化写入：失败时保留内存状态并明确显示，不伪造“已保存”。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
function commitSave() {
  if (!ready) return Promise.resolve();
  dirty = true;
  saveState = 'saving';
  paintSaveState();
  if (mode === 'result') paintResultSave();
  saveQueue = saveQueue.then(async () => {
    if (!dirty) return;
    try {
      const value = await encodeSnapshot(save, host.protocol.limits.storage.maxValueBytes);
      await host.storage.set(SAVE_KEY, value);
      dirty = false;
      saveBlocked = false;
      saveState = 'saved';
    } catch (error) {
      saveBlocked = true;
      saveState = 'failed';
      toast(`${t('saveError')} (${error.code || error.message || 'SAVE_FAILED'})`);
    }
    paintSaveState();
    if (mode === 'result') paintResultSave();
  }).catch(error => {
    saveBlocked = true;
    saveState = 'failed';
    paintSaveState();
    if (mode === 'result') paintResultSave();
    toast(`${t('saveError')} (${error?.code || error?.message || 'SAVE_FAILED'})`);
  });
  return saveQueue;
}

let lastError = null;

function showErrorText(error) {
  const missing = error?.message === 'HOST_MISSING';
  const protocol = error?.message === 'PROTOCOL_UNSUPPORTED';
  $('error-title').textContent = t(missing ? 'hostMissing' : protocol ? 'protocolError' : 'readError');
  $('error-text').textContent = `${t('errorDetail')} (${error?.code || error?.message || 'READ_FAILED'})`;
  $('error-reset').hidden = !storageOk;
}

function showErrorScreen(error) {
  lastError = error;
  ready = false;
  showErrorText(error);
  $('reset-confirm').hidden = true;
  applyMode('error');
}

async function initialize() {
  applyMode('boot');
  try {
    if (!host) throw new Error('HOST_MISSING');
    await host.whenReady();
    setLocale(host.locale);
    const api = host.protocol?.api ?? [];
    const has = path => api.some(entry => entry.path === path);
    if (host.protocol?.version !== 2 || !host.storage || !has('storage.get') || !has('storage.set') || !has('storage.delete')) {
      throw new Error('PROTOCOL_UNSUPPORTED');
    }
    storageOk = true;
    if (!bound) {
      bound = true;
      host.setHostPresentation({ bubble: false, voice: false });
      host.onLocaleChange(locale => {
        setLocale(locale);
        localizeAll();
      });
      host.onSettingsChange(snapshot => applySettings(snapshot));
      host.onLifecycle(event => {
        switch (event.type) {
          case 'hidden': hostVisible = false; clearInput(); if (mode === 'playing') pauseGame(); break;
          case 'shown': hostVisible = true; lastFrame = performance.now(); break;
          case 'paused': systemAwake = false; clearInput(); if (mode === 'playing') pauseGame(); break;
          case 'resumed': systemAwake = true; lastFrame = performance.now(); break;
          default: break;
        }
      });
      host.onDispose(() => {
        clearInput();
        if (dirty && ready) void commitSave();
      });
      if (typeof host.onPresentationChange === 'function') {
        host.onPresentationChange(() => {
          renderer.resize();
          surface();
        });
      }
    }
    applySettings(host.settings);
    const stored = await host.storage.get(SAVE_KEY);
    save = stored === undefined ? emptySave() : normalizeSave(await decodeSnapshot(stored));
    ready = true;
    lastError = null;
    localizeAll();
    applyMode('title');
  } catch (error) {
    showErrorScreen(error);
  }
}

async function resetProgress() {
  try {
    await host.storage.delete(SAVE_KEY);
  } catch (error) {
    toast(`${t('saveError')} (${error.code || error.message || 'DELETE_FAILED'})`);
    return;
  }
  save = emptySave();
  dirty = false;
  saveBlocked = false;
  saveState = 'idle';
  ready = true;
  lastError = null;
  $('reset-confirm').hidden = true;
  localizeAll();
  applyMode('title');
}

function bindHold(element, key, onPress) {
  const state = { key, element, pointers: new Set() };
  holds.set(element, state);
  element.addEventListener('pointerdown', event => {
    if (element.disabled) return;
    event.preventDefault();
    state.pointers.add(event.pointerId);
    try { element.setPointerCapture(event.pointerId); } catch (error) { /* 捕获失败仍可依靠 pointerup */ }
    element.dataset.active = 'true';
    pads[key] = true;
    syncInput();
    audio.ensure();
    onPress?.();
  });
  const release = event => {
    state.pointers.delete(event.pointerId);
    if (state.pointers.size > 0) return;
    element.dataset.active = 'false';
    pads[key] = false;
    syncInput();
  };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);
  element.addEventListener('lostpointercapture', release);
  // 指针滑出按钮一小段距离即视为松开，避免按住方向键拖到别处后角色继续奔跑。
  element.addEventListener('pointermove', event => {
    if (!state.pointers.has(event.pointerId)) return;
    const rect = element.getBoundingClientRect();
    const slop = 14;
    if (event.clientX >= rect.left - slop && event.clientX <= rect.right + slop
      && event.clientY >= rect.top - slop && event.clientY <= rect.bottom + slop) return;
    release(event);
    if (element.hasPointerCapture?.(event.pointerId)) element.releasePointerCapture(event.pointerId);
  });
}

function frame(now) {
  const dt = Math.min(0.12, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (mode === 'playing' && !document.hidden && hostVisible && systemAwake) {
    accum += dt;
    let steps = 0;
    while (accum >= PHYS.step && steps < 12) {
      step(run, input, PHYS.step);
      accum -= PHYS.step;
      steps++;
      handleEvents();
      if (run.status !== 'playing') break;
    }
    if (steps >= 12) accum = 0;
    updateCamera(dt);
    hudClock += dt;
    if (hudClock > 0.1) {
      hudClock = 0;
      $('hud-time').textContent = formatClock(run.elapsed);
    }
  } else {
    accum = 0;
  }
  renderer.update(dt, settings.reducedMotion);
  renderer.draw({ world, run, camera, theme: level.theme, paused: mode === 'paused' });
  requestAnimationFrame(frame);
}

function bindEvents() {
  bindHold($('left-button'), 'left');
  bindHold($('right-button'), 'right');
  bindHold($('jump-button'), 'jump', () => {
    if (mode === 'playing') queueJump(run);
  });

  $('play-button').addEventListener('click', startFromTitle);
  $('levels-button').addEventListener('click', openLevels);
  $('title-help').addEventListener('click', () => openHelp('title'));
  $('levels-back').addEventListener('click', () => applyMode('title'));
  $('level-grid').addEventListener('click', event => {
    const card = event.target.closest('.level-card');
    if (!card || card.disabled) return;
    const id = Number(card.dataset.level);
    if (!isUnlocked(save, id)) return;
    startLevel(id);
  });
  $('resume-button').addEventListener('click', resumeGame);
  $('pause-restart').addEventListener('click', retryLevel);
  $('pause-levels').addEventListener('click', openLevels);
  $('pause-help').addEventListener('click', () => openHelp('pause'));
  $('help-close').addEventListener('click', closeHelp);
  $('result-next').addEventListener('click', () => {
    if (lastResult?.nextId) startLevel(lastResult.nextId);
    else retryLevel();
  });
  $('result-replay').addEventListener('click', retryLevel);
  $('result-levels').addEventListener('click', openLevels);
  $('result-save').addEventListener('click', () => {
    if (saveBlocked) {
      saveBlocked = false;
      void commitSave().then(() => paintResult());
    }
  });
  $('restart-run').addEventListener('click', () => {
    if (mode === 'playing' || mode === 'paused' || mode === 'result') retryLevel();
  });
  $('pause-run').addEventListener('click', pauseGame);
  $('error-retry').addEventListener('click', () => { void initialize(); });
  $('error-reset').addEventListener('click', () => { $('reset-confirm').hidden = false; });
  $('reset-cancel').addEventListener('click', () => { $('reset-confirm').hidden = true; });
  $('reset-confirm-button').addEventListener('click', () => { void resetProgress(); });

  const jumpKeys = new Set(['Space', 'ArrowUp', 'KeyW', 'KeyZ']);
  window.addEventListener('keydown', event => {
    const onButton = event.target instanceof HTMLElement && event.target.closest('button') !== null;
    // 焦点在按钮上时保留原生 Space/Enter 激活，避免全局快捷键重复执行同一操作；
    // 游戏中 Space 仍归跳跃，Enter 留给当前聚焦的按钮（如暂停）。
    if (onButton && mode !== 'playing' && (event.code === 'Space' || event.code === 'Enter')) return;
    if (onButton && mode === 'playing' && event.code === 'Enter') return;
    if (event.repeat) {
      if (jumpKeys.has(event.code) || event.code === 'ArrowLeft' || event.code === 'ArrowRight' || event.code === 'Space') event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        keys.left = true;
        syncInput();
        break;
      case 'ArrowRight':
      case 'KeyD':
        keys.right = true;
        syncInput();
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
      case 'KeyZ':
        if (mode === 'playing') {
          keys.jump = true;
          syncInput();
          queueJump(run);
          audio.ensure();
        } else if (mode === 'title') {
          startFromTitle();
        } else if (mode === 'paused') {
          resumeGame();
        } else if (mode === 'result') {
          $('result-next').hidden ? retryLevel() : startLevel(lastResult.nextId ?? level.id);
        }
        break;
      case 'Escape':
      case 'KeyP':
        if (mode === 'playing') pauseGame();
        else if (mode === 'paused') resumeGame();
        else if (mode === 'help') closeHelp();
        break;
      case 'KeyR':
        if (mode === 'playing') {
          clearInput();
          retryFromCheckpoint(run);
        }
        break;
      case 'Enter':
        if (mode === 'title') startFromTitle();
        else if (mode === 'paused') resumeGame();
        else if (mode === 'result') {
          if (lastResult?.nextId) startLevel(lastResult.nextId);
          else retryLevel();
        } else if (mode === 'error') void initialize();
        else if (mode === 'help') closeHelp();
        break;
      default:
        return;
    }
    if (jumpKeys.has(event.code) || event.code.startsWith('Arrow') || event.code === 'Space' || event.code === 'Enter') event.preventDefault();
  });
  window.addEventListener('keyup', event => {
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        keys.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        keys.right = false;
        break;
      case 'Space':
      case 'ArrowUp':
      case 'KeyW':
      case 'KeyZ':
        keys.jump = false;
        break;
      default:
        return;
    }
    syncInput();
  });
  window.addEventListener('blur', () => {
    clearInput();
    if (mode === 'playing') pauseGame();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInput();
      if (mode === 'playing') pauseGame();
    } else {
      lastFrame = performance.now();
    }
  });
  window.addEventListener('resize', () => {
    renderer.resize();
    surface();
  });
}

bindEvents();
localizeAll();
applyMode('boot');
requestAnimationFrame(frame);
void initialize();
