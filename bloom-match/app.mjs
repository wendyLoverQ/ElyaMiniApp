// Bloom Match app shell: rendering, input, save/restore and level flow.
// Authored with TRAE / DeepSeek / DeepSeek-V4.1-Flash.

import {
  SPECIAL,
  areAdjacent,
  applyClear,
  applyGravity,
  cellKey,
  createRun,
  findGroups,
  findHint,
  goalsMet,
  planGroups,
  planSpecialSwap,
  regenerateBoard,
  reshuffle,
  restoreRun,
  snapshotRun,
  specialSwapKind,
  swapTiles,
} from './engine.mjs';
import { LEVELS, LEVEL_COUNT, coversFor, levelById } from './levels.mjs';
import { crestSvg, icon, layerBadge, mossGoalSvg, mossSvg, pieceSvg, vineCornerSvg } from './art.mjs';
import { resolveLocale, translate } from './i18n.mjs';
import { createAudio } from './audio.mjs';

const STORAGE_KEY = 'bloom-match.snapshot.v1';
const SNAPSHOT_VERSION = 1;
const CELL = 52;
const PIECE_KEYS = ['pieceRose', 'pieceBell', 'pieceLeaf', 'pieceBerry', 'pieceSun', 'pieceButterfly'];

const $ = id => document.getElementById(id);
const app = $('app');
const playScreen = $('screen-play');
const mapScreen = $('screen-map');
const boardEl = $('board');
const cellGrid = $('cell-grid');
const tileLayer = $('tile-layer');
const fxLayer = $('fx-layer');
const comboBanner = $('combo-banner');
const goalsEl = $('goals');
const movesBox = $('moves-box');
const movesValue = $('moves-value');
const scoreValue = $('score-value');
const levelChip = $('level-chip');
const levelName = $('level-name');
const saveChip = $('save-chip');
const mapGrid = $('map-grid');
const mapProgress = $('map-progress');
const mapStars = $('map-stars');
const mapComplete = $('map-complete');
const mapBack = $('map-back');
const bootEl = $('boot');
const bootTitle = $('boot-title');
const bootText = $('boot-text');
const bootAction = $('boot-action');
const bootFlower = $('boot-flower');
const sheetScrim = $('sheet-scrim');
const sheetEyebrow = $('sheet-eyebrow');
const sheetBody = $('sheet-body');
const resultScrim = $('result-scrim');
const resultTitle = $('result-title');
const resultText = $('result-text');
const resultEyebrow = $('result-eyebrow');
const resultStars = $('result-stars');
const resultScore = $('result-score');
const resultBest = $('result-best');
const resultRule = $('result-rule');
const resultActions = $('result-actions');
const toastEl = $('toast');
const toastTitle = $('toast-title');
const toastText = $('toast-text');
const announcer = $('announcer');

const audio = createAudio();

const ui = {
  host: null,
  locale: 'zh-CN',
  progress: { unlocked: 1, stars: {}, best: {} },
  level: null,
  run: null,
  result: null,
  bootKind: 'loading',
  corruptLevel: 1,
  mapOrigin: 'boot',
  busy: true,
  ready: false,
  disposed: false,
  selection: null,
  hint: null,
  drag: null,
  pendingSpawns: new Set(),
  settings: { reducedMotion: false, sound: true },
  saveStatus: 'idle',
  comboTimer: 0,
  toastTimer: 0,
  audioErrorShown: false,
};

const tileNodes = new Map();
const cellNodes = [];
let writePending = null;
let writing = false;
let lastStableSnapshot = null;

function t(key, vars) {
  return translate(ui.locale, key, vars);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function reduced() {
  return ui.settings.reducedMotion;
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, reduced() ? 0 : ms));
}

function setBusy(value) {
  ui.busy = value;
  boardEl.classList.toggle('is-busy', value);
}

function localizedName(level) {
  return level.name[ui.locale] || level.name.en;
}

function pieceLabel(type) {
  return t(PIECE_KEYS[type] || PIECE_KEYS[0]);
}

// ---------------------------------------------------------------- static shell

function buildStaticDom() {
  $('crest').innerHTML = crestSvg();
  $('vine-tl').innerHTML = vineCornerSvg();
  $('vine-br').innerHTML = vineCornerSvg();
  bootFlower.innerHTML = crestSvg();
  buildCells();
}

function buildCells() {
  if (cellGrid.childElementCount) return;
  const fragment = document.createDocumentFragment();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cell = document.createElement('div');
      cell.className = `cell${(r + c) % 2 ? ' is-alt' : ''}`;
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.setAttribute('role', 'gridcell');
      cell.innerHTML = '<span class="cell-inner"></span><span class="cell-moss"></span>';
      cellNodes.push(cell);
      fragment.append(cell);
    }
  }
  cellGrid.append(fragment);
}

function applyIconsAndText() {
  for (const el of document.querySelectorAll('[data-text]')) el.textContent = t(el.dataset.text);
  for (const el of document.querySelectorAll('[data-icon]')) {
    el.innerHTML = icon(el.dataset.icon, el.classList.contains('tool-icon') ? 20 : 18);
  }
  for (const el of document.querySelectorAll('[data-label]')) el.setAttribute('aria-label', t(el.dataset.label));
  document.documentElement.lang = ui.locale;
  boardEl.setAttribute('aria-label', t('boardAria', { n: ui.level ? ui.level.id : 1 }));
  renderSaveChip();
}

