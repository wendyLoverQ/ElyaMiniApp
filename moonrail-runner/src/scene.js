// 月轨跑酷 · Canvas 场景渲染（月夜轨道、角色动画、障碍与拾取物）
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import { LANES, skinById } from './config.js';

const TAU = Math.PI * 2;
const LANE_SPREAD = 0.238;
const ROAD_HALF = 1.56;
const FOCAL = 11.2;
const METER = 70;
const RENDER_Z = 104;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function seeded(seed) {
  let value = seed % 2147483647;
  if (value <= 0) value += 2147483646;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export class Scene {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.w = 480;
    this.h = 760;
    this.dpr = 1;
    this.time = 0;
    this.mode = 'boot';
    this.ambient = { distance: 0, phase: 0 };
    this.stars = [];
    this.skyline = [];
    this.streaks = [];
    this.skyGradient = null;
    this.groundGradient = null;
    this.hazeGradient = null;
    this.vignette = null;
    this.buildStars();
    this.buildSkyline();
    this.resize();
  }

  buildStars() {
    const random = seeded(7717);
    this.stars = [];
    for (let i = 0; i < 96; i += 1) {
      this.stars.push({
        x: random(),
        y: random() * 0.32,
        size: 0.5 + random() * 1.5,
        phase: random() * TAU,
        speed: 0.6 + random() * 1.8,
        tint: random() > 0.82 ? 'rgba(196, 226, 255, ' : 'rgba(226, 238, 255, ',
      });
    }
  }

  buildSkyline() {
    const random = seeded(20261214);
    const tile = this.w * 1.55;
    this.skyline = [];
    for (let layer = 0; layer < 2; layer += 1) {
      const buildings = [];
      let x = -20;
      while (x < tile + 40) {
        const width = 16 + random() * 34;
        const height = (layer === 0 ? 18 : 30) + random() * (layer === 0 ? 26 : 48);
        const windows = [];
        const cols = Math.max(1, Math.floor(width / 7));
        const rows = Math.max(1, Math.floor(height / 9));
        for (let cx = 0; cx < cols; cx += 1) {
          for (let cy = 0; cy < rows; cy += 1) {
            if (random() > 0.62) windows.push({ x: 3 + cx * 7, y: 4 + cy * 9, on: random() > 0.4 });
          }
        }
        buildings.push({
          x,
          width,
          height,
          antenna: random() > 0.72 ? 8 + random() * 16 : 0,
          windows,
          tone: random(),
        });
        x += width + 6 + random() * 16;
      }
      this.skyline.push({ tile, buildings, parallax: layer === 0 ? 0.055 : 0.11 });
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.w = Math.max(320, rect.width || 480);
    this.h = Math.max(420, rect.height || 760);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.cx = this.w / 2;
    this.horizon = this.h * 0.335;
    this.base = this.h * 0.872;
    this.laneSpread = this.w * LANE_SPREAD;
    this.meter = Math.min(METER, this.h * 0.095);
    this.buildGradients();
  }

  buildGradients() {
    const ctx = this.ctx;
    const sky = ctx.createLinearGradient(0, 0, 0, this.horizon + 40);
    sky.addColorStop(0, '#04060f');
    sky.addColorStop(0.42, '#0a1124');
    sky.addColorStop(0.76, '#15203c');
    sky.addColorStop(1, '#26324f');
    this.skyGradient = sky;

    const ground = ctx.createLinearGradient(0, this.horizon, 0, this.h);
    ground.addColorStop(0, '#141d30');
    ground.addColorStop(0.24, '#0c1422');
    ground.addColorStop(0.72, '#070c15');
    ground.addColorStop(1, '#05080f');
    this.groundGradient = ground;

    const haze = ctx.createLinearGradient(0, this.horizon - 60, 0, this.horizon + 90);
    haze.addColorStop(0, 'rgba(120, 160, 220, 0)');
    haze.addColorStop(0.52, 'rgba(126, 168, 226, 0.16)');
    haze.addColorStop(1, 'rgba(20, 30, 50, 0)');
    this.hazeGradient = haze;

    const vignette = ctx.createRadialGradient(this.cx, this.h * 0.46, this.h * 0.24, this.cx, this.h * 0.5, this.h * 0.78);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.72, 'rgba(0, 0, 0, 0.28)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    this.vignette = vignette;

    const random = seeded(4821);
    this.streaks = [];
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * TAU + random() * 0.4;
      this.streaks.push({ angle, offset: random(), length: 0.08 + random() * 0.12 });
    }
  }

  bend(z) {
    const phase = this.curvePhase || 0;
    return 0.44 * (1 - Math.exp(-z / 17)) * Math.sin(z * 0.043 + phase);
  }

  project(laneX, height, z) {
    const depth = Math.max(-2.4, z);
    const p = FOCAL / (FOCAL + depth);
    return {
      x: this.cx + (laneX + this.bend(depth)) * this.laneSpread * p,
      y: this.horizon + (this.base - this.horizon) * p - height * this.meter * p,
      s: p,
    };
  }

  render(run, mode, dt, options = {}) {
    this.mode = mode;
    this.time += dt;
    const reduced = Boolean(options.reducedMotion);
    const ambientMode = mode === 'menu' || mode === 'boot' || !run;
    if (ambientMode) {
      this.ambient.distance += dt * 4.6;
      this.ambient.phase += dt * 7.2;
    }
    const source = ambientMode ? null : run;
    const distance = ambientMode ? this.ambient.distance : run.distance;
    this.curvePhase = distance * 0.0032 + 0.7;
    const speed = ambientMode ? 5.2 : run.speed;
    const palette = skinById(options.skinId || (source ? source.skinId : 'courier')).palette;
    const shake = source ? source.shake : 0;
    const flash = source ? source.flash : 0;

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.save();
    if (shake > 0 && !reduced) {
      const power = shake * 9;
      ctx.translate((Math.random() - 0.5) * power, (Math.random() - 0.5) * power);
    }

    this.drawSky(distance);
    this.drawStars(distance);
    this.drawMoon(distance, reduced);
    this.drawSkylineLayer(0, distance);
    this.drawSkylineLayer(1, distance);
    this.drawHorizonGlow();
    this.drawGround();
    this.drawArches(distance);
    this.drawTrack(distance);
    this.drawPylons(distance);

    const player = source ? source.player : { x: 0, y: 0, tilt: 0, phase: this.ambient.phase, jumping: false, sliding: false, hurt: 0 };
    const renderables = [];
    if (source) {
      for (const obstacle of source.obstacles) if (obstacle.z < RENDER_Z && obstacle.z > -3) renderables.push({ z: obstacle.z, kind: 'obstacle', item: obstacle });
      for (const pickup of source.pickups) if (pickup.z < RENDER_Z && pickup.z > -3) renderables.push({ z: pickup.z, kind: 'pickup', item: pickup });
    } else {
      this.ambientPickups().forEach((pickup, index) => renderables.push({ z: pickup.z, kind: 'pickup', item: pickup, key: index }));
    }
    renderables.sort((a, b) => b.z - a.z);

    let drawnPlayer = false;
    for (const entry of renderables) {
      if (!drawnPlayer && entry.z <= 0.15) {
        this.drawPlayer(player, source, palette, reduced);
        drawnPlayer = true;
      }
      if (entry.kind === 'obstacle') this.drawObstacle(entry.item);
      else this.drawPickup(entry.item);
    }
    if (!drawnPlayer) this.drawPlayer(player, source, palette, reduced);

    if (source) {
      for (const particle of source.particles) this.drawParticle(particle);
      for (const floater of source.floaters) this.drawFloater(floater);
    }

    this.drawSpeedLines(speed, reduced);
    ctx.restore();
    this.drawVignette();
    if (flash > 0.01) {
      ctx.globalAlpha = Math.min(0.72, flash);
      ctx.fillStyle = '#ff8ea4';
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.globalAlpha = 1;
    }
    if (source && source.shieldT > 2.2 && !reduced) {
      ctx.globalAlpha = 0.05 + Math.sin(this.time * 4) * 0.02;
      ctx.fillStyle = '#8ce7ff';
      ctx.fillRect(0, 0, this.w, this.h);
      ctx.globalAlpha = 1;
    }
  }

  drawSky(distance) {
    const ctx = this.ctx;
    ctx.fillStyle = this.skyGradient;
    ctx.fillRect(0, 0, this.w, this.h);
    const drift = Math.sin(distance * 0.004) * this.w * 0.03;
    const glow = ctx.createRadialGradient(this.w * 0.76 + drift, this.horizon * 0.86, 20, this.w * 0.76 + drift, this.horizon * 0.86, this.h * 0.34);
    glow.addColorStop(0, 'rgba(96, 138, 196, 0.22)');
    glow.addColorStop(0.5, 'rgba(54, 82, 130, 0.09)');
    glow.addColorStop(1, 'rgba(10, 18, 34, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, this.w, this.horizon + 80);
  }

  drawStars(distance) {
    const ctx = this.ctx;
    const offset = (distance * 0.55) % this.w;
    for (const star of this.stars) {
      const x = ((star.x * this.w - offset) % this.w + this.w) % this.w;
      const y = star.y * this.h * 0.72;
      const blink = 0.55 + 0.45 * Math.sin(this.time * star.speed + star.phase);
      ctx.fillStyle = `${star.tint}${(0.24 + blink * 0.62).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, star.size * 0.72, 0, TAU);
      ctx.fill();
      if (star.size > 1.7) {
        ctx.globalAlpha = blink * 0.35;
        ctx.fillRect(x - 2.6, y - 0.4, 5.2, 0.8);
        ctx.fillRect(x - 0.4, y - 2.6, 0.8, 5.2);
        ctx.globalAlpha = 1;
      }
    }
  }

  drawMoon(distance, reduced) {
    const ctx = this.ctx;
    const x = this.w * 0.7 + Math.sin(distance * 0.0016) * 6;
    const y = this.h * 0.15;
    const r = this.w * 0.102;
    const halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4);
    halo.addColorStop(0, 'rgba(200, 226, 255, 0.34)');
    halo.addColorStop(0.38, 'rgba(150, 190, 240, 0.12)');
    halo.addColorStop(1, 'rgba(90, 130, 190, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.4, 0, TAU);
    ctx.fill();

    const disc = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.16, x, y, r);
    disc.addColorStop(0, '#fffdf4');
    disc.addColorStop(0.46, '#e6eefb');
    disc.addColorStop(0.82, '#c2d1e8');
    disc.addColorStop(1, '#9dafcd');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();

    ctx.fillStyle = 'rgba(132, 152, 186, 0.26)';
    ctx.beginPath();
    ctx.arc(x + r * 0.28, y + r * 0.12, r * 0.2, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - r * 0.34, y + r * 0.36, r * 0.12, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + r * 0.06, y - r * 0.46, r * 0.09, 0, TAU);
    ctx.fill();

    if (!reduced) {
      ctx.strokeStyle = 'rgba(160, 205, 255, 0.1)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.62, r * 0.42, -0.32, 0, TAU);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(214, 232, 255, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r + 5, 0, TAU);
    ctx.stroke();

    const cloud = ctx.createLinearGradient(0, y + 20, 0, y + 96);
    cloud.addColorStop(0, 'rgba(13, 22, 40, 0)');
    cloud.addColorStop(0.5, 'rgba(14, 24, 43, 0.6)');
    cloud.addColorStop(1, 'rgba(13, 22, 40, 0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.ellipse(x + 26 + Math.sin(distance * 0.0022) * 12, y + 74, r * 1.9, 22, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - 52 + Math.cos(distance * 0.0018) * 10, y + 52, r * 1.3, 14, 0, 0, TAU);
    ctx.fill();
  }

  drawSkylineLayer(index, distance) {
    const layer = this.skyline[index];
    const ctx = this.ctx;
    const shift = (distance * layer.parallax) % layer.tile;
    const base = this.horizon + (index === 0 ? 1 : 8);
    const alpha = index === 0 ? 0.62 : 0.94;
    const body = index === 0 ? `rgba(17, 28, 48, ${alpha})` : `rgba(7, 12, 22, ${alpha})`;
    const light = index === 0 ? 'rgba(150, 190, 240, 0.34)' : 'rgba(150, 205, 255, 0.5)';
    for (let copy = -1; copy <= 1; copy += 1) {
      const offset = copy * layer.tile - shift;
      if (offset > this.w || offset + layer.tile < 0) continue;
      for (const building of layer.buildings) {
        const x = offset + building.x;
        if (x + building.width < -20 || x > this.w + 20) continue;
        ctx.fillStyle = body;
        ctx.fillRect(x, base - building.height, building.width, building.height + 6);
        if (building.antenna > 0) {
          ctx.fillRect(x + building.width * 0.5 - 0.8, base - building.height - building.antenna, 1.6, building.antenna);
          ctx.fillStyle = light;
          ctx.globalAlpha = 0.5 + Math.sin(this.time * 2 + building.x) * 0.3;
          ctx.fillRect(x + building.width * 0.5 - 1.4, base - building.height - building.antenna - 2, 2.8, 2.8);
          ctx.globalAlpha = 1;
          ctx.fillStyle = body;
        }
        ctx.fillStyle = light;
        for (const win of building.windows) {
          if (!win.on) continue;
          ctx.globalAlpha = 0.22 + (win.x % 3) * 0.08;
          ctx.fillRect(x + win.x, base - building.height + win.y, 1.8, 2.4);
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.fillStyle = this.hazeGradient;
    ctx.fillRect(0, this.horizon - 60, this.w, 150);
  }

  drawHorizonGlow() {
    const ctx = this.ctx;
    const glow = ctx.createLinearGradient(0, this.horizon - 26, 0, this.horizon + 34);
    glow.addColorStop(0, 'rgba(120, 196, 255, 0)');
    glow.addColorStop(0.55, 'rgba(120, 196, 255, 0.14)');
    glow.addColorStop(1, 'rgba(120, 196, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, this.horizon - 26, this.w, 60);
  }

  drawGround() {
    const ctx = this.ctx;
    ctx.fillStyle = this.groundGradient;
    ctx.fillRect(0, this.horizon, this.w, this.h - this.horizon);
  }

  drawTrack(distance) {
    const ctx = this.ctx;
    const edge = (side, z) => this.project(side * ROAD_HALF, 0, z);
    const steps = 22;

    ctx.beginPath();
    const left0 = edge(-1, 0);
    ctx.moveTo(left0.x, left0.y);
    for (let i = 1; i <= steps; i += 1) {
      const z = (i / steps) * RENDER_Z;
      const point = edge(-1, z);
      ctx.lineTo(point.x, point.y);
    }
    for (let i = steps; i >= 0; i -= 1) {
      const z = (i / steps) * RENDER_Z;
      const point = edge(1, z);
      ctx.lineTo(point.x, point.y);
    }
    ctx.closePath();
    const road = ctx.createLinearGradient(0, this.horizon, 0, this.base);
    road.addColorStop(0, '#0d1728');
    road.addColorStop(0.5, '#0a121f');
    road.addColorStop(1, '#0b1524');
    ctx.fillStyle = road;
    ctx.fill();

    const glowLine = (x, color, width, alpha) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i += 1) {
        const z = (i / steps) * RENDER_Z;
        const point = this.project(x, 0, z);
        if (i === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.globalAlpha = 1;
    };

    for (const boundary of [-1.5, -0.5, 0.5, 1.5]) glowLine(boundary, 'rgba(120, 170, 230, 0.4)', 1, 0.5);
    for (const lane of LANES) {
      glowLine(lane, 'rgba(95, 224, 208, 0.32)', 3.4, 0.32);
      glowLine(lane, 'rgba(200, 245, 255, 0.5)', 1.1, 0.55);
    }

    const tieSpacing = 2.6;
    const offset = distance % tieSpacing;
    for (let i = 0; i < 46; i += 1) {
      const z = i * tieSpacing - offset;
      if (z < -1 || z > RENDER_Z) continue;
      const a = this.project(-ROAD_HALF + 0.04, 0, z);
      const b = this.project(ROAD_HALF - 0.04, 0, z);
      const c = this.project(ROAD_HALF - 0.04, 0, z + 0.6);
      const d = this.project(-ROAD_HALF + 0.04, 0, z + 0.6);
      const alpha = clamp(0.5 - z / RENDER_Z * 0.42, 0.04, 0.5);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fillStyle = `rgba(92, 126, 180, ${alpha * 0.42})`;
      ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = `rgba(255, 196, 120, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, Math.max(0.8, 2.1 * a.s), 0, TAU);
        ctx.fill();
        ctx.fillStyle = `rgba(140, 231, 255, ${alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(b.x, b.y, Math.max(0.8, 2.1 * b.s), 0, TAU);
        ctx.fill();
      }
    }

    const rail = ctx.createLinearGradient(0, this.horizon, 0, this.h);
    rail.addColorStop(0, 'rgba(140, 231, 255, 0)');
    rail.addColorStop(0.32, 'rgba(120, 200, 255, 0.16)');
    rail.addColorStop(1, 'rgba(120, 200, 255, 0.05)');
    ctx.fillStyle = rail;
    const left = this.project(-ROAD_HALF, 0, 0.2);
    const right = this.project(ROAD_HALF, 0, 0.2);
    ctx.fillRect(left.x, this.horizon, right.x - left.x, this.base - this.horizon + 30);
  }

  drawArches(distance) {
    const ctx = this.ctx;
    const spacing = 46;
    const offset = distance % spacing;
    for (let i = 0; i < 3; i += 1) {
      const z = i * spacing + 14 - offset;
      if (z < 3 || z > RENDER_Z) continue;
      const p = this.project(0, 0, z);
      const rx = 1.72 * this.laneSpread * p.s;
      const ry = rx * 0.56;
      const cy = p.y - 2.45 * this.meter * p.s;
      const alpha = clamp(0.5 - z / RENDER_Z * 0.42, 0.06, 0.5);
      ctx.save();
      ctx.strokeStyle = `rgba(120, 205, 255, ${alpha})`;
      ctx.lineWidth = Math.max(1, 2.4 * p.s);
      ctx.beginPath();
      ctx.ellipse(p.x, cy, rx, ry, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([6 * p.s, 5 * p.s]);
      ctx.strokeStyle = `rgba(255, 204, 122, ${alpha * 0.7})`;
      ctx.lineWidth = Math.max(0.6, 1.3 * p.s);
      ctx.beginPath();
      ctx.ellipse(p.x, cy, rx * 0.9, ry * 0.9, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = `rgba(160, 230, 255, ${alpha * 0.9})`;
      ctx.beginPath();
      ctx.arc(p.x - rx, cy + ry * 0.4, Math.max(0.8, 2 * p.s), 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x + rx, cy + ry * 0.4, Math.max(0.8, 2 * p.s), 0, TAU);
      ctx.fill();
    }
  }

  drawPylons(distance) {
    const ctx = this.ctx;
    const spacing = 13;
    const offset = distance % spacing;
    const baseIndex = Math.floor(distance / spacing);
    for (let i = 0; i < 9; i += 1) {
      const z = i * spacing + 4 - offset;
      if (z < 0.5 || z > RENDER_Z) continue;
      const side = (i + baseIndex) % 2 === 0 ? -1 : 1;
      const base = this.project(side * 2.15, 0, z);
      const top = this.project(side * 2.15, 2.35, z);
      const alpha = clamp(0.46 - z / RENDER_Z * 0.4, 0.04, 0.46);
      ctx.strokeStyle = `rgba(96, 132, 186, ${alpha})`;
      ctx.lineWidth = Math.max(1, 2.4 * base.s);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 190, 110, ${alpha * 2.1})`;
      ctx.beginPath();
      ctx.arc(top.x, top.y, Math.max(0.9, 2.6 * top.s), 0, TAU);
      ctx.fill();
      const halo = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, Math.max(3, 14 * top.s));
      halo.addColorStop(0, `rgba(255, 196, 120, ${alpha * 1.4})`);
      halo.addColorStop(1, 'rgba(255, 196, 120, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(top.x, top.y, Math.max(3, 14 * top.s), 0, TAU);
      ctx.fill();
    }
  }

  drawObstacle(obstacle) {
    const ctx = this.ctx;
    const base = this.project(obstacle.lane, 0, obstacle.z);
    const s = base.s;
    if (s < 0.16) return;
    const unit = this.meter * s;
    const laneWidth = this.laneSpread * s;
    const width = laneWidth * 0.78;
    const x = base.x;
    const y = base.y;

    if (obstacle.kind === 'barrier') {
      const height = 0.54 * unit;
      const post = Math.max(2, width * 0.1);
      ctx.fillStyle = 'rgba(20, 30, 46, 0.95)';
      ctx.fillRect(x - width / 2, y - height, post, height);
      ctx.fillRect(x + width / 2 - post, y - height, post, height);
      const bar = ctx.createLinearGradient(x, y - height, x, y - height * 0.35);
      bar.addColorStop(0, '#ffb463');
      bar.addColorStop(1, '#c86f36');
      ctx.fillStyle = bar;
      rr(ctx, x - width / 2, y - height, width, height * 0.55, Math.max(2, 3 * s));
      ctx.fill();
      ctx.fillStyle = 'rgba(24, 18, 10, 0.7)';
      for (let i = -2; i <= 2; i += 1) {
        ctx.save();
        ctx.translate(x + i * width * 0.2, y - height * 0.72);
        ctx.rotate(-0.5);
        ctx.fillRect(-width * 0.028, -height * 0.5, width * 0.056, height * 0.9);
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(255, 226, 160, 0.95)';
      ctx.beginPath();
      ctx.arc(x, y - height - 1.5, Math.max(1.2, 2.6 * s), 0, TAU);
      ctx.fill();
      const glow = ctx.createRadialGradient(x, y - height, 0, x, y - height, Math.max(6, width * 0.7));
      glow.addColorStop(0, 'rgba(255, 180, 100, 0.34)');
      glow.addColorStop(1, 'rgba(255, 180, 100, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - height, Math.max(6, width * 0.7), 0, TAU);
      ctx.fill();
      return;
    }

    if (obstacle.kind === 'gate') {
      const beamBottom = y - 1.12 * unit;
      const beamTop = y - 1.72 * unit;
      const postW = Math.max(2, laneWidth * 0.075);
      ctx.fillStyle = 'rgba(28, 44, 68, 0.92)';
      ctx.fillRect(x - laneWidth * 0.46, y - 2.1 * unit, postW, 2.1 * unit);
      ctx.fillRect(x + laneWidth * 0.46 - postW, y - 2.1 * unit, postW, 2.1 * unit);
      ctx.fillStyle = 'rgba(120, 200, 255, 0.22)';
      ctx.fillRect(x - laneWidth * 0.46, y - 2.1 * unit, postW, 0.16 * unit);
      ctx.fillRect(x + laneWidth * 0.46 - postW, y - 2.1 * unit, postW, 0.16 * unit);

      const beam = ctx.createLinearGradient(x, beamTop, x, beamBottom);
      beam.addColorStop(0, '#4fd6e8');
      beam.addColorStop(0.5, '#2a8fb4');
      beam.addColorStop(1, '#1e5f80');
      ctx.fillStyle = beam;
      rr(ctx, x - width / 2, beamTop, width, beamBottom - beamTop, Math.max(2, 3 * s));
      ctx.fill();
      ctx.fillStyle = 'rgba(6, 18, 26, 0.55)';
      for (let i = -1; i <= 1; i += 1) {
        ctx.fillRect(x + i * width * 0.26 - width * 0.026, beamTop, width * 0.052, beamBottom - beamTop);
      }
      ctx.fillStyle = 'rgba(255, 120, 140, 0.85)';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.arc(x + i * width * 0.26, beamBottom, Math.max(1, 2.1 * s), 0, TAU);
        ctx.fill();
      }
      const glow = ctx.createLinearGradient(x, beamTop - 14, x, beamBottom + 14);
      glow.addColorStop(0, 'rgba(90, 220, 255, 0)');
      glow.addColorStop(0.5, 'rgba(90, 220, 255, 0.26)');
      glow.addColorStop(1, 'rgba(90, 220, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - width / 2 - 6, beamTop - 14, width + 12, beamBottom - beamTop + 28);
      return;
    }

    const height = 1.5 * unit;
    const depth = this.project(obstacle.lane, 0, obstacle.z + 0.85);
    const halfW = width / 2;
    const farY = depth.y;
    const face = ctx.createLinearGradient(x, y - height, x, y);
    face.addColorStop(0, '#3b4a63');
    face.addColorStop(0.55, '#26344a');
    face.addColorStop(1, '#182335');
    ctx.fillStyle = face;
    ctx.fillRect(x - halfW, y - height, width, height);
    ctx.fillStyle = 'rgba(48, 62, 84, 0.95)';
    ctx.beginPath();
    ctx.moveTo(x - halfW, y - height);
    ctx.lineTo(depth.x - halfW * depth.s / s, farY - height * depth.s / s);
    ctx.lineTo(depth.x + halfW * depth.s / s, farY - height * depth.s / s);
    ctx.lineTo(x + halfW, y - height);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.35)';
    ctx.lineWidth = Math.max(0.8, 1.2 * s);
    ctx.beginPath();
    ctx.moveTo(x - halfW, y - height);
    ctx.lineTo(x - halfW, y);
    ctx.lineTo(x + halfW, y);
    ctx.lineTo(x + halfW, y - height);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x - halfW, y - height * 0.62);
    ctx.lineTo(x + halfW, y - height * 0.62);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 204, 122, 0.82)';
    ctx.beginPath();
    ctx.arc(x, y - height * 0.34, Math.max(1.2, 3.1 * s), 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 204, 122, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y - height * 0.34, Math.max(3, 6.4 * s), 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 120, 140, 0.9)';
    ctx.fillRect(x - width * 0.3, y - height - Math.max(1.4, 2.6 * s), width * 0.6, Math.max(1.4, 1.8 * s));
  }

  drawPickup(pickup) {
    const ctx = this.ctx;
    const bob = Math.sin(pickup.bob || 0) * 0.07;
    const point = this.project(pickup.x, pickup.y + bob, pickup.z);
    const s = point.s;
    if (s < 0.14) return;
    const size = 11 * s;
    if (pickup.kind === 'shard') {
      const squash = 0.32 + Math.abs(Math.cos(pickup.spin || 0)) * 0.68;
      const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, size * 2.6);
      glow.addColorStop(0, 'rgba(255, 214, 130, 0.42)');
      glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(point.x, point.y, size * 2.6, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.scale(squash, 1);
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.62, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size * 0.62, 0);
      ctx.closePath();
      const gem = ctx.createLinearGradient(0, -size, 0, size);
      gem.addColorStop(0, '#fff6d8');
      gem.addColorStop(0.45, '#ffd98a');
      gem.addColorStop(1, '#e7a44c');
      ctx.fillStyle = gem;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 246, 214, 0.85)';
      ctx.lineWidth = Math.max(0.6, 1.1 * s);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(-size * 0.06, -size * 0.5, size * 0.12, size * 0.42);
      ctx.restore();
      return;
    }

    const isShield = pickup.kind === 'shield';
    const color = isShield ? '140, 231, 255' : '179, 156, 255';
    const glow = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, size * 3.4);
    glow.addColorStop(0, `rgba(${color}, 0.4)`);
    glow.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(point.x, point.y, size * 3.4, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.rotate(Math.sin(pickup.spin || 0) * 0.16);
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const angle = (i / 6) * TAU - Math.PI / 2;
      const px = Math.cos(angle) * size * 1.18;
      const py = Math.sin(angle) * size * 1.18;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const fill = ctx.createLinearGradient(0, -size, 0, size);
    fill.addColorStop(0, `rgba(${color}, 0.95)`);
    fill.addColorStop(1, `rgba(${color}, 0.28)`);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = `rgba(240, 252, 255, 0.9)`;
    ctx.lineWidth = Math.max(0.7, 1.2 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8, 18, 30, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.56, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(240, 252, 255, 0.9)`;
    ctx.lineWidth = Math.max(0.9, 1.8 * s);
    ctx.beginPath();
    if (isShield) {
      ctx.moveTo(0, -size * 0.42);
      ctx.lineTo(size * 0.34, -size * 0.18);
      ctx.lineTo(0, size * 0.42);
      ctx.lineTo(-size * 0.34, -size * 0.18);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.arc(0, 0, size * 0.32, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-size * 0.32, size * 0.16);
      ctx.lineTo(-size * 0.32, size * 0.3);
      ctx.moveTo(size * 0.32, size * 0.16);
      ctx.lineTo(size * 0.32, size * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  ambientPickups() {
    const list = [];
    const spacing = 26;
    const offset = this.ambient.distance % spacing;
    for (let i = 0; i < 4; i += 1) {
      const z = i * spacing + 12 - offset;
      if (z < 2 || z > 92) continue;
      const lane = i % 2 === 0 ? -1 : 1;
      for (let k = 0; k < 3; k += 1) {
        list.push({
          kind: 'shard',
          x: lane,
          y: 1.0 + Math.sin(i + k) * 0.1,
          z: z + k * 2.1,
          spin: this.time * 3 + k,
          bob: this.time * 2 + k,
        });
      }
    }
    return list;
  }

  drawPlayer(player, run, palette, reduced) {
    const ctx = this.ctx;
    const ground = this.project(player.x, 0, 0);
    const jump = (player.y || 0) * this.meter;
    const tilt = player.tilt || 0;
    const sliding = Boolean(player.sliding);
    const jumping = Boolean(player.jumping);
    const hurt = player.hurt || 0;
    const phase = player.phase || 0;

    const shadowScale = clamp(1 - (player.y || 0) * 0.42, 0.42, 1);
    ctx.globalAlpha = 0.34 * shadowScale;
    const shadow = ctx.createRadialGradient(ground.x, ground.y, 0, ground.x, ground.y, 30 * shadowScale);
    shadow.addColorStop(0, 'rgba(0, 0, 0, 0.8)');
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, 32 * shadowScale, 9 * shadowScale, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(ground.x, ground.y - jump);
    if (sliding) ctx.translate(0, 14);
    ctx.rotate(tilt * 0.18 + (hurt > 0 ? -0.16 * hurt : 0));
    const bob = sliding ? 0 : jumping ? 0 : Math.sin(phase * 2) * 1.6;
    ctx.translate(0, bob);
    this.drawRunner(palette, phase, { sliding, jumping, reduced });

    if (run) {
      if (run.shieldT > 0) {
        const blink = run.shieldT < 2.4 ? 0.45 + Math.abs(Math.sin(this.time * 9)) * 0.55 : 1;
        const alpha = clamp(run.shieldT / 1.4, 0, 1) * blink;
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        const bubble = ctx.createRadialGradient(0, -58, 18, 0, -58, 72);
        bubble.addColorStop(0, 'rgba(140, 231, 255, 0)');
        bubble.addColorStop(0.72, 'rgba(140, 231, 255, 0.08)');
        bubble.addColorStop(1, 'rgba(140, 231, 255, 0.34)');
        ctx.fillStyle = bubble;
        ctx.beginPath();
        ctx.ellipse(0, -58, 56, 72, 0, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 244, 255, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, -58, 56, 72, 0, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(180, 244, 255, 0.22)';
        ctx.lineWidth = 0.8;
        for (let i = 0; i < 5; i += 1) {
          const angle = (i / 5) * TAU + this.time * 0.6;
          ctx.beginPath();
          ctx.ellipse(0, -58, 56, 72, angle, 0, Math.PI * 0.6);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (run.magnetT > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(run.magnetT / 1.2, 0, 1);
        for (let i = 0; i < 3; i += 1) {
          const ring = ((this.time * 0.8 + i / 3) % 1);
          ctx.strokeStyle = `rgba(179, 156, 255, ${0.5 * (1 - ring)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 2, 26 + ring * 54, 9 + ring * 18, 0, 0, TAU);
          ctx.stroke();
        }
        ctx.restore();
      }
      if (run.invulnT > 0 && run.shieldT <= 0) {
        ctx.globalAlpha = 0.25 + Math.sin(this.time * 22) * 0.18;
        ctx.fillStyle = '#ffd0dc';
        ctx.beginPath();
        ctx.ellipse(0, -58, 34, 62, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  drawRunner(palette, phase, { sliding, jumping }) {
    const ctx = this.ctx;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (sliding) {
      this.drawSlidingRunner(palette, phase);
      return;
    }
    const swing = Math.sin(phase);
    const swing2 = Math.sin(phase + Math.PI);
    const lift = jumping ? 9 : Math.abs(Math.sin(phase)) * 2;

    this.drawLeg(palette, -5, -44 + lift, swing2, jumping, true);
    this.drawLeg(palette, 5, -44 + lift, swing, jumping, false);
    this.drawTorso(palette, phase, lift);
    this.drawArm(palette, -10, -74 + lift, swing, jumping, true);
    this.drawArm(palette, 10, -74 + lift, swing2, jumping, false);
    this.drawBackpack(palette, -62 + lift);
    this.drawHead(palette, phase, -93 + lift, 0);
    this.drawScarf(palette, phase, -80 + lift, 2, jumping ? 2 : 1.2);
    this.drawSparkTrail(palette);
  }

  drawLeg(palette, hipX, hipY, swingValue, jumping, back) {
    const ctx = this.ctx;
    const liftFoot = jumping ? 20 + (back ? 4 : 0) : Math.max(0, swingValue) * 12;
    const footX = hipX + swingValue * 11 * (back ? 0.85 : 1);
    const footY = -2 - liftFoot;
    const kneeX = (hipX + footX) / 2 + (back ? -2 : 2);
    const kneeY = (hipY + footY) / 2 + (jumping ? 2 : 3);
    ctx.strokeStyle = back ? '#182a42' : palette.coatDark;
    ctx.lineWidth = back ? 7.2 : 8;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.quadraticCurveTo(kneeX, kneeY, footX, footY + 2);
    ctx.stroke();
    ctx.strokeStyle = back ? '#2a4058' : palette.coat;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY - 2);
    ctx.quadraticCurveTo(kneeX + 1, kneeY - 2, footX, footY + 3);
    ctx.stroke();
    ctx.fillStyle = back ? '#0b1524' : '#0e1a2b';
    rr(ctx, footX - 6.5, footY - 1.5, 13, 5.4, 2.4);
    ctx.fill();
    ctx.fillStyle = palette.trim;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(footX - 4.6, footY + 1.4, 9.2, 1.1);
    ctx.globalAlpha = 1;
  }

  drawArm(palette, shoulderX, shoulderY, swingValue, jumping, back) {
    const ctx = this.ctx;
    const handX = shoulderX + swingValue * 6 + (back ? -2 : 2);
    const handY = shoulderY + (jumping ? -12 : 15) + Math.abs(swingValue) * 2;
    ctx.strokeStyle = back ? palette.coatDark : palette.coat;
    ctx.lineWidth = 5.6;
    ctx.globalAlpha = back ? 0.92 : 1;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.quadraticCurveTo(shoulderX + swingValue * 5, (shoulderY + handY) / 2, handX, handY);
    ctx.stroke();
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.arc(handX, handY, 2.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawTorso(palette, phase, lift) {
    const ctx = this.ctx;
    const sway = Math.sin(phase) * 1.5;
    const top = -80 + lift;
    const hem = -22 + lift;
    const grad = ctx.createLinearGradient(0, top, 0, hem);
    grad.addColorStop(0, palette.coat);
    grad.addColorStop(1, palette.coatDark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-9, top - 2);
    ctx.quadraticCurveTo(-14, top + 18, -15 + sway, hem);
    ctx.quadraticCurveTo(0, hem + 5, 15 + sway, hem);
    ctx.quadraticCurveTo(14, top + 18, 9, top - 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(214, 242, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8, top + 2);
    ctx.quadraticCurveTo(-12, top + 26, -12 + sway, hem - 2);
    ctx.stroke();
    ctx.fillStyle = palette.trim;
    ctx.globalAlpha = 0.34;
    ctx.fillRect(-10, top + 34, 20, 2);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(8, 16, 28, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, top + 6);
    ctx.lineTo(sway * 0.6, hem - 1);
    ctx.stroke();
    ctx.fillStyle = palette.scarf;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-10, top - 2, 20, 2.6);
    ctx.globalAlpha = 1;
  }

  drawSlidingRunner(palette, phase) {
    const ctx = this.ctx;
    const bob = Math.sin(phase * 2) * 1.2;
    ctx.strokeStyle = palette.coatDark;
    ctx.lineWidth = 7.4;
    ctx.beginPath();
    ctx.moveTo(-6, -30 + bob);
    ctx.quadraticCurveTo(-2, -14, 12, -6);
    ctx.stroke();
    ctx.strokeStyle = palette.coat;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(2, -34 + bob);
    ctx.quadraticCurveTo(20, -24, 30, -12);
    ctx.stroke();
    ctx.fillStyle = '#0b1524';
    rr(ctx, 26, -15, 13, 6, 2.6);
    ctx.fill();
    rr(ctx, 8, -9, 12, 5.6, 2.4);
    ctx.fill();
    ctx.fillStyle = palette.trim;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(27, -11.4, 9, 1.2);
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(-2, -6);
    ctx.rotate(-0.6);
    this.drawTorso(palette, phase, 0);
    ctx.restore();
    this.drawBackpack(palette, -46 + bob);
    ctx.save();
    ctx.translate(-16, -62 + bob);
    this.drawHead(palette, phase, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(-22, -54 + bob);
    ctx.rotate(-0.34);
    this.drawScarf(palette, phase, 0, 0, 2.6);
    ctx.restore();
  }

  drawBackpack(palette, y) {
    const ctx = this.ctx;
    ctx.fillStyle = '#0e1a2a';
    rr(ctx, -8, y, 16, 18, 5);
    ctx.fill();
    ctx.fillStyle = palette.glow;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(0, y + 9, 3.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(0, y + 9, 8, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawHead(palette, phase, y, offsetX) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(offsetX, y);
    ctx.fillStyle = palette.skin;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9.4, 10.2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = palette.hair;
    ctx.beginPath();
    ctx.arc(0, -2.2, 10.6, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-10.4, 3.5, 3.4, 9.2, 0.28, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(10.2, 3.2, 3.2, 8.6, -0.28, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(-3.4, -6.4, 4.2, 2.4, -0.35, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = palette.glow;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0.4, 9.6, Math.PI * 1.14, Math.PI * 1.86);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.glow;
    ctx.beginPath();
    ctx.arc(9.8, 0.2, 1.7, 0, TAU);
    ctx.fill();
    ctx.restore();
    void phase;
  }

  drawScarf(palette, phase, y, offsetX, energy) {
    const ctx = this.ctx;
    const wave = Math.sin(phase * 1.1) * 5 * energy;
    ctx.save();
    ctx.translate(offsetX, y);
    ctx.strokeStyle = palette.scarf;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-18, -2 + wave, -34, 6 + wave * 1.4, -50, -4 + wave * 1.8);
    ctx.stroke();
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-4, 1);
    ctx.bezierCurveTo(-20, wave, -34, 8 + wave * 1.2, -46, wave * 1.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  drawSparkTrail(palette) {
    const ctx = this.ctx;
    ctx.fillStyle = palette.glow;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.arc(-22, -30, 1.6, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.arc(-30, -14, 1.2, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawParticle(particle) {
    const ctx = this.ctx;
    const point = this.project(particle.x, particle.y, particle.z);
    if (point.s < 0.12) return;
    const alpha = clamp(particle.life / Math.max(0.001, particle.max), 0, 1);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(point.x, point.y, Math.max(0.6, particle.size * this.laneSpread * point.s), 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawFloater(floater) {
    const ctx = this.ctx;
    const point = this.project(floater.x, floater.y, floater.z);
    const alpha = clamp(floater.life / floater.max, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = '600 12px "PingFang SC", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = floater.tone === 'shield' ? '#bdf2ff' : floater.tone === 'magnet' ? '#d9cdff' : '#ffe0a8';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 5;
    ctx.fillText(floater.text, point.x, point.y - 8);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.textAlign = 'start';
  }

  drawSpeedLines(speed, reduced) {
    if (reduced || speed < 15) return;
    const ctx = this.ctx;
    const intensity = clamp((speed - 15) / 12, 0, 1);
    ctx.save();
    ctx.translate(this.cx, this.h * 0.52);
    for (const streak of this.streaks) {
      const phase = (this.time * (0.5 + intensity) + streak.offset) % 1;
      const radius = this.h * (0.18 + phase * 0.5);
      const length = this.h * streak.length * (0.4 + intensity);
      ctx.strokeStyle = `rgba(180, 225, 255, ${0.05 + intensity * 0.11 * (1 - phase)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(streak.angle) * radius, Math.sin(streak.angle) * radius);
      ctx.lineTo(Math.cos(streak.angle) * (radius + length), Math.sin(streak.angle) * (radius + length));
      ctx.stroke();
    }
    ctx.restore();
  }

  drawVignette() {
    const ctx = this.ctx;
    ctx.fillStyle = this.vignette;
    ctx.fillRect(0, 0, this.w, this.h);
    const bottom = ctx.createLinearGradient(0, this.h - 150, 0, this.h);
    bottom.addColorStop(0, 'rgba(3, 6, 12, 0)');
    bottom.addColorStop(1, 'rgba(3, 6, 12, 0.72)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, this.h - 150, this.w, 150);
  }
}
