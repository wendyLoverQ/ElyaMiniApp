// 「流光谜径」运行时：界面、交互、存档编排。全部业务判定来自 engine.mjs，存档只走宿主 storage。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { chapters, levels, totalLevels } from './levels.mjs';
import {
  DIRECTIONS, OPPOSITE, analyze, hintFor, isRotatable, levelMechanics,
  normalizeLevel, pieceShape, rotateArms, starsFor, startRotations,
} from './engine.mjs';
import { createTranslator, resolveLocale } from './i18n.mjs';
import { emptyStore, readSnapshot, writeSnapshot } from './storage.mjs';

const SVG_NS = 'http://www.w3.org/2000/svg';
const SAVE_DELAY = 420;
const STAR_PATH = 'M12 2.9l2.86 5.8 6.4.93-4.63 4.51 1.09 6.37L12 17.5l-5.72 3.01 1.09-6.37L2.74 9.63l6.4-.93z';
const ARM_BITS = { N: 1, E: 2, S: 4, W: 8 };
const ARM_POINTS = { N: [50, 2], E: [98, 50], S: [50, 98], W: [2, 50] };

const host = typeof window !== 'undefined' ? window.elyaPet : undefined;
const stage = document.getElementById('stage');
const view = document.getElementById('view');
const veil = document.getElementById('veil');
const sheet = document.getElementById('sheet');
const banner = document.getElementById('banner');
const titleNode = document.getElementById('appTitle');
const taglineNode = document.getElementById('appTagline');
const helpButton = document.getElementById('helpButton');

const store = emptyStore(totalLevels);
const session = {
  locale: resolveLocale(typeof navigator !== 'undefined' ? navigator.language : 'en'),
  settings: { reduceMotion: false, contrast: 'standard' },
  t: createTranslator('en'),
  ready: false,
  memoryOnly: false,
  view: 'select',
  level: null,
  rotations: [],
  turns: [],
  moves: 0,
  hints: 0,
  undo: [],
  hint: null,
  analysis: null,
  solved: false,
  board: null,
  message: null,
};

let saveTimer = 0;
let saving = false;
let savePending = false;
let lastWriteError = null;

/* ------------------------------------------------------------------ 文案 */

function t(key, values) {
  return session.t(key, values);
}

function applyLocale(locale) {
  session.locale = resolveLocale(locale);
  session.t = createTranslator(session.locale);
  document.documentElement.lang = session.locale;
  renderChrome();
  if (session.ready) renderView();
  if (!sheet.hidden) renderSheet();
}

