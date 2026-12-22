// 关卡构造器：先生成网格迷宫树，再抽取「光源 → 全部光庭」的最小子树，按度分配管件。
// 因此每一关都自带一条真实解；写盘前再用 engine.mjs 的同一套判定复核可解性与初始未解。
// 生成结果稳定可复现：每关使用固定种子序列。编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { analyze, hintFor, normalizeLevel, rotateArms, starsFor } from '../engine.mjs';

const NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;
const DIRECTIONS = [
  { bit: NORTH, dx: 0, dy: -1 },
  { bit: EAST, dx: 1, dy: 0 },
  { bit: SOUTH, dx: 0, dy: 1 },
  { bit: WEST, dx: -1, dy: 0 },
];
const OPPOSITE = { [NORTH]: SOUTH, [EAST]: WEST, [SOUTH]: NORTH, [WEST]: EAST };

const CHAPTERS = [
  {
    id: 1,
    name: { 'zh-CN': '初光', 'zh-TW': '初光', en: 'First Light' },
    note: {
      'zh-CN': '认识旋转与漏光',
      'zh-TW': '認識旋轉與漏光',
      en: 'Rotation and spill',
    },
  },
  {
    id: 2,
    name: { 'zh-CN': '分流', 'zh-TW': '分流', en: 'Branching' },
    note: {
      'zh-CN': '三通与固定件登场',
      'zh-TW': '三通與固定件登場',
      en: 'Tees and fixed pieces',
    },
  },
  {
    id: 3,
    name: { 'zh-CN': '棱镜', 'zh-TW': '稜鏡', en: 'Prism' },
    note: {
      'zh-CN': '双终点、三终点交织',
      'zh-TW': '雙終點、三終點交織',
      en: 'Two and three shrines',
    },
  },
  {
    id: 4,
    name: { 'zh-CN': '极光', 'zh-TW': '極光', en: 'Aurora' },
    note: {
      'zh-CN': '长路、多终点与锁定结构',
      'zh-TW': '長路、多終點與鎖定結構',
      en: 'Long routes under locked frames',
    },
  },
];

// size 棋盘边长，sinks 光庭数量，fixed 固定件数量，cells 子树单元范围，bends 最少转折数。
const SPECS = [
  { id: 1, chapter: 1, size: 4, sinks: 1, fixed: 0, cells: [7, 10], bends: 2 },
  { id: 2, chapter: 1, size: 4, sinks: 1, fixed: 0, cells: [7, 10], bends: 2 },
  { id: 3, chapter: 1, size: 4, sinks: 1, fixed: 0, cells: [8, 11], bends: 2 },
  { id: 4, chapter: 1, size: 4, sinks: 1, fixed: 0, cells: [8, 12], bends: 3 },
  { id: 5, chapter: 1, size: 5, sinks: 1, fixed: 0, cells: [9, 12], bends: 3 },
  { id: 6, chapter: 1, size: 5, sinks: 1, fixed: 0, cells: [10, 14], bends: 3 },
  { id: 7, chapter: 1, size: 5, sinks: 1, fixed: 0, cells: [11, 15], bends: 4 },
  { id: 8, chapter: 1, size: 5, sinks: 1, fixed: 0, cells: [11, 16], bends: 4 },
  { id: 9, chapter: 2, size: 5, sinks: 1, fixed: 1, cells: [12, 16], bends: 4 },
  { id: 10, chapter: 2, size: 5, sinks: 1, fixed: 1, cells: [12, 17], bends: 4 },
  { id: 11, chapter: 2, size: 5, sinks: 2, fixed: 0, cells: [13, 18], bends: 4 },
  { id: 12, chapter: 2, size: 5, sinks: 2, fixed: 0, cells: [14, 19], bends: 4 },
  { id: 13, chapter: 2, size: 5, sinks: 2, fixed: 1, cells: [14, 20], bends: 4 },
  { id: 14, chapter: 2, size: 5, sinks: 2, fixed: 1, cells: [15, 21], bends: 5 },
  { id: 15, chapter: 2, size: 6, sinks: 2, fixed: 1, cells: [18, 24], bends: 5 },
  { id: 16, chapter: 2, size: 6, sinks: 2, fixed: 2, cells: [18, 25], bends: 5 },
  { id: 17, chapter: 3, size: 6, sinks: 2, fixed: 2, cells: [19, 26], bends: 5 },
  { id: 18, chapter: 3, size: 6, sinks: 2, fixed: 2, cells: [20, 27], bends: 6 },
  { id: 19, chapter: 3, size: 6, sinks: 3, fixed: 1, cells: [21, 28], bends: 5 },
  { id: 20, chapter: 3, size: 6, sinks: 3, fixed: 2, cells: [22, 29], bends: 6 },
  { id: 21, chapter: 3, size: 6, sinks: 3, fixed: 2, cells: [22, 30], bends: 6 },
  { id: 22, chapter: 3, size: 6, sinks: 3, fixed: 3, cells: [23, 30], bends: 6 },
  { id: 23, chapter: 3, size: 6, sinks: 3, fixed: 3, cells: [23, 31], bends: 7 },
  { id: 24, chapter: 3, size: 6, sinks: 3, fixed: 3, cells: [24, 32], bends: 7 },
  { id: 25, chapter: 4, size: 7, sinks: 3, fixed: 2, cells: [26, 34], bends: 7 },
  { id: 26, chapter: 4, size: 7, sinks: 3, fixed: 3, cells: [27, 35], bends: 7 },
  { id: 27, chapter: 4, size: 7, sinks: 3, fixed: 3, cells: [27, 36], bends: 8 },
  { id: 28, chapter: 4, size: 7, sinks: 3, fixed: 4, cells: [28, 36], bends: 8 },
  { id: 29, chapter: 4, size: 7, sinks: 4, fixed: 2, cells: [30, 40], bends: 8 },
  { id: 30, chapter: 4, size: 7, sinks: 4, fixed: 3, cells: [30, 41], bends: 8 },
  { id: 31, chapter: 4, size: 7, sinks: 4, fixed: 4, cells: [31, 42], bends: 9 },
  { id: 32, chapter: 4, size: 7, sinks: 4, fixed: 4, cells: [32, 44], bends: 9 },
];

