// 云岛跃迁 · 物理与世界构建
// 固定步进、分轴碰撞、土狼时间、跳跃缓冲、移动平台携带、碎裂平台与危险物。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

export const TILE = 48;
export const VIEW = Object.freeze({ width: 600, height: 528 });

export const PHYS = Object.freeze({
  playerW: 26,
  playerH: 40,
  runSpeed: 292,
  groundAccel: 2500,
  airAccel: 1850,
  groundFriction: 3000,
  airDrag: 900,
  gravity: 2050,
  fallCap: 1160,
  jumpSpeed: 700,
  jumpCut: 240,
  coyote: 0.1,
  buffer: 0.12,
  springSpeed: 1120,
  crumbleShake: 0.6,
  crumbleRespawn: 2.8,
  step: 1 / 120,
  maxFrame: 0.25,
});

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const approach = (value, target, delta) => (value < target ? Math.min(value + delta, target) : Math.max(value - delta, target));

function fillRect(grid, cols, rows, x, y, w, h) {
  for (let ty = Math.max(0, y); ty < Math.min(rows, y + h); ty++) {
    for (let tx = Math.max(0, x); tx < Math.min(cols, x + w); tx++) grid[ty * cols + tx] = 1;
  }
}

// 由关卡数据构建静态世界；ghosts 仅供静态校验在移动平台采样位置放置临时实体。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function createWorld(level, options = {}) {
  const cols = level.width;
  const rows = level.height;
  const solid = new Uint8Array(cols * rows);
  const oneway = new Uint8Array(cols * rows);
  const spike = new Uint8Array(cols * rows);
  const crumbleAt = new Int32Array(cols * rows).fill(-1);
  for (const [x, y, w, h] of level.solids ?? []) fillRect(solid, cols, rows, x, y, w, h ?? 1);
  for (const [x, y, w] of level.ledges ?? []) fillRect(oneway, cols, rows, x, y, w, 1);
  for (const [x, y, w = 1] of level.spikes ?? []) fillRect(spike, cols, rows, x, y, w, 1);

  const crumbles = (level.crumbles ?? []).map(([x, y, w = 1], id) => {
    const entry = { id, tx: x, ty: y, x: x * TILE, y: y * TILE, w: w * TILE, h: TILE };
    for (let tx = x; tx < x + w; tx++) crumbleAt[y * cols + tx] = id;
    return entry;
  });

  const springs = (level.springs ?? []).map(([x, y]) => {
    const top = (y + 1) * TILE - 14;
    return { tx: x, ty: y, x: x * TILE + 6, y: top, w: TILE - 12, h: 14, top, press: 0, cooldown: 0 };
  });

  const movers = (level.movers ?? []).map((mover, id) => {
    const distPx = (mover.dist ?? 0) * TILE;
    return {
      id,
      axis: mover.axis,
      baseX: mover.x * TILE,
      baseY: mover.y * TILE,
      x: mover.x * TILE,
      y: mover.y * TILE,
      w: mover.w * TILE,
      h: (mover.h ?? 0.6) * TILE,
      distPx,
      period: Math.max(1.6, (2 * distPx) / Math.max(20, mover.speed ?? 70)),
      phase: mover.phase ?? 0,
      dx: 0,
      dy: 0,
    };
  });

  const saws = (level.saws ?? []).map((saw, id) => ({
    id,
    axis: saw.axis ?? 'x',
    baseX: saw.x * TILE,
    baseY: saw.y * TILE,
    cx: saw.x * TILE,
    cy: saw.y * TILE,
    distPx: (saw.dist ?? 0) * TILE,
    period: Math.max(1.4, (2 * (saw.dist ?? 0) * TILE) / Math.max(20, saw.speed ?? 80)),
    phase: saw.phase ?? 0,
    radius: (saw.radius ?? 0.42) * TILE,
  }));

  const wisps = (level.wisps ?? []).map(([x, y], id) => ({
    id,
    cx: (x + 0.5) * TILE,
    cy: (y + 0.5) * TILE,
    x: x * TILE,
    y: y * TILE,
    taken: false,
  }));

  const checkpoints = (level.checkpoints ?? []).map(([x, y], id) => ({
    id,
    tx: x,
    ty: y,
    x: (x + 0.1) * TILE,
    y: (y - 1.5) * TILE,
    w: TILE * 0.8,
    h: TILE * 1.5,
    baseY: y * TILE,
    active: false,
  }));

  const goal = {
    tx: level.goal.x,
    ty: level.goal.y,
    x: (level.goal.x + 0.06) * TILE,
    y: (level.goal.y - 1.9) * TILE,
    w: TILE * 0.88,
    h: TILE * 1.9,
  };

  const ghosts = [];
  if (options.ghosts) {
    for (const mover of movers) {
      for (let i = 0; i < 9; i++) {
        const u = i / 8;
        ghosts.push({
          moverId: mover.id,
          x: mover.baseX + (mover.axis === 'x' ? mover.distPx * u : 0),
          y: mover.baseY + (mover.axis === 'y' ? mover.distPx * u : 0),
          w: mover.w,
          h: mover.h,
        });
      }
    }
  }

  return {
    level,
    cols,
    rows,
    widthPx: cols * TILE,
    heightPx: rows * TILE,
    solid,
    oneway,
    spike,
    crumbleAt,
    crumbles,
    springs,
    movers,
    saws,
    wisps,
    checkpoints,
    goal,
    ghosts,
    spawn: level.spawn,
  };
}