function renderChrome() {
  titleNode.textContent = t('app.name');
  taglineNode.textContent = t('app.tagline');
  helpButton.setAttribute('aria-label', t('app.help'));
  helpButton.title = t('app.help');
  document.title = t('app.name');
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function starSvg(filled, extra = '') {
  return `<svg class="star${filled ? ' is-on' : ''}${extra}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_PATH}"/></svg>`;
}

function starRow(stars) {
  return `<span class="stars" aria-hidden="true">${[1, 2, 3].map((value) => starSvg(value <= stars)).join('')}</span>`;
}

function chapterName(chapter) {
  return chapter.name[session.locale] ?? chapter.name.en;
}

function chapterNote(chapter) {
  return chapter.note[session.locale] ?? chapter.note.en;
}

/* ------------------------------------------------------------------ 视图 */

function renderView() {
  if (session.view === 'game' && session.level) renderGame();
  else renderSelect();
  refreshHitSurface();
}

function completedCount() {
  return Object.keys(store.records).length;
}

function totalStars() {
  return Object.values(store.records).reduce((sum, record) => sum + record.stars, 0);
}

function nextLevelToPlay() {
  if (store.current && store.current.levelId <= store.unlocked) return store.current.levelId;
  for (let id = 1; id <= store.unlocked; id++) {
    if (!store.records[id]) return id;
  }
  return Math.min(store.unlocked, totalLevels);
}

function renderSelect() {
  const done = completedCount();
  const stars = totalStars();
  const next = nextLevelToPlay();
  const lastClear = store.history[0];
  const recent = lastClear
    ? `<p class="recent">${esc(t('select.recent', { level: lastClear.levelId, stars: lastClear.stars, moves: lastClear.moves }))}</p>`
    : '';

  const chapterBlocks = chapters.map((chapter) => {
    const items = levels.filter((level) => level.chapter === chapter.id).map((level) => {
      const record = store.records[level.id];
      const locked = level.id > store.unlocked;
      const label = locked
        ? t('select.ariaLocked', { level: level.id })
        : t('select.aria', { level: level.id, stars: record ? record.stars : 0 });
      return `
        <button class="level${locked ? ' is-locked' : ''}${record ? ' is-clear' : ''}" type="button"
          data-action="open" data-level="${level.id}" ${locked ? 'disabled' : ''} aria-label="${esc(label)}">
          <span class="level__number">${level.id}</span>
          ${locked
            ? `<span class="level__lock" aria-hidden="true">${lockSvg()}</span>`
            : starRow(record ? record.stars : 0)}
        </button>`;
    }).join('');

    return `
      <section class="chapter">
        <header class="chapter__head">
          <span class="chapter__index">${esc(t('select.chapter', { index: chapter.id }))}</span>
          <strong class="chapter__name">${esc(chapterName(chapter))}</strong>
          <span class="chapter__note">${esc(chapterNote(chapter))}</span>
        </header>
        <div class="chapter__grid">${items}</div>
      </section>`;
  }).join('');

  view.innerHTML = `
    <section class="select">
      <div class="progress">
        <div class="progress__line">
          <span>${esc(t('select.progress', { done, total: totalLevels, stars, max: totalLevels * 3 }))}</span>
        </div>
        <div class="progress__bar"><i style="width:${Math.round((done / totalLevels) * 100)}%"></i></div>
        ${recent}
      </div>
      <button class="primary" type="button" data-action="continue">${esc(t('select.continue', { level: next }))}</button>
      <div class="chapters">${chapterBlocks}</div>
    </section>`;
}

function renderGame() {
  const level = session.level;
  const chapter = chapters.find((item) => item.id === level.chapter);
  const mechanics = levelMechanics(level);
  const chapterLabel = chapter
    ? t('game.chapter', { index: chapter.id, name: chapterName(chapter) })
    : '';
  const mechanicsLabel = [
    t('game.objective', { count: level.sinks.length }),
    mechanics.branch ? t('game.branch') : '',
    mechanics.fixed ? t('game.fixed') : '',
  ].filter(Boolean).join(' · ');

  view.innerHTML = `
    <section class="game">
      <div class="game__head">
        <button class="ghost" type="button" data-action="back">${esc(t('app.back'))}</button>
        <div class="game__title">
          <strong>${esc(t('game.level', { level: level.id }))}</strong>
          <span>${esc(chapterLabel)}</span>
        </div>
        <button class="ghost ghost--icon" type="button" data-action="help" aria-label="${esc(t('app.help'))}">?</button>
      </div>
      <p class="game__objective">${esc(mechanicsLabel)}</p>
      <div class="hud">
        <div class="hud__item"><span>${esc(t('hud.moves'))}</span><strong id="hudMoves">0</strong></div>
        <div class="hud__item"><span>${esc(t('hud.target'))}</span><strong id="hudTarget">${level.par}</strong></div>
        <div class="hud__item"><span>${esc(t('hud.hints'))}</span><strong id="hudHints">0</strong></div>
      </div>
      <div class="board-wrap" id="boardWrap"></div>
      <p class="status" id="status" aria-live="polite"></p>
      <div class="toolbar">
        <button class="tool" type="button" data-action="undo" id="undoButton"><span>${esc(t('action.undo'))}</span></button>
        <button class="tool" type="button" data-action="reset"><span>${esc(t('action.reset'))}</span></button>
        <button class="tool tool--accent" type="button" data-action="hint"><span>${esc(t('action.hint'))}</span></button>
      </div>
    </section>`;

  const wrap = document.getElementById('boardWrap');
  session.board = buildBoard(level);
  wrap.appendChild(session.board);
  paintBoard();
  updateHud();
}

function lockSvg() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3"/><rect x="4.5" y="10" width="15" height="10.5" rx="3"/></svg>';
}

/* ------------------------------------------------------------------ 棋盘 */

