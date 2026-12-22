// 应用入口：视图切换、输入、音频时钟循环、暂停恢复、成绩与设置的持久化。

import { SONGS, composeSong, formatDuration } from './music/songs.mjs';
import { renderSongAudio } from './music/synth.mjs';
import { AudioEngine } from './music/player.mjs';
import { buildChart } from './game/chart.mjs';
import { Engine } from './game/engine.mjs';
import { Renderer } from './game/renderer.mjs';
import { STORAGE_KEY, freshSnapshot, parseSnapshot, recordOf, applyResult } from './storage.mjs';
import { t, setLocale, currentLocale } from './i18n.mjs';

const host = window.elyaPet;
const $ = (id) => document.getElementById(id);
const KEY_LANES = {
  KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
  ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
};
const ICONS = {
  gear: '<path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.05A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.05A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.05A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.05a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.05a1.7 1.7 0 0 0-1.55 1Z"/>',
  help: '<circle cx="12" cy="12" r="8.4"/><path d="M9.8 9.3a2.3 2.3 0 1 1 3.4 2.1c-.8.4-1.2 1-1.2 1.9"/><path d="M12 16.8h.01"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  pause: '<path d="M9.5 5.5v13M14.5 5.5v13"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
};

const state = {
  host,
  ready: false,
  storageReady: false,
  snapshot: freshSnapshot(),
  hostSettings: { countdown: true, reduceMotion: false },
  view: 'home',
  audio: new AudioEngine(),
  buffers: new Map(),
  renders: new Map(),
  compositions: new Map(),
  token: 0,
  session: null,
  saveBlocked: false,
  saving: null,
  savePending: false,
  saveTimer: null,
  saveState: 'saved',
  toastTimer: null,
  resetArmed: false,
};

const renderer = new Renderer($('board'));

function compositionOf(song) {
  const cached = state.compositions.get(song.id);
  if (cached) return cached;
  const composition = composeSong(song);
  state.compositions.set(song.id, composition);
  return composition;
}

