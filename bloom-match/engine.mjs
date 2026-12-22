// Bloom Match board engine.
// Pure game logic with no DOM access so the same module runs in the app and in
// the Node level simulation. Authored with TRAE / DeepSeek / DeepSeek-V4.1-Flash.

export const SPECIAL = { NONE: 0, ROW: 1, COL: 2, BOMB: 3, RAINBOW: 4 };
export const ROWS = 8;
export const COLS = 8;

const RAINBOW_TYPE = -1;

export function makeRng(seed) {
  return { s: (seed >>> 0) || 0x1a2b3c4d };
}

export function nextRandom(rng) {
  const a = (rng.s + 0x6d2b79f5) >>> 0;
  rng.s = a;
  let t = a;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randomInt(rng, max) {
  return Math.floor(nextRandom(rng) * max);
}

export function cellKey(state, r, c) {
  return r * state.cols + c;
}

function makeTile(state, type, special = SPECIAL.NONE) {
  return { id: state.nextId++, type, special };
}

function emptyGrid(rows, cols) {
  return Array.from({ length: rows }, () => Array(cols).fill(null));
}

function allowedType(board, r, c, type) {
  if (c >= 2 && board[r][c - 1] && board[r][c - 2]
    && board[r][c - 1].type === type && board[r][c - 2].type === type) return false;
  if (r >= 2 && board[r - 1][c] && board[r - 2][c]
    && board[r - 1][c].type === type && board[r - 2][c].type === type) return false;
  return true;
}

function fillFreshBoard(state) {
  const { board, rows, cols, types } = state;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const options = [];
      for (let type = 0; type < types; type++) {
        if (allowedType(board, r, c, type)) options.push(type);
      }
      const pool = options.length ? options : [randomInt(state.rng, types)];
      board[r][c] = makeTile(state, pool[randomInt(state.rng, pool.length)]);
    }
  }
}

// Build a playable opening board: no pre-existing matches and at least one move.
export function createRun(level, seed, coversFor) {
  const rows = ROWS, cols = COLS;
  const state = {
    levelId: level.id,
    seed: (seed >>> 0) || 1,
    rng: makeRng(seed),
    nextId: 1,
    rows,
    cols,
    types: level.types,
    board: emptyGrid(rows, cols),
    covers: coversFor(level, rows, cols),
    movesLeft: level.moves,
    startMoves: level.moves,
    score: 0,
    collect: {},
    mossTotal: 0,
    mossCleared: 0,
  };
  state.mossTotal = state.covers.flat().reduce((sum, n) => sum + n, 0);

  for (let attempt = 0; attempt < 240; attempt++) {
    state.board = emptyGrid(rows, cols);
    state.nextId = 1;
    fillFreshBoard(state);
    if (findGroups(state).length === 0 && findHint(state)) return state;
  }
  throw new Error('BOARD_GENERATION_FAILED');
}

export function findGroups(state) {
  const { board, rows, cols } = state;
  const runs = [];
  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      const tile = board[r][c];
      if (!tile || tile.type < 0) { c += 1; continue; }
      let end = c + 1;
      while (end < cols && board[r][end] && board[r][end].type === tile.type) end += 1;
      if (end - c >= 3) {
        const cells = [];
        for (let i = c; i < end; i++) cells.push(cellKey(state, r, i));
        runs.push({ dir: 'h', type: tile.type, cells });
      }
      c = end;
    }
  }
  for (let c = 0; c < cols; c++) {
    let r = 0;
    while (r < rows) {
      const tile = board[r][c];
      if (!tile || tile.type < 0) { r += 1; continue; }
      let end = r + 1;
      while (end < rows && board[end][c] && board[end][c].type === tile.type) end += 1;
      if (end - r >= 3) {
        const cells = [];
        for (let i = r; i < end; i++) cells.push(cellKey(state, i, c));
        runs.push({ dir: 'v', type: tile.type, cells });
      }
      r = end;
    }
  }
  if (!runs.length) return [];

  const groups = [];
  const owner = new Map();
  for (const run of runs) {
    let target = null;
    for (const key of run.cells) {
      const existing = owner.get(key);
      if (existing !== undefined && existing !== target) {
        if (target === null) target = existing;
        else if (existing !== target) {
          const keep = Math.min(target, existing);
          const drop = Math.max(target, existing);
          groups[keep].runs.push(...groups[drop].runs);
          for (const cell of groups[drop].cells) { groups[keep].cells.add(cell); owner.set(cell, keep); }
          groups[drop] = null;
          target = keep;
        }
      }
    }
    if (target === null) {
      target = groups.length;
      groups.push({ type: run.type, cells: new Set(), runs: [] });
    }
    groups[target].runs.push(run);
    for (const key of run.cells) {
      groups[target].cells.add(key);
      owner.set(key, target);
    }
  }
  return groups.filter(Boolean).map(group => ({ ...group, cells: group.cells }));
}