function setLocale(locale) {
  ui.locale = resolveLocale(locale);
  applyIconsAndText();
  renderLevelHeader();
  renderHud();
  renderSaveChip();
  if (!mapScreen.hidden) renderMap();
  if (!resultScrim.hidden) renderResultContent();
  if (!bootEl.hidden) renderBoot();
}

// --------------------------------------------------------------------- saving

function buildSnapshot() {
  return {
    v: SNAPSHOT_VERSION,
    progress: {
      unlocked: ui.progress.unlocked,
      stars: { ...ui.progress.stars },
      best: { ...ui.progress.best },
    },
    run: ui.run ? snapshotRun(ui.run) : null,
  };
}

function setSaveStatus(status) {
  ui.saveStatus = status;
  renderSaveChip();
}

function renderSaveChip() {
  saveChip.dataset.state = ui.saveStatus;
  saveChip.textContent = ui.saveStatus === 'saving'
    ? t('saveSaving')
    : ui.saveStatus === 'failed'
      ? t('saveFailed')
      : t('saveSaved');
  saveChip.disabled = ui.saveStatus === 'saving' || !ui.host;
}

function persist() {
  if (!ui.host || ui.disposed) return;
  writePending = buildSnapshot();
  lastStableSnapshot = writePending;
  if (!writing) void flushWrites();
}

async function flushWrites() {
  writing = true;
  while (writePending) {
    const payload = writePending;
    writePending = null;
    setSaveStatus('saving');
    try {
      await ui.host.storage.set(STORAGE_KEY, payload);
      setSaveStatus('saved');
    } catch (error) {
      setSaveStatus('failed');
      showToast(t('saveError'));
      break;
    }
  }
  writing = false;
}

function persistOnDispose() {
  if (!ui.host || ui.disposed) return;
  // Never build a snapshot while a cascade is in flight; the board is mid-fall.
  if (ui.busy || !lastStableSnapshot) return;
  // The iframe is being torn down, so no UI can report a failure here.
  void ui.host.storage.set(STORAGE_KEY, lastStableSnapshot).catch(() => {});
}

// ----------------------------------------------------------------------- boot

async function bootApp() {
  buildStaticDom();
  applyIconsAndText();
  bindEvents();
  showBoot('loading');
  const host = window.elyaPet;
  if (!host) {
    showBoot('noHost');
    return;
  }
  ui.host = host;
  try {
    await host.whenReady();
  } catch (error) {
    ui.host = null;
    showBoot('noHost');
    return;
  }
  const apiPaths = new Set((Array.isArray(host.protocol?.api) ? host.protocol.api : []).map(entry => entry.path));
  if (host.protocolVersion !== 2 || !host.storage || !apiPaths.has('storage.get') || !apiPaths.has('storage.set')) {
    showBoot('noProtocol');
    return;
  }
  setLocale(host.locale);
  host.onLocaleChange(next => setLocale(next));
  host.onSettingsChange(snapshot => applySettings(snapshot));
  applySettings(host.settings);
  host.onDispose(() => {
    persistOnDispose();
    ui.disposed = true;
  });
  host.onLifecycle(state => {
    if (state.type === 'hidden' || state.type === 'paused') persistOnDispose();
  });
  audio.setErrorHandler(() => {
    if (ui.audioErrorShown) return;
    ui.audioErrorShown = true;
    showToast(t('soundError'));
  });
  await readSnapshot();
}

function applySettings(settings) {
  const source = settings || {};
  ui.settings.reducedMotion = source.reducedMotion === true;
  ui.settings.sound = source.sound !== false;
  document.body.dataset.motion = ui.settings.reducedMotion ? 'reduced' : 'full';
  audio.setEnabled(ui.settings.sound);
}

async function readSnapshot() {
  ui.ready = false;
  setBusy(true);
  showBoot('loading');
  let raw;
  try {
    raw = await ui.host.storage.get(STORAGE_KEY);
  } catch (error) {
    showBoot('readError');
    return;
  }
  if (raw === undefined || raw === null) {
    ui.progress = { unlocked: 1, stars: {}, best: {} };
    ui.ready = true;
    hideBoot();
    showMap();
    return;
  }
  let data;
  try {
    data = normalizeSnapshot(raw);
  } catch (error) {
    let guess = 1;
    try {
      const draft = JSON.parse(raw);
      const levelId = Number(draft?.run?.levelId);
      if (Number.isInteger(levelId) && levelById(levelId)) guess = levelId;
    } catch (ignored) { /* the raw value is unreadable; start from the first level */ }
    ui.corruptLevel = guess;
    showBoot('corrupt');
    return;
  }
  ui.progress = data.progress;
  if (data.run) {
    const level = levelById(data.run.levelId);
    try {
      if (!level) throw new Error('UNKNOWN_LEVEL');
      ui.run = restoreRun(level, data.run);
      ui.level = level;
      ui.progress.unlocked = Math.max(ui.progress.unlocked, level.id);
    } catch (error) {
      ui.corruptLevel = level ? level.id : 1;
      ui.run = null;
      showBoot('corrupt');
      return;
    }
  }
  ui.ready = true;
  hideBoot();
  if (ui.run) enterPlay();
  else showMap();
}