function group(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function percent(value) {
  return `${(Math.max(0, Math.min(1, value)) * 100).toFixed(2)}%`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function actionButton(label, kind, onClick) {
  const node = el('button', `cta ${kind || ''}`.trim(), label);
  node.type = 'button';
  node.dataset.elyaHit = 'interactive';
  node.addEventListener('click', onClick);
  return node;
}

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

function surface() {
  // 握手完成前宿主还没有交互面，此时上报没有意义。
  if (!state.ready) return;
  if (host?.invalidateInteractionSurface) host.invalidateInteractionSurface();
}

function toast(message) {
  clearTimeout(state.toastTimer);
  const node = $('toast');
  node.textContent = message;
  node.hidden = false;
  state.toastTimer = setTimeout(() => { node.hidden = true; }, 4200);
}

// ---------- 本地化 ----------

function localizeStatic() {
  document.querySelectorAll('[data-text]').forEach((node) => { node.textContent = t(node.dataset.text); });
  document.querySelectorAll('[data-label]').forEach((node) => {
    const label = t(node.dataset.label);
    node.setAttribute('aria-label', label);
    node.title = label;
  });
  document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
  document.documentElement.lang = currentLocale;
  $('stage-hint').textContent = t('keysHint');
  $('brand-latin').textContent = t('brandLatin');
}

function songTitle(song) {
  return song.title[currentLocale] || song.title.en;
}

function songGenre(song) {
  return song.genre[currentLocale] || song.genre.en;
}

function difficultyLabel(difficulty) {
  return t(difficulty === 'standard' ? 'playStandard' : 'playExpert');
}

// ---------- 主页 ----------

function renderHome() {
  const list = $('song-list');
  list.replaceChildren();
  for (const [index, song] of SONGS.entries()) {
    const item = el('li', 'song');
    const head = el('div', 'song-head');
    head.append(el('span', 'song-index', String(index + 1).padStart(2, '0')));
    const copy = el('div', 'song-copy');
    copy.append(el('strong', 'song-title', songTitle(song)));
    const composition = compositionOf(song);
    copy.append(el('small', 'song-meta', `${songGenre(song)} · ${t('songMeta', { bpm: song.bpm, time: formatDuration(composition.duration) })}`));
    head.append(copy);
    item.append(head);

    const diffs = el('div', 'song-diffs');
    for (const difficulty of ['standard', 'expert']) {
      const record = recordOf(state.snapshot, song.id, difficulty);
      const node = el('button', 'diff');
      node.type = 'button';
      node.dataset.elyaHit = 'interactive';
      node.append(el('span', 'diff-name', difficultyLabel(difficulty)));
      node.append(el('small', 'diff-best', record ? `${t('best')} ${group(record.score)} · ${record.grade}` : t('noRecord')));
      node.addEventListener('click', () => { void startSong(song.id, difficulty); });
      diffs.append(node);
    }
    item.append(diffs);
    list.append(item);
  }
  $('home-stats').textContent = `${t('totalPlays', { count: state.snapshot.plays })} · ${t('songCount', { count: SONGS.length })}`;
  // 选曲卡片是重建的 DOM，必须让宿主重新采集命中区域，否则按钮位置会停留在旧节点上。
  surface();
}

// ---------- 视图 ----------

function showView(name) {
  state.view = name;
  $('home').hidden = name !== 'home';
  $('play').hidden = name !== 'play';
  if (name === 'play') {
    requestAnimationFrame(() => { renderer.resize(); surface(); });
  }
  surface();
}

function hideOverlay() {
  const overlay = $('overlay');
  overlay.hidden = true;
  overlay.replaceChildren();
  surface();
}

function showOverlay(panel) {
  const overlay = $('overlay');
  overlay.replaceChildren(panel);
  overlay.hidden = false;
  surface();
}

function panelShell(className) {
  const panel = el('div', `panel ${className || ''}`.trim());
  return panel;
}

// ---------- 音频与成绩保存 ----------

async function connectHost() {
  if (!host) {
    $('home-notice').textContent = t('noHost');
    $('home-notice').hidden = false;
    return;
  }
  try {
    await host.whenReady();
  } catch (error) {
    $('home-notice').textContent = t('protocolUnsupported');
    $('home-notice').hidden = false;
    return;
  }
  setLocale(host.locale);
  localizeStatic();
  renderHome();

  if (host.setHostPresentation) host.setHostPresentation({ bubble: false, voice: false });
  if (host.onLocaleChange) {
    host.onLocaleChange((locale) => {
      setLocale(locale);
      localizeStatic();
      renderHome();
      if (state.view === 'play' && state.session) {
        $('play-song').textContent = songTitle(state.session.song);
        $('play-diff').textContent = difficultyLabel(state.session.difficulty);
      }
      const sheet = $('sheet');
      if (sheet.open) {
        if (sheet.dataset.kind === 'settings') openSettings();
        else if (sheet.dataset.kind === 'help') openHelp();
      }
    });
  }
  if (host.onSettingsChange) host.onSettingsChange((settings) => applyHostSettings(settings || {}));
  applyHostSettings(host.settings || {});

  if (host.onLifecycle) {
    host.onLifecycle((event) => {
      if (event.type === 'hidden' || event.type === 'paused') pauseSong();
      else if (event.type === 'shown' || event.type === 'resumed') surface();
    });
  }
  if (host.onDispose) {
    host.onDispose(() => {
      stopSession();
      void flushSave();
    });
  }

  const protocol = host.protocol;
  const hasStorage = Boolean(host.storage) && protocol?.version === 2
    && Array.isArray(protocol.api)
    && protocol.api.some((entry) => entry.path === 'storage.get')
    && protocol.api.some((entry) => entry.path === 'storage.set');
  if (!hasStorage) {
    $('home-notice').textContent = t('protocolUnsupported');
    $('home-notice').hidden = false;
    return;
  }
  state.storageReady = true;
  $('home-notice').hidden = true;
  await loadSnapshot();
}

function applyHostSettings(settings) {
  state.hostSettings.countdown = settings.countdown !== false;
  state.hostSettings.reduceMotion = settings.reduceMotion === true;
  document.body.dataset.motion = state.hostSettings.reduceMotion ? 'reduced' : 'full';
  renderSettingsSheet();
}

function applyAudioSettings() {
  state.audio.setVolume(state.snapshot.settings.volume);
}

async function loadSnapshot() {
  let raw;
  try {
    raw = await host.storage.get(STORAGE_KEY);
  } catch (error) {
    state.saveBlocked = true;
    setSaveState('blocked', error);
    toast(t('readFailed'));
    return;
  }
  if (raw === undefined) {
    state.snapshot = freshSnapshot();
    setSaveState('saved');
    return;
  }
  try {
    state.snapshot = parseSnapshot(raw);
    setSaveState('saved');
  } catch (error) {
    state.snapshot = freshSnapshot();
    state.saveBlocked = true;
    setSaveState('blocked', error);
    toast(t('corrupt'));
  }
  applyAudioSettings();
  renderHome();
}

function setSaveState(next, error) {
  state.saveState = next;
  const node = $('save-state');
  node.dataset.state = next;
  const labels = { saved: 'saved', saving: 'saving', failed: 'saveFailed', blocked: 'saveBlocked', off: 'saveOff' };
  const label = t(labels[next] || 'saved');
  if (node.textContent !== label) {
    node.textContent = label;
    surface();
  }
  node.title = error ? String(error.code || error.message || '') : '';
}

function scheduleSave(immediate = false) {
  if (!state.storageReady || state.saveBlocked) return;
  if (state.saveTimer) clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    state.saveTimer = null;
    void flushSave();
  }, immediate ? 0 : 480);
}