function tileIndex(world, tx, ty) {
  return ty * world.cols + tx;
}

function inside(world, tx, ty) {
  return tx >= 0 && ty >= 0 && tx < world.cols && ty < world.rows;
}

// 实体地形判定：世界左右为墙，天空与深渊开放。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
function staticBlockAt(run, tx, ty) {
  const world = run.world;
  if (tx < 0 || tx >= world.cols) return true;
  if (ty < 0 || ty >= world.rows) return false;
  const index = tileIndex(world, tx, ty);
  if (world.solid[index]) return true;
  const crumbleId = world.crumbleAt[index];
  if (crumbleId >= 0) {
    const crumble = run.crumbles[crumbleId];
    return crumble.state === 'solid' || crumble.state === 'shake';
  }
  return false;
}

function onewayAt(run, tx, ty) {
  const world = run.world;
  if (!inside(world, tx, ty)) return false;
  return world.oneway[tileIndex(world, tx, ty)] === 1;
}

function resolveGhostX(run) {
  const player = run.player;
  for (const ghost of run.world.ghosts) {
    if (!overlaps(player, ghost)) continue;
    const fromLeft = player.x + player.w / 2 < ghost.x + ghost.w / 2;
    player.x = fromLeft ? ghost.x - player.w : ghost.x + ghost.w;
    player.vx = 0;
  }
}

function hazardsOff(run) {
  return run.simulation === true;
}

export function boxOfPlayer(player) {
  return { x: player.x, y: player.y, w: player.w, h: player.h };
}

function overlaps(a, b) {
  return a.x + a.w > b.x && a.x < b.x + b.w && a.y + a.h > b.y && a.y < b.y + b.h;
}

function placePlayer(run, point) {
  const player = run.player;
  player.x = (point.x + 0.5) * TILE - player.w / 2;
  player.y = point.y * TILE - player.h;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.groundMover = null;
  player.groundKind = 'static';
  player.coyote = PHYS.coyote;
  player.buffer = 0;
  player.jumpHeld = false;
  player.face = 1;
  player.runPhase = 0;
  player.squash = 0;
  player.invuln = 0.8;
}