export function groupSpawn(state, group, preferred) {
  const runs = group.runs;
  const plainCells = [...group.cells].filter((key) => {
    const tile = state.board[Math.floor(key / state.cols)][key % state.cols];
    return tile && tile.special === SPECIAL.NONE;
  });
  const straight = runs.find(run => run.cells.length >= 5) || null;
  const hasH = runs.some(run => run.dir === 'h');
  const hasV = runs.some(run => run.dir === 'v');
  let special = SPECIAL.NONE;
  if (straight) special = SPECIAL.RAINBOW;
  else if (hasH && hasV) special = SPECIAL.BOMB;
  else {
    const four = runs.find(run => run.cells.length === 4);
    if (four) special = four.dir === 'h' ? SPECIAL.ROW : SPECIAL.COL;
  }
  if (special === SPECIAL.NONE) return null;

  let key;
  for (const candidate of preferred) {
    if (plainCells.includes(candidate)) { key = candidate; break; }
  }
  if (key === undefined && hasH && hasV) {
    const hRun = runs.find(run => run.dir === 'h');
    const vRun = runs.find(run => run.dir === 'v');
    key = hRun.cells.find(cell => vRun.cells.includes(cell) && plainCells.includes(cell));
  }
  if (key === undefined) {
    for (const run of [...runs].sort((a, b) => b.cells.length - a.cells.length)) {
      const candidates = run.cells.filter(cell => plainCells.includes(cell));
      if (candidates.length) { key = candidates[Math.floor(candidates.length / 2)]; break; }
    }
  }
  if (key === undefined) key = plainCells[0] ?? [...group.cells][0];
  return {
    key,
    r: Math.floor(key / state.cols),
    c: key % state.cols,
    special,
    type: group.type,
  };
}

function mostCommonType(state) {
  const counts = new Map();
  for (const row of state.board) {
    for (const tile of row) {
      if (!tile || tile.type < 0) continue;
      counts.set(tile.type, (counts.get(tile.type) || 0) + 1);
    }
  }
  let best = -1, bestCount = -1;
  for (const [type, count] of counts) if (count > bestCount) { best = type; bestCount = count; }
  return best;
}

export function specialEffectCells(state, special, type, r, c) {
  const out = [];
  if (special === SPECIAL.ROW) {
    for (let i = 0; i < state.cols; i++) out.push(cellKey(state, r, i));
  } else if (special === SPECIAL.COL) {
    for (let i = 0; i < state.rows; i++) out.push(cellKey(state, i, c));
  } else if (special === SPECIAL.BOMB) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < state.rows && cc >= 0 && cc < state.cols) out.push(cellKey(state, rr, cc));
      }
    }
  } else if (special === SPECIAL.RAINBOW) {
    const target = type >= 0 ? type : mostCommonType(state);
    if (target >= 0) {
      for (let rr = 0; rr < state.rows; rr++) {
        for (let cc = 0; cc < state.cols; cc++) {
          const tile = state.board[rr][cc];
          if (tile && tile.type === target) out.push(cellKey(state, rr, cc));
        }
      }
    }
  }
  return out;
}