async function flushSave() {
  if (!state.storageReady || state.saveBlocked) return;
  if (state.saving) {
    state.savePending = true;
    return state.saving;
  }
  setSaveState('saving');
  state.saving = (async () => {
    try {
      await host.storage.set(STORAGE_KEY, JSON.parse(JSON.stringify(state.snapshot)));
      setSaveState('saved');
    } catch (error) {
      state.saveBlocked = true;
      setSaveState('failed', error);
      toast(t('saveErrorToast', { reason: error.code || error.message || 'STORAGE' }));
    } finally {
      state.saving = null;
    }
  })();
  await state.saving;
  if (state.savePending) {
    state.savePending = false;
    if (!state.saveBlocked) await flushSave();
  }
}

function retrySave() {
  if (!state.storageReady) return;
  if (state.saveState !== 'failed') return;
  state.saveBlocked = false;
  void flushSave();
}

// ---------- 输入 ----------

function buildLanes() {
  const lanes = $('lanes');
  lanes.replaceChildren();
  for (let lane = 0; lane < 4; lane += 1) {
    const node = el('div', 'lane');
    node.dataset.lane = String(lane);
    node.dataset.elyaHit = 'interactive';
    node.addEventListener('pointerdown', (event) => onPointerDown(event, lane));
    node.addEventListener('lostpointercapture', onLostCapture);
    lanes.append(node);
  }
}

function onPointerDown(event, lane) {
  const session = state.session;
  if (!session || session.mode !== 'running') return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  if (session.pointers.has(event.pointerId)) return;
  try {
    event.currentTarget.setPointerCapture(event.pointerId);
  } catch (error) {
    // 指针已失效时浏览器拒绝捕获；仍按轨道归属记录，抬起时由 pointerup 收尾。
    if (!(error instanceof DOMException)) throw error;
  }
  session.pointers.set(event.pointerId, lane);
  pressLane(lane, `p${event.pointerId}`);
}

// 捕获丢失与 pointerup 一样收尾：手指被系统取消、窗口切换或元素被遮挡时
// 不能留下一直按住的轨道。
function onLostCapture(event) {
  const session = state.session;
  if (!session) return;
  const lane = session.pointers.get(event.pointerId);
  if (lane === undefined) return;
  session.pointers.delete(event.pointerId);
  releaseLane(lane, `p${event.pointerId}`);
}

function onPointerRelease(event) {
  const session = state.session;
  if (!session) return;
  const lane = session.pointers.get(event.pointerId);
  if (lane === undefined) return;
  session.pointers.delete(event.pointerId);
  releaseLane(lane, `p${event.pointerId}`);
}

function pressLane(lane, source) {
  const session = state.session;
  if (!session || session.mode !== 'running') return;
  if (session.laneSource[lane]) return;
  session.laneSource[lane] = source;
  renderer.press(lane);
  const judgeTime = Math.max(0, state.audio.position() - state.snapshot.settings.offsetMs / 1000);
  handleResult(session.engine.press(lane, judgeTime));
}

