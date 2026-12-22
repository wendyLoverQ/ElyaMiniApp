// 月轨跑酷 · 单局模拟（跑道、跳跃滑行、障碍、拾取、速度曲线、碰撞）
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import { LANES, comboMultiplier, magnetDuration, shardValue, shieldDuration, speedAt } from './config.js';

const SPAWN_Z = 100;
const RENDER_Z = 106;
const GRAVITY = 17;
const JUMP_VELOCITY = 5.95;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomLane() {
  return LANES[Math.floor(Math.random() * LANES.length)];
}

export class Run {
  constructor({ difficulty, upgrades, skinId }) {
    this.difficulty = difficulty;
    this.upgrades = upgrades;
    this.skinId = skinId;
    this.reset();
  }

  reset() {
    this.state = 'ready';
    this.elapsed = 0;
    this.distance = 0;
    this.speed = this.difficulty.start;
    this.score = 0;
    this.shards = 0;
    this.shardValue = shardValue(this.upgrades.shard);
    this.combo = 0;
    this.bestCombo = 0;
    this.comboFlash = 0;
    this.noHit = 0;
    this.bestNoHit = 0;
    this.shieldT = 0;
    this.magnetT = 0;
    this.magnetShards = 0;
    this.invulnT = 0;
    this.slides = 0;
    this.jumps = 0;
    this.laneChanges = 0;
    this.player = {
      lane: 1,
      x: 0,
      y: 0,
      vy: 0,
      jumping: false,
      sliding: false,
      slideT: 0,
      tilt: 0,
      phase: 0,
      landing: 0,
      hurt: 0,
    };
    this.obstacles = [];
    this.pickups = [];
    this.particles = [];
    this.floaters = [];
    this.rows = new Map();
    this.rowSeed = 0;
    this.spawnAccum = 0;
    this.nextGap = this.computeGap();
    this.nextPowerAt = 15 + Math.random() * 7;
    this.nextPowerKind = 'shield';
    this.shake = 0;
    this.flash = 0;
    this.crashT = 0;
    this.curvePhase = Math.random() * Math.PI * 2;
    this.events = [];
  }

  start() {
    if (this.state === 'ready') {
      this.state = 'run';
      this.elapsed = 0;
      this.events.push({ type: 'start' });
    }
  }

  get running() {
    return this.state === 'run';
  }

  get finished() {
    return this.state === 'done';
  }

  metric(typeId) {
    switch (typeId) {
      case 'run_distance': return Math.floor(this.distance);
      case 'run_shards': return this.shards;
      case 'run_slides': return this.slides;
      case 'run_jumps': return this.jumps;
      case 'run_combo': return this.bestCombo;
      case 'run_nohit': return Math.floor(this.bestNoHit);
      case 'magnet_shards': return this.magnetShards;
      default: return 1;
    }
  }

  moveLane(direction) {
    if (this.state !== 'run') return false;
    const next = clamp(this.player.lane + direction, 0, 2);
    if (next === this.player.lane) return false;
    this.player.lane = next;
    this.laneChanges += 1;
    this.player.tilt = direction * 0.9;
    this.events.push({ type: 'lane' });
    return true;
  }

  jump() {
    if (this.state !== 'run' || this.player.jumping) return false;
    this.player.jumping = true;
    this.player.sliding = false;
    this.player.slideT = 0;
    this.player.vy = JUMP_VELOCITY;
    this.player.y = 0.001;
    this.jumps += 1;
    this.events.push({ type: 'jump' });
    this.burst(this.player.x, 0.05, 0.4, 'rgba(160, 216, 255, 0.75)', 7, 0.5);
    return true;
  }

  slide() {
    if (this.state !== 'run') return false;
    this.player.sliding = true;
    this.player.slideT = 0.55;
    if (this.player.jumping) this.player.vy = Math.min(this.player.vy, -3.6);
    this.slides += 1;
    this.events.push({ type: 'slide' });
    this.burst(this.player.x, 0.08, 0.6, 'rgba(196, 183, 255, 0.6)', 6, 0.45);
    return true;
  }