// Walk special pieces that are hit by this clear so chains expand fully.
export function expandClear(state, seeds, protectedKeys = new Set()) {
  const cells = new Set();
  const activated = [];
  const stack = [...seeds];
  while (stack.length) {
    const key = stack.pop();
    if (cells.has(key)) continue;
    const r = Math.floor(key / state.cols), c = key % state.cols;
    if (r < 0 || r >= state.rows || c < 0 || c >= state.cols) continue;
    cells.add(key);
    if (protectedKeys.has(key)) continue;
    const tile = state.board[r][c];
    if (!tile || tile.special === SPECIAL.NONE) continue;
    activated.push({ r, c, special: tile.special, type: tile.type });
    for (const next of specialEffectCells(state, tile.special, tile.type, r, c)) stack.push(next);
  }
  return { cells, activated };
}

export function planGroups(state, groups, preferred) {
  const seeds = new Set();
  const spawns = [];
  for (const group of groups) {
    for (const key of group.cells) seeds.add(key);
    const spawn = groupSpawn(state, group, preferred);
    if (spawn) spawns.push(spawn);
  }
  const protectedKeys = new Set(spawns.map(spawn => spawn.key));
  const expanded = expandClear(state, seeds, protectedKeys);
  return { ...expanded, spawns };
}

export function specialSwapKind(a, b) {
  if (!a || !b) return null;
  const sa = a.special, sb = b.special;
  const lines = special => special === SPECIAL.ROW || special === SPECIAL.COL;
  if (sa === SPECIAL.RAINBOW && sb === SPECIAL.RAINBOW) return 'rainbow-rainbow';
  if (sa === SPECIAL.RAINBOW && sb === SPECIAL.NONE) return 'rainbow-color';
  if (sb === SPECIAL.RAINBOW && sa === SPECIAL.NONE) return 'rainbow-color';
  if (sa === SPECIAL.RAINBOW || sb === SPECIAL.RAINBOW) return 'rainbow-special';
  if (sa === SPECIAL.NONE || sb === SPECIAL.NONE) return null;
  if (lines(sa) && lines(sb)) return 'line-line';
  if ((lines(sa) && sb === SPECIAL.BOMB) || (lines(sb) && sa === SPECIAL.BOMB)) return 'line-bomb';
  if (sa === SPECIAL.BOMB && sb === SPECIAL.BOMB) return 'bomb-bomb';
  return null;
}

export function planSpecialSwap(state, a, b, targetKey) {
  const tileA = state.board[a.r][a.c];
  const tileB = state.board[b.r][b.c];
  const kind = specialSwapKind(tileA, tileB);
  if (!kind) return null;
  const seeds = new Set([cellKey(state, a.r, a.c), cellKey(state, b.r, b.c)]);
  const conversions = [];
  const addAllOfType = (type, special) => {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const tile = state.board[r][c];
        if (tile && tile.type === type) {
          if (special !== undefined) {
            tile.special = special;
            conversions.push({ r, c, special });
          }
          seeds.add(cellKey(state, r, c));
        }
      }
    }
  };

  if (kind === 'rainbow-rainbow') {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) seeds.add(cellKey(state, r, c));
    }
  } else if (kind === 'rainbow-color') {
    const colorTile = tileA.special === SPECIAL.RAINBOW ? tileB : tileA;
    addAllOfType(colorTile.type);
  } else if (kind === 'rainbow-special') {
    const rainbowTile = tileA.special === SPECIAL.RAINBOW ? tileA : tileB;
    const other = rainbowTile === tileA ? tileB : tileA;
    addAllOfType(other.type, other.special);
  } else {
    const r = Math.floor(targetKey / state.cols), c = targetKey % state.cols;
    const pushLine = (rr, cc) => {
      if (rr < 0 || rr >= state.rows || cc < 0 || cc >= state.cols) return;
      seeds.add(cellKey(state, rr, cc));
    };
    if (kind === 'line-line') {
      for (let i = 0; i < state.cols; i++) pushLine(r, i);
      for (let i = 0; i < state.rows; i++) pushLine(i, c);
    } else if (kind === 'line-bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let i = 0; i < state.cols; i++) pushLine(r + dr, i);
      }
      for (let dc = -1; dc <= 1; dc++) {
        for (let i = 0; i < state.rows; i++) pushLine(i, c + dc);
      }
    } else if (kind === 'bomb-bomb') {
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) pushLine(r + dr, c + dc);
      }
    }
  }
  const expanded = expandClear(state, seeds);
  return { kind, ...expanded, conversions };
}