// 创建一次关卡尝试；检查点、收集物、计时与移动平台状态都在这里初始化。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function createRun(world, start = null, options = {}) {
  const spawn = start ?? world.spawn;
  const run = {
    world,
    level: world.level,
    time: 0,
    elapsed: 0,
    status: 'playing',
    deaths: 0,
    wisps: new Set(),
    activated: new Set(),
    checkpointIndex: -1,
    spawn: { x: spawn.x, y: spawn.y },
    events: [],
    deathTimer: 0,
    completeTimer: 0,
    shake: 0,
    simulation: options.simulation === true,
    player: {
      x: 0,
      y: 0,
      w: PHYS.playerW,
      h: PHYS.playerH,
      vx: 0,
      vy: 0,
      onGround: true,
      groundMover: null,
      groundKind: 'static',
      coyote: PHYS.coyote,
      buffer: 0,
      jumpHeld: false,
      face: 1,
      runPhase: 0,
      squash: 0,
      invuln: 0.8,
      airborne: 0,
    },
    crumbles: world.crumbles.map(crumble => ({ ...crumble, state: 'solid', timer: 0, shake: 0 })),
    movers: world.movers.map(mover => ({ ...mover, x: mover.baseX, y: mover.baseY, dx: 0, dy: 0 })),
    saws: world.saws.map(saw => ({ ...saw })),
    springs: world.springs.map(spring => ({ ...spring })),
  };
  placePlayer(run, run.spawn);
  return run;
}

export function queueJump(run) {
  if (run.status !== 'playing') return;
  run.player.buffer = PHYS.buffer;
}

// 手动回到最近检查点：不计入失足，立即重置碎裂平台并给出重生反馈。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function retryFromCheckpoint(run) {
  if (run.status !== 'playing') return;
  placePlayer(run, run.spawn);
  for (const crumble of run.crumbles) {
    crumble.state = 'solid';
    crumble.timer = 0;
    crumble.shake = 0;
  }
  run.events.push({ type: 'respawn', x: run.player.x + run.player.w / 2, y: run.player.y + run.player.h / 2 });
}

function updateMovers(run, dt) {
  for (const mover of run.movers) {
    const u = 0.5 - 0.5 * Math.cos(TAU * (run.time / mover.period + mover.phase));
    const nextX = mover.baseX + (mover.axis === 'x' ? mover.distPx * u : 0);
    const nextY = mover.baseY + (mover.axis === 'y' ? mover.distPx * u : 0);
    mover.dx = nextX - mover.x;
    mover.dy = nextY - mover.y;
    mover.x = nextX;
    mover.y = nextY;
  }
  for (const saw of run.saws) {
    const u = 0.5 - 0.5 * Math.cos(TAU * (run.time / saw.period + saw.phase));
    saw.cx = saw.baseX + (saw.axis === 'x' ? saw.distPx * u : 0);
    saw.cy = saw.baseY + (saw.axis === 'y' ? saw.distPx * u : 0);
  }
  for (const spring of run.springs) {
    spring.cooldown = Math.max(0, spring.cooldown - dt);
    spring.press = Math.max(0, spring.press - dt * 5);
  }
}

function updateCrumbles(run, dt) {
  for (const crumble of run.crumbles) {
    if (crumble.state === 'shake') {
      crumble.timer -= dt;
      crumble.shake += dt;
      if (crumble.timer <= 0) {
        crumble.state = 'broken';
        crumble.timer = PHYS.crumbleRespawn;
        run.events.push({ type: 'crumble', x: crumble.x, y: crumble.y, w: crumble.w });
      }
    } else if (crumble.state === 'broken') {
      crumble.timer -= dt;
      if (crumble.timer <= 0) {
        crumble.state = 'solid';
        crumble.shake = 0;
        run.events.push({ type: 'crumbleBack', x: crumble.x, y: crumble.y, w: crumble.w });
      }
    }
  }
}

function resolveStaticX(run) {
  const player = run.player;
  for (let pass = 0; pass < 2; pass++) {
    const left = Math.floor(player.x / TILE);
    const right = Math.floor((player.x + player.w - 0.001) / TILE);
    const top = Math.floor(player.y / TILE);
    const bottom = Math.floor((player.y + player.h - 0.001) / TILE);
    let pushLeft = Infinity;
    let pushRight = -Infinity;
    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        if (!staticBlockAt(run, tx, ty)) continue;
        pushLeft = Math.min(pushLeft, tx * TILE - player.w);
        pushRight = Math.max(pushRight, (tx + 1) * TILE);
      }
    }
    if (pushLeft === Infinity) return;
    if (player.vx > 0.01) player.x = pushLeft;
    else if (player.vx < -0.01) player.x = pushRight;
    else player.x = (player.x + player.w / 2 < (pushLeft + pushRight + player.w) / 2) ? pushLeft : pushRight;
    player.vx = 0;
  }
}