function normalizeSnapshot(raw) {
  if (!raw || typeof raw !== 'object' || raw.v !== SNAPSHOT_VERSION) throw new Error('INVALID_SNAPSHOT');
  const progress = raw.progress;
  if (!progress || typeof progress !== 'object') throw new Error('INVALID_SNAPSHOT');
  const unlocked = Math.round(Number(progress.unlocked));
  if (!Number.isFinite(unlocked)) throw new Error('INVALID_SNAPSHOT');
  const stars = {};
  for (const [key, value] of Object.entries(progress.stars || {})) {
    const id = Number(key);
    if (!Number.isInteger(id) || id < 1 || id > LEVEL_COUNT) continue;
    if (!Number.isInteger(value) || value < 0 || value > 3) continue;
    stars[id] = value;
  }
  const best = {};
  for (const [key, value] of Object.entries(progress.best || {})) {
    const id = Number(key);
    if (!Number.isInteger(id) || id < 1 || id > LEVEL_COUNT) continue;
    if (!Number.isFinite(value) || value < 0) continue;
    best[id] = Math.round(value);
  }
  return {
    progress: {
      unlocked: Math.min(LEVEL_COUNT, Math.max(1, unlocked)),
      stars,
      best,
    },
    run: raw.run ?? null,
  };
}

function showBoot(kind) {
  ui.bootKind = kind;
  bootEl.hidden = false;
  bootEl.dataset.kind = kind;
  renderBoot();
}

function renderBoot() {
  const kind = ui.bootKind;
  bootFlower.classList.toggle('is-still', kind !== 'loading');
  bootAction.hidden = true;
  if (kind === 'loading') {
    bootTitle.textContent = t('loading');
    bootText.textContent = t('loadingHint');
    return;
  }
  if (kind === 'readError') {
    bootTitle.textContent = t('readErrorTitle');
    bootText.textContent = t('readErrorText');
    bootAction.hidden = false;
    bootAction.textContent = t('retry');
    return;
  }
  if (kind === 'noHost') {
    bootTitle.textContent = t('noHostTitle');
    bootText.textContent = t('noHostText');
    return;
  }
  if (kind === 'noProtocol') {
    bootTitle.textContent = t('noProtocolTitle');
    bootText.textContent = t('noProtocolText');
    return;
  }
  if (kind === 'corrupt') {
    bootTitle.textContent = t('corruptTitle');
    bootText.textContent = t('corruptText');
    bootAction.hidden = false;
    bootAction.textContent = t('discardRun');
  }
}

function hideBoot() {
  bootEl.hidden = true;
  bootEl.dataset.kind = 'none';
}

function discardCorrupt() {
  hideBoot();
  startLevel(ui.corruptLevel || 1);
}

// ---------------------------------------------------------------- level flow