export function swapTiles(state, a, b) {
  const tile = state.board[a.r][a.c];
  state.board[a.r][a.c] = state.board[b.r][b.c];
  state.board[b.r][b.c] = tile;
}

export function areAdjacent(a, b) {
  return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
}

// Removes planned cells, counts goals, peels moss and returns animated clear data.
// A normal three-match only peels its own cells; a special detonation or a new
// special piece also loosens the moss around it, so awkward cells can recover.
export function applyClear(state, cells, spawns = []) {
  const cleared = [];
  const peel = new Set();
  const clearedKeys = new Set();
  let spreads = spawns.length > 0;
  for (const key of cells) {
    const r = Math.floor(key / state.cols), c = key % state.cols;
    const tile = state.board[r][c];
    if (!tile) continue;
    clearedKeys.add(key);
    if (tile.special !== SPECIAL.NONE) spreads = true;
  }
  for (const key of clearedKeys) {
    const r = Math.floor(key / state.cols), c = key % state.cols;
    if (state.covers[r][c] > 0) peel.add(key);
    if (!spreads) continue;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr >= state.rows || cc < 0 || cc >= state.cols) continue;
      const neighbor = cellKey(state, rr, cc);
      if (clearedKeys.has(neighbor)) continue;
      if (state.covers[rr][cc] > 0) peel.add(neighbor);
    }
  }

  for (const key of clearedKeys) {
    const r = Math.floor(key / state.cols), c = key % state.cols;
    const tile = state.board[r][c];
    state.board[r][c] = null;
    if (tile.type >= 0) state.collect[tile.type] = (state.collect[tile.type] || 0) + 1;
    let coverHit = false;
    if (peel.has(key)) {
      state.covers[r][c] -= 1;
      state.mossCleared += 1;
      peel.delete(key);
      coverHit = true;
    }
    cleared.push({ r, c, tile, coverLeft: state.covers[r][c], coverHit });
  }
  for (const key of peel) {
    const r = Math.floor(key / state.cols), c = key % state.cols;
    state.covers[r][c] -= 1;
    state.mossCleared += 1;
  }
  for (const spawn of spawns) {
    const special = spawn.special;
    const type = special === SPECIAL.RAINBOW ? RAINBOW_TYPE : spawn.type;
    state.board[spawn.r][spawn.c] = makeTile(state, type, special);
  }
  return cleared;
}

export function applyGravity(state) {
  const created = [];
  for (let c = 0; c < state.cols; c++) {
    let write = state.rows - 1;
    for (let r = state.rows - 1; r >= 0; r--) {
      const tile = state.board[r][c];
      if (!tile) continue;
      if (r !== write) {
        state.board[write][c] = tile;
        state.board[r][c] = null;
      }
      write -= 1;
    }
    for (let r = write; r >= 0; r--) {
      const tile = makeTile(state, randomInt(state.rng, state.types));
      state.board[r][c] = tile;
      created.push({ r, c, tile });
    }
  }
  return created;
}