function resolveMoversX(run) {
  const player = run.player;
  for (const mover of run.movers) {
    if (!overlaps(player, mover)) continue;
    const fromLeft = player.x + player.w / 2 < mover.x + mover.w / 2;
    player.x = fromLeft ? mover.x - player.w : mover.x + mover.w;
    player.vx = 0;
  }
}

function collideVertical(run, previousBottom, previousTop) {
  const player = run.player;
  if (player.vy > 0) {
    const left = Math.floor((player.x + 2) / TILE);
    const right = Math.floor((player.x + player.w - 2.001) / TILE);
    const bottom = Math.floor((player.y + player.h - 0.001) / TILE);
    let landing = -1;
    for (let tx = left; tx <= right; tx++) {
      if (staticBlockAt(run, tx, bottom) && previousBottom <= bottom * TILE + 1.5) landing = Math.max(landing, bottom * TILE);
      if (onewayAt(run, tx, bottom) && previousBottom <= bottom * TILE + 1.5) landing = Math.max(landing, bottom * TILE);
    }
    for (const ghost of run.world.ghosts) {
      const overlapX = player.x + player.w > ghost.x + 1.5 && player.x < ghost.x + ghost.w - 1.5;
      if (!overlapX) continue;
      if (previousBottom <= ghost.y + 2.5 && player.y + player.h >= ghost.y) landing = Math.max(landing, ghost.y);
    }    for (const mover of run.movers) {
      const overlapX = player.x + player.w > mover.x + 1.5 && player.x < mover.x + mover.w - 1.5;
      if (!overlapX) continue;
      const tolerance = Math.max(2.5, Math.abs(mover.dy) + 2);
      if (previousBottom <= mover.y + tolerance && player.y + player.h >= mover.y) {
        landing = Math.max(landing, mover.y);
        player.groundMover = mover;
        player.groundKind = 'mover';
      }
    }
    if (landing >= 0) {
      player.y = landing - player.h;
      player.vy = 0;
      player.onGround = true;
      player.jumpHeld = false;
      if (!player.groundMover) player.groundKind = 'static';
      return;
    }
  } else if (player.vy < 0) {
    const left = Math.floor((player.x + 2) / TILE);
    const right = Math.floor((player.x + player.w - 2.001) / TILE);
    const top = Math.floor(player.y / TILE);
    for (let tx = left; tx <= right; tx++) {
      if (staticBlockAt(run, tx, top)) {
        player.y = (top + 1) * TILE;
        player.vy = 0;
        return;
      }
    }
    for (const mover of run.movers) {
      const overlapX = player.x + player.w > mover.x + 1.5 && player.x < mover.x + mover.w - 1.5;
      if (!overlapX) continue;
      if (previousTop >= mover.y + mover.h - 2 && player.y <= mover.y + mover.h) {
        player.y = mover.y + mover.h;
        player.vy = 0;
        return;
      }
    }
  }
}

function resolveMoverOverlap(run) {
  const player = run.player;
  for (const mover of run.movers) {
    if (!overlaps(player, mover)) continue;
    const penTop = player.y + player.h - mover.y;
    const penBottom = mover.y + mover.h - player.y;
    const penLeft = player.x + player.w - mover.x;
    const penRight = mover.x + mover.w - player.x;
    const smallest = Math.min(penTop, penBottom, penLeft, penRight);
    if (smallest === penTop) {
      player.y = mover.y - player.h;
      player.vy = Math.min(player.vy, 0);
      player.onGround = true;
      player.groundMover = mover;
      player.groundKind = 'mover';
    } else if (smallest === penBottom) {
      player.y = mover.y + mover.h;
      player.vy = Math.max(player.vy, 0);
    } else if (smallest === penLeft) {
      player.x = mover.x - player.w;
      player.vx = Math.min(player.vx, 0);
    } else {
      player.x = mover.x + mover.w;
      player.vx = Math.max(player.vx, 0);
    }
  }
}