function buildBoard(level) {
  const board = document.createElement('div');
  board.className = 'board';
  board.style.setProperty('--n', String(level.size));
  board.setAttribute('role', 'grid');
  board.setAttribute('aria-label', t('aria.board', { size: level.size }));

  const light = document.createElementNS(SVG_NS, 'svg');
  light.setAttribute('class', 'board__light');
  light.setAttribute('viewBox', `0 0 ${level.size} ${level.size}`);
  light.setAttribute('preserveAspectRatio', 'none');
  light.setAttribute('aria-hidden', 'true');
  board.appendChild(light);

  const grid = document.createElement('div');
  grid.className = 'board__grid';

  level.cells.forEach((cell, index) => {
    if (cell.arms === 0) {
      const empty = document.createElement('div');
      empty.className = 'slot';
      empty.setAttribute('role', 'gridcell');
      grid.appendChild(empty);
      return;
    }
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'tile';
    tile.dataset.index = String(index);
    tile.setAttribute('role', 'gridcell');
    if (cell.fixed === 1) {
      tile.setAttribute('aria-disabled', 'true');
      tile.classList.add('is-fixed');
    }
    if (index === level.source) tile.classList.add('is-source');
    if (level.sinks.includes(index)) tile.classList.add('is-sink');

    const art = document.createElementNS(SVG_NS, 'svg');
    art.setAttribute('class', 'tile__art');
    art.setAttribute('viewBox', '0 0 100 100');
    art.setAttribute('aria-hidden', 'true');

    const arms = document.createElementNS(SVG_NS, 'g');
    arms.setAttribute('class', 'tile__arms');
    for (const [name, bit] of Object.entries(ARM_BITS)) {
      if ((cell.arms & bit) === 0) continue;
      const [ex, ey] = ARM_POINTS[name];
      for (const kind of ['glow', 'core']) {
        const line = document.createElementNS(SVG_NS, 'line');
        line.setAttribute('class', `arm arm--${kind}`);
        line.setAttribute('data-arm', name);
        line.setAttribute('x1', '50');
        line.setAttribute('y1', '50');
        line.setAttribute('x2', String(ex));
        line.setAttribute('y2', String(ey));
        arms.appendChild(line);
      }
    }
    art.appendChild(arms);

    if (index !== level.source && !level.sinks.includes(index)) {
      const hub = document.createElementNS(SVG_NS, 'circle');
      hub.setAttribute('class', 'hub');
      hub.setAttribute('cx', '50');
      hub.setAttribute('cy', '50');
      hub.setAttribute('r', '5.5');
      art.appendChild(hub);
    }
    if (index === level.source) {
      const ring = document.createElementNS(SVG_NS, 'circle');
      ring.setAttribute('class', 'glyph glyph--ring');
      ring.setAttribute('cx', '50');
      ring.setAttribute('cy', '50');
      ring.setAttribute('r', '13');
      const disc = document.createElementNS(SVG_NS, 'circle');
      disc.setAttribute('class', 'glyph glyph--disc');
      disc.setAttribute('cx', '50');
      disc.setAttribute('cy', '50');
      disc.setAttribute('r', '8');
      art.append(ring, disc);
    }
    if (level.sinks.includes(index)) {
      const diamond = document.createElementNS(SVG_NS, 'rect');
      diamond.setAttribute('class', 'glyph glyph--diamond');
      diamond.setAttribute('x', '36');
      diamond.setAttribute('y', '36');
      diamond.setAttribute('width', '28');
      diamond.setAttribute('height', '28');
      diamond.setAttribute('rx', '4');
      diamond.setAttribute('transform', 'rotate(45 50 50)');
      const core = document.createElementNS(SVG_NS, 'rect');
      core.setAttribute('class', 'glyph glyph--diamond-core');
      core.setAttribute('x', '43');
      core.setAttribute('y', '43');
      core.setAttribute('width', '14');
      core.setAttribute('height', '14');
      core.setAttribute('rx', '2');
      core.setAttribute('transform', 'rotate(45 50 50)');
      art.append(diamond, core);
    }

    tile.appendChild(art);
    grid.appendChild(tile);
  });

  board.appendChild(grid);
  return board;
}

function armConnected(level, analysis, index, bit) {
  const size = level.size;
  const x = index % size;
  const y = Math.floor(index / size);
  const direction = DIRECTIONS.find((item) => item.bit === bit);
  const nx = x + direction.dx;
  const ny = y + direction.dy;
  if (nx < 0 || ny < 0 || nx >= size || ny >= size) return false;
  const next = ny * size + nx;
  return (analysis.masks[next] & OPPOSITE[bit]) !== 0;
}

