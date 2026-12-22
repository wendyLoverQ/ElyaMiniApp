// 「流光谜径」棋盘引擎：纯函数，无 DOM、无存档、无宿主 API。
// 连通判定、漏光判定、提示选择、星级计算都只在这里实现，生成器与运行时共用同一份逻辑。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

/** 顺时针顺序，索引即旋转步数。 */
export const DIRECTIONS = [
  { bit: NORTH, name: 'N', dx: 0, dy: -1 },
  { bit: EAST, name: 'E', dx: 1, dy: 0 },
  { bit: SOUTH, name: 'S', dx: 0, dy: 1 },
  { bit: WEST, name: 'W', dx: -1, dy: 0 },
];

export const OPPOSITE = { [NORTH]: SOUTH, [EAST]: WEST, [SOUTH]: NORTH, [WEST]: EAST };

const CLOCKWISE_INDEX = new Map(DIRECTIONS.map((direction, index) => [direction.bit, index]));

/** 顺时针旋转臂掩码；steps 可以是负数。 */
export function rotateArms(arms, steps) {
  const shift = ((steps % 4) + 4) % 4;
  if (shift === 0 || arms === 0) return arms;
  let result = 0;
  for (const direction of DIRECTIONS) {
    if ((arms & direction.bit) === 0) continue;
    const index = CLOCKWISE_INDEX.get(direction.bit);
    result |= DIRECTIONS[(index + shift) % 4].bit;
  }
  return result;
}

/**
 * levels.mjs 用紧凑数组存格：[基础臂, 初始旋转, 固定件]。
 * 所有引擎函数都以规范化后的对象读取，避免两套字段名。
 */
export function normalizeLevel(raw) {
  const cells = raw.cells.map((cell) => (Array.isArray(cell)
    ? { arms: cell[0] | 0, startRotation: cell[1] | 0, fixed: cell[2] === 1 ? 1 : 0 }
    : { arms: cell.arms | 0, startRotation: (cell.startRotation ?? cell.rot ?? 0) | 0, fixed: cell.fixed ? 1 : 0 }));
  return {
    id: raw.id,
    chapter: raw.chapter,
    size: raw.size,
    source: raw.source,
    sinks: raw.sinks.slice(),
    par: raw.par,
    cells,
  };
}

export function startRotations(level) {
  return level.cells.map((cell) => cell.startRotation | 0);
}

export function armCount(arms) {
  let count = 0;
  for (let value = arms; value; value &= value - 1) count++;
  return count;
}

export function pieceShape(arms) {
  const count = armCount(arms);
  if (count === 0) return 'empty';
  if (count === 1) return 'cap';
  if (count === 2) return (arms === (NORTH | SOUTH) || arms === (EAST | WEST)) ? 'line' : 'bend';
  if (count === 3) return 'branch';
  return 'cross';
}

/** 单元当前实际臂掩码。 */
export function armsAt(level, rotations, index) {
  const cell = level.cells[index];
  return cell.arms === 0 ? 0 : rotateArms(cell.arms, rotations[index] | 0);
}

export function isRotatable(level, index) {
  const cell = level.cells[index];
  return cell.arms !== 0 && cell.fixed !== 1;
}

/**
 * 严格连通判定：
 * 只有两侧都存在对向臂时才算接通；从光源出发做可达性传播。
 * 已点亮单元上任何没有接通的臂（含指向棋盘外）都算漏光。
 */
export function analyze(level, rotations) {
  const size = level.size;
  const total = size * size;
  const masks = new Array(total);
  for (let index = 0; index < total; index++) {
    const cell = level.cells[index];
    masks[index] = cell.arms === 0 ? 0 : rotateArms(cell.arms, rotations[index] | 0);
  }

  const lit = new Set([level.source]);
  const queue = [level.source];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor];
    const x = index % size;
    const y = (index / size) | 0;
    for (const direction of DIRECTIONS) {
      if ((masks[index] & direction.bit) === 0) continue;
      const nx = x + direction.dx;
      const ny = y + direction.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if ((masks[next] & OPPOSITE[direction.bit]) === 0) continue;
      if (lit.has(next)) continue;
      lit.add(next);
      queue.push(next);
    }
  }

  const leaks = [];
  for (const index of lit) {
    const x = index % size;
    const y = (index / size) | 0;
    for (const direction of DIRECTIONS) {
      if ((masks[index] & direction.bit) === 0) continue;
      const nx = x + direction.dx;
      const ny = y + direction.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) {
        leaks.push({ index, direction: direction.name, x: nx, y: ny, edge: true });
        continue;
      }
      const next = ny * size + nx;
      if ((masks[next] & OPPOSITE[direction.bit]) === 0) {
        leaks.push({ index, direction: direction.name, x: nx, y: ny, edge: false });
      }
    }
  }

  const sinks = level.sinks.map((index) => ({ index, lit: lit.has(index) }));
  const solved = sinks.every((sink) => sink.lit) && leaks.length === 0;

  return { masks, lit, leaks, sinks, solved, litCount: lit.size };
}

/** 设计解里的树距离，用于让提示从光源向外推进。 */
export function solutionDistances(level) {
  const size = level.size;
  const distances = new Array(size * size).fill(Number.POSITIVE_INFINITY);
  distances[level.source] = 0;
  const queue = [level.source];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor];
    const x = index % size;
    const y = (index / size) | 0;
    const arms = level.cells[index].arms;
    for (const direction of DIRECTIONS) {
      if ((arms & direction.bit) === 0) continue;
      const nx = x + direction.dx;
      const ny = y + direction.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const next = ny * size + nx;
      if ((level.cells[next].arms & OPPOSITE[direction.bit]) === 0) continue;
      if (distances[next] !== Number.POSITIVE_INFINITY) continue;
      distances[next] = distances[index] + 1;
      queue.push(next);
    }
  }
  return distances;
}

/**
 * 提示永远指向设计解，因此照着提示走一定能通关。
 * 返回最靠近光源、且视觉上仍与设计解不同的可旋转单元。
 */
export function hintFor(level, rotations) {
  const distances = solutionDistances(level);
  let best = null;
  for (let index = 0; index < level.cells.length; index++) {
    const cell = level.cells[index];
    if (cell.arms === 0 || cell.fixed === 1) continue;
    if (distances[index] === Number.POSITIVE_INFINITY) continue;
    if (rotateArms(cell.arms, rotations[index] | 0) === cell.arms) continue;
    if (best === null || distances[index] < best.distance) {
      best = { index, distance: distances[index] };
    }
  }
  if (best === null) return null;
  const clockwise = ((4 - (rotations[best.index] | 0) % 4) % 4);
  return {
    index: best.index,
    clockwiseSteps: clockwise,
    direction: clockwise <= 2 ? 1 : -1,
  };
}

export function isAligned(level, rotations, index) {
  const cell = level.cells[index];
  if (cell.arms === 0) return true;
  return rotateArms(cell.arms, rotations[index] | 0) === cell.arms;
}

/** 通关星级：不用提示且步数接近理论最优拿三星；提示过多或步数过多降星。 */
export function starsFor(level, moves, hints) {
  if (moves <= level.par + 2 && hints === 0) return 3;
  if (moves <= level.par + 8 && hints <= 2) return 2;
  return 1;
}

export function levelMechanics(level) {
  const branch = level.cells.some((cell) => armCount(cell.arms) === 3);
  const fixed = level.cells.some((cell) => cell.fixed === 1);
  return {
    multiSink: level.sinks.length > 1,
    branch,
    fixed,
    sinks: level.sinks.length,
  };
}