const REJECTIONS = new Map();
function reject(reason) {
  REJECTIONS.set(reason, (REJECTIONS.get(reason) ?? 0) + 1);
  return null;
}

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const index = (x, y, size) => y * size + x;
const inBounds = (x, y, size) => x >= 0 && y >= 0 && x < size && y < size;
const isBorder = (x, y, size) => x === 0 || y === 0 || x === size - 1 || y === size - 1;
const edgeKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`);

function carveMaze(size, random) {
  const total = size * size;
  const visited = new Uint8Array(total);
  const edges = new Set();
  const stack = [Math.floor(random() * total)];
  visited[stack[0]] = 1;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const x = current % size;
    const y = (current / size) | 0;
    const options = [];
    for (const direction of DIRECTIONS) {
      const nx = x + direction.dx;
      const ny = y + direction.dy;
      if (!inBounds(nx, ny, size)) continue;
      const next = index(nx, ny, size);
      if (visited[next]) continue;
      options.push(next);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(random() * options.length)];
    edges.add(edgeKey(current, next));
    visited[next] = 1;
    stack.push(next);
  }
  return edges;
}

function buildAdjacency(size, edges) {
  const adjacency = Array.from({ length: size * size }, () => []);
  for (const key of edges) {
    const [a, b] = key.split(':').map(Number);
    adjacency[a].push(b);
    adjacency[b].push(a);
  }
  return adjacency;
}

function distanceMap(adjacency, start) {
  const distances = new Array(adjacency.length).fill(-1);
  distances[start] = 0;
  const queue = [start];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    for (const next of adjacency[current]) {
      if (distances[next] !== -1) continue;
      distances[next] = distances[current] + 1;
      queue.push(next);
    }
  }
  return distances;
}

function pickSource(size, random) {
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  if (random() < 0.55) return corners[Math.floor(random() * corners.length)];
  const border = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (isBorder(x, y, size)) border.push(index(x, y, size));
  }
  return border[Math.floor(random() * border.length)];
}

function pickSinks(size, source, count, adjacency, random) {
  const distances = distanceMap(adjacency, source);
  const sx = source % size;
  const sy = (source / size) | 0;
  const candidates = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isBorder(x, y, size)) continue;
      const cell = index(x, y, size);
      if (cell === source) continue;
      if (Math.max(Math.abs(x - sx), Math.abs(y - sy)) <= 1) continue;
      if (distances[cell] < 3) continue;
      candidates.push({ cell, distance: distances[cell] });
    }
  }
  candidates.sort((a, b) => b.distance - a.distance);
  const shortlist = candidates.slice(0, Math.max(count * 4, Math.min(candidates.length, 12)));
  const chosen = [];
  while (chosen.length < count && shortlist.length > 0) {
    const pick = Math.floor(random() * shortlist.length);
    const candidate = shortlist.splice(pick, 1)[0];
    const cx = candidate.cell % size;
    const cy = (candidate.cell / size) | 0;
    const crowded = chosen.some((cell) => Math.abs((cell % size) - cx) + Math.abs(((cell / size) | 0) - cy) < 2);
    if (crowded) continue;
    chosen.push(candidate.cell);
  }
  return chosen;
}

function subtreeOf(size, adjacency, source, sinks) {
  const parent = new Array(size * size).fill(-1);
  const seen = new Uint8Array(size * size);
  seen[source] = 1;
  const queue = [source];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const current = queue[cursor];
    for (const next of adjacency[current]) {
      if (seen[next]) continue;
      seen[next] = 1;
      parent[next] = current;
      queue.push(next);
    }
  }
  const cells = new Set([source]);
  const edges = new Set();
  for (const sink of sinks) {
    let cursor = sink;
    cells.add(cursor);
    while (cursor !== source) {
      const up = parent[cursor];
      if (up < 0) return null;
      edges.add(edgeKey(cursor, up));
      cells.add(up);
      cursor = up;
    }
  }
  return { cells, edges };
}

function maskFromNeighbours(size, cell, neighbours) {
  const x = cell % size;
  const y = (cell / size) | 0;
  let mask = 0;
  for (const neighbour of neighbours) {
    const nx = neighbour % size;
    const ny = (neighbour / size) | 0;
    if (ny === y - 1) mask |= NORTH;
    else if (nx === x + 1) mask |= EAST;
    else if (ny === y + 1) mask |= SOUTH;
    else if (nx === x - 1) mask |= WEST;
  }
  return mask;
}

function stepFrom(size, cell, bit) {
  const x = cell % size;
  const y = (cell / size) | 0;
  const direction = DIRECTIONS.find((item) => item.bit === bit);
  const nx = x + direction.dx;
  const ny = y + direction.dy;
  if (!inBounds(nx, ny, size)) return -1;
  return index(nx, ny, size);
}

function initialOffset(arms, random) {
  const symmetric = arms === (NORTH | SOUTH) || arms === (EAST | WEST) || arms === (NORTH | EAST | SOUTH | WEST);
  const pool = symmetric ? [1, 3] : [1, 2, 3];
  return pool[Math.floor(random() * pool.length)];
}

function attemptLevel(spec, seed) {
  const random = mulberry32(seed);
  const size = spec.size;
  const edges = carveMaze(size, random);
  const adjacency = buildAdjacency(size, edges);
  const source = pickSource(size, random);
  const sinks = pickSinks(size, source, spec.sinks, adjacency, random);
  if (sinks.length !== spec.sinks) return reject('sinks');

  const subtree = subtreeOf(size, adjacency, source, sinks);
  if (!subtree) return reject('no-subtree');
  if (subtree.cells.size < spec.cells[0] || subtree.cells.size > spec.cells[1]) return reject('cells-band');

  const neighbours = new Map();
  for (const cell of subtree.cells) neighbours.set(cell, []);
  for (const key of subtree.edges) {
    const [a, b] = key.split(':').map(Number);
    neighbours.get(a)?.push(b);
    neighbours.get(b)?.push(a);
  }

  let bends = 0;
  let branches = 0;
  for (const [cell, list] of neighbours) {
    if (list.length === 4) return reject('degree-4');
    if (cell === source || sinks.includes(cell)) {
      if (list.length !== 1) return reject('endpoint-degree');
      continue;
    }
    if (list.length === 1) return reject('stray-leaf');
    if (list.length === 3) branches++;
    if (list.length === 2) {
      const arms = maskFromNeighbours(size, cell, list);
      const straight = arms === (NORTH | SOUTH) || arms === (EAST | WEST);
      if (!straight) bends++;
    }
  }
  if (bends < spec.bends) return reject('bends');
  if (spec.sinks > 1 && branches === 0) return reject('branch');

  const candidates = [...subtree.cells]
    .filter((cell) => cell !== source && !sinks.includes(cell))
    .filter((cell) => (neighbours.get(cell) ?? []).length >= 2)
    .filter((cell) => !(neighbours.get(source) ?? []).includes(cell));
  if (spec.fixed > candidates.length) return reject('fixed-capacity');
  const shuffled = candidates.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const fixedCells = new Set(shuffled.slice(0, spec.fixed));

  // 光源开局就指向设计通路：棋盘一亮，玩家立刻看到光被哪一格截断。
  const sourceArms = maskFromNeighbours(size, source, neighbours.get(source) ?? []);
  if (sourceArms === 0) return reject('endpoint-arms');

  const cells = [];
  let par = 0;
  for (let cell = 0; cell < size * size; cell++) {
    if (!subtree.cells.has(cell)) {
      cells.push([0, 0, 0]);
      continue;
    }
    const arms = maskFromNeighbours(size, cell, neighbours.get(cell) ?? []);
    if (cell === source || sinks.includes(cell)) {
      if (arms === 0) return reject('endpoint-arms');
    }
    const fixed = fixedCells.has(cell);
    const rotation = cell === source || fixed ? 0 : initialOffset(arms, random);
    if (cell !== source && !fixed) par += Math.min(rotation, 4 - rotation);
    cells.push([arms, rotation, fixed ? 1 : 0]);
  }

  if (par < 2) return reject('par');

  const level = {
    id: spec.id,
    chapter: spec.chapter,
    size,
    source,
    sinks: sinks.slice().sort((a, b) => a - b),
    cells,
    par,
  };

  const initialRotations = cells.map((cell) => cell[1]);
  const solutionRotations = cells.map(() => 0);
  const normalized = normalizeLevel(level);
  const initial = analyze(normalized, initialRotations);
  const solved = analyze(normalized, solutionRotations);
  if (initial.solved) return reject('init-solved');
  if (!solved.solved) return reject('solution-invalid');

  let rotatable = 0;
  for (let cell = 0; cell < cells.length; cell++) {
    if (cells[cell][0] === 0 || cells[cell][2] === 1) continue;
    rotatable++;
    if (cell === source) continue;
    if (rotateArms(cells[cell][0], cells[cell][1]) === cells[cell][0]) return reject('init-aligned');
  }
  if (rotatable < 3) return reject('rotatable');
  if (hintFor(normalized, initialRotations) === null) return reject('hint');
  if (starsFor(level, par, 0) !== 3) return null;

  return {
    level,
    stats: {
      id: spec.id,
      size,
      sinks: sinks.length,
      cells: subtree.cells.size,
      fixed: spec.fixed,
      rotatable,
      bends,
      branches,
      par,
    },
  };
}

function buildLevel(spec, previousPar) {
  for (let attempt = 0; attempt < 8000; attempt++) {
    const result = attemptLevel(spec, 90001 + spec.id * 7919 + attempt * 104729);
    if (!result) continue;
    if (result.level.par < previousPar) continue;
    return result;
  }
  throw new Error(`关卡 ${spec.id} 在既定约束下没有构造成功：${JSON.stringify(Object.fromEntries(REJECTIONS))}`);
}

const built = [];
let previousPar = 0;
for (const spec of SPECS) {
  const result = buildLevel(spec, previousPar);
  previousPar = result.level.par;
  built.push(result);
}

const lines = [];
lines.push('// 自动生成，请勿手改；重新生成：node tools/build-levels.mjs');
lines.push('// 每格为 [基础臂掩码, 初始旋转, 固定件]，设计解旋转恒为 0；臂掩码 N=1 E=2 S=4 W=8。');
lines.push('// 构造方式保证每关都存在一条「光源 → 全部光庭」的真实解；光源开局对准该解，其余可旋转件全部错位。');
lines.push('// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash');
lines.push('');
lines.push(`export const chapters = ${JSON.stringify(CHAPTERS, null, 2)};`);
lines.push('');
lines.push('export const levels = [');
for (const { level } of built) {
  const cells = level.cells.map((cell) => `[${cell[0]},${cell[1]},${cell[2]}]`).join(',');
  lines.push('  {');
  lines.push(`    id: ${level.id}, chapter: ${level.chapter}, size: ${level.size}, source: ${level.source},`);
  lines.push(`    sinks: [${level.sinks.join(', ')}], par: ${level.par},`);
  lines.push(`    cells: [${cells}],`);
  lines.push('  },');
}
lines.push('];');
lines.push('');
lines.push('export const levelById = new Map(levels.map((level) => [level.id, level]));');
lines.push('export const totalLevels = levels.length;');
lines.push('');

const target = fileURLToPath(new URL('../levels.mjs', import.meta.url));
await writeFile(target, lines.join('\n'), 'utf8');

const table = built.map(({ stats }) => stats);
console.log(JSON.stringify({
  levels: table.length,
  cells: table.reduce((sum, row) => sum + row.cells, 0),
  par: table.map((row) => row.par),
  sizes: table.map((row) => row.size),
  sinks: table.map((row) => row.sinks),
  fixed: table.map((row) => row.fixed),
}, null, 2));