function paintBoard() {
  const level = session.level;
  if (!level || !session.board) return;
  const analysis = analyze(level, session.rotations);
  session.analysis = analysis;
  const spillCells = new Set(analysis.leaks.map((leak) => leak.index));
  const satisfedSinks = new Set(analysis.sinks.filter((sink) => sink.lit).map((sink) => sink.index));

  session.board.querySelectorAll('.tile[data-index]').forEach((tile) => {
    const index = Number(tile.dataset.index);
    const rotation = session.rotations[index];
    const lit = analysis.lit.has(index);
    tile.classList.toggle('is-lit', lit);
    tile.classList.toggle('is-spill', spillCells.has(index));
    tile.classList.toggle('is-hint', session.hint !== null && session.hint.index === index);
    if (level.sinks.includes(index)) tile.classList.toggle('is-satisfied', satisfedSinks.has(index));
    const turns = session.turns[index] ?? rotation;
    tile.style.setProperty('--rot', String(turns * 90));
    tile.setAttribute('aria-label', tileLabel(level, index, lit, spillCells.has(index)));
    tile.querySelectorAll('.arm').forEach((arm) => {
      const base = ARM_BITS[arm.dataset.arm];
      const visual = rotateArms(base, rotation);
      const connected = armConnected(level, analysis, index, visual);
      arm.classList.toggle('is-on', connected);
      arm.classList.toggle('is-spill', lit && !connected);
    });
  });

  renderLight(analysis);
}

function tileLabel(level, index, lit, spilling) {
  const row = Math.floor(index / level.size) + 1;
  const column = (index % level.size) + 1;
  const cell = level.cells[index];
  let shape = t(`shape.${pieceShape(cell.arms)}`);
  if (index === level.source) shape = t('shape.source');
  else if (level.sinks.includes(index)) shape = t('shape.sink');
  const states = [];
  if (cell.fixed === 1) states.push(t('state.fixed'));
  states.push(spilling ? t('state.leak') : lit ? t('state.lit') : t('state.dark'));
  return t('aria.tile', { row, column, shape, state: states.join(' · ') });
}

function renderLight(analysis) {
  const level = session.level;
  const light = session.board.querySelector('.board__light');
  const core = [];
  const spill = [];
  const spillDots = [];

  for (const index of analysis.lit) {
    const x = (index % level.size) + 0.5;
    const y = Math.floor(index / level.size) + 0.5;
    for (const direction of DIRECTIONS) {
      if ((analysis.masks[index] & direction.bit) === 0) continue;
      const ex = x + direction.dx * 0.5;
      const ey = y + direction.dy * 0.5;
      if (armConnected(level, analysis, index, direction.bit)) {
        core.push(`M${x.toFixed(2)} ${y.toFixed(2)}L${ex.toFixed(2)} ${ey.toFixed(2)}`);
      } else {
        const tx = ex + direction.dx * 0.14;
        const ty = ey + direction.dy * 0.14;
        spill.push(`M${x.toFixed(2)} ${y.toFixed(2)}L${tx.toFixed(2)} ${ty.toFixed(2)}`);
        spillDots.push(`<circle class="spill-dot" cx="${tx.toFixed(2)}" cy="${ty.toFixed(2)}" r="0.055"/>`);
      }
    }
  }

  const path = core.join('');
  const spillPath = spill.join('');
  const hubs = [...analysis.lit].map((index) => {
    const x = ((index % level.size) + 0.5).toFixed(2);
    const y = (Math.floor(index / level.size) + 0.5).toFixed(2);
    return `<circle class="light-hub" cx="${x}" cy="${y}" r="0.045"/>`;
  }).join('');

  light.innerHTML = `
    <g class="light light--glow"><path d="${path}"/></g>
    <g class="light light--core"><path d="${path}"/></g>
    <g class="light light--flow"><path d="${path}"/></g>
    <g class="light light--hubs">${hubs}</g>
    ${spillPath ? `<g class="light light--spill"><path d="${spillPath}"/></g><g class="light light--spill-dots">${spillDots.join('')}</g>` : ''}`;
}

/* ------------------------------------------------------------------ 状态 */

function updateHud() {
  const moves = document.getElementById('hudMoves');
  if (moves) moves.textContent = String(session.moves);
  const hints = document.getElementById('hudHints');
  if (hints) hints.textContent = String(session.hints);
  const target = document.getElementById('hudTarget');
  if (target && session.level) target.textContent = String(session.level.par);
  const undoButton = document.getElementById('undoButton');
  if (undoButton) undoButton.disabled = session.undo.length === 0;
  updateStatus();
}