function newSeed() {
  return ((Date.now() & 0x7fffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

function startLevel(id) {
  const level = levelById(id);
  if (!level) return;
  hideResult();
  hideSheet();
  let run;
  try {
    run = createRun(level, newSeed(), coversFor);
  } catch (error) {
    showToast(t('startFailed'), '', 'warn');
    return;
  }
  ui.level = level;
  ui.run = run;
  ui.result = null;
  ui.selection = null;
  ui.hint = null;
  ui.pendingSpawns.clear();
  clearTiles();
  buildCells();
  renderCovers();
  renderLevelHeader();
  renderHud();
  syncBoard();
  showScreen('play');
  setBusy(false);
  persist();
}

function enterPlay() {
  if (!ui.run || !ui.level) {
    showMap();
    return;
  }
  hideResult();
  showScreen('play');
  renderLevelHeader();
  renderCovers();
  syncBoard();
  renderHud();
  renderSaveChip();
  setBusy(false);
}

function showScreen(name) {
  app.dataset.screen = name;
  playScreen.hidden = name !== 'play';
  mapScreen.hidden = name !== 'map';
}

function showMap() {
  hideSheet();
  hideResult();
  ui.mapOrigin = ui.run ? 'play' : 'boot';
  mapBack.hidden = !ui.run;
  renderMap();
  showScreen('map');
  setBusy(true);
}

function renderMap() {
  const lit = LEVELS.filter(level => level.id <= ui.progress.unlocked).length;
  const totalStars = Object.values(ui.progress.stars).reduce((sum, value) => sum + value, 0);
  mapProgress.textContent = t('mapProgress', { lit, total: LEVEL_COUNT });
  mapStars.textContent = t('mapStars', { stars: totalStars, max: LEVEL_COUNT * 3 });
  mapComplete.hidden = ui.progress.unlocked < LEVEL_COUNT;
  mapComplete.textContent = t('mapComplete');
  mapGrid.innerHTML = LEVELS.map(level => {
    const unlocked = level.id <= ui.progress.unlocked;
    const stars = ui.progress.stars[level.id] || 0;
    const current = ui.run && ui.run.levelId === level.id;
    const starsMarkup = [0, 1, 2].map(index => (
      `<span class="${index < stars ? 'star-on' : 'star-off'}">${icon('star', 12)}</span>`
    )).join('');
    return `<button class="level-card${unlocked ? '' : ' is-locked'}${current ? ' is-current' : ''}"
      data-level="${level.id}" ${unlocked ? '' : 'disabled'}
      aria-label="${escapeHtml(`${t('levelShort', { n: level.id })} ${localizedName(level)} · ${stars}/3`)}">
      <span class="level-medal">${level.id}</span>
      <span class="level-name">${escapeHtml(localizedName(level))}</span>
      <span class="level-stars">${starsMarkup}</span>
      ${current ? `<span class="level-flag">${escapeHtml(t('mapContinue'))}</span>` : ''}
      ${unlocked ? '' : `<span class="level-lock">${icon('lock', 18)}</span>`}
    </button>`;
  }).join('');
}

function chooseLevel(id) {
  if (id > ui.progress.unlocked) return;
  if (ui.run && ui.run.levelId === id) {
    enterPlay();
    return;
  }
  if (ui.run) {
    openConfirm(t('switchTitle'), t('switchText', { n: ui.run.levelId }), () => startLevel(id));
    return;
  }
  startLevel(id);
}

// ------------------------------------------------------------------ rendering

function renderLevelHeader() {
  if (!ui.level) return;
  levelChip.textContent = t('levelShort', { n: ui.level.id });
  levelName.textContent = localizedName(ui.level);
  boardEl.setAttribute('aria-label', t('boardAria', { n: ui.level.id }));
}

function renderHud() {
  if (!ui.run || !ui.level) return;
  const run = ui.run;
  movesValue.textContent = String(Math.max(0, run.movesLeft));
  movesBox.classList.toggle('is-low', run.movesLeft <= 5);
  scoreValue.textContent = String(run.score);
  goalsEl.innerHTML = goalsMarkup(run, ui.level);
}

function goalsMarkup(run, level) {
  const parts = [];
  for (const goal of level.collect || []) {
    const have = Math.min(run.collect[goal.type] || 0, goal.count);
    const done = have >= goal.count;
    parts.push(`<div class="goal${done ? ' is-done' : ''}" role="img" aria-label="${escapeHtml(t('goalCollectAria', {
      piece: pieceLabel(goal.type), have, need: goal.count,
    }))}">
      <span class="goal-icon">${pieceSvg(goal.type, 0)}</span>
      <span class="goal-count">${have}/${goal.count}</span>
    </div>`);
  }
  if (level.moss) {
    const left = Math.max(0, run.mossTotal - run.mossCleared);
    parts.push(`<div class="goal${left === 0 ? ' is-done' : ''}" role="img" aria-label="${escapeHtml(t('goalMossAria', { n: left }))}">
      <span class="goal-icon moss">${mossGoalSvg()}</span>
      <span class="goal-count">${left}</span>
    </div>`);
  }
  return parts.join('');
}

function renderCovers() {
  const run = ui.run;
  for (const cell of cellGrid.children) {
    const r = Number(cell.dataset.r), c = Number(cell.dataset.c);
    const layers = run ? run.covers[r][c] : 0;
    cell.classList.toggle('is-moss', layers > 0);
    const moss = cell.querySelector('.cell-moss');
    if (layers > 0) {
      if (moss.dataset.layers !== String(layers)) {
        moss.innerHTML = mossSvg(layers) + layerBadge(layers);
        moss.dataset.layers = String(layers);
      }
    } else if (moss.dataset.layers) {
      moss.innerHTML = '';
      delete moss.dataset.layers;
    }
  }
}

function faceMarkup(tile) {
  return `<span class="tile-face">${pieceSvg(tile.type, tile.special)}</span>`;
}

function buildTileNode(tile) {
  const node = document.createElement('div');
  node.className = 'tile';
  node.dataset.face = `${tile.type}:${tile.special}`;
  node.innerHTML = faceMarkup(tile);
  return node;
}

function clearTiles() {
  for (const node of tileNodes.values()) node.remove();
  tileNodes.clear();
}

function syncBoard() {
  const run = ui.run;
  if (!run) {
    clearTiles();
    return;
  }
  const present = new Set();
  const newPerColumn = new Map();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const tile = run.board[r][c];
      if (!tile) continue;
      present.add(tile.id);
      if (!tileNodes.has(tile.id)) newPerColumn.set(c, (newPerColumn.get(c) || 0) + 1);
    }
  }
  for (const [id, node] of [...tileNodes]) {
    if (!present.has(id)) {
      node.remove();
      tileNodes.delete(id);
    }
  }
  const fresh = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const tile = run.board[r][c];
      if (!tile) continue;
      let node = tileNodes.get(tile.id);
      const face = `${tile.type}:${tile.special}`;
      if (!node) {
        node = buildTileNode(tile);
        const above = newPerColumn.get(c) || 1;
        const pop = ui.pendingSpawns.has(`${r},${c}`);
        if (pop || reduced()) {
          node.style.transform = `translate3d(${c * CELL}px, ${r * CELL}px, 0)`;
          if (pop) node.classList.add('is-spawned');
        } else {
          node.style.transform = `translate3d(${c * CELL}px, ${(r - above) * CELL}px, 0)`;
          fresh.push({ node, r, c });
        }
        node.dataset.r = r;
        node.dataset.c = c;
        tileLayer.append(node);
        tileNodes.set(tile.id, node);
      } else if (node.dataset.face !== face) {
        node.innerHTML = faceMarkup(tile);
        node.dataset.face = face;
        node.classList.remove('is-transformed');
        void node.offsetWidth;
        node.classList.add('is-transformed');
        node.style.transform = `translate3d(${c * CELL}px, ${r * CELL}px, 0)`;
      } else {
        node.style.transform = `translate3d(${c * CELL}px, ${r * CELL}px, 0)`;
      }
      node.dataset.r = r;
      node.dataset.c = c;
      const cell = cellGrid.children[r * 8 + c];
      if (cell) {
        cell.setAttribute('aria-label', t('tileAria', {
          piece: pieceLabel(tile.type), row: r + 1, col: c + 1,
        }));
      }
    }
  }
  if (fresh.length) {
    requestAnimationFrame(() => {
      for (const item of fresh) {
        item.node.style.transform = `translate3d(${item.c * CELL}px, ${item.r * CELL}px, 0)`;
      }
    });
  }
  paintSelection();
  paintHint();
}