function releaseLane(lane, source) {
  const session = state.session;
  if (!session) return;
  if (session.laneSource[lane] !== source) return;
  session.laneSource[lane] = null;
  if (session.mode !== 'running') return;
  const judgeTime = Math.max(0, state.audio.position() - state.snapshot.settings.offsetMs / 1000);
  const result = session.engine.release(lane, judgeTime);
  if (result) handleResult(result);
}

function clearInputs(session) {
  session.laneSource = [null, null, null, null];
  session.pointers.clear();
  session.keys.clear();
}

function handleResult(result) {
  if (!result) return;
  if (result.kind === 'empty') return;
  if (result.kind === 'held') return;
  renderer.judge(result.kind, result.lane);
  if (result.kind !== 'miss' && state.snapshot.settings.hitSound) void state.audio.playHit(result.kind);
  updateHud();
}

function onKeyDown(event) {
  if (event.code === 'Escape') {
    if ($('sheet').open) { closeSheet(); return; }
    if (state.view === 'play' && state.session) { togglePause(); return; }
    return;
  }
  if (event.repeat) return;
  if (state.view !== 'play' || !state.session) return;
  if (event.code === 'Space') {
    event.preventDefault();
    togglePause();
    return;
  }
  const lane = KEY_LANES[event.code];
  if (lane === undefined) return;
  event.preventDefault();
  if (state.session.keys.has(event.code)) return;
  state.session.keys.add(event.code);
  pressLane(lane, event.code);
}

function onKeyUp(event) {
  if (state.view !== 'play' || !state.session) return;
  const lane = KEY_LANES[event.code];
  if (lane === undefined) return;
  state.session.keys.delete(event.code);
  releaseLane(lane, event.code);
}

// ---------- 游玩流程 ----------

async function loadBuffer(song, composition) {
  const cached = state.buffers.get(song.id);
  if (cached) {
    state.buffers.delete(song.id);
    state.buffers.set(song.id, cached);
    return cached;
  }
  let pending = state.renders.get(song.id);
  if (!pending) {
    pending = renderSongAudio(composition, 44100).then((buffer) => buffer);
    state.renders.set(song.id, pending);
    pending.catch(() => {}).finally(() => state.renders.delete(song.id));
  }
  const buffer = await pending;
  state.buffers.set(song.id, buffer);
  while (state.buffers.size > 2) state.buffers.delete(state.buffers.keys().next().value);
  return buffer;
}

async function startSong(songId, difficulty) {
  const song = SONGS.find((item) => item.id === songId);
  if (!song) return;
  const token = (state.token += 1);
  stopSession();
  state.snapshot.selection = { songId, difficulty };
  scheduleSave();

  showView('play');
  $('play-song').textContent = songTitle(song);
  $('play-diff').textContent = difficultyLabel(difficulty);
  $('hud-score').textContent = '0';
  $('hud-acc').textContent = '100.00%';
  $('hud-judged').textContent = '';
  $('progress-fill').style.width = '0%';
  showLoadingPanel(token);

  try {
    await state.audio.ensureRunning();
    if (token !== state.token) return;
    const composition = compositionOf(song);
    const chart = buildChart(composition, difficulty);
    const buffer = await loadBuffer(song, composition);
    if (token !== state.token) return;
    beginSession(song, difficulty, composition, chart, buffer, token);
  } catch (error) {
    if (token !== state.token) return;
    showStartError(error, token);
  }
}

function beginSession(song, difficulty, composition, chart, buffer, token) {
  const session = {
    token,
    song,
    difficulty,
    composition,
    chart,
    buffer,
    engine: new Engine(chart),
    mode: 'countdown',
    frozen: 0,
    raf: 0,
    countdownTimer: null,
    laneSource: [null, null, null, null],
    pointers: new Map(),
    keys: new Set(),
  };
  state.session = session;
  renderer.begin(chart, session.engine, composition.beatDur);
  renderer.resize();
  drawFrozen(session);
  if (state.hostSettings.countdown) runCountdown(session, 0, 3);
  else beginPlayback(session, 0);
}

function drawFrozen(session) {
  renderer.draw(session.frozen, {
    reduceMotion: state.hostSettings.reduceMotion,
    speed: state.snapshot.settings.speed,
    progress: session.composition.duration ? session.frozen / session.composition.duration : 0,
  });
}

