// 星尘竞技场离线模拟：质量/速度、短冲刺、吞噬判定、出生保护、9 个电脑对手的觅食/追击/逃跑。
// 全部计算在本机 Canvas 进程内完成，不连接网络，也不读取除宿主 storage 外的状态。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { BOT_ROSTER, skinByKey } from './data.mjs';

export const MATCH_SECONDS = 150;
export const WORLD_RADIUS = 1460;
export const START_MASS = 100;
export const MIN_DASH_MASS = 60;
export const EAT_RATIO = 1.16;
export const PROTECT_SECONDS = 3;
export const DASH_SECONDS = 0.26;
export const DASH_COOLDOWN = 3.2;
export const DASH_COST_RATE = 0.07;
export const DUST_TARGET = 280;
export const MASS_CAP = 3000;
export const OPENING_SECONDS = 10;

const TAU = Math.PI * 2;
const random = (min, max) => min + Math.random() * (max - min);

/** 质量换算半径：质量 100 时半径 24，体积随质量的平方根增长。 */
export function radiusForMass(mass) {
  return 2.4 * Math.sqrt(Math.max(mass, 1));
}

/** 质量越大速度上限越低，保证大球追不上小球。 */
export function speedForRadius(radius) {
  return Math.max(92, 248 * Math.pow(24 / radius, 0.42));
}

export function accelForRadius(radius) {
  return Math.max(620, 1500 * Math.pow(24 / radius, 0.42));
}

function makeDust(mass = random(3, 6)) {
  const angle = Math.random() * TAU;
  const distance = Math.sqrt(Math.random()) * (WORLD_RADIUS - 40);
  return {
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    mass,
    phase: Math.random() * TAU,
  };
}

function clampToWorld(x, y) {
  const distance = Math.hypot(x, y);
  const limit = WORLD_RADIUS - 50;
  if (distance <= limit) return { x, y };
  return { x: x / distance * limit, y: y / distance * limit };
}

function makeOrb({ x, y, mass, isPlayer = false, profile = null, skin = null }) {
  const radius = radiusForMass(mass);
  return {
    isPlayer,
    profile,
    color: isPlayer ? skin.core : profile.color,
    glow: isPlayer ? skin.glow : profile.glow,
    ring: isPlayer ? skin.ring : profile.glow,
    halo: Boolean(isPlayer && skin.halo),
    mass,
    radius,
    x,
    y,
    vx: 0,
    vy: 0,
    intent: { x: 0, y: 0 },
    desired: { x: 0, y: 0 },
    facing: Math.random() * TAU,
    dashTime: 0,
    dashCooldown: 0,
    dashDir: { x: 0, y: 0 },
    protect: 0,
    trail: [],
    alive: true,
    kills: 0,
    dustEaten: 0,
    deathMass: 0,
    deathTime: 0,
    senseTimer: Math.random() * 0.18,
    wanderTimer: random(1.2, 3.4),
    wanderAngle: Math.random() * TAU,
    foodTarget: null,
  };
}

/** 为每个参赛者挑一个离其他人足够远的位置。 */
function placeParticipants(count) {
  const points = [];
  const minDistance = 250;
  for (let index = 0; index < count; index += 1) {
    let candidate = null;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const angle = Math.random() * TAU;
      const distance = Math.sqrt(random(0.06, 0.72)) * WORLD_RADIUS;
      const point = { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
      if (points.every((other) => Math.hypot(other.x - point.x, other.y - point.y) > minDistance)) {
        candidate = point;
        break;
      }
    }
    points.push(candidate ?? { x: random(-600, 600), y: random(-600, 600) });
  }
  return points;
}

/**
 * 创建一局比赛。ambient 为首页背景的惰性场景：不判定吞噬、不计时，只让星球缓慢游荡。
 */