  computeGap() {
    return this.speed * this.difficulty.gapSeconds + 3.2 + Math.random() * 4.4;
  }

  step(dt) {
    if (this.state === 'crash') {
      this.crashT += dt;
      this.updateEffects(dt);
      this.speed *= Math.pow(0.02, dt);
      if (this.crashT > 1.05) {
        this.state = 'done';
        this.events.push({ type: 'done' });
      }
      return;
    }
    if (this.state !== 'run') {
      this.updateEffects(dt);
      return;
    }

    this.elapsed += dt;
    this.speed = speedAt(this.elapsed, this.difficulty);
    const travelled = this.speed * dt;
    this.distance += travelled;
    this.noHit += dt;
    if (this.noHit > this.bestNoHit) this.bestNoHit = this.noHit;

    const multiplier = comboMultiplier(this.combo);
    this.score += travelled * multiplier;
    this.player.phase += dt * (5.4 + this.speed * 0.42);
    this.comboFlash = Math.max(0, this.comboFlash - dt);

    this.updatePlayer(dt);
    this.updateEntities(dt, travelled);
    this.updateSpawner(travelled);
    this.updatePowers();
    this.updateEffects(dt);
  }

  updatePlayer(dt) {
    const player = this.player;
    const target = player.lane - 1;
    player.x += (target - player.x) * Math.min(1, dt * 15);
    if (Math.abs(target - player.x) < 0.004) player.x = target;
    player.tilt += (-(player.x - target) * 1.35 - player.tilt) * Math.min(1, dt * 8);

    if (player.jumping) {
      player.vy -= GRAVITY * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.jumping = false;
        player.landing = 0.2;
        this.events.push({ type: 'land' });
        this.burst(player.x, 0.04, 0.3, 'rgba(150, 200, 255, 0.5)', 5, 0.35);
      }
    }
    if (player.sliding) {
      player.slideT -= dt;
      if (player.slideT <= 0) player.sliding = false;
    }
    player.landing = Math.max(0, player.landing - dt);
    player.hurt = Math.max(0, player.hurt - dt);
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.shieldT = Math.max(0, this.shieldT - dt);
    this.magnetT = Math.max(0, this.magnetT - dt);