function updateStatus() {
  const node = document.getElementById('status');
  if (!node) return;
  if (session.message) {
    node.textContent = session.message;
    node.classList.add('is-message');
    return;
  }
  node.classList.remove('is-message');
  const analysis = session.analysis;
  if (!analysis) return;
  const litSinks = analysis.sinks.filter((sink) => sink.lit).length;
  if (analysis.solved) {
    node.textContent = t('status.solved');
    return;
  }
  const base = t('status.progress', { lit: litSinks, total: analysis.sinks.length, leaks: analysis.leaks.length });
  node.textContent = analysis.leaks.length > 0
    ? `${base} · ${t('status.leaking', { leaks: analysis.leaks.length })}`
    : base;
}

function flashMessage(text) {
  session.message = text;
  updateStatus();
  window.clearTimeout(flashMessage.timer);
  flashMessage.timer = window.setTimeout(() => {
    session.message = null;
    updateStatus();
  }, 2600);
}

/* ------------------------------------------------------------------ 操作 */

function openLevel(id, options = {}) {
  const raw = levels.find((level) => level.id === id);
  if (!raw || id > store.unlocked) return;
  const level = normalizeLevel(raw);
  const resumable = !options.fresh && store.current && store.current.levelId === id
    && store.current.rotations.length === level.cells.length;
  session.level = level;
  session.view = 'game';
  session.solved = false;
  session.hint = null;
  session.message = null;
  if (resumable) {
    session.rotations = store.current.rotations.slice();
    session.turns = session.rotations.slice();
    session.moves = store.current.moves;
    session.hints = store.current.hints;
    session.undo = store.current.undo.slice();
  } else {
    session.rotations = startRotations(level);
    session.turns = session.rotations.slice();
    session.moves = 0;
    session.hints = 0;
    session.undo = [];
  }
  store.current = { levelId: id, rotations: session.rotations.slice(), moves: session.moves, hints: session.hints, undo: session.undo.slice() };
  renderView();
  scheduleSave();
}

function openSelect() {
  session.view = 'select';
  session.level = null;
  session.board = null;
  session.hint = null;
  session.message = null;
  renderView();
}

function rotate(index, direction) {
  if (!session.ready || session.solved || !session.level) return;
  if (!isRotatable(session.level, index)) {
    flashMessage(t('hint.fixed'));
    return;
  }
  session.rotations[index] = (session.rotations[index] + direction + 4) % 4;
  session.turns[index] = (session.turns[index] ?? 0) + direction;
  session.moves += 1;
  session.undo.push({ index, direction });
  session.hint = null;
  session.message = null;
  paintBoard();
  updateHud();
  if (session.analysis.solved) finishLevel();
  else scheduleSave();
}

function undo() {
  if (!session.ready || session.solved || !session.level || session.undo.length === 0) return;
  const entry = session.undo.pop();
  session.rotations[entry.index] = (session.rotations[entry.index] - entry.direction + 4) % 4;
  session.turns[entry.index] = (session.turns[entry.index] ?? 0) - entry.direction;
  session.moves = Math.max(0, session.moves - 1);
  session.hint = null;
  session.message = null;
  paintBoard();
  updateHud();
  scheduleSave();
}

function resetLevel() {
  if (!session.ready || !session.level) return;
  session.rotations = startRotations(session.level);
  session.turns = session.rotations.slice();
  session.moves = 0;
  session.hints = 0;
  session.undo = [];
  session.hint = null;
  session.solved = false;
  session.message = null;
  closeSheet();
  paintBoard();
  updateHud();
  scheduleSave();
}

function showHint() {
  if (!session.ready || session.solved || !session.level) return;
  const hint = hintFor(session.level, session.rotations);
  if (!hint) {
    flashMessage(t('hint.none'));
    return;
  }
  session.hints += 1;
  session.hint = hint;
  const row = Math.floor(hint.index / session.level.size) + 1;
  const column = (hint.index % session.level.size) + 1;
  session.message = t('hint.applied', {
    row,
    column,
    direction: hint.direction > 0 ? clockLabel(1) : clockLabel(-1),
  });
  paintBoard();
  updateHud();
  scheduleSave();
}

function clockLabel(direction) {
  if (session.locale === 'zh-CN') return direction > 0 ? '顺时针' : '逆时针';
  if (session.locale === 'zh-TW') return direction > 0 ? '順時針' : '逆時針';
  return direction > 0 ? 'clockwise' : 'counter-clockwise';
}