export function createMatch({ skinKey = 'skinAzure', ambient = false } = {}) {
  const skin = skinByKey(skinKey);
  const roster = BOT_ROSTER;
  const points = placeParticipants(roster.length + 1);
  const orbs = [];
  const player = makeOrb({
    x: points[0].x,
    y: points[0].y,
    mass: ambient ? random(120, 220) : START_MASS,
    isPlayer: true,
    skin,
  });
  orbs.push(player);
  roster.forEach((profile, index) => {
    orbs.push(makeOrb({
      x: points[index + 1].x,
      y: points[index + 1].y,
      mass: ambient ? random(90, 240) : random(96, 112),
      profile,
    }));
  });

  const dust = [];
  for (let index = 0; index < DUST_TARGET; index += 1) dust.push(makeDust());

  return {
    ambient,
    skin,
    phase: ambient ? 'ambient' : 'countdown',
    countdown: 3.2,
    timeLeft: MATCH_SECONDS,
    elapsed: 0,
    worldRadius: WORLD_RADIUS,
    orbs,
    participants: [...orbs],
    player,
    dust,
    respawns: [],
    particles: [],
    floats: [],
    events: [],
    pendingDash: false,
    playerEaten: null,
    result: null,
    ranking: [],
    reason: null,
  };
}

function particle(state, x, y, color, options = {}) {
  const angle = options.angle ?? Math.random() * TAU;
  const speed = options.speed ?? random(30, 160);
  const life = options.life ?? random(0.35, 0.8);
  state.particles.push({
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    life,
    maxLife: life,
    size: options.size ?? random(1.4, 3.4),
    color,
  });
}

function burst(state, x, y, color, count) {
  for (let index = 0; index < count; index += 1) particle(state, x, y, color, { speed: random(60, 260), life: random(0.3, 0.7) });
}

export function tryDash(orb, directionX, directionY, state) {
  if (orb.dashCooldown > 0 || orb.dashTime > 0) return false;
  const cost = Math.min(80, Math.max(8, orb.mass * DASH_COST_RATE));
  if (orb.mass - cost < MIN_DASH_MASS) return false;
  const length = Math.hypot(directionX, directionY);
  if (length < 0.001) return false;
  orb.mass -= cost;
  orb.dashTime = DASH_SECONDS;
  orb.dashCooldown = DASH_COOLDOWN;
  orb.dashDir.x = directionX / length;
  orb.dashDir.y = directionY / length;
  orb.protect = 0;
  orb.facing = Math.atan2(orb.dashDir.y, orb.dashDir.x);
  state.events.push({ type: 'dash', isPlayer: orb.isPlayer });
  for (let index = 0; index < 7; index += 1) particle(state, orb.x, orb.y, orb.glow, { speed: random(20, 90), life: random(0.2, 0.45) });
  return true;
}

function stepOrb(orb, dt) {
  if (orb.dashCooldown > 0) orb.dashCooldown = Math.max(0, orb.dashCooldown - dt);
  if (orb.protect > 0) orb.protect = Math.max(0, orb.protect - dt);

  const targetRadius = radiusForMass(orb.mass);
  orb.radius += (targetRadius - orb.radius) * Math.min(1, dt * 9);

  if (orb.dashTime > 0) {
    orb.dashTime = Math.max(0, orb.dashTime - dt);
    const ratio = orb.dashTime / DASH_SECONDS;
    const speed = speedForRadius(orb.radius) * (1 + 1.55 * ratio);
    orb.vx = orb.dashDir.x * speed;
    orb.vy = orb.dashDir.y * speed;
    orb.trail.push({ x: orb.x, y: orb.y, radius: orb.radius, life: 0.3 });
  } else {
    const accel = accelForRadius(orb.radius);
    orb.vx += orb.intent.x * accel * dt;
    orb.vy += orb.intent.y * accel * dt;
    const speed = Math.hypot(orb.vx, orb.vy);
    const maxSpeed = speedForRadius(orb.radius);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      orb.vx *= scale;
      orb.vy *= scale;
    }
    const drag = Math.exp(-2.8 * dt);
    orb.vx *= drag;
    orb.vy *= drag;
  }

  orb.x += orb.vx * dt;
  orb.y += orb.vy * dt;

  // 圆形边界：把星球夹回内圈，并去掉向外的速度分量。
  const distance = Math.hypot(orb.x, orb.y);
  const limit = WORLD_RADIUS - orb.radius;
  if (distance > limit) {
    const nx = orb.x / (distance || 1);
    const ny = orb.y / (distance || 1);
    orb.x = nx * limit;
    orb.y = ny * limit;
    const outward = orb.vx * nx + orb.vy * ny;
    if (outward > 0) {
      orb.vx -= outward * nx;
      orb.vy -= outward * ny;
    }
    if (orb.dashTime > 0) orb.dashTime = 0;
  }

  for (let index = orb.trail.length - 1; index >= 0; index -= 1) {
    orb.trail[index].life -= dt;
    if (orb.trail[index].life <= 0) orb.trail.splice(index, 1);
  }
}

