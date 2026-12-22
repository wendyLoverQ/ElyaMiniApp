// 关卡审计核心：真实物理轨迹搜索 + 实体位置检查（供 CLI 与静态门禁共用）。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { LEVELS } from '../levels.mjs';
import { createWorld, simulateArc, TILE, PHYS } from '../engine.mjs';

function tileFree(level, tx, ty) {
  return tx >= 0 && ty >= 0 && tx < level.width && ty < level.height;
}

function solidAtTile(world, level, tx, ty) {
  if (!tileFree(level, tx, ty)) return false;
  return world.solid[ty * level.width + tx] === 1 || world.crumbleAt[ty * level.width + tx] >= 0 || world.oneway[ty * level.width + tx] === 1;
}

function supportedAt(world, level, x, feetY) {
  const row = Math.round(feetY / TILE);
  if (Math.abs(row * TILE - feetY) > 2.5) return false;
  const left = Math.floor((x + 4) / TILE);
  const right = Math.floor((x + PHYS.playerW - 4) / TILE);
  for (let tx = left; tx <= right; tx++) {
    if (solidAtTile(world, level, tx, row)) return true;
  }
  for (const ghost of world.ghosts) {
    if (x + PHYS.playerW > ghost.x + 6 && x < ghost.x + ghost.w - 6 && Math.abs(ghost.y - feetY) <= 2.5) return true;
  }
  return false;
}

function fitsAt(world, level, x, feetY) {
  const top = feetY - PHYS.playerH;
  const left = Math.floor((x + 3) / TILE);
  const right = Math.floor((x + PHYS.playerW - 3) / TILE);
  const y0 = Math.floor((top + 3) / TILE);
  const y1 = Math.floor((feetY - 3) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (tileFree(level, tx, ty) && (world.solid[ty * level.width + tx] || world.crumbleAt[ty * level.width + tx] >= 0)) return false;
    }
  }
  return true;
}

function levelMap(level, world) {
  const rows = [];
  for (let ty = 0; ty < level.height; ty++) {
    let line = '';
    for (let tx = 0; tx < level.width; tx++) {
      const index = ty * level.width + tx;
      let glyph = world.solid[index] ? '#' : world.oneway[index] ? '=' : world.spike[index] ? '^' : world.crumbleAt[index] >= 0 ? 'x' : '.';
      if (level.spawn.x === tx && level.spawn.y === ty + 1) glyph = 'S';
      if (level.goal.x === tx && level.goal.y === ty + 1) glyph = 'G';
      if ((level.checkpoints ?? []).some(([x, y]) => x === tx && y === ty + 1)) glyph = 'C';
      if ((level.wisps ?? []).some(([x, y]) => x === tx && y === ty)) glyph = 'o';
      line += glyph;
    }
    rows.push(line);
  }
  return rows.join('\n');
}