function runCountdown(session, offset, steps) {
  session.mode = 'countdown';
  session.frozen = offset;
  let remaining = steps;
  const tick = () => {
    if (state.session !== session) return;
    if (remaining > 0) {
      showCountdownPanel(remaining, session);
      remaining -= 1;
      session.countdownTimer = setTimeout(tick, 620);
      return;
    }
    showCountdownPanel(0, session);
    session.countdownTimer = setTimeout(() => {
      if (state.session !== session) return;
      hideOverlay();
      beginPlayback(session, offset);
    }, 380);
  };
  tick();
}

function beginPlayback(session, offset) {
  hideOverlay();
  state.audio.play(session.buffer, offset);
  session.mode = 'running';
  session.frozen = offset;
  startLoop(session);
}

function startLoop(session) {
  cancelAnimationFrame(session.raf);
  const step = () => {
    if (state.session !== session) return;
    session.raf = requestAnimationFrame(step);
    tick(session);
  };
  session.raf = requestAnimationFrame(step);
}

function tick(session) {
  let now = session.frozen;
  if (session.mode === 'running') {
    now = state.audio.position();
    const judgeTime = Math.max(0, now - state.snapshot.settings.offsetMs / 1000);
    for (const result of session.engine.update(judgeTime)) handleResult(result);
    const progress = Math.min(1, now / session.composition.duration);
    $('progress-fill').style.width = `${(progress * 100).toFixed(2)}%`;
    updateHud();
    if (now >= session.chart.endTime) {
      finishSong(session);
      return;
    }
  }
  renderer.draw(now, {
    reduceMotion: state.hostSettings.reduceMotion,
    speed: state.snapshot.settings.speed,
    progress: session.composition.duration ? now / session.composition.duration : 0,
  });
}

function updateHud() {
  const session = state.session;
  if (!session) return;
  const engine = session.engine;
  const score = group(engine.score);
  if ($('hud-score').textContent !== score) $('hud-score').textContent = score;
  const accuracy = percent(engine.accuracy);
  if ($('hud-acc').textContent !== accuracy) $('hud-acc').textContent = accuracy;
  const judged = t('judgedCount', { judged: engine.judgedUnits, total: engine.totalUnits });
  if ($('hud-judged').textContent !== judged) $('hud-judged').textContent = judged;
}

function finishSong(session) {
  if (session.mode !== 'running') return;
  session.mode = 'result';
  cancelAnimationFrame(session.raf);
  for (const result of session.engine.update(session.chart.endTime + 0.2)) handleResult(result);
  state.audio.stop();
  clearInputs(session);
  const stats = session.engine.summary();
  const { record, isNew } = applyResult(state.snapshot, session.song.id, session.difficulty, stats);
  renderHome();
  void scheduleSave(true);
  showResultPanel(session, stats, record, isNew);
}

function pauseSong() {
  const session = state.session;
  if (!session) return;
  if (session.mode === 'countdown') {
    clearTimeout(session.countdownTimer);
    session.mode = 'paused';
    clearInputs(session);
    cancelAnimationFrame(session.raf);
    showPausePanel();
    drawFrozen(session);
    return;
  }
  if (session.mode !== 'running') return;
  session.frozen = state.audio.pause();
  session.mode = 'paused';
  clearInputs(session);
  for (const result of session.engine.releaseHeld()) renderer.judge(result.kind, result.lane);
  cancelAnimationFrame(session.raf);
  showPausePanel();
  updateHud();
  renderer.draw(session.frozen, {
    reduceMotion: state.hostSettings.reduceMotion,
    speed: state.snapshot.settings.speed,
    progress: session.composition.duration ? session.frozen / session.composition.duration : 0,
  });
}

async function resumeSong() {
  const session = state.session;
  if (!session || session.mode !== 'paused') return;
  try {
    await state.audio.ensureRunning();
  } catch (error) {
    toast(t('audioErrorToast', { reason: error.code || error.message || 'AUDIO' }));
    return;
  }
  if (state.session !== session) return;
  const offset = Math.max(0, session.frozen - 0.9);
  runCountdown(session, offset, 3);
}

function restartSong() {
  const session = state.session;
  if (!session) return;
  const { id } = session.song;
  const { difficulty } = session;
  stopSession();
  void startSong(id, difficulty);
}

