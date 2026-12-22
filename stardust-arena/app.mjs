// 星尘竞技场宿主接入与界面控制：Elya 存储、语言、设置、生命周期、暂停与结算。
// 输入只负责把玩家意图交给 sim.mjs；成绩只写入 window.elyaPet.storage。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { setLocale, t, getLocale } from './i18n.mjs';
import { SKINS, skinByKey, isSkinUnlocked, unlockText } from './data.mjs';
import {
  createMatch,
  stepMatch,
  stepAmbient,
  syncViewState,
  MIN_DASH_MASS,
  DASH_COOLDOWN,
  DASH_COST_RATE,
} from './sim.mjs';
import {
  createRenderer,
  resize,
  resetCamera,
  updateCamera,
  renderFrame,
  addShake,
} from './render.mjs';

const RECORD_KEY = 'arena-record';
const RECORD_VERSION = 1;
const FIXED_STEP = 1 / 120;

const host = window.elyaPet ?? null;
const $ = (id) => document.getElementById(id);
const elements = {
  canvas: $('arena'),
  overlay: $('overlay'),
  screens: {
    home: $('screen-home'),
    pause: $('screen-pause'),
    result: $('screen-result'),
    help: $('screen-help'),
    error: $('screen-error'),
  },
  pauseBtn: $('pause-btn'),
  helpBtn: $('help-btn'),
  dashBtn: $('dash-btn'),
  dashLabel: $('dash-label'),
  recordBest: $('record-best'),
  recordLine: $('record-line'),
  skinStrip: $('skin-strip'),
  startBtn: $('start-btn'),
  saveLine: $('save-line'),
  pauseNote: $('pause-note'),
  resumeBtn: $('resume-btn'),
  restartBtn: $('restart-btn'),
  quitBtn: $('quit-btn'),
  resultEyebrow: $('result-eyebrow'),
  resultRank: $('result-rank'),
  resultNote: $('result-note'),
  resultMass: $('result-mass'),
  resultDust: $('result-dust'),
  resultTime: $('result-time'),
  resultBest: $('result-best'),
  resultUnlock: $('result-unlock'),
  againBtn: $('again-btn'),
  homeBtn: $('home-btn'),
  resultSave: $('result-save'),
  helpClose: $('help-close'),
  errorTitle: $('error-title'),
  errorNote: $('error-note'),
  errorRetry: $('error-retry'),
  errorReset: $('error-reset'),
  toast: $('toast'),
};

const renderer = createRenderer(elements.canvas);
let settings = { sound: true, reduceMotion: false, minimap: true };
let record = null;
let recordState = 'loading';
let recordErrorKind = null;
let resetArmed = false;
let match = null;
let ambient = null;
let mode = 'boot';
let helpReturn = 'home';
let resultShown = false;
let pausedNoteKey = null;
let lastFrame = performance.now();
let accumulator = 0;
let ambientAccumulator = 0;
let pointer = { x: 0, y: 0, inside: false, active: false };
let steerPointerId = null;
const keys = new Set();
let audio = null;
let audioFailed = false;
let toastTimer = null;
let saveWriting = false;
let saveDirty = false;
let saveFailed = false;
let newUnlocks = [];

function emptyRecord() {
  return { version: RECORD_VERSION, bestRank: null, matches: 0, wins: 0, dustEaten: 0, bestMass: 0, skin: SKINS[0].key };
}

function isFiniteInteger(value) {
  return Number.isInteger(value) && value >= 0;
}

function validRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  if (value.version !== RECORD_VERSION) return false;
  if (value.bestRank !== null && !(Number.isInteger(value.bestRank) && value.bestRank >= 1 && value.bestRank <= 10)) return false;
  if (!isFiniteInteger(value.matches) || !isFiniteInteger(value.wins) || !isFiniteInteger(value.dustEaten)) return false;
  if (typeof value.bestMass !== 'number' || !Number.isFinite(value.bestMass) || value.bestMass < 0) return false;
  if (typeof value.skin !== 'string' || !SKINS.some((skin) => skin.key === value.skin)) return false;
  return true;
}