// Adjacent swaps that would produce a match, or any special combination.
// When a level is supplied, moves that still advance an open goal are preferred
// so hints and automated balance runs do not ignore leftover moss or colours.
export function findHint(state, level = null) {
  let best = null;
  const openColors = new Set();
  let mossOpen = false;
  if (level) {
    for (const goal of level.collect || []) {
      if ((state.collect[goal.type] || 0) < goal.count) openColors.add(goal.type);
    }
    mossOpen = Boolean(level.moss) && state.mossCleared < state.mossTotal;
  }
  const consider = (a, b) => {
    const tileA = state.board[a.r][a.c];
    const tileB = state.board[b.r][b.c];
    if (!tileA || !tileB) return;
    if (specialSwapKind(tileA, tileB)) {
      best = { a, b, value: 999 };
      return;
    }
    swapTiles(state, a, b);
    const groups = findGroups(state);
    if (groups.length) {
      let value = 0;
      const preferred = [cellKey(state, b.r, b.c), cellKey(state, a.r, a.c)];
      for (const group of groups) {
        const spawn = groupSpawn(state, group, preferred);
        if (spawn) {
          value += 6;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const rr = spawn.r + dr, cc = spawn.c + dc;
            if (rr < 0 || rr >= state.rows || cc < 0 || cc >= state.cols) continue;
            if (mossOpen && state.covers[rr][cc] > 0) value += 10;
          }
        }
        for (const key of group.cells) {
          const r = Math.floor(key / state.cols), c = key % state.cols;
          if (state.covers[r][c] > 0 && mossOpen) value += 16;
          const tile = state.board[r][c];
          if (tile && openColors.has(tile.type)) value += 3;
        }
        value += group.cells.size * 0.2;
      }
      if (!best || value > best.value) best = { a: { ...a }, b: { ...b }, value };
    }
    swapTiles(state, a, b);
  };
  for (let r = 0; r < state.rows; r++) {
    for (let c = 0; c < state.cols; c++) {
      if (c + 1 < state.cols) consider({ r, c }, { r, c: c + 1 });
      if (best && best.value === 999) return { a: best.a, b: best.b };
      if (r + 1 < state.rows) consider({ r, c }, { r: r + 1, c });
      if (best && best.value === 999) return { a: best.a, b: best.b };
    }
  }
  return best ? { a: best.a, b: best.b } : null;
}

// Rearranges existing pieces until a fresh legal move exists.
export function reshuffle(state) {
  for (let attempt = 0; attempt < 240; attempt++) {
    const positions = [];
    const types = [];
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const tile = state.board[r][c];
        if (tile && tile.special === SPECIAL.NONE) {
          positions.push({ r, c });
          types.push(tile.type);
        }
      }
    }
    for (let i = types.length - 1; i > 0; i--) {
      const j = randomInt(state.rng, i + 1);
      [types[i], types[j]] = [types[j], types[i]];
    }
    for (let i = 0; i < positions.length; i++) {
      const { r, c } = positions[i];
      state.board[r][c].type = types[i];
    }
    if (findGroups(state).length === 0 && findHint(state)) return true;
  }
  // Very small boards can stay locked; repaint every colour while keeping moss and specials.
  for (let attempt = 0; attempt < 240; attempt++) {
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const tile = state.board[r][c];
        if (!tile || tile.special !== SPECIAL.NONE) continue;
        const options = [];
        for (let type = 0; type < state.types; type++) {
          if (allowedType(state.board, r, c, type)) options.push(type);
        }
        tile.type = options.length ? options[randomInt(state.rng, options.length)] : randomInt(state.rng, state.types);
      }
    }
    if (findGroups(state).length === 0 && findHint(state)) return true;
  }
  return false;
}

// Emergency fallback when a shuffle cannot find a legal layout: repaint a whole
// fresh opening board while keeping moss and the move counter.
export function regenerateBoard(state) {
  for (let attempt = 0; attempt < 240; attempt++) {
    state.board = emptyGrid(state.rows, state.cols);
    fillFreshBoard(state);
    if (findGroups(state).length === 0 && findHint(state)) return true;
  }
  return false;
}

export function goalsMet(state, level) {
  const collect = level.collect || [];
  for (const goal of collect) {
    if ((state.collect[goal.type] || 0) < goal.count) return false;
  }
  if (level.moss && state.mossCleared < state.mossTotal) return false;
  return true;
}

export function snapshotRun(state) {
  return {
    v: 1,
    levelId: state.levelId,
    seed: state.seed,
    rng: state.rng.s,
    nextId: state.nextId,
    rows: state.rows,
    cols: state.cols,
    types: state.types,
    movesLeft: state.movesLeft,
    startMoves: state.startMoves,
    score: state.score,
    collect: { ...state.collect },
    mossCleared: state.mossCleared,
    mossTotal: state.mossTotal,
    covers: state.covers.map(row => row.slice()),
    board: state.board.map(row => row.map(tile => (tile ? [tile.type, tile.special] : null))),
  };
}