function togglePause() {
  const session = state.session;
  if (!session) {
    if (state.view === 'play') quitSong();
    return;
  }
  if (session.mode === 'running' || session.mode === 'countdown') pauseSong();
  else if (session.mode === 'paused') void resumeSong();
}

function stopSession() {
  const session = state.session;
  if (!session) return;
  cancelAnimationFrame(session.raf);
  clearTimeout(session.countdownTimer);
  state.audio.stop();
  state.session = null;
  hideOverlay();
}

function quitSong() {
  state.token += 1;
  stopSession();
  hideOverlay();
  showView('home');
  renderHome();
}

// ---------- 覆盖层 ----------

function showLoadingPanel(token) {
  const panel = panelShell('panel-loading');
  panel.append(el('div', 'spinner'));
  panel.append(el('h2', 'panel-title', t('synthesizing')));
  panel.append(el('p', 'panel-line', t('synthHint')));
  const actions = el('div', 'panel-actions');
  actions.append(actionButton(t('back'), '', () => {
    if (token !== state.token) return;
    state.token += 1;
    showView('home');
    hideOverlay();
  }));
  panel.append(actions);
  showOverlay(panel);
}

function showStartError(error, token) {
  const reason = error?.code || error?.message || 'ERROR';
  const panel = panelShell('panel-error');
  panel.append(el('h2', 'panel-title', t('errorTitle')));
  const message = reason === 'AUDIO_BLOCKED' ? t('audioBlocked')
    : reason === 'AUDIO_UNSUPPORTED' ? t('audioUnsupported')
      : t('renderFailed', { reason });
  panel.append(el('p', 'panel-line', message));
  const actions = el('div', 'panel-actions');
  actions.append(actionButton(t('retry'), 'primary', () => {
    if (token !== state.token) return;
    const selection = state.snapshot.selection;
    void startSong(selection.songId, selection.difficulty);
  }));
  actions.append(actionButton(t('backToSongs'), '', () => {
    state.token += 1;
    hideOverlay();
    showView('home');
  }));
  panel.append(actions);
  showOverlay(panel);
}

function showCountdownPanel(remaining, session) {
  const panel = panelShell('panel-countdown');
  panel.append(el('small', 'countdown-song', `${songTitle(session.song)} · ${difficultyLabel(session.difficulty)}`));
  panel.append(el('strong', 'countdown-value', remaining > 0 ? String(remaining) : t('go')));
  showOverlay(panel);
}

function showPausePanel() {
  const panel = panelShell('panel-pause');
  panel.append(el('h2', 'panel-title', t('pausedTitle')));
  panel.append(el('p', 'panel-line', t('pausedHint')));
  panel.append(el('p', 'panel-hint', t('resumeHint')));
  const actions = el('div', 'panel-actions');
  actions.append(actionButton(t('resume'), 'primary', () => { void resumeSong(); }));
  actions.append(actionButton(t('restart'), '', restartSong));
  actions.append(actionButton(t('quit'), '', quitSong));
  panel.append(actions);
  showOverlay(panel);
}

function showResultPanel(session, stats, record, isNew) {
  const panel = panelShell('panel-result');
  panel.append(el('small', 'result-song', t('resultOf', { song: songTitle(session.song), difficulty: difficultyLabel(session.difficulty) })));
  const gradeRow = el('div', 'result-grade');
  gradeRow.append(el('strong', '', stats.grade));
  gradeRow.append(el('span', '', t('grade')));
  panel.append(gradeRow);
  panel.append(el('div', 'result-score', group(stats.score)));

  const tags = el('div', 'result-tags');
  if (isNew) tags.append(el('span', 'tag tag-new', t('newRecord')));
  if (stats.fullCombo) tags.append(el('span', 'tag', t('fullCombo')));
  if (stats.allPerfect) tags.append(el('span', 'tag', t('allPerfect')));
  if (!tags.childElementCount) tags.append(el('span', 'tag tag-plain', t('best') + ' ' + group(record.score)));
  panel.append(tags);

  const grid = el('dl', 'result-stats');
  const rows = [
    ['perfect', t('perfect'), String(stats.perfect)],
    ['good', t('good'), String(stats.good)],
    ['miss', t('miss'), String(stats.miss)],
    ['combo', t('maxCombo'), String(stats.maxCombo)],
    ['accuracy', t('accuracy'), percent(stats.accuracy)],
  ];
  for (const [kind, label, value] of rows) {
    const cell = el('div', `stat stat-${kind}`);
    cell.append(el('dt', '', label));
    cell.append(el('dd', '', value));
    grid.append(cell);
  }
  panel.append(grid);

  const actions = el('div', 'panel-actions');
  actions.append(actionButton(t('retrySong'), 'primary', () => {
    const { id } = session.song;
    const { difficulty } = session;
    stopSession();
    void startSong(id, difficulty);
  }));
  actions.append(actionButton(t('backToSongs'), '', quitSong));
  panel.append(actions);
  showOverlay(panel);
}