function normalizeRecord(value) {
  return {
    version: RECORD_VERSION,
    bestRank: value.bestRank ?? null,
    matches: value.matches,
    wins: value.wins,
    dustEaten: value.dustEaten,
    bestMass: Math.round(value.bestMass),
    skin: value.skin,
  };
}

function showToast(text) {
  elements.toast.textContent = text;
  elements.toast.hidden = false;
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    elements.toast.hidden = true;
    toastTimer = null;
  }, 3200);
}

function localizeDom() {
  document.querySelectorAll('[data-text]').forEach((element) => {
    element.textContent = t(element.dataset.text);
  });
  document.querySelectorAll('[data-label]').forEach((element) => {
    const text = t(element.dataset.label);
    element.setAttribute('aria-label', text);
    element.title = text;
  });
  elements.canvas.setAttribute('aria-label', t('appName'));
  elements.pauseNote.textContent = pausedNoteKey === null ? t('pauseNote') : t(pausedNoteKey);
  renderHome();
  if (mode === 'result' && match?.result) renderResult();
}

function applyLocale(locale) {
  setLocale(locale);
  localizeDom();
}

function renderHome() {
  if (record === null) {
    elements.recordBest.textContent = '—';
    elements.recordLine.textContent = t('noRecord');
  } else {
    elements.recordBest.textContent = record.bestRank === null ? '—' : `#${record.bestRank}`;
    elements.recordLine.textContent = record.bestRank === null
      ? t('noRecord')
      : t('recordLine', { rank: record.bestRank, matches: record.matches, dust: record.dustEaten });
  }
  elements.startBtn.disabled = recordState !== 'ready';
  renderSkinStrip();
  renderSaveLine();
}

function renderSkinStrip() {
  elements.skinStrip.replaceChildren();
  for (const skin of SKINS) {
    const unlocked = record !== null && isSkinUnlocked(skin, record);
    const selected = record !== null && record.skin === skin.key;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'skin-card';
    card.dataset.skin = skin.key;
    card.setAttribute('aria-pressed', selected ? 'true' : 'false');
    if (!unlocked) card.disabled = true;
    const swatch = document.createElement('span');
    swatch.className = 'skin-swatch';
    swatch.style.setProperty('--core', skin.core);
    swatch.style.setProperty('--glow', skin.glow);
    swatch.style.setProperty('--ring', skin.ring);
    if (skin.halo) swatch.classList.add('halo');
    const name = document.createElement('span');
    name.className = 'skin-name';
    name.textContent = t(skin.key);
    const state = document.createElement('span');
    state.className = 'skin-state';
    if (selected) state.textContent = t('skinSelected');
    else if (unlocked) state.textContent = t('skinPick');
    else {
      const unlock = unlockText(skin);
      state.textContent = unlock === null ? t('skinLocked') : t(unlock.key, unlock.params);
    }
    card.append(swatch, name, state);
    elements.skinStrip.append(card);
  }
}

function renderSaveLine() {
  const text = saveWriting
    ? t('saving')
    : saveFailed
      ? t('saveFailed')
      : '';
  for (const line of [elements.saveLine, elements.resultSave]) {
    if (!line) continue;
    line.textContent = text;
    line.hidden = text === '';
    line.classList.toggle('is-error', saveFailed);
    line.disabled = !saveFailed || saveWriting;
  }
}

function setScreen(name) {
  const overlayVisible = name !== null;
  elements.overlay.hidden = !overlayVisible;
  for (const [key, screen] of Object.entries(elements.screens)) {
    screen.hidden = key !== name;
  }
  if (name === null) return;
  const focusTarget = elements.screens[name].querySelector('button:not([disabled])');
  if (focusTarget) focusTarget.focus({ preventScroll: true });
}

function showHome() {
  mode = 'home';
  pausedNoteKey = null;
  elements.pauseBtn.hidden = true;
  elements.dashBtn.hidden = true;
  match = null;
  setScreen('home');
  renderHome();
}