function eatDust(state, orb) {
  const reach = orb.radius - 2;
  for (let index = state.dust.length - 1; index >= 0; index -= 1) {
    const pellet = state.dust[index];
    const dx = pellet.x - orb.x;
    const dy = pellet.y - orb.y;
    if (dx * dx + dy * dy > reach * reach) continue;
    orb.mass = Math.min(MASS_CAP, orb.mass + pellet.mass);
    orb.dustEaten += 1;
    state.dust.splice(index, 1);
    state.respawns.push({ timer: random(0.8, 2.2), mass: pellet.mass });
    if (orb.isPlayer) {
      state.events.push({ type: 'eat', mass: pellet.mass });
      particle(state, pellet.x, pellet.y, '#bdf3ff', { speed: random(20, 70), life: random(0.18, 0.34) });
      if (pellet.mass >= 5) {
        state.floats.push({ x: pellet.x, y: pellet.y, text: `+${Math.round(pellet.mass)}`, color: '#d6f6ff', life: 0.55, maxLife: 0.55, small: true });
      }
    }
  }
}

function absorb(state, eater, victim) {
  victim.alive = false;
  victim.deathMass = victim.mass;
  victim.deathTime = state.elapsed;
  eater.mass = Math.min(MASS_CAP, eater.mass + victim.mass * 0.82);
  eater.kills += 1;
  burst(state, victim.x, victim.y, victim.color, Math.min(26, 8 + Math.round(victim.radius * 0.4)));
  state.floats.push({
    x: victim.x,
    y: victim.y,
    text: `+${Math.round(victim.mass * 0.82)}`,
    color: eater.isPlayer ? '#e7fff9' : '#ffffff',
    life: 0.9,
    maxLife: 0.9,
    small: false,
  });
  // 被吞噬的星球留下少量星尘，避免场地越打越空。
  if (state.dust.length < DUST_TARGET + 40) {
    for (let index = 0; index < 6; index += 1) {
      const angle = Math.random() * TAU;
      const distance = random(victim.radius * 0.4, victim.radius * 1.6);
      const point = clampToWorld(victim.x + Math.cos(angle) * distance, victim.y + Math.sin(angle) * distance);
      state.dust.push({ x: point.x, y: point.y, mass: Math.max(5, victim.deathMass * 0.035), phase: Math.random() * TAU });
    }
  }
  if (victim.isPlayer) {
    state.playerEaten = { killerKey: eater.profile?.key ?? null };
    state.events.push({ type: 'player-eaten' });
    endMatch(state, 'eaten');
  } else {
    state.events.push({ type: 'bot-eaten', killer: eater.isPlayer ? 'player' : eater.profile.key });
    if (eater.isPlayer) state.events.push({ type: 'player-ate-orb', key: victim.profile.key, mass: Math.round(victim.mass) });
  }
}

/** 吞噬需要质量领先 16%，且小球中心进入大球半径内一定深度，避免擦边误判。 */
function resolveCollisions(state) {
  const orbs = state.orbs;
  for (let i = 0; i < orbs.length; i += 1) {
    const a = orbs[i];
    if (!a.alive) continue;
    for (let j = i + 1; j < orbs.length; j += 1) {
      const b = orbs[j];
      if (!b.alive) continue;
      if (a.protect > 0 || b.protect > 0) continue;
      const big = a.mass >= b.mass ? a : b;
      const small = big === a ? b : a;
      if (big.mass < small.mass * EAT_RATIO) continue;
      const distance = Math.hypot(small.x - big.x, small.y - big.y);
      if (distance > big.radius - small.radius * 0.32) continue;
      absorb(state, big, small);
      if (state.phase === 'ended') {
        state.orbs = orbs.filter((orb) => orb.alive);
        return;
      }
    }
  }
  state.orbs = orbs.filter((orb) => orb.alive);
}

function endMatch(state, reason) {
  if (state.phase === 'ended') return;
  state.phase = 'ended';
  state.reason = reason;
  state.ranking = buildRanking(state);
  const player = state.player;
  const rank = reason === 'eaten'
    ? 1 + state.orbs.filter((orb) => orb.alive && orb !== player && orb.mass > player.deathMass).length
    : state.ranking.indexOf(player) + 1;
  state.result = {
    reason,
    rank,
    total: state.participants.length,
    mass: Math.round(reason === 'eaten' ? player.deathMass : player.mass),
    dustEaten: player.dustEaten,
    survived: Math.min(MATCH_SECONDS, state.elapsed),
    killerKey: state.playerEaten?.killerKey ?? null,
  };
  state.events.push({ type: 'match-end', reason });
}