function animateTileOut(tile) {
  const node = tileNodes.get(tile.id);
  if (!node) return;
  tileNodes.delete(tile.id);
  node.classList.add('is-clearing');
  setTimeout(() => node.remove(), 320);
}

function paintSelection() {
  for (const node of tileNodes.values()) {
    const selected = ui.selection
      && Number(node.dataset.r) === ui.selection.r
      && Number(node.dataset.c) === ui.selection.c;
    node.classList.toggle('is-selected', Boolean(selected));
  }
}

function paintHint() {
  for (const node of tileNodes.values()) {
    const r = Number(node.dataset.r), c = Number(node.dataset.c);
    const lit = ui.hint && ((ui.hint.a.r === r && ui.hint.a.c === c) || (ui.hint.b.r === r && ui.hint.b.c === c));
    node.classList.toggle('is-hint', Boolean(lit));
  }
}

function clearSelection() {
  ui.selection = null;
  paintSelection();
}

function clearHint() {
  ui.hint = null;
  paintHint();
}

// -------------------------------------------------------------------- effects

function burst(cleared) {
  if (reduced()) return;
  const colors = ['#e892ab', '#f3cf8a', '#a8cf9a', '#c5a6e6', '#9ad9d2', '#f0b3c4'];
  for (const item of cleared.slice(0, 16)) {
    for (let i = 0; i < 2; i++) {
      const petal = document.createElement('i');
      petal.className = 'petal';
      petal.style.left = `${item.c * CELL + CELL / 2}px`;
      petal.style.top = `${item.r * CELL + CELL / 2}px`;
      petal.style.background = colors[(item.r + item.c + i) % colors.length];
      petal.style.setProperty('--dx', `${(Math.random() - 0.5) * 64}px`);
      petal.style.setProperty('--dy', `${-26 - Math.random() * 46}px`);
      petal.style.setProperty('--spin', `${(Math.random() - 0.5) * 240}deg`);
      fxLayer.append(petal);
      setTimeout(() => petal.remove(), 720);
    }
  }
}

function showScorePop(gain, cleared) {
  if (!cleared.length) return;
  const avgR = cleared.reduce((sum, item) => sum + item.r, 0) / cleared.length;
  const avgC = cleared.reduce((sum, item) => sum + item.c, 0) / cleared.length;
  const pop = document.createElement('span');
  pop.className = 'score-pop';
  pop.textContent = `+${gain}`;
  pop.style.left = `${avgC * CELL + CELL / 2}px`;
  pop.style.top = `${avgR * CELL + CELL / 2}px`;
  fxLayer.append(pop);
  setTimeout(() => pop.remove(), 820);
}

function showSpawnTag(r, c, special) {
  const tag = document.createElement('span');
  tag.className = 'spawn-tag';
  tag.textContent = special === SPECIAL.BOMB
    ? t('spawnBomb')
    : special === SPECIAL.RAINBOW
      ? t('spawnRainbow')
      : special === SPECIAL.COL
        ? t('spawnCol')
        : t('spawnRow');
  tag.style.left = `${c * CELL + CELL / 2}px`;
  tag.style.top = `${r * CELL + 12}px`;
  fxLayer.append(tag);
  setTimeout(() => tag.remove(), 980);
}

function showComboBanner(primary, secondary) {
  if (!primary) return;
  comboBanner.querySelector('strong').textContent = primary;
  comboBanner.querySelector('span').textContent = secondary || '';
  comboBanner.hidden = false;
  comboBanner.classList.remove('is-on');
  void comboBanner.offsetWidth;
  comboBanner.classList.add('is-on');
  clearTimeout(ui.comboTimer);
  ui.comboTimer = setTimeout(() => {
    comboBanner.hidden = true;
    comboBanner.classList.remove('is-on');
  }, 1000);
}

function showToast(title, text, kind) {
  toastTitle.textContent = title;
  toastText.textContent = text || '';
  toastEl.dataset.kind = kind || '';
  toastEl.hidden = false;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2600);
}

function animateScore() {
  scoreValue.classList.remove('is-bump');
  void scoreValue.offsetWidth;
  scoreValue.classList.add('is-bump');
}

// -------------------------------------------------------------- move handling