function finishLevel() {
  const level = session.level;
  session.solved = true;
  const stars = starsFor(level, session.moves, session.hints);
  const previous = store.records[level.id];
  const best = !previous || stars > previous.stars || (stars === previous.stars && session.moves < previous.moves);
  if (best) {
    store.records[level.id] = {
      moves: session.moves,
      stars,
      hints: session.hints,
      at: Date.now(),
      levelId: level.id,
    };
  }
  store.unlocked = Math.max(store.unlocked, Math.min(level.id + 1, totalLevels));
  store.history.unshift({ levelId: level.id, moves: session.moves, stars, hints: session.hints, at: Date.now() });
  store.history = store.history.slice(0, 40);
  store.current = null;
  session.hint = null;
  paintBoard();
  updateHud();
  renderResult(stars);
  void flushSave();
}

/* ------------------------------------------------------------------ 结果与说明 */

function renderResult(stars) {
  const level = session.level;
  const record = store.records[level.id];
  const hasNext = level.id < totalLevels;
  sheet.hidden = false;
  sheet.innerHTML = `
    <div class="sheet__backdrop" data-action="close-sheet"></div>
    <div class="sheet__card" role="dialog" aria-modal="true" aria-labelledby="resultTitle">
      <h2 class="sheet__title" id="resultTitle">${esc(t('result.title'))}</h2>
      <div class="result__stars">${[1, 2, 3].map((value) => starSvg(value <= stars, ' star--big')).join('')}</div>
      <p class="sheet__line">${esc(t('result.moves', { moves: session.moves, par: level.par }))}</p>
      <p class="sheet__line">${esc(t('result.hints', { hints: session.hints }))}</p>
      ${record ? `<p class="sheet__line sheet__line--dim">${esc(t('result.best', { moves: record.moves }))}</p>` : ''}
      <div class="sheet__actions">
        ${hasNext
          ? `<button class="primary" type="button" data-action="next" data-level="${level.id + 1}">${esc(t('result.next'))}</button>`
          : `<p class="sheet__finish">${esc(t('result.finish'))}</p>`}
        <button class="tool" type="button" data-action="replay">${esc(t('result.replay'))}</button>
        <button class="tool" type="button" data-action="levels">${esc(t('result.levels'))}</button>
      </div>
    </div>`;
  settlePointer();
  refreshHitSurface();
  sheet.querySelector('[data-action="next"], [data-action="replay"]').focus();
}

function renderHelp() {
  sheet.hidden = false;
  const rules = [1, 2, 3, 4, 5, 6, 7, 8].map((index) => `<li>${esc(t(`guide.rule${index}`))}</li>`).join('');
  sheet.innerHTML = `
    <div class="sheet__backdrop" data-action="close-sheet"></div>
    <div class="sheet__card" role="dialog" aria-modal="true" aria-labelledby="guideTitle">
      <h2 class="sheet__title" id="guideTitle">${esc(t('guide.title'))}</h2>
      <ul class="guide">${rules}</ul>
      <div class="sheet__actions">
        <button class="primary" type="button" data-action="close-sheet">${esc(t('app.close'))}</button>
      </div>
    </div>`;
  refreshHitSurface();
  sheet.querySelector('[data-action="close-sheet"]').focus();
}

function renderSheet() {
  if (sheet.hidden) return;
  if (session.solved) renderResult(starsFor(session.level, session.moves, session.hints));
  else renderHelp();
}

function closeSheet() {
  sheet.hidden = true;
  sheet.innerHTML = '';
  refreshHitSurface();
}

/* ------------------------------------------------------------------ 存档 */

function currentSnapshot() {
  return {
    version: 1,
    unlocked: store.unlocked,
    records: store.records,
    history: store.history,
    current: store.current,
  };
}

function syncCurrent() {
  if (session.view === 'game' && session.level && !session.solved) {
    store.current = {
      levelId: session.level.id,
      rotations: session.rotations.slice(),
      moves: session.moves,
      hints: session.hints,
      undo: session.undo.slice(),
    };
  }
  return currentSnapshot();
}

function scheduleSave() {
  if (!session.ready || session.memoryOnly) return;
  syncCurrent();
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => { void flushSave(); }, SAVE_DELAY);
}

async function flushSave() {
  if (!session.ready || session.memoryOnly || !host) return;
  window.clearTimeout(saveTimer);
  syncCurrent();
  if (saving) {
    savePending = true;
    return;
  }
  saving = true;
  try {
    await writeSnapshot(host, currentSnapshot());
    if (lastWriteError) {
      lastWriteError = null;
      hideBanner();
    }
  } catch (error) {
    const code = error?.code ?? 'STORAGE_WRITE_FAILED';
    lastWriteError = code;
    showBanner(t('storage.writeFailed', { code }), [], 'error');
  } finally {
    saving = false;
    if (savePending) {
      savePending = false;
      scheduleSave();
    }
  }
}