/** 存活星球按质量排序，已被吞噬的星球按淘汰时间排在后面。 */
export function buildRanking(state) {
  const alive = state.participants.filter((orb) => orb.alive).sort((a, b) => b.mass - a.mass);
  const dead = state.participants
    .filter((orb) => !orb.alive)
    .sort((a, b) => (b.deathTime - a.deathTime) || (b.deathMass - a.deathMass));
  return [...alive, ...dead];
}

export function playerStanding(state) {
  const ranking = buildRanking(state);
  return { rank: ranking.indexOf(state.player) + 1, total: ranking.length, ranking };
}

/** 为 HUD 和边缘提示准备当帧只读视图，不改变任何比赛状态。 */
export function syncViewState(state) {
  const standing = playerStanding(state);
  state.standing = standing;
  state.rankingLive = standing.ranking;
  let nearest = null;
  let best = Infinity;
  for (const orb of state.orbs) {
    if (orb === state.player || !orb.alive) continue;
    if (orb.protect > 0 || state.player.protect > 0) continue;
    if (orb.mass <= state.player.mass * EAT_RATIO) continue;
    const distance = Math.hypot(orb.x - state.player.x, orb.y - state.player.y);
    if (distance < best) {
      best = distance;
      nearest = orb;
    }
  }
  state.nearestThreat = nearest;
  return state;
}

function approaching(threat, orb) {
  const towardX = orb.x - threat.x;
  const towardY = orb.y - threat.y;
  return threat.vx * towardX + threat.vy * towardY > 10;
}