// ---------- 设置与玩法 ----------

function openSheet(titleKey, build) {
  $('sheet-title').textContent = t(titleKey);
  const body = $('sheet-body');
  body.replaceChildren();
  build(body);
  if (!$('sheet').open) $('sheet').showModal();
  surface();
}

function closeSheet() {
  if ($('sheet').open) $('sheet').close();
  surface();
}

function renderSettingsSheet() {
  if (!$('sheet').open || $('sheet').dataset.kind !== 'settings') return;
  openSheet('settingsTitle', buildSettings);
}

function buildSettings(body) {
  const sheet = $('sheet');
  sheet.dataset.kind = 'settings';
  const settings = state.snapshot.settings;

  const volumeRow = el('div', 'field');
  volumeRow.append(el('label', 'field-label', t('volume')));
  const volume = el('input', 'range');
  volume.type = 'range';
  volume.min = '0';
  volume.max = '100';
  volume.step = '1';
  volume.value = String(Math.round(settings.volume * 100));
  const volumeValue = el('output', 'field-value', `${Math.round(settings.volume * 100)}%`);
  volume.addEventListener('input', () => {
    settings.volume = Number(volume.value) / 100;
    volumeValue.textContent = `${volume.value}%`;
    state.audio.setVolume(settings.volume);
    scheduleSave();
  });
  volumeRow.append(volume, volumeValue);
  volumeRow.append(el('p', 'field-hint', t('volumeHint')));
  body.append(volumeRow);

  const offsetRow = el('div', 'field');
  offsetRow.append(el('label', 'field-label', t('offset')));
  const offset = el('input', 'range');
  offset.type = 'range';
  offset.min = '-200';
  offset.max = '200';
  offset.step = '5';
  offset.value = String(settings.offsetMs);
  const offsetValue = el('output', 'field-value', `${settings.offsetMs} ms`);
  offset.addEventListener('input', () => {
    settings.offsetMs = Number(offset.value);
    offsetValue.textContent = `${settings.offsetMs} ms`;
    scheduleSave();
  });
  offsetRow.append(offset, offsetValue);
  offsetRow.append(el('p', 'field-hint', t('offsetHint')));
  body.append(offsetRow);

  const speedRow = el('div', 'field');
  speedRow.append(el('span', 'field-label', t('speed')));
  const speedGroup = el('div', 'segmented');
  for (const value of ['relaxed', 'normal', 'fast']) {
    const key = value === 'relaxed' ? 'speedRelaxed' : value === 'normal' ? 'speedNormal' : 'speedFast';
    const node = el('button', 'segment', t(key));
    node.type = 'button';
    node.dataset.elyaHit = 'interactive';
    node.setAttribute('aria-pressed', String(settings.speed === value));
    node.addEventListener('click', () => {
      settings.speed = value;
      speedGroup.querySelectorAll('.segment').forEach((item) => item.setAttribute('aria-pressed', String(item === node)));
      scheduleSave();
    });
    speedGroup.append(node);
  }
  speedRow.append(speedGroup);
  body.append(speedRow);

  const soundRow = el('div', 'field field-inline');
  const soundCopy = el('div', 'field-copy');
  soundCopy.append(el('span', 'field-label', t('hitSound')));
  soundCopy.append(el('p', 'field-hint', t('hitSoundHint')));
  const soundToggle = el('button', 'toggle', settings.hitSound ? t('on') : t('off'));
  soundToggle.type = 'button';
  soundToggle.dataset.elyaHit = 'interactive';
  soundToggle.setAttribute('aria-pressed', String(settings.hitSound));
  soundToggle.addEventListener('click', () => {
    settings.hitSound = !settings.hitSound;
    soundToggle.textContent = settings.hitSound ? t('on') : t('off');
    soundToggle.setAttribute('aria-pressed', String(settings.hitSound));
    scheduleSave();
  });
  soundRow.append(soundCopy, soundToggle);
  body.append(soundRow);

  const hostBox = el('div', 'host-settings');
  hostBox.append(el('span', 'field-label', t('hostSettings')));
  const countdownRow = el('div', 'host-row');
  countdownRow.append(el('span', '', t('countdownSetting')));
  countdownRow.append(el('em', '', state.hostSettings.countdown ? t('on') : t('off')));
  const motionRow = el('div', 'host-row');
  motionRow.append(el('span', '', t('reduceMotion')));
  motionRow.append(el('em', '', state.hostSettings.reduceMotion ? t('on') : t('off')));
  hostBox.append(countdownRow, motionRow);
  body.append(hostBox);

  const statusRow = el('div', 'sheet-status');
  const labels = { saved: 'saved', saving: 'saving', failed: 'saveFailed', blocked: 'saveBlocked', off: 'saveOff' };
  statusRow.append(el('span', '', t(labels[state.saveState] || 'saved')));
  if (state.saveBlocked) {
    const reset = el('button', 'link-button', state.resetArmed ? t('resetConfirm') : t('resetSave'));
    reset.type = 'button';
    reset.dataset.elyaHit = 'interactive';
    reset.addEventListener('click', () => {
      if (!state.resetArmed) {
        state.resetArmed = true;
        renderSettingsSheet();
        return;
      }
      state.resetArmed = false;
      state.snapshot = freshSnapshot();
      state.saveBlocked = false;
      applyAudioSettings();
      void flushSave();
      renderHome();
      toast(t('resetDone'));
      renderSettingsSheet();
    });
    statusRow.append(reset);
  }
  body.append(statusRow);
}