/* ------------------------------------------------------------------ 提示条与遮罩 */

function showBanner(message, actions = [], tone = 'error') {
  banner.hidden = false;
  banner.className = `banner banner--${tone}`;
  banner.innerHTML = `
    <span class="banner__text">${esc(message)}</span>
    ${actions.map((action) => `<button type="button" class="banner__action" data-action="${action.action}">${esc(action.label)}</button>`).join('')}
    <button type="button" class="banner__close" data-action="dismiss-banner" aria-label="${esc(t('storage.dismiss'))}">×</button>`;
}

function hideBanner() {
  banner.hidden = true;
  banner.innerHTML = '';
}

function showVeilRestoring() {
  stage.setAttribute('aria-busy', 'true');
  veil.hidden = false;
  veil.className = 'veil';
  veil.innerHTML = `
    <div class="veil__card">
      <span class="spinner" aria-hidden="true"></span>
      <p>${esc(t('storage.restoring'))}</p>
    </div>`;
}

function showVeilError(code) {
  stage.setAttribute('aria-busy', 'true');
  veil.hidden = false;
  veil.className = 'veil';
  veil.innerHTML = `
    <div class="veil__card">
      <p>${esc(t('storage.readFailed', { code }))}</p>
      <div class="veil__actions">
        <button class="primary" type="button" data-action="retry">${esc(t('storage.retry'))}</button>
        <button class="tool" type="button" data-action="fresh">${esc(t('storage.fresh'))}</button>
      </div>
    </div>`;
}

function hideVeil() {
  veil.hidden = true;
  veil.innerHTML = '';
  stage.setAttribute('aria-busy', 'false');
  refreshHitSurface();
}

/* ------------------------------------------------------------------ 启动 */

async function boot() {
  applyLocale(session.locale);
  applyDisplaySettings();
  bindEvents();

  if (!host) {
    session.memoryOnly = true;
    session.ready = true;
    hideVeil();
    showBanner(t('storage.memoryOnly'), [], 'warn');
    openSelect();
    return;
  }

  host.onSettingsChange?.((settings) => {
    session.settings = settings ?? {};
    applyDisplaySettings();
  });
  host.onLocaleChange?.((locale) => applyLocale(locale));
  host.onLifecycle?.((state) => {
    if (state?.type === 'hidden' || state?.type === 'paused') void flushSave();
  });
  host.onDispose?.(() => { void flushSave(); });

  await startHost();
}

async function startHost() {
  showVeilRestoring();
  try {
    await host.whenReady();
  } catch (error) {
    showVeilError(error?.code ?? 'WEB_PET_HANDSHAKE_TIMEOUT');
    return;
  }

  if (host.locale) applyLocale(host.locale);
  if (host.settings) {
    session.settings = host.settings;
    applyDisplaySettings();
  }

  await restore();
}

async function restore() {
  showVeilRestoring();
  try {
    const result = await readSnapshot(host, totalLevels);
    if (result.status === 'ok') {
      Object.assign(store, {
        unlocked: result.store.unlocked,
        records: result.store.records,
        history: result.store.history,
        current: result.store.current,
      });
    } else if (result.status === 'invalid') {
      showBanner(t('storage.invalid'), [], 'warn');
    }
    session.ready = true;
    hideVeil();
    if (store.current && store.current.levelId <= store.unlocked) {
      openLevel(store.current.levelId);
    } else {
      openSelect();
    }
  } catch (error) {
    const code = error?.code ?? 'STORAGE_READ_FAILED';
    showVeilError(code);
  }
}

function applyDisplaySettings() {
  const reduce = session.settings.reduceMotion === true;
  document.body.classList.toggle('reduced-motion', reduce);
  document.body.classList.toggle('high-contrast', session.settings.contrast === 'high');
}

/* ------------------------------------------------------------------ 指针手势 */

// 单击只旋转一次：指针移动超过阈值、指针取消或指针离开后，后续 click 一律作废。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
const DRAG_THRESHOLD = 8;
const pointerState = { id: null, x: 0, y: 0, moved: false, canceled: false };

function beginPointer(event) {
  pointerState.id = event.pointerId;
  pointerState.x = event.clientX;
  pointerState.y = event.clientY;
  pointerState.moved = false;
  pointerState.canceled = false;
}