function startMatch() {
  if (recordState !== 'ready' || record === null) return;
  match = createMatch({ skinKey: record.skin });
  resultShown = false;
  newUnlocks = [];
  resetCamera(renderer, match);
  syncViewState(match);
  mode = 'playing';
  accumulator = 0;
  lastFrame = performance.now();
  setScreen(null);
  elements.pauseBtn.hidden = false;
  elements.dashBtn.hidden = false;
  ensureAudio();
}

/**
 * 暂停、结算、失焦或拖动窗口时清理输入归属：按键、指针、触控指针与待执行冲刺
 * 都属于本次对局的临时意图，不能跨状态残留。编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
 */
function clearInputState() {
  keys.clear();
  pointer.active = false;
  pointer.inside = false;
  steerPointerId = null;
  if (match) match.pendingDash = false;
}

function pauseMatch(noteKey = null) {
  if (mode !== 'playing') return;
  clearInputState();
  mode = 'paused';
  pausedNoteKey = noteKey;
  elements.pauseNote.textContent = noteKey === null ? t('pauseNote') : t(noteKey);
  elements.pauseBtn.hidden = true;
  elements.dashBtn.hidden = true;
  if (audio && audio.state === 'running') void audio.suspend().catch(() => {});
  setScreen('pause');
}

function resumeMatch() {
  if (mode !== 'paused') return;
  mode = 'playing';
  pausedNoteKey = null;
  accumulator = 0;
  lastFrame = performance.now();
  setScreen(null);
  elements.pauseBtn.hidden = false;
  elements.dashBtn.hidden = false;
  if (audio && audio.state === 'suspended') void audio.resume().catch(() => {});
}

function quitToHome() {
  if (record === null) record = emptyRecord();
  if (ambient === null) {
    ambient = createMatch({ skinKey: record.skin, ambient: true });
    resetCamera(renderer, ambient);
  }
  if (audio && audio.state === 'running') void audio.suspend().catch(() => {});
  showHome();
}

function renderResult() {
  const result = match?.result;
  if (!result) return;
  elements.resultEyebrow.textContent = result.reason === 'time' ? t('timeUp') : t('eliminated');
  elements.resultRank.textContent = `#${result.rank}`;
  if (result.reason === 'time') {
    elements.resultNote.textContent = result.rank === 1 ? t('resultWin') : t('resultTitle');
  } else {
    const killer = result.killerKey === null ? t('hudBot') : t(result.killerKey);
    elements.resultNote.textContent = t('killedBy', { name: killer });
  }
  elements.resultMass.textContent = String(result.mass);
  elements.resultDust.textContent = String(result.dustEaten);
  const minutes = Math.floor(result.survived / 60);
  const seconds = String(Math.floor(result.survived % 60)).padStart(2, '0');
  elements.resultTime.textContent = `${minutes}:${seconds}`;
  elements.resultBest.textContent = result.newBest
    ? t('resultBestNew')
    : t('resultBest', { rank: record?.bestRank ?? result.rank });
  elements.resultUnlock.textContent = result.unlockNames.length > 0
    ? t('unlockedSkins', { names: result.unlockNames.map((name) => t(name)).join(' · ') })
    : '';
  elements.resultUnlock.hidden = result.unlockNames.length === 0;
  renderSaveLine();
}

function finishMatch() {
  if (resultShown || !match?.result) return;
  resultShown = true;
  clearInputState();
  const result = match.result;
  const previousBest = record.bestRank;
  const unlockedBefore = SKINS.filter((skin) => isSkinUnlocked(skin, record)).map((skin) => skin.key);

  record.matches += 1;
  if (result.rank === 1) record.wins += 1;
  record.dustEaten += result.dustEaten;
  record.bestMass = Math.max(record.bestMass, result.mass);
  if (previousBest === null || result.rank < previousBest) record.bestRank = result.rank;
  result.newBest = previousBest === null || result.rank < previousBest;
  const unlockedAfter = SKINS.filter((skin) => isSkinUnlocked(skin, record)).map((skin) => skin.key);
  newUnlocks = unlockedAfter.filter((key) => !unlockedBefore.includes(key));
  result.unlockNames = newUnlocks;
  renderHome();

  mode = 'result';
  elements.pauseBtn.hidden = true;
  elements.dashBtn.hidden = true;
  setScreen('result');
  renderResult();
  queueSave();
  if (newUnlocks.length > 0) showToast(`${t('skinTitle')} · ${newUnlocks.map((key) => t(key)).join(' · ')}`);
}