// 对单个关卡执行实体检查与可达性搜索；返回失败原因列表。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function auditLevel(level) {
  const failures = [];
  const reason = message => failures.push(`L${level.id} ${level.slug}: ${message}`);
  const world = createWorld(level, { ghosts: true });
  if (!solidAtTile(world, level, level.spawn.x, level.spawn.y)) reason(`spawn has no floor at ${level.spawn.x},${level.spawn.y}`);
  if (!solidAtTile(world, level, level.goal.x, level.goal.y)) reason(`goal has no floor at ${level.goal.x},${level.goal.y}`);
  for (const [x, y] of level.checkpoints ?? []) {
    if (!solidAtTile(world, level, x, y)) reason(`checkpoint ${x},${y} has no floor`);
    if (solidAtTile(world, level, x, y - 1)) reason(`checkpoint ${x},${y} has no standing space`);
  }
  for (const [x, y] of level.wisps ?? []) {
    if (solidAtTile(world, level, x, y)) reason(`wisp ${x},${y} is inside terrain`);
  }
  for (const [x, y] of level.spikes ?? []) {
    if (!solidAtTile(world, level, x, y + 1)) reason(`spikes ${x},${y} float without ground`);
  }
  for (const mover of world.movers) {
    for (let index = 0; index <= 8; index++) {
      const u = index / 8;
      const box = {
        x: mover.baseX + (mover.axis === 'x' ? mover.distPx * u : 0),
        y: mover.baseY + (mover.axis === 'y' ? mover.distPx * u : 0),
        w: mover.w,
        h: mover.h,
      };
      const left = Math.floor(box.x / TILE);
      const right = Math.floor((box.x + box.w - 1) / TILE);
      const top = Math.floor(box.y / TILE);
      const bottom = Math.floor((box.y + box.h - 1) / TILE);
      for (let ty = top; ty <= bottom; ty++) {
        for (let tx = left; tx <= right; tx++) {
          if (world.solid[ty * level.width + tx]) reason(`mover ${mover.id} passes through solid ${tx},${ty}`);
        }
      }
    }
  }
  for (const saw of world.saws) {
    for (let index = 0; index <= 8; index++) {
      const u = index / 8;
      const cx = saw.baseX + (saw.axis === 'x' ? saw.distPx * u : 0);
      const cy = saw.baseY + (saw.axis === 'y' ? saw.distPx * u : 0);
      const tx = Math.floor(cx / TILE);
      const ty = Math.floor(cy / TILE);
      if (world.solid[ty * level.width + tx]) reason(`saw ${saw.id} passes through solid ${tx},${ty}`);
      if (cx < saw.radius || cx > level.width * TILE - saw.radius) reason(`saw ${saw.id} leaves the level`);
    }
  }

  const startX = (level.spawn.x + 0.5) * TILE - PHYS.playerW / 2;
  const startFeet = level.spawn.y * TILE;
  const queue = [{ tx: level.spawn.x, ty: level.spawn.y, x: startX, feetY: startFeet }];
  const visited = new Set([`${Math.round(startFeet / TILE)}:${Math.round(startX / 12)}`]);
  const reachedWisps = new Set();
  let goalReached = false;
  let nodes = 0;
  const dirs = [-1, -0.4, 0, 0.4, 1];
  while (queue.length && nodes < 600) {
    const node = queue.shift();
    nodes++;
    const takeoffs = [];
    const seen = new Set();
    const addTakeoff = x => {
      const key = Math.round(x);
      if (seen.has(key)) return;
      if (x < 4 || x > level.width * TILE - PHYS.playerW - 4) return;
      if (!supportedAt(world, level, x, node.feetY)) return;
      if (!fitsAt(world, level, x, node.feetY)) return;
      seen.add(key);
      takeoffs.push(x);
    };
    for (let step = 0; step <= 14; step++) {
      addTakeoff(node.x + step * 24);
      addTakeoff(node.x - step * 24);
    }
    if (!takeoffs.length) takeoffs.push(node.x);
    const attempts = [];
    for (const x of takeoffs) {
      for (const direction of dirs) {
        attempts.push({ x, direction, jump: true, holdJump: true, preRun: 0.05, speed: direction * 260 });
      }
      for (const direction of [-1, 0, 1]) {
        attempts.push({ x, direction, jump: true, holdJump: false, preRun: 0.05, speed: direction * 200 });
      }
    }
    for (const direction of [-1, 0, 1]) attempts.push({ x: node.x, direction, jump: false, holdJump: false, speed: direction * 292 });
    for (const attempt of attempts) {
      const result = simulateArc(world, { tx: node.tx, ty: node.ty, x: attempt.x, y: node.feetY }, attempt);
      for (const id of result.collected) reachedWisps.add(id);
      if (result.goalReached) goalReached = true;
      if (result.died || result.timedOut || result.tx === undefined) continue;
      const feetY = result.feetY;
      const key = `${Math.round(feetY / TILE)}:${Math.round(result.x / 24)}`;
      if (visited.has(key)) continue;
      if (feetY < -4 * TILE || feetY > level.height * TILE) continue;
      visited.add(key);
      queue.push({
        tx: Math.floor((result.x + PHYS.playerW / 2) / TILE),
        ty: Math.round(feetY / TILE),
        x: result.x,
        feetY,
      });
      const landedGhost = world.ghosts.find(ghost => Math.abs(ghost.y - feetY) < 1 && result.x + PHYS.playerW > ghost.x && result.x < ghost.x + ghost.w);
      if (landedGhost) {
        for (const ghost of world.ghosts.filter(item => item.moverId === landedGhost.moverId)) {
          const rideX = Math.min(Math.max(result.x + (ghost.x - landedGhost.x), ghost.x + 2), ghost.x + ghost.w - PHYS.playerW - 2);
          const rideKey = `${Math.round(ghost.y / TILE)}:${Math.round(rideX / 12)}:ride${ghost.moverId}`;
          if (visited.has(rideKey)) continue;
          visited.add(rideKey);
          queue.push({ tx: Math.floor((rideX + PHYS.playerW / 2) / TILE), ty: Math.round(ghost.y / TILE), x: rideX, feetY: ghost.y });
        }
      }
    }
  }
  if (!goalReached) reason('goal is not reachable with the real jump physics');
  for (const wisp of world.wisps) {
    if (!reachedWisps.has(wisp.id)) reason(`wisp ${wisp.id} (${wisp.x / TILE},${wisp.y / TILE}) is not reachable`);
  }
  return {
    level,
    world,
    failures,
    report: { id: level.id, nodes: visited.size, goalReached, wisps: `${reachedWisps.size}/${world.wisps.length}` },
  };
}

export function auditLevels() {
  const levels = [];
  const failures = [];
  for (const level of LEVELS) {
    const result = auditLevel(level);
    levels.push(result.report);
    failures.push(...result.failures);
  }
  const apex = (PHYS.jumpSpeed ** 2) / (2 * PHYS.gravity);
  const airtime = (2 * PHYS.jumpSpeed) / PHYS.gravity;
  const reach = airtime * PHYS.runSpeed;
  return {
    levels,
    failures,
    physics: {
      tile: TILE,
      jumpApexPx: Math.round(apex),
      jumpApexTiles: +(apex / TILE).toFixed(2),
      flatJumpTiles: +(reach / TILE).toFixed(2),
      springTiles: +((PHYS.springSpeed ** 2) / (2 * PHYS.gravity) / TILE).toFixed(2),
    },
  };
}

export { levelMap };