function supportInfo(run) {
  const player = run.player;
  const feet = player.y + player.h;
  const row = Math.floor((feet + 1.5) / TILE);
  const left = Math.floor((player.x + 3) / TILE);
  const right = Math.floor((player.x + player.w - 3.001) / TILE);
  for (let tx = left; tx <= right; tx++) {
    const aligned = Math.abs(row * TILE - feet) <= 2.5;
    if (!aligned) break;
    if (staticBlockAt(run, tx, row)) {
      const crumbleId = run.world.crumbleAt[tileIndex(run.world, tx, row)];
      return { type: crumbleId >= 0 ? 'crumble' : 'solid', id: crumbleId };
    }
    if (onewayAt(run, tx, row)) return { type: 'oneway', id: -1 };
  }
  for (const ghost of run.world.ghosts) {
    if (player.x + player.w > ghost.x + 3 && player.x < ghost.x + ghost.w - 3 && Math.abs(ghost.y - feet) <= 2.5) {
      return { type: 'ghost', id: -1 };
    }
  }
  for (const mover of run.movers) {
    if (player.x + player.w > mover.x + 3 && player.x < mover.x + mover.w - 3 && Math.abs(mover.y - feet) <= 2.5) {
      return { type: 'mover', id: mover.id };
    }
  }
  return null;
}

function startCrumble(run, id) {
  if (id < 0) return;
  const crumble = run.crumbles[id];
  if (crumble.state !== 'solid') return;
  crumble.state = 'shake';
  crumble.timer = PHYS.crumbleShake;
  run.events.push({ type: 'crumbleStart', x: crumble.x, y: crumble.y, w: crumble.w });
}

function checkSprings(run) {
  const player = run.player;
  for (const spring of run.springs) {
    if (spring.cooldown > 0) continue;
    const horizontal = player.x + player.w > spring.x + 2 && player.x < spring.x + spring.w - 2;
    if (!horizontal) continue;
    const feet = player.y + player.h;
    if (feet >= spring.top - 4 && feet <= spring.top + 16 && player.vy >= -40) {
      player.vy = -PHYS.springSpeed;
      player.onGround = false;
      player.groundMover = null;
      player.groundKind = 'static';
      player.jumpHeld = false;
      player.buffer = 0;
      player.squash = 0.22;
      spring.press = 1;
      spring.cooldown = 0.3;
      run.events.push({ type: 'spring', x: spring.x + spring.w / 2, y: spring.top });
    }
  }
}

function kill(run, cause) {
  if (run.status !== 'playing' || run.player.invuln > 0) return;
  run.status = 'dying';
  run.deathTimer = 0.55;
  run.deaths += 1;
  run.shake = 0.45;
  run.events.push({ type: 'death', cause, x: run.player.x + run.player.w / 2, y: run.player.y + run.player.h / 2 });
}

function checkHazards(run) {
  const player = run.player;
  const box = { x: player.x + 3, y: player.y + 4, w: player.w - 6, h: player.h - 6 };
  const world = run.world;
  const left = Math.floor(box.x / TILE);
  const right = Math.floor((box.x + box.w) / TILE);
  const top = Math.floor(box.y / TILE);
  const bottom = Math.floor((box.y + box.h) / TILE);
  for (let ty = top; ty <= bottom; ty++) {
    for (let tx = left; tx <= right; tx++) {
      if (!inside(world, tx, ty)) continue;
      if (!world.spike[tileIndex(world, tx, ty)]) continue;
      const spikeBox = { x: tx * TILE + 9, y: ty * TILE + 24, w: TILE - 18, h: TILE - 24 };
      if (overlaps(box, spikeBox)) {
        kill(run, 'spike');
        return;
      }
    }
  }
  if (!hazardsOff(run)) {
    for (const saw of run.saws) {
      const nearestX = clamp(saw.cx, box.x, box.x + box.w);
      const nearestY = clamp(saw.cy, box.y, box.y + box.h);
      const dx = nearestX - saw.cx;
      const dy = nearestY - saw.cy;
      if (dx * dx + dy * dy < (saw.radius - 4) ** 2) {
        kill(run, 'saw');
        return;
      }
    }
  }
  if (player.y > world.heightPx + 140) kill(run, 'fall');
}