function cellFromPoint(clientX, clientY) {
  const rect = boardEl.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  if (x < 0 || x >= 1 || y < 0 || y >= 1) return null;
  return { r: Math.floor(y * 8), c: Math.floor(x * 8) };
}

function neighborOf(cell, direction) {
  const delta = {
    up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 },
  }[direction];
  if (!delta) return null;
  const r = cell.r + delta.r, c = cell.c + delta.c;
  if (r < 0 || r >= 8 || c < 0 || c >= 8) return null;
  return { r, c };
}

function handleTap(cell) {
  if (!ui.run) return;
  const selected = ui.selection;
  if (!selected) {
    ui.selection = { ...cell };
    paintSelection();
    audio.tap();
    return;
  }
  if (selected.r === cell.r && selected.c === cell.c) {
    clearSelection();
    return;
  }
  if (areAdjacent(selected, cell)) {
    const from = { ...selected };
    clearSelection();
    void attemptSwap(from, { ...cell });
    return;
  }
  ui.selection = { ...cell };
  paintSelection();
  audio.tap();
}

function pointInsideBoard(clientX, clientY) {
  const rect = boardEl.getBoundingClientRect();
  return clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom;
}

function bindBoardPointer() {
  const cancelDrag = () => { ui.drag = null; };
  boardEl.addEventListener('pointerdown', event => {
    if (ui.busy || !ui.run || !event.isPrimary || event.button !== 0) return;
    if (ui.drag) return;
    const cell = cellFromPoint(event.clientX, event.clientY);
    if (!cell) return;
    event.preventDefault();
    audio.unlock();
    try {
      boardEl.setPointerCapture?.(event.pointerId);
    } catch (error) {
      cancelDrag();
      return;
    }
    ui.drag = {
      id: event.pointerId, start: cell, x: event.clientX, y: event.clientY, fired: false,
    };
  });
  boardEl.addEventListener('pointermove', event => {
    const drag = ui.drag;
    if (!drag || drag.id !== event.pointerId || drag.fired) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) < 14) return;
    drag.fired = true;
    const direction = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? 'right' : 'left')
      : (dy > 0 ? 'down' : 'up');
    const target = neighborOf(drag.start, direction);
    clearSelection();
    if (target) void attemptSwap({ ...drag.start }, target);
  });
  const finish = event => {
    const drag = ui.drag;
    if (!drag || drag.id !== event.pointerId) return;
    ui.drag = null;
    if (drag.fired || event.type !== 'pointerup') return;
    // A press that wanders off the board and releases must not select a cell.
    if (!pointInsideBoard(event.clientX, event.clientY)) return;
    handleTap(drag.start);
  };
  boardEl.addEventListener('pointerup', finish);
  boardEl.addEventListener('pointercancel', finish);
  boardEl.addEventListener('lostpointercapture', cancelDrag);
  boardEl.addEventListener('pointerleave', cancelDrag);
  window.addEventListener('blur', cancelDrag);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelDrag();
  });
}

async function attemptSwap(a, b) {
  if (ui.busy || !ui.run) return;
  const run = ui.run;
  if (!areAdjacent(a, b)) return;
  const tileA = run.board[a.r][a.c];
  const tileB = run.board[b.r][b.c];
  if (!tileA || !tileB) return;
  setBusy(true);
  clearSelection();
  clearHint();
  audio.unlock();
  const kind = specialSwapKind(tileA, tileB);
  swapTiles(run, a, b);
  syncBoard();
  await wait(190);

  if (kind) {
    run.movesLeft -= 1;
    const targetKey = cellKey(run, b.r, b.c);
    const plan = planSpecialSwap(run, a, b, targetKey);
    syncBoard();
    renderHud();
    showComboBanner(comboLabel(kind, tileA, tileB), '');
    audio.combo();
    await wait(150);
    await resolveClear(plan, 0);
    await dropAndRefill();
    await resolveCascades(findGroups(run), []);
    await afterMove();
    return;
  }

  const groups = findGroups(run);
  if (!groups.length) {
    swapTiles(run, a, b);
    syncBoard();
    boardEl.classList.add('is-invalid');
    audio.invalid();
    showToast(t('invalidTitle'), t('invalidText'), 'warn');
    setTimeout(() => boardEl.classList.remove('is-invalid'), 320);
    await wait(330);
    setBusy(false);
    return;
  }
  run.movesLeft -= 1;
  const preferred = [cellKey(run, b.r, b.c), cellKey(run, a.r, a.c)];
  await resolveCascades(groups, preferred);
  await afterMove();
}

function comboLabel(kind, tileA, tileB) {
  if (kind === 'rainbow-color') return t('comboRainbowColor');
  if (kind === 'rainbow-rainbow') return t('comboRainbowRainbow');
  if (kind === 'line-line') return t('comboLineLine');
  if (kind === 'line-bomb') return t('comboLineBomb');
  if (kind === 'bomb-bomb') return t('comboBombBomb');
  if (kind === 'rainbow-special') {
    const other = tileA.special === SPECIAL.RAINBOW ? tileB : tileA;
    return other.special === SPECIAL.BOMB ? t('comboRainbowBomb') : t('comboRainbowLine');
  }
  return '';
}