    if (Math.random() < dt * (this.speed > 16 ? 8 : 4) && !player.jumping) {
      this.particles.push({
        x: player.x + (Math.random() - 0.5) * 0.22,
        y: 0.06,
        z: 0.35 + Math.random() * 0.3,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.5 + Math.random() * 0.6,
        vz: -1.2,
        life: 0.42,
        max: 0.42,
        color: 'rgba(170, 214, 255, 0.55)',
        size: 0.05,
      });
    }
  }

  updateEntities(dt, travelled) {
    const player = this.player;

    for (const obstacle of this.obstacles) {
      obstacle.prevZ = obstacle.z;
      obstacle.z -= travelled;
    }

    for (const pickup of this.pickups) {
      pickup.prevZ = pickup.z;
      pickup.spin += dt * (pickup.kind === 'shard' ? 3.4 : 1.8);
      pickup.bob += dt * 2.4;
      if (pickup.kind === 'shard' && this.magnetT > 0 && !pickup.pulled && pickup.z > 0 && pickup.z < 27) {
        if (Math.abs(pickup.x - player.x) < 2.3) pickup.pulled = true;
      }
      if (pickup.pulled && !pickup.collected) {
        const ease = Math.min(1, dt * 6.5);
        pickup.x += (player.x - pickup.x) * ease;
        pickup.y += (1.0 + player.y * 0.6 - pickup.y) * ease;
        pickup.z += (0.5 - pickup.z) * Math.min(1, dt * 5);
      } else {
        pickup.z -= travelled;
      }
    }

    for (const obstacle of this.obstacles) {
      if (obstacle.done || obstacle.prevZ <= 0 || obstacle.z > 0) continue;
      obstacle.done = true;
      const distance = Math.abs(player.x - obstacle.lane);
      let hit = false;
      if (distance < 0.56) {
        if (obstacle.kind === 'barrier') hit = player.y < 0.52;
        else if (obstacle.kind === 'gate') hit = !player.sliding;
        else hit = true;
      }
      if (hit) {
        this.registerRow(obstacle.rowId, true);
        this.applyHit(obstacle);
      } else {
        this.registerRow(obstacle.rowId, false);
      }
    }

    for (const pickup of this.pickups) {
      if (pickup.collected) continue;
      const nearZ = pickup.z <= 1.05 && pickup.z >= -1.5;
      const nearX = Math.abs(pickup.x - player.x) <= 0.58;
      if (nearZ && nearX) this.collect(pickup);
    }

    this.obstacles = this.obstacles.filter((obstacle) => obstacle.z > -8 && !obstacle.removed);
    this.pickups = this.pickups.filter((pickup) => pickup.z > -6 && !pickup.collected);
    this.floaters = this.floaters.filter((floater) => (floater.life -= dt) > 0);
    for (const floater of this.floaters) floater.y += dt * 0.9;
  }

  registerRow(rowId, hit) {
    const row = this.rows.get(rowId);
    if (!row) return;
    if (hit) row.hit = true;
    row.left -= 1;
    if (row.left <= 0) {
      this.rows.delete(rowId);
      if (!row.hit) {
        this.combo += 1;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.comboFlash = 1;
        if (this.combo % 5 === 0) this.events.push({ type: 'combo', combo: this.combo });
      }
    }
  }

  applyHit(obstacle) {
    if (this.invulnT > 0) return;
    if (this.shieldT > 0) {
      this.shieldT = 0;
      this.invulnT = 1.15;
      this.shake = Math.max(this.shake, 0.72);
      this.flash = Math.max(this.flash, 0.42);
      this.burst(this.player.x, 1.0, 0.5, 'rgba(140, 231, 255, 0.95)', 22, 1.5);
      this.events.push({ type: 'shield-break' });
      return;
    }
    this.player.hurt = 1;
    this.combo = 0;
    this.shake = 1.4;
    this.flash = 0.95;
    this.state = 'crash';
    this.crashT = 0;
    this.burst(this.player.x, 0.95 + this.player.y, 0.4, 'rgba(255, 140, 160, 0.95)', 26, 1.8);
    this.events.push({ type: 'crash', obstacle: obstacle.kind });
  }

  collect(pickup) {
    pickup.collected = true;
    if (pickup.kind === 'shard') {
      this.shards += 1;
      this.score += 14;
      if (pickup.pulled) this.magnetShards += 1;
      this.floaters.push({ x: pickup.x, y: pickup.y, z: pickup.z, text: `+${this.shardValue}`, life: 0.8, max: 0.8, tone: 'shard' });
      this.burst(pickup.x, pickup.y, pickup.z, 'rgba(255, 218, 145, 0.9)', 5, 0.55);
      this.events.push({ type: 'shard' });
      return;
    }
    if (pickup.kind === 'shield') {
      this.shieldT = Math.min(20, this.shieldT + shieldDuration(this.upgrades.shield));
      this.floaters.push({ x: pickup.x, y: pickup.y, z: pickup.z, text: '护盾', life: 1.1, max: 1.1, tone: 'shield' });
      this.burst(pickup.x, pickup.y, pickup.z, 'rgba(140, 231, 255, 0.95)', 18, 1.2);
      this.events.push({ type: 'power', kind: 'shield' });
      return;
    }
    this.magnetT = Math.min(20, this.magnetT + magnetDuration(this.upgrades.magnet));
    this.floaters.push({ x: pickup.x, y: pickup.y, z: pickup.z, text: '磁铁', life: 1.1, max: 1.1, tone: 'magnet' });
    this.burst(pickup.x, pickup.y, pickup.z, 'rgba(179, 156, 255, 0.95)', 18, 1.2);
    this.events.push({ type: 'power', kind: 'magnet' });
  }

  updateSpawner(travelled) {
    this.spawnAccum += travelled;
    let guard = 0;
    while (this.spawnAccum >= this.nextGap && guard < 4) {
      guard += 1;
      this.spawnAccum -= this.nextGap;
      if (this.distance > 24) this.spawnRow();
      this.nextGap = this.computeGap();
    }
  }

  spawnRow() {
    const tier = this.elapsed < 15 ? 0 : this.elapsed < 38 ? 1 : 2;
    this.rowSeed += 1;
    const rowId = this.rowSeed;

    if (Math.random() < 0.24) {
      this.spawnShardRow();
      return;
    }

    const maxBlocked = tier === 0 ? 1 : Math.random() < (tier === 1 ? 0.55 : 0.35) ? 1 : 2;
    const lanes = [...LANES].sort(() => Math.random() - 0.5).slice(0, maxBlocked);
    const kinds = [];
    for (const lane of lanes) {
      const roll = Math.random();
      const kind = roll < 0.4 ? 'barrier' : roll < 0.68 ? 'gate' : 'crate';
      kinds.push({ lane, kind });
      this.obstacles.push({
        kind,
        lane,
        x: lane,
        z: SPAWN_Z,
        prevZ: RENDER_Z,
        rowId,
        done: false,
        seed: Math.random() * 10,
      });
    }
    this.rows.set(rowId, { left: kinds.length, hit: false });

    if (Math.random() < 0.52) {
      const blocked = new Set(lanes);
      const free = LANES.filter((lane) => !blocked.has(lane));
      const lane = free[Math.floor(Math.random() * free.length)];
      this.spawnShardTrail(lane, 3 + Math.floor(Math.random() * 3), SPAWN_Z + 7.5);
    }
  }

  spawnShardRow() {
    const lane = randomLane();
    this.spawnShardTrail(lane, 4 + Math.floor(Math.random() * 3), SPAWN_Z);
  }

  spawnShardTrail(lane, count, startZ) {
    for (let i = 0; i < count; i += 1) {
      this.pickups.push({
        kind: 'shard',
        lane,
        x: lane,
        y: 1.02 + Math.sin(i * 0.8) * 0.14,
        z: startZ + i * 2.1,
        prevZ: startZ + i * 2.1,
        spin: Math.random() * 6,
        bob: Math.random() * 6,
        pulled: false,
        collected: false,
      });
    }
  }

  updatePowers() {
    if (this.elapsed < this.nextPowerAt) return;
    const kind = this.nextPowerKind;
    this.nextPowerKind = kind === 'shield' ? 'magnet' : 'shield';
    this.nextPowerAt = this.elapsed + 17 + Math.random() * 9;
    const lane = randomLane();
    this.pickups.push({
      kind,
      lane,
      x: lane,
      y: 1.12,
      z: SPAWN_Z + 3,
      prevZ: SPAWN_Z + 3,
      spin: 0,
      bob: Math.random() * 6,
      pulled: false,
      collected: false,
    });
  }

  burst(x, y, z, color, count, power) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.4 + Math.random()) * power;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * speed * 0.55,
        vy: (0.4 + Math.random()) * speed * 0.9,
        vz: Math.sin(angle) * speed * 0.4,
        life: 0.4 + Math.random() * 0.5,
        max: 0.9,
        color,
        size: 0.04 + Math.random() * 0.06,
      });
    }
    if (this.particles.length > 260) this.particles.splice(0, this.particles.length - 260);
  }

  updateEffects(dt) {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.z += particle.vz * dt;
      particle.vy -= 2.6 * dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.flash = Math.max(0, this.flash - dt * 2.6);
  }

  drainEvents() {
    if (this.events.length === 0) return [];
    const events = this.events;
    this.events = [];
    return events;
  }
}