function collect(run) {
  const player = run.player;
  const box = { x: player.x, y: player.y, w: player.w, h: player.h };
  for (const wisp of run.world.wisps) {
    if (run.wisps.has(wisp.id)) continue;
    const pickup = { x: wisp.cx - 17, y: wisp.cy - 17, w: 34, h: 34 };
    if (overlaps(box, pickup)) {
      run.wisps.add(wisp.id);
      run.events.push({ type: 'wisp', id: wisp.id, x: wisp.cx, y: wisp.cy });
    }
  }
  for (const checkpoint of run.world.checkpoints) {
    if (run.activated.has(checkpoint.id)) continue;
    if (overlaps(box, checkpoint)) {
      run.activated.add(checkpoint.id);
      run.checkpointIndex = Math.max(run.checkpointIndex, checkpoint.id);
      run.spawn = { x: checkpoint.tx, y: checkpoint.ty };
      run.events.push({ type: 'checkpoint', id: checkpoint.id, x: checkpoint.cx ?? checkpoint.x + checkpoint.w / 2, y: checkpoint.baseY });
    }
  }
  if (run.status === 'playing' && overlaps(box, run.world.goal)) {
    run.status = 'complete';
    run.completeTimer = 0;
    run.events.push({ type: 'goal', x: run.world.goal.x + run.world.goal.w / 2, y: run.world.goal.y + run.world.goal.h / 2 });
  }
}

function respawn(run) {
  placePlayer(run, run.spawn);
  run.status = 'playing';
  run.deathTimer = 0;
  for (const crumble of run.crumbles) {
    crumble.state = 'solid';
    crumble.timer = 0;
    crumble.shake = 0;
  }
  run.events.push({ type: 'respawn', x: run.player.x + run.player.w / 2, y: run.player.y + run.player.h / 2 });
}