async function resolveCascades(groups, preferred) {
  let cascade = 0;
  let current = groups;
  while (current && current.length) {
    const plan = planGroups(ui.run, current, cascade === 0 ? preferred : []);
    await resolveClear(plan, cascade);
    await dropAndRefill();
    current = findGroups(ui.run);
    cascade += 1;
    if (cascade > 30) break;
  }
}

async function resolveClear(plan, cascade) {
  const run = ui.run;
  for (const spawn of plan.spawns) ui.pendingSpawns.add(`${spawn.r},${spawn.c}`);
  const coversBefore = run.covers.map(row => row.slice());
  const cleared = applyClear(run, plan.cells, plan.spawns);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (coversBefore[r][c] <= run.covers[r][c]) continue;
      const cell = cellNodes[r * 8 + c];
      cell.classList.add('is-peeled');
      setTimeout(() => cell.classList.remove('is-peeled'), 420);
    }
  }
  for (const item of cleared) animateTileOut(item.tile);
  for (const spawn of plan.spawns) showSpawnTag(spawn.r, spawn.c, spawn.special);
  burst(cleared);
  const gain = plan.cells.size * 40 * (cascade + 1)
    + plan.spawns.length * 120
    + plan.activated.length * 80;
  run.score += gain;
  renderCovers();
  syncBoard();
  renderHud();
  showScorePop(gain, cleared);
  animateScore();
  audio.match(cascade);
  if (plan.spawns.length || plan.activated.length) audio.special();
  if (cascade >= 1) showComboBanner(t('combo', { n: cascade + 1 }), '');
  ui.pendingSpawns.clear();
  await wait(240);
}

async function dropAndRefill() {
  applyGravity(ui.run);
  syncBoard();
  renderHud();
  await wait(300);
}

async function afterMove() {
  renderHud();
  if (goalsMet(ui.run, ui.level)) {
    finishLevel(true);
    return;
  }
  if (ui.run.movesLeft <= 0) {
    finishLevel(false);
    return;
  }
  if (!findHint(ui.run, ui.level)) {
    const ok = await autoShuffle();
    if (!ok) return;
  }
  setBusy(false);
  persist();
}

async function autoShuffle() {
  showToast(t('shuffleTitle'), t('shuffleText'));
  boardEl.classList.add('is-shuffling');
  await wait(240);
  let ok = reshuffle(ui.run);
  if (!ok) ok = regenerateBoard(ui.run);
  boardEl.classList.remove('is-shuffling');
  if (!ok) {
    showToast(t('shuffleFailed'), '', 'warn');
    finishLevel(false);
    return false;
  }
  syncBoard();
  renderCovers();
  await wait(260);
  return true;
}

function useHint() {
  if (ui.busy || !ui.run) return;
  const hint = findHint(ui.run, ui.level);
  if (!hint) {
    void (async () => {
      setBusy(true);
      const ok = await autoShuffle();
      if (ok) {
        setBusy(false);
        persist();
      }
    })();
    return;
  }
  ui.hint = hint;
  paintHint();
  audio.tap();
  showToast(t('hintToast'));
  clearTimeout(ui.hintTimer);
  ui.hintTimer = setTimeout(() => {
    ui.hint = null;
    paintHint();
  }, 2800);
}

// ------------------------------------------------------------------- results

function starsFor(run) {
  if (run.startMoves <= 0) return 1;
  const ratio = run.movesLeft / run.startMoves;
  if (ratio >= 0.3) return 3;
  if (ratio >= 0.12) return 2;
  return 1;
}

function finishLevel(won) {
  setBusy(true);
  const run = ui.run;
  const level = ui.level;
  if (!run || !level) return;
  const stars = won ? starsFor(run) : 0;
  const previousBest = ui.progress.best[level.id] || 0;
  ui.result = {
    won,
    stars,
    score: run.score,
    best: Math.max(previousBest, run.score),
    levelId: level.id,
    levelName: localizedName(level),
    movesLeft: run.movesLeft,
  };
  if (won) {
    ui.progress.stars[level.id] = Math.max(ui.progress.stars[level.id] || 0, stars);
    ui.progress.best[level.id] = Math.max(previousBest, run.score);
    ui.progress.unlocked = Math.max(ui.progress.unlocked, Math.min(LEVEL_COUNT, level.id + 1));
  }
  ui.run = null;
  persist();
  audio[won ? 'win' : 'lose']();
  announcer.textContent = won ? t('winTitle') : t('loseTitle');
  renderResultContent();
  resultScrim.hidden = false;
}

function renderResultContent() {
  const result = ui.result;
  if (!result) return;
  resultEyebrow.textContent = `${t('levelShort', { n: result.levelId })} · ${result.levelName}`;
  resultTitle.textContent = result.won ? t('winTitle') : t('loseTitle');
  resultText.textContent = result.won ? t('winText') : t('loseText');
  resultRule.textContent = result.won ? t('starRule') : '';
  resultStars.innerHTML = [0, 1, 2].map(index => {
    const on = index < result.stars;
    return `<span class="star${on ? ' is-on' : ''}" style="animation-delay:${index * 90}ms">${icon('star', 38)}</span>`;
  }).join('');
  resultScore.textContent = String(result.score);
  resultBest.textContent = String(result.best);

  const isLast = result.levelId >= LEVEL_COUNT;
  const actions = [];
  if (result.won && !isLast) {
    actions.push(`<div class="row"><button class="primary" data-action="next">${escapeHtml(t('nextLevel'))}</button>
      <button class="secondary" data-action="retry">${escapeHtml(t('playAgain'))}</button></div>`);
  } else if (result.won && isLast) {
    actions.push(`<button class="primary" data-action="retry">${escapeHtml(t('playAgain'))}</button>`);
  } else {
    actions.push(`<div class="row"><button class="primary" data-action="retry">${escapeHtml(t('playAgain'))}</button>
      <button class="secondary" data-action="map">${escapeHtml(t('toMap'))}</button></div>`);
  }
  if (result.won && isLast) actions.push(`<p class="result-rule">${escapeHtml(t('allDone'))}</p>`);
  if (result.won && !isLast) actions.push(`<button class="ghost" data-action="map">${escapeHtml(t('toMap'))}</button>`);
  resultActions.innerHTML = actions.join('');
}