/** 电脑对手的感知：威胁、猎物、星尘簇、边界与同类间距一起决定转向。 */
function senseBot(bot, state) {
  const profile = bot.profile;
  const trait = profile.trait;
  const threats = [];
  const preys = [];
  let steerX = 0;
  let steerY = 0;

  for (const other of state.orbs) {
    if (other === bot || !other.alive) continue;
    const dx = other.x - bot.x;
    const dy = other.y - bot.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / distance;
    const ny = dy / distance;
    if (bot.protect > 0 || other.protect > 0) {
      if (distance < bot.radius + other.radius + 50) {
        steerX -= nx * 0.8;
        steerY -= ny * 0.8;
      }
      continue;
    }
    if (other.mass > bot.mass * EAT_RATIO) {
      const range = 240 + bot.radius * 2.3 + other.radius * 1.9 + profile.caution * 110;
      if (distance < range) {
        threats.push({
          other,
          distance,
          nx,
          ny,
          danger: (1 - distance / range) * Math.pow(other.mass / bot.mass, 0.35),
        });
      }
    } else if (bot.mass > other.mass * EAT_RATIO) {
      const range = 300 + bot.radius * 1.9 + profile.aggression * 140;
      if (distance < range) {
        let score = (0.45 + other.mass / bot.mass) * (1 - distance / range);
        if (trait === 'ambusher') score *= 1 + 0.6 * (Math.hypot(other.x, other.y) / WORLD_RADIUS);
        if (trait === 'scavenger') score *= other.mass < bot.mass * 0.5 ? 1.35 : 0.85;
        preys.push({ other, distance, nx, ny, score });
      }
    }
    if (distance < bot.radius + other.radius + 18) {
      steerX -= nx * 0.7;
      steerY -= ny * 0.7;
    }
  }

  threats.sort((a, b) => b.danger - a.danger);
  for (const threat of threats.slice(0, 3)) {
    const weight = threat.danger * (1.5 + profile.caution * 2.6) * (trait === 'guard' ? 1.25 : 1);
    steerX -= threat.nx * weight;
    steerY -= threat.ny * weight;
  }
  const nearestThreat = threats[0] ?? null;

  preys.sort((a, b) => b.score - a.score);
  const prey = preys[0] ?? null;
  const safe = !nearestThreat || nearestThreat.distance > bot.radius * 2 + nearestThreat.other.radius * 1.5;
  // 开局 10 秒以吃星尘为主，给玩家留出成长时间，也让早期名次更公平。
  const opening = state.elapsed < OPENING_SECONDS;
  let chasing = false;
  if (prey && (safe || trait === 'brawler') && profile.aggression > 0.15) {
    const weight = prey.score * (0.5 + profile.aggression * 2.6) * (trait === 'grazer' ? 0.55 : 1) * (opening ? 0.25 : 1);
    steerX += prey.nx * weight;
    steerY += prey.ny * weight;
    chasing = true;
  }

  let pellet = null;
  let pelletScore = 0;
  const previousTarget = bot.foodTarget ?? null;
  for (const item of state.dust) {
    const dx = item.x - bot.x;
    const dy = item.y - bot.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 640) continue;
    let score = (item.mass + 3) / (distance + 16);
    if (item === previousTarget) score *= 1.9;
    if (score > pelletScore) {
      pelletScore = score;
      pellet = { dx, dy, distance, item };
    }
  }
  bot.foodTarget = pellet?.item ?? null;
  if (pellet) {
    const hunger = 1.12 - Math.min(0.45, bot.mass / 3200);
    const weight = profile.greed * hunger * (chasing ? 0.5 : 1.25) * (trait === 'scout' ? 1.2 : 1);
    steerX += pellet.dx / pellet.distance * weight;
    steerY += pellet.dy / pellet.distance * weight;
  }

  const fromCenter = Math.hypot(bot.x, bot.y);
  if (fromCenter > WORLD_RADIUS - 280) {
    const inward = (fromCenter - (WORLD_RADIUS - 280)) / 280;
    const weight = inward * 3.4 + (nearestThreat ? 1.6 : 0);
    steerX -= bot.x / fromCenter * weight;
    steerY -= bot.y / fromCenter * weight;
  }

  if (Math.hypot(steerX, steerY) < 0.3) {
    const weight = 0.55 + (trait === 'drifter' ? 0.45 : 0);
    steerX += Math.cos(bot.wanderAngle) * weight;
    steerY += Math.sin(bot.wanderAngle) * weight;
  }

  let angle = Math.atan2(steerY, steerX);
  angle += Math.sin(state.elapsed * (1.1 + profile.reaction * 1.6) + profile.seed) * profile.aimNoise * (chasing ? 1 : 0.45);
  let throttle = profile.throttle * (chasing ? 1 : 0.94);
  // 靠近星尘时收油，避免高速绕着单颗星尘打转而永远吃不到。
  if (!chasing && nearestThreat === null && pellet) throttle *= Math.min(1, Math.max(0.32, pellet.distance / 90));
  bot.desired.x = Math.cos(angle) * throttle;
  bot.desired.y = Math.sin(angle) * throttle;

  if (bot.dashCooldown <= 0 && bot.dashTime <= 0 && bot.protect <= 0) {
    const escapeChance = 0.24 + profile.dashiness * 0.55;
    if (
      nearestThreat &&
      nearestThreat.distance < bot.radius + nearestThreat.other.radius + 40 + profile.caution * 60 &&
      approaching(nearestThreat.other, bot)
    ) {
      if (Math.random() < escapeChance) {
        let dx = -nearestThreat.nx;
        let dy = -nearestThreat.ny;
        if (fromCenter > WORLD_RADIUS * 0.72) {
          dx -= bot.x / fromCenter * 0.6;
          dy -= bot.y / fromCenter * 0.6;
        }
        tryDash(bot, dx, dy, state);
      }
    } else if (chasing && prey && prey.distance < bot.radius + prey.other.radius + 80) {
      if (!opening && profile.dashiness > 0.2 && trait !== 'grazer' && trait !== 'drifter' && Math.random() < profile.dashiness * 0.5) {
        tryDash(bot, prey.nx, prey.ny, state);
      }
    }
  }
}

function updateBot(bot, state, dt) {
  bot.wanderTimer -= dt;
  if (bot.wanderTimer <= 0) {
    bot.wanderTimer = profileWander(bot);
    bot.wanderAngle += random(-1.6, 1.6);
  }
  bot.senseTimer -= dt;
  if (bot.senseTimer <= 0) {
    bot.senseTimer = 0.09 + (1 - bot.profile.reaction) * 0.2 + Math.random() * 0.04;
    senseBot(bot, state);
  }
  const ease = Math.min(1, dt * 8);
  bot.intent.x += (bot.desired.x - bot.intent.x) * ease;
  bot.intent.y += (bot.desired.y - bot.intent.y) * ease;
}