function showError(kind) {
  recordState = 'error';
  recordErrorKind = kind;
  mode = 'error';
  elements.pauseBtn.hidden = true;
  elements.dashBtn.hidden = true;
  elements.errorTitle.textContent = kind === 'host' || kind === 'connect' ? t('appName') : t('storageReadTitle');
  elements.errorNote.textContent = kind === 'host'
    ? t('hostMissing')
    : kind === 'connect'
      ? t('hostConnectFailed')
      : kind === 'invalid'
        ? t('storageInvalidNote')
        : t('storageReadNote');
  elements.errorRetry.hidden = kind === 'host' || kind === 'connect';
  elements.errorReset.hidden = kind === 'host' || kind === 'connect';
  elements.errorReset.textContent = t('reset');
  resetArmed = false;
  setScreen('error');
}

async function loadRecord() {
  recordState = 'loading';
  record = null;
  renderHome();
  if (!host) {
    showError('host');
    return;
  }
  try {
    const value = await host.storage.get(RECORD_KEY);
    if (value === undefined) {
      record = emptyRecord();
      recordState = 'ready';
    } else if (!validRecord(value)) {
      showError('invalid');
      return;
    } else {
      record = normalizeRecord(value);
      recordState = 'ready';
    }
  } catch (error) {
    console.error('STARDUST_RECORD_READ_FAILED', error);
    showError('read');
    return;
  }
  if (ambient === null) {
    ambient = createMatch({ skinKey: record.skin, ambient: true });
    resetCamera(renderer, ambient);
  }
  applySkinToAmbient();
  recordErrorKind = null;
  showHome();
}

function applySkinToAmbient() {
  if (ambient === null || record === null) return;
  const skin = skinByKey(record.skin);
  ambient.skin = skin;
  ambient.player.color = skin.core;
  ambient.player.glow = skin.glow;
  ambient.player.ring = skin.ring;
  ambient.player.halo = Boolean(skin.halo);
}

function queueSave() {
  saveDirty = true;
  if (!saveWriting) void flushSave();
}

async function flushSave() {
  if (!host || record === null) return;
  saveWriting = true;
  saveDirty = false;
  saveFailed = false;
  renderSaveLine();
  try {
    await host.storage.set(RECORD_KEY, {
      version: RECORD_VERSION,
      bestRank: record.bestRank,
      matches: record.matches,
      wins: record.wins,
      dustEaten: record.dustEaten,
      bestMass: record.bestMass,
      skin: record.skin,
    });
  } catch (error) {
    console.error('STARDUST_RECORD_WRITE_FAILED', error);
    saveFailed = true;
    showToast(t('saveFailed'));
  }
  saveWriting = false;
  renderSaveLine();
  if (saveDirty) void flushSave();
}

function chooseSkin(key) {
  if (record === null || recordState !== 'ready') return;
  const skin = skinByKey(key);
  if (!isSkinUnlocked(skin, record)) return;
  record.skin = skin.key;
  applySkinToAmbient();
  renderHome();
  queueSave();
}

function ensureAudio() {
  if (!settings.sound || audioFailed) return null;
  try {
    if (audio === null) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) {
        audioFailed = true;
        showToast(t('audioFailed'));
        return null;
      }
      audio = new AudioCtor();
    }
    if (audio.state === 'suspended') {
      audio.resume().catch(() => {
        audioFailed = true;
        showToast(t('audioFailed'));
      });
    }
    return audio;
  } catch (error) {
    console.error('STARDUST_AUDIO_FAILED', error);
    audioFailed = true;
    showToast(t('audioFailed'));
    return null;
  }
}