function validRunShape(data) {
  if (!data || typeof data !== 'object') return false;
  if (!Number.isInteger(data.levelId) || !Number.isInteger(data.rows) || !Number.isInteger(data.cols)) return false;
  if (data.rows !== ROWS || data.cols !== COLS) return false;
  if (!Number.isInteger(data.movesLeft) || data.movesLeft <= 0 || !Number.isInteger(data.startMoves)) return false;
  if (!Number.isInteger(data.mossCleared) || !Number.isInteger(data.mossTotal)) return false;
  if (!Number.isFinite(data.score) || data.score < 0) return false;
  if (!Array.isArray(data.board) || data.board.length !== data.rows) return false;
  if (!Array.isArray(data.covers) || data.covers.length !== data.rows) return false;
  for (const row of data.board) {
    if (!Array.isArray(row) || row.length !== data.cols) return false;
    for (const cell of row) {
      if (cell === null) return false;
      if (!Array.isArray(cell) || cell.length !== 2) return false;
      const [type, special] = cell;
      if (!Number.isInteger(type) || !Number.isInteger(special)) return false;
      if (special < 0 || special > 4) return false;
      if (special === SPECIAL.RAINBOW) { if (type !== RAINBOW_TYPE) return false; }
      else if (type < 0 || type >= 6) return false;
    }
  }
  for (const row of data.covers) {
    if (!Array.isArray(row) || row.length !== data.cols) return false;
    for (const layer of row) if (!Number.isInteger(layer) || layer < 0 || layer > 3) return false;
  }
  return true;
}

export function restoreRun(level, data) {
  if (!validRunShape(data)) throw new Error('INVALID_RUN');
  if (data.levelId !== level.id) throw new Error('INVALID_RUN');
  const state = {
    levelId: level.id,
    seed: data.seed,
    rng: makeRng(data.rng),
    nextId: 1,
    rows: data.rows,
    cols: data.cols,
    types: level.types,
    board: emptyGrid(data.rows, data.cols),
    covers: data.covers.map(row => row.slice()),
    movesLeft: data.movesLeft,
    startMoves: data.startMoves,
    score: data.score,
    collect: {},
    mossTotal: 0,
    mossCleared: data.mossCleared,
  };
  for (let r = 0; r < data.rows; r++) {
    for (let c = 0; c < data.cols; c++) {
      const cell = data.board[r][c];
      state.board[r][c] = makeTile(state, cell[0], cell[1]);
    }
  }
  for (const [type, count] of Object.entries(data.collect || {})) {
    const numeric = Number(type);
    if (!Number.isInteger(numeric) || !Number.isFinite(count) || count < 0) throw new Error('INVALID_RUN');
    state.collect[numeric] = Math.floor(count);
  }
  state.mossTotal = state.covers.flat().reduce((sum, n) => sum + n, 0);
  if (state.mossTotal !== data.mossTotal) throw new Error('INVALID_RUN');
  if (findGroups(state).length !== 0) throw new Error('INVALID_RUN');
  if (goalsMet(state, level)) throw new Error('INVALID_RUN');
  return state;
}

export function startingCovers(level, rows, cols, patterns) {
  const covers = Array.from({ length: rows }, () => Array(cols).fill(0));
  if (!level.moss) return covers;
  const matcher = patterns[level.moss.pattern];
  if (!matcher) throw new Error(`UNKNOWN_MOSS_PATTERN:${level.moss.pattern}`);
  const layer = level.moss.layer || 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Moss only grows on the inner field: edge cells take far fewer matches,
      // so an objective there can strand a level even when play is otherwise fine.
      const inner = r > 0 && r < rows - 1 && c > 0 && c < cols - 1;
      if (inner && matcher(r, c, rows, cols)) covers[r][c] = layer;
    }
  }
  return covers;
}