function profileWander(bot) {
  // 首页 ambient 场景包含没有 profile 的玩家球，不能直接读取 profile.wander。
  // TRAE / DeepSeek / DeepSeek-V4.1-Flash
  if (bot.profile === null) return random(2.4, 4.6);
  return bot.profile.wander * random(0.7, 1.3);
}

function updateRespawns(state, dt) {
  for (let index = state.respawns.length - 1; index >= 0; index -= 1) {
    const item = state.respawns[index];
    item.timer -= dt;
    if (item.timer > 0) continue;
    state.respawns.splice(index, 1);
    if (state.dust.length < DUST_TARGET + 60) state.dust.push(makeDust(item.mass));
  }
}

function stepParticles(state, dt) {
  for (let index = state.particles.length - 1; index >= 0; index -= 1) {
    const item = state.particles[index];
    item.life -= dt;
    if (item.life <= 0) {
      state.particles.splice(index, 1);
      continue;
    }
    item.x += item.vx * dt;
    item.y += item.vy * dt;
    item.vx *= Math.exp(-3 * dt);
    item.vy *= Math.exp(-3 * dt);
  }
  for (let index = state.floats.length - 1; index >= 0; index -= 1) {
    const item = state.floats[index];
    item.life -= dt;
    if (item.life <= 0) {
      state.floats.splice(index, 1);
      continue;
    }
    item.y -= 26 * dt;
  }
}

/**
 * 推进比赛。input 是玩家意图向量（长度 0~1），pendingDash 由按键或冲刺按钮置位。
 * 返回本步产生的事件，用于音效与反馈。
 */
export function stepMatch(state, dt, input) {
  state.events = [];

  if (state.phase === 'countdown') {
    state.pendingDash = false;
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after < before && after >= 1) state.events.push({ type: 'countdown', value: after });
    if (state.countdown <= 0) {
      state.countdown = 0;
      state.phase = 'playing';
      for (const orb of state.orbs) orb.protect = PROTECT_SECONDS;
      state.events.push({ type: 'countdown', value: 0 });
    }
  } else if (state.phase === 'playing') {
    state.elapsed += dt;
    state.timeLeft -= dt;

    const player = state.player;
    const length = Math.hypot(input.x, input.y);
    if (length > 0.16) {
      const scale = Math.min(1, length);
      player.intent.x = input.x / length * scale;
      player.intent.y = input.y / length * scale;
      player.facing = Math.atan2(input.y, input.x);
    } else {
      player.intent.x = 0;
      player.intent.y = 0;
    }
    if (state.pendingDash) {
      state.pendingDash = false;
      const direction = length > 0.2
        ? { x: input.x, y: input.y }
        : { x: Math.cos(player.facing), y: Math.sin(player.facing) };
      tryDash(player, direction.x, direction.y, state);
    }

    for (const orb of state.orbs) {
      if (!orb.isPlayer) updateBot(orb, state, dt);
    }
    for (const orb of state.orbs) {
      stepOrb(orb, dt);
      eatDust(state, orb);
    }
    resolveCollisions(state);
    updateRespawns(state, dt);

    if (state.timeLeft <= 0 && state.phase === 'playing') endMatch(state, 'time');
  }

  stepParticles(state, dt);
  return state.events;
}

/** 首页背景场景：只游荡，不判定吞噬、不递减时间。 */
export function stepAmbient(state, dt) {
  state.elapsed += dt;
  for (const orb of state.orbs) {
    orb.wanderTimer -= dt;
    if (orb.wanderTimer <= 0) {
      orb.wanderTimer = profileWander(orb);
      orb.wanderAngle += random(-1.6, 1.6);
    }
    const fromCenter = Math.hypot(orb.x, orb.y);
    let dx = Math.cos(orb.wanderAngle);
    let dy = Math.sin(orb.wanderAngle);
    if (fromCenter > WORLD_RADIUS * 0.55) {
      dx -= orb.x / fromCenter * 1.4;
      dy -= orb.y / fromCenter * 1.4;
    }
    const length = Math.hypot(dx, dy) || 1;
    orb.intent.x = dx / length * 0.45;
    orb.intent.y = dy / length * 0.45;
    stepOrb(orb, dt);
  }
  stepParticles(state, dt);
}