function trackPointer(event) {
  if (pointerState.id !== event.pointerId || pointerState.moved) return;
  if (Math.hypot(event.clientX - pointerState.x, event.clientY - pointerState.y) > DRAG_THRESHOLD) {
    pointerState.moved = true;
  }
}

function cancelPointer() {
  if (pointerState.id === null && !pointerState.moved) return;
  pointerState.moved = true;
  pointerState.canceled = true;
  pointerState.id = null;
  // 取消通常不会再有 click；若个别环境仍补发，400ms 内仍按取消处理，之后恢复键盘可用。
  window.setTimeout(settlePointer, 400);
}

function settlePointer() {
  pointerState.id = null;
  pointerState.moved = false;
  pointerState.canceled = false;
}

function pointerSuppressed() {
  return pointerState.moved || pointerState.canceled;
}

// 视图、弹层与缩放的命中区域由宿主按 DOM 重新采集；这里只是显式要求刷新，不自建交互面。
function refreshHitSurface() {
  if (host && typeof host.invalidateInteractionSurface === 'function') host.invalidateInteractionSurface();
}

/* ------------------------------------------------------------------ 事件 */

function bindEvents() {
  helpButton.addEventListener('click', () => renderHelp());

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    beginPointer(event);
  });

  stage.addEventListener('pointermove', (event) => {
    trackPointer(event);
  });

  stage.addEventListener('pointerup', (event) => {
    if (pointerState.id !== event.pointerId) return;
    // 同一轮里 click 紧跟 pointerup，等它读完 moved 再清空。
    window.setTimeout(settlePointer, 0);
  });

  stage.addEventListener('pointercancel', () => { cancelPointer(); });
  stage.addEventListener('lostpointercapture', () => { cancelPointer(); });
  // 在窗口外释放时 stage 收不到 pointerup，这里兜底清空，避免下一次点击被旧状态影响。
  window.addEventListener('pointerup', () => { window.setTimeout(settlePointer, 0); });
  stage.addEventListener('pointerleave', (event) => {
    if (pointerState.id !== null && event.buttons > 0) pointerState.moved = true;
  });
  window.addEventListener('blur', () => { settlePointer(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) settlePointer();
  });

  stage.addEventListener('click', (event) => {
    const suppressed = pointerSuppressed();
    settlePointer();
    if (suppressed) return;
    const actionNode = event.target.closest('[data-action]');
    if (actionNode) {
      event.preventDefault();
      handleAction(actionNode.dataset.action, actionNode);
      return;
    }
    const tile = event.target.closest('.tile[data-index]');
    if (tile) rotate(Number(tile.dataset.index), event.ctrlKey ? -1 : 1);
  });

  stage.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    const tile = event.target.closest('.tile[data-index]');
    if (tile) rotate(Number(tile.dataset.index), -1);
  });

  stage.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sheet.hidden) {
      closeSheet();
      return;
    }
    const tile = event.target.closest?.('.tile[data-index]');
    if (!tile) return;
    const deltas = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0] };
    const delta = deltas[event.key];
    if (!delta || !session.level) return;
    event.preventDefault();
    const size = session.level.size;
    const index = Number(tile.dataset.index);
    let x = index % size;
    let y = Math.floor(index / size);
    for (let step = 0; step < size; step++) {
      x += delta[0];
      y += delta[1];
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      const next = stage.querySelector(`.tile[data-index="${y * size + x}"]`);
      if (next && !next.disabled) { next.focus(); return; }
    }
  });
}

function handleAction(action, node) {
  switch (action) {
    case 'open':
      openLevel(Number(node.dataset.level));
      break;
    case 'continue':
      openLevel(nextLevelToPlay());
      break;
    case 'back':
      openSelect();
      break;
    case 'undo':
      undo();
      break;
    case 'reset':
      resetLevel();
      break;
    case 'hint':
      showHint();
      break;
    case 'help':
      renderHelp();
      break;
    case 'close-sheet':
      closeSheet();
      break;
    case 'next':
      closeSheet();
      openLevel(Number(node.dataset.level), { fresh: true });
      break;
    case 'replay':
      closeSheet();
      resetLevel();
      break;
    case 'levels':
      closeSheet();
      openSelect();
      break;
    case 'retry':
      void startHost();
      break;
    case 'fresh':
      Object.assign(store, emptyStore(totalLevels));
      session.ready = true;
      hideVeil();
      openSelect();
      void flushSave();
      break;
    case 'dismiss-banner':
      hideBanner();
      break;
    default:
      break;
  }
}

void boot();