function buildHelp(body) {
  const sheet = $('sheet');
  sheet.dataset.kind = 'help';
  const sections = [
    ['helpJudgeTitle', 'helpJudge'],
    ['helpHoldTitle', 'helpHold'],
    ['helpInputTitle', 'helpInput'],
    ['helpPauseTitle', 'helpPause'],
    ['helpAudioTitle', 'helpAudio'],
    ['helpOffsetTitle', 'helpOffset'],
  ];
  for (const [titleKey, textKey] of sections) {
    const block = el('section', 'help-block');
    block.append(el('h3', '', t(titleKey)));
    block.append(el('p', '', t(textKey)));
    body.append(block);
  }
  const note = el('p', 'help-drag', t('helpDrag'));
  body.append(note);
}

function openSettings() {
  state.resetArmed = false;
  openSheet('settingsTitle', buildSettings);
}

function openHelp() {
  openSheet('helpTitle', buildHelp);
}

// ---------- 生命周期 ----------

function bindEvents() {
  $('settings-button').addEventListener('click', openSettings);
  $('help-button').addEventListener('click', openHelp);
  $('sheet-close').addEventListener('click', closeSheet);
  $('pause-button').addEventListener('click', togglePause);
  $('back-button').addEventListener('click', () => {
    if (state.session && state.session.mode === 'running') pauseSong();
    else quitSong();
  });
  $('save-state').addEventListener('click', retrySave);

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  document.addEventListener('pointerup', onPointerRelease);
  document.addEventListener('pointercancel', onPointerRelease);

  window.addEventListener('blur', () => { pauseSong(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseSong();
  });

  const stage = $('stage');
  // 宿主缩放或改变窗口尺寸后，游戏区与选曲区的位置都会变化，命中区域必须重算。
  const relayout = () => {
    if (state.view === 'play') renderer.resize();
    surface();
  };
  if (typeof ResizeObserver === 'function') new ResizeObserver(relayout).observe(stage);
  window.addEventListener('resize', relayout);
}

async function boot() {
  buildLanes();
  bindEvents();
  localizeStatic();
  renderHome();
  setSaveState('off');
  $('home-notice').hidden = true;
  await connectHost();
  state.ready = true;
  if (!state.storageReady) setSaveState('off');
  applyAudioSettings();
  renderHome();
  surface();
}

void boot();