function tone({ from, to = from, duration = 0.1, type = 'sine', gain = 0.035 }) {
  const context = ensureAudio();
  if (context === null) return;
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, now);
  if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + duration);
  envelope.gain.setValueAtTime(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime(gain, now + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(envelope);
  envelope.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playEventSound(event) {
  if (!settings.sound) return;
  if (event.type === 'eat') tone({ from: 600 + event.mass * 9, to: 820 + event.mass * 9, duration: 0.07, gain: 0.02 });
  else if (event.type === 'player-ate-orb') tone({ from: 330, to: 660, duration: 0.22, type: 'triangle', gain: 0.04 });
  else if (event.type === 'dash') tone({ from: 260, to: 90, duration: 0.14, type: 'sawtooth', gain: 0.03 });
  else if (event.type === 'countdown') {
    if (event.value > 0) tone({ from: 520, duration: 0.08, gain: 0.03 });
    else tone({ from: 780, to: 980, duration: 0.18, gain: 0.04 });
  } else if (event.type === 'player-eaten') tone({ from: 220, to: 70, duration: 0.4, type: 'sawtooth', gain: 0.05 });
}

function handleEvents() {
  if (!match) return;
  for (const event of match.events) {
    playEventSound(event);
    if (event.type === 'player-ate-orb') addShake(renderer, 2.5);
    if (event.type === 'player-eaten') addShake(renderer, 8);
    if (event.type === 'match-end') finishMatch();
  }
}

function screenToWorld(x, y) {
  return {
    x: (x - renderer.width / 2) / renderer.camera.zoom + renderer.camera.x,
    y: (y - renderer.height / 2) / renderer.camera.zoom + renderer.camera.y,
  };
}

function playerInput() {
  let x = 0;
  let y = 0;
  if (keys.has('up')) y -= 1;
  if (keys.has('down')) y += 1;
  if (keys.has('left')) x -= 1;
  if (keys.has('right')) x += 1;
  if (x !== 0 || y !== 0) {
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }
  if (pointer.active && pointer.inside && match) {
    const world = screenToWorld(pointer.x, pointer.y);
    const dx = world.x - match.player.x;
    const dy = world.y - match.player.y;
    const distance = Math.hypot(dx, dy);
    const deadZone = 14 / renderer.camera.zoom;
    if (distance > deadZone) {
      const strength = Math.min(1, (distance - deadZone) / (80 / renderer.camera.zoom));
      return { x: dx / distance * strength, y: dy / distance * strength };
    }
  }
  return { x: 0, y: 0 };
}

function updateDashButton() {
  if (match === null) return;
  const player = match.player;
  const cooldown = Math.max(0, player.dashCooldown);
  const progress = 1 - Math.min(1, cooldown / DASH_COOLDOWN);
  const cost = Math.min(80, Math.max(8, player.mass * DASH_COST_RATE));
  const affordable = player.mass - cost >= MIN_DASH_MASS;
  elements.dashBtn.style.setProperty('--dash', String(progress));
  elements.dashLabel.textContent = progress >= 1
    ? t('hudDashReady')
    : t('hudDashCooldown', { seconds: cooldown.toFixed(1) });
  // 倒计时、暂停与结算期间冲刺不可用，避免待执行意图跨状态留存。
  elements.dashBtn.disabled = match.phase !== 'playing' || progress < 1 || !affordable;
}

function frame(now) {
  const delta = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  const scene = mode === 'help'
    ? (helpReturn === 'result' || helpReturn === 'paused' || helpReturn === 'playing' ? match : ambient)
    : (mode === 'playing' || mode === 'paused' || mode === 'result' ? match : ambient);

  if (mode === 'playing' && match) {
    accumulator += delta;
    let steps = 0;
    while (accumulator >= FIXED_STEP && steps < 8 && mode === 'playing') {
      stepMatch(match, FIXED_STEP, playerInput());
      handleEvents();
      accumulator -= FIXED_STEP;
      steps += 1;
    }
    if (accumulator > FIXED_STEP * 2) accumulator = 0;
    if (mode === 'playing') {
      syncViewState(match);
      updateCamera(renderer, match, delta);
      updateDashButton();
    }
  } else if (mode === 'home' || mode === 'error' || (mode === 'help' && scene === ambient)) {
    ambientAccumulator += delta;
    while (ambientAccumulator >= FIXED_STEP) {
      stepAmbient(ambient, FIXED_STEP);
      ambientAccumulator -= FIXED_STEP;
    }
    updateCamera(renderer, ambient, delta);
  }

  if (scene === ambient) {
    renderFrame(renderer, ambient, { settings, hud: false });
  } else if (match) {
    renderFrame(renderer, match, { settings, hud: mode !== 'help' });
  }

  window.requestAnimationFrame(frame);
}

function openHelp() {
  helpReturn = mode;
  if (mode === 'playing') pauseMatch(null);
  mode = 'help';
  setScreen('help');
}

function closeHelp() {
  if (helpReturn === 'result') {
    mode = 'result';
    setScreen('result');
  } else if (helpReturn === 'paused') {
    mode = 'paused';
    setScreen('pause');
  } else if (helpReturn === 'playing') {
    mode = 'paused';
    setScreen('pause');
  } else if (recordState === 'ready') {
    showHome();
  } else {
    mode = 'error';
    setScreen('error');
  }
}

function bindEvents() {
  elements.startBtn.addEventListener('click', startMatch);
  elements.pauseBtn.addEventListener('click', () => pauseMatch(null));
  elements.helpBtn.addEventListener('click', openHelp);
  elements.resumeBtn.addEventListener('click', resumeMatch);
  elements.restartBtn.addEventListener('click', startMatch);
  elements.quitBtn.addEventListener('click', quitToHome);
  elements.againBtn.addEventListener('click', startMatch);
  elements.homeBtn.addEventListener('click', quitToHome);
  elements.helpClose.addEventListener('click', closeHelp);
  elements.errorRetry.addEventListener('click', () => {
    if (document.activeElement === elements.errorReset) elements.errorReset.textContent = t('reset');
    resetArmed = false;
    void loadRecord();
  });
  elements.errorReset.addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      elements.errorReset.textContent = t('resetConfirm');
      return;
    }
    resetArmed = false;
    record = emptyRecord();
    recordState = 'ready';
    recordErrorKind = null;
    applySkinToAmbient();
    showHome();
    queueSave();
  });
  elements.skinStrip.addEventListener('click', (event) => {
    const card = event.target.closest('[data-skin]');
    if (!card) return;
    chooseSkin(card.dataset.skin);
  });
  for (const line of [elements.saveLine, elements.resultSave]) {
    line.addEventListener('click', () => {
      if (saveFailed) queueSave();
    });
  }

  elements.dashBtn.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (mode !== 'playing' || !match || match.phase !== 'playing' || elements.dashBtn.disabled) return;
    match.pendingDash = true;
    ensureAudio();
  });

  elements.canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    // 第一根按下的指针获得画布操控权，后续手指不再改写移动目标。
    if (steerPointerId !== null) return;
    const rect = elements.canvas.getBoundingClientRect();
    steerPointerId = event.pointerId;
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.inside = true;
    pointer.active = true;
    if (event.pointerType !== 'mouse') elements.canvas.setPointerCapture(event.pointerId);
    ensureAudio();
  });
  elements.canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') {
      if (steerPointerId !== null) return;
    } else if (event.pointerId !== steerPointerId) {
      return;
    }
    const rect = elements.canvas.getBoundingClientRect();
    pointer.x = event.clientX - rect.left;
    pointer.y = event.clientY - rect.top;
    pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= renderer.width && pointer.y <= renderer.height;
    pointer.active = pointer.inside;
  });

  const endCanvasPointer = (event) => {
    if (event.pointerId !== steerPointerId) return;
    steerPointerId = null;
    // 鼠标松开后仍可跟随悬停光标；触控松开或取消必须停止移动。
    if (event.pointerType !== 'mouse') {
      pointer.inside = false;
      pointer.active = false;
    }
  };
  elements.canvas.addEventListener('pointerup', endCanvasPointer);
  elements.canvas.addEventListener('pointercancel', endCanvasPointer);
  elements.canvas.addEventListener('lostpointercapture', endCanvasPointer);
  elements.canvas.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse') {
      if (steerPointerId !== null) return;
      pointer.inside = false;
      pointer.active = false;
    } else if (event.pointerId === steerPointerId) {
      steerPointerId = null;
      pointer.inside = false;
      pointer.active = false;
    }
  });
  elements.canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      event.preventDefault();
      if (event.repeat) return;
      if (mode === 'playing' && match && match.phase === 'playing') match.pendingDash = true;
      ensureAudio();
      return;
    }
    if (event.code === 'Escape' || event.code === 'KeyP') {
      event.preventDefault();
      if (mode === 'help') closeHelp();
      else if (mode === 'playing') pauseMatch(null);
      else if (mode === 'paused') resumeMatch();
      return;
    }
    const direction = keyMap[event.code];
    if (direction) {
      event.preventDefault();
      keys.add(direction);
    }
  });
  window.addEventListener('keyup', (event) => {
    const direction = keyMap[event.code];
    if (direction) keys.delete(direction);
  });

  window.addEventListener('blur', () => {
    clearInputState();
    if (mode === 'playing') pauseMatch('pausedAuto');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInputState();
      if (mode === 'playing') pauseMatch('pausedAuto');
    }
  });

  const observer = new ResizeObserver(() => {
    resize(renderer);
    if (match) syncViewState(match);
  });
  observer.observe(elements.canvas);
}