// 单个固定步进：移动平台 → 携带 → 输入 → 碰撞 → 交互 → 危险。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function step(run, input, dt) {
  if (run.status === 'dying') {
    run.deathTimer -= dt;
    if (run.deathTimer <= 0) respawn(run);
    return;
  }
  if (run.status === 'complete') {
    run.completeTimer += dt;
    return;
  }
  const player = run.player;
  const wasOnGround = player.onGround;
  run.time += dt;
  if (!run.simulation) run.elapsed += dt;
  player.invuln = Math.max(0, player.invuln - dt);
  updateMovers(run, dt);
  updateCrumbles(run, dt);

  if (player.onGround && player.groundMover) {
    const mover = player.groundMover;
    player.x += mover.dx;
    player.y += mover.dy;
    resolveStaticX(run);
  }

  const direction = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const target = direction * PHYS.runSpeed;
  if (direction) player.face = direction;
  const accel = player.onGround
    ? (direction ? PHYS.groundAccel : PHYS.groundFriction)
    : (direction ? PHYS.airAccel : PHYS.airDrag);
  player.vx = approach(player.vx, target, accel * dt);

  player.coyote = player.onGround ? PHYS.coyote : Math.max(0, player.coyote - dt);
  player.buffer = Math.max(0, player.buffer - dt);
  if (player.buffer > 0 && player.coyote > 0) {
    player.vy = -PHYS.jumpSpeed;
    player.onGround = false;
    player.groundMover = null;
    player.groundKind = 'static';
    player.coyote = 0;
    player.buffer = 0;
    player.jumpHeld = true;
    run.events.push({ type: 'jump', x: player.x + player.w / 2, y: player.y + player.h });
  }
  if (!input.jump && player.jumpHeld) {
    if (player.vy < -PHYS.jumpCut) player.vy = -PHYS.jumpCut;
    player.jumpHeld = false;
  }
  if (player.jumpHeld && player.vy >= 0) player.jumpHeld = false;

  player.vy = Math.min(player.vy + PHYS.gravity * dt, PHYS.fallCap);

  const previousBottom = player.y + player.h;
  const previousTop = player.y;

  player.x += player.vx * dt;
  resolveStaticX(run);
  resolveMoversX(run);

  player.y += player.vy * dt;
  player.groundMover = null;
  collideVertical(run, previousBottom, previousTop);
  resolveMoverOverlap(run);

  if (player.onGround) {
    const support = supportInfo(run);
    if (!support) {
      player.onGround = false;
      player.groundMover = null;
      player.groundKind = 'static';
    } else if (support.type === 'crumble') {
      startCrumble(run, support.id);
      player.groundKind = 'crumble';
    } else if (support.type === 'mover') {
      player.groundMover = run.movers[support.id];
      player.groundKind = 'mover';
    } else {
      player.groundMover = null;
      player.groundKind = support.type;
    }
  } else {
    player.airborne += dt;
  }
  if (player.onGround) {
    player.airborne = 0;
    player.runPhase += Math.abs(player.vx) * dt * 0.055;
  }
  if (!wasOnGround && player.onGround) {
    run.events.push({ type: 'land', x: player.x + player.w / 2, y: player.y + player.h });
  }

  checkSprings(run);
  collect(run);
  checkHazards(run);

  player.squash = Math.max(0, player.squash - dt * 3.4);
  const topSpeed = Math.abs(player.vx) / PHYS.runSpeed;
  if (player.onGround && topSpeed > 0.55 && Math.random() < dt * 14) {
    run.events.push({ type: 'dust', x: player.x + player.w / 2 - player.face * 10, y: player.y + player.h, facing: player.face });
  }
}

// 静态校验用：从指定脚点向一个方向模拟一次跳跃/走落，返回落点与接触到的收集物。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export function simulateArc(world, start, options = {}) {
  const run = createRun(world, { x: start.tx, y: start.ty }, { simulation: true });
  const player = run.player;
  player.x = start.x;
  player.y = start.y - player.h;
  player.vx = options.speed ?? 0;
  player.vy = 0;
  player.onGround = true;
  player.coyote = PHYS.coyote;
  player.invuln = 0;
  const presets = {
    left: options.direction < -0.1,
    right: options.direction > 0.1,
    jump: options.holdJump !== false,
  };
  const collected = new Set();
  let airborne = false;
  let goalReached = false;
  const limit = options.limit ?? 1.8;
  const dt = PHYS.step;
  const preRun = options.preRun ?? 0;
  for (let time = 0; time < preRun; time += dt) {
    step(run, presets, dt);
    if (run.status === 'dying') return { died: true, collected, goalReached, run };
    for (const event of run.events) if (event.type === 'wisp') collected.add(event.id);
    run.events.length = 0;
    if (!player.onGround) airborne = true;
  }
  if (options.jump !== false) queueJump(run);
  const input = presets;
  for (let time = 0; time < limit; time += dt) {
    step(run, input, dt);
    if (run.status === 'complete') goalReached = true;
    if (run.status === 'dying') return { died: true, collected, goalReached, run };
    for (const event of run.events) if (event.type === 'wisp') collected.add(event.id);
    run.events.length = 0;
    if (!player.onGround) airborne = true;
    if (goalReached) return { died: false, goalReached, collected };
    if (airborne && player.onGround) {
      return {
        died: false,
        goalReached,
        tx: Math.floor((player.x + player.w / 2) / TILE),
        ty: Math.round((player.y + player.h) / TILE),
        x: player.x,
        feetY: player.y + player.h,
        speed: player.vx,
        collected,
      };
    }
  }
  return { died: false, timedOut: true, collected, goalReached };
}