function hideResult() {
  resultScrim.hidden = true;
}

function handleResultAction(action) {
  const result = ui.result;
  if (!result) return;
  if (action === 'next') startLevel(Math.min(LEVEL_COUNT, result.levelId + 1));
  else if (action === 'retry') startLevel(result.levelId);
  else if (action === 'map') showMap();
}

// --------------------------------------------------------------------- sheets

function openSheet(title, bodyHtml, actions) {
  sheetEyebrow.textContent = title;
  sheetBody.innerHTML = bodyHtml + (actions || '');
  sheetScrim.hidden = false;
}

function hideSheet() {
  sheetScrim.hidden = true;
}

function openConfirm(title, text, onConfirm) {
  openSheet(title, `<div class="help-block"><p>${escapeHtml(text)}</p></div>`,
    `<div class="sheet-actions">
      <button class="primary" data-sheet-action="confirm">${escapeHtml(t('confirmRestart'))}</button>
      <button class="ghost" data-sheet-action="cancel">${escapeHtml(t('cancel'))}</button>
    </div>`);
  ui.confirmAction = onConfirm;
}

function openGuide() {
  const blocks = [
    ['helpGoalTitle', 'helpGoalText'],
    ['helpMatchTitle', 'helpMatchText'],
    ['helpSpecialTitle', 'helpSpecialText'],
    ['helpMossTitle', 'helpMossText'],
    ['helpStarTitle', 'helpStarText'],
    ['helpSaveTitle', 'helpSaveText'],
  ].map(([title, text]) => `<div class="help-block"><h3>${escapeHtml(t(title))}</h3><p>${escapeHtml(t(text))}</p></div>`).join('');
  const actions = `<div class="sheet-actions">
    <button class="secondary" data-sheet-action="restart">${escapeHtml(t('restart'))}</button>
    <button class="secondary" data-sheet-action="map">${escapeHtml(t('backToMap'))}</button>
    <p class="foot-note">${escapeHtml(t('settingsNote'))}</p>
  </div>`;
  openSheet(t('menuTitle'), blocks, actions);
  sheetScrim.querySelector('.sheet').scrollTop = 0;
}

function openRestartConfirm() {
  if (!ui.run) return;
  openConfirm(t('restartTitle'), t('restartText'), () => startLevel(ui.level.id));
}

// --------------------------------------------------------------------- events

function bindEvents() {
  bindBoardPointer();

  $('head-map').addEventListener('click', () => { if (!ui.busy) showMap(); });
  $('tray-map').addEventListener('click', () => { if (!ui.busy) showMap(); });
  $('head-menu').addEventListener('click', () => { if (!ui.busy) openGuide(); });
  $('restart-button').addEventListener('click', () => { if (!ui.busy) openRestartConfirm(); });
  $('hint-button').addEventListener('click', () => useHint());
  mapBack.addEventListener('click', () => {
    if (ui.run) enterPlay();
  });

  mapGrid.addEventListener('click', event => {
    const card = event.target.closest('[data-level]');
    if (!card || card.disabled) return;
    chooseLevel(Number(card.dataset.level));
  });

  saveChip.addEventListener('click', () => {
    // A manual save must never snapshot a falling or resolving board.
    if (ui.busy || ui.saveStatus === 'saving' || !ui.host) return;
    persist();
  });

  sheetScrim.addEventListener('click', event => {
    if (event.target === sheetScrim) hideSheet();
  });
  $('sheet-close').addEventListener('click', hideSheet);
  sheetBody.addEventListener('click', event => {
    const button = event.target.closest('[data-sheet-action]');
    if (!button) return;
    const action = button.dataset.sheetAction;
    if (action === 'cancel') {
      hideSheet();
      return;
    }
    if (action === 'confirm') {
      const callback = ui.confirmAction;
      hideSheet();
      ui.confirmAction = null;
      if (callback) callback();
      return;
    }
    if (action === 'restart') {
      hideSheet();
      openRestartConfirm();
      return;
    }
    if (action === 'map') {
      hideSheet();
      showMap();
    }
  });

  resultActions.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    handleResultAction(button.dataset.action);
  });

  bootAction.addEventListener('click', () => {
    if (ui.bootKind === 'readError') void readSnapshot();
    else if (ui.bootKind === 'corrupt') discardCorrupt();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) persistOnDispose();
  });
}

// ----------------------------------------------------------------------- start

void bootApp();