function bindHost() {
  if (!host || typeof host.whenReady !== 'function') {
    applyLocale(navigator.language);
    showError('host');
    return;
  }
  host.whenReady().then(() => {
    applyLocale(host.locale ?? navigator.language);
    if (host.settings) applySettings(host.settings);
    host.onLocaleChange((locale) => applyLocale(locale));
    host.onSettingsChange((snapshot) => applySettings(snapshot));
    host.onLifecycle((state) => {
      if (state.type === 'hidden' || state.type === 'paused') {
        clearInputState();
        if (mode === 'playing') pauseMatch('pausedAuto');
      }
    });
    host.onDragGesture((event) => {
      // 宿主拖动窗口时立即放弃画布操控，窗口位移不能被解释成新的移动目标。
      if (event.phase === 'start') clearInputState();
    });
    host.onReaction((event) => {
      if (!match || (mode !== 'playing' && mode !== 'paused')) return;
      if (!['happy', 'excited', 'playful', 'dance'].includes(event.tag)) return;
      for (let index = 0; index < 10; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 90;
        match.particles.push({
          x: match.player.x,
          y: match.player.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.7,
          maxLife: 0.7,
          size: 1.4 + Math.random() * 1.8,
          color: match.player.glow,
        });
      }
    });
    host.onDispose(() => {
      if (saveDirty) void flushSave();
      if (audio) void audio.close().catch(() => {});
    });
    void loadRecord();
  }).catch((error) => {
    console.error('STARDUST_HOST_READY_FAILED', error);
    applyLocale(navigator.language);
    showError('connect');
  });
}

function applySettings(snapshot) {
  settings = {
    sound: snapshot.sound === undefined ? true : snapshot.sound !== false,
    reduceMotion: snapshot.reduceMotion === true,
    minimap: snapshot.minimap === undefined ? true : snapshot.minimap !== false,
  };
  if (!settings.sound && audio && audio.state === 'running') void audio.suspend().catch(() => {});
}

function boot() {
  bindEvents();
  ambient = createMatch({ ambient: true });
  resetCamera(renderer, ambient);
  applyLocale(getLocale());
  elements.startBtn.disabled = true;
  if (!host || typeof host.whenReady !== 'function') showError('host');
  else showHome();
  bindHost();
  window.requestAnimationFrame(frame);
}

boot();
