// 云岛跃迁 · Canvas 渲染：云海层次、原创旅人、机关与粒子反馈
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { TILE, VIEW } from './engine.mjs';

const TAU = Math.PI * 2;

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function roundedPath(ctx, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function ellipseGlow(ctx, x, y, rx, ry, color, strength = 1) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.globalAlpha = strength;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// 云朵精灵：一次生成、运行时复用，避免每帧重复绘制大量渐变。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash
function makeCloudSprite(seed, width, height, alpha) {
  const canvas = document.createElement('canvas');
  const ratio = 2;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const random = mulberry32(seed);
  const puffs = 9 + Math.floor(random() * 5);
  for (let index = 0; index < puffs; index++) {
    const px = width * (0.12 + random() * 0.76);
    const py = height * (0.42 + random() * 0.3);
    const radius = height * (0.18 + random() * 0.28);
    const gradient = ctx.createRadialGradient(px, py - radius * 0.2, 0, px, py, radius);
    gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
    gradient.addColorStop(0.7, `rgba(255,255,255,${alpha * 0.65})`);
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(px, py, radius, radius * 0.72, 0, 0, TAU);
    ctx.fill();
  }
  return canvas;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const clouds = [
    makeCloudSprite(11, 190, 84, 0.92),
    makeCloudSprite(29, 150, 70, 0.8),
    makeCloudSprite(47, 230, 96, 0.86),
  ];
  const state = {
    time: 0,
    shake: 0,
    flash: 0,
    particles: [],
    rings: [],
    ratio: 1,
    width: VIEW.width,
    height: VIEW.height,
  };

  function resize() {
    const ratio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    state.ratio = ratio;
    canvas.width = Math.round(VIEW.width * ratio);
    canvas.height = Math.round(VIEW.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  resize();

  function burst(x, y, count, colors, spread = 150, life = 0.7, size = 3) {
    for (let index = 0; index < count; index++) {
      const angle = Math.random() * TAU;
      const speed = spread * (0.35 + Math.random() * 0.65);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - spread * 0.25,
        life: life * (0.6 + Math.random() * 0.6),
        max: life,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity: 260,
        shape: Math.random() < 0.35 ? 'spark' : 'dot',
      });
    }
  }

  function dust(x, y, facing) {
    state.particles.push({
      x, y,
      vx: -facing * (30 + Math.random() * 40),
      vy: -20 - Math.random() * 30,
      life: 0.34,
      max: 0.34,
      size: 2 + Math.random() * 2.5,
      color: 'rgba(255,255,255,0.85)',
      gravity: 90,
      shape: 'dot',
    });
  }

  function ring(x, y, color, radius = 18, life = 0.45) {
    state.rings.push({ x, y, color, radius, life, max: life });
  }

  function emit(event) {
    switch (event.type) {
      case 'jump':
        ring(event.x, event.y, 'rgba(255,255,255,0.55)', 12, 0.3);
        burst(event.x, event.y - 2, 4, ['rgba(255,255,255,0.8)', 'rgba(190,235,228,0.8)'], 70, 0.35, 2);
        break;
      case 'dust':
        dust(event.x, event.y, event.facing ?? 1);
        break;
      case 'land':
        ring(event.x, event.y, 'rgba(255,255,255,0.5)', 16, 0.32);
        break;
      case 'spring':
        ring(event.x, event.y, 'rgba(255,240,200,0.8)', 26, 0.45);
        burst(event.x, event.y, 10, ['#ffe9b0', '#ffffff', '#f3c66e'], 170, 0.6, 3);
        break;
      case 'wisp':
        ring(event.x, event.y, 'rgba(255,246,205,0.9)', 22, 0.5);
        burst(event.x, event.y, 14, ['#fff6cc', '#ffe6a3', '#ffffff', '#bdeee6'], 190, 0.8, 2.6);
        break;
      case 'checkpoint':
        ring(event.x, event.y - 24, 'rgba(255,232,172,0.9)', 30, 0.7);
        burst(event.x, event.y - 24, 16, ['#ffe9b0', '#ffffff', '#f6d485'], 160, 0.9, 2.4);
        break;
      case 'respawn':
        burst(event.x, event.y, 12, ['#ffffff', '#cfeee8'], 130, 0.6, 2.4);
        break;
      case 'death':
        state.shake = 0.42;
        state.flash = 0.42;
        burst(event.x, event.y, 26, ['#ffffff', '#cfe9e4', '#8fb3c9', '#f2b7a6'], 240, 1, 3.4);
        ring(event.x, event.y, 'rgba(255,255,255,0.6)', 30, 0.5);
        break;
      case 'crumbleStart':
        burst(event.x + event.w / 2, event.y + 8, 8, ['#e6d3c3', '#cbb3a1', '#f6ece1'], 90, 0.5, 2.2);
        break;
      case 'crumble':
        burst(event.x + event.w / 2, event.y + 20, 14, ['#e2cdbb', '#c3aa97', '#f4e9dd'], 140, 0.9, 3.2);
        break;
      case 'crumbleBack':
        burst(event.x + event.w / 2, event.y + 10, 6, ['#ffffff', '#e8f3ef'], 60, 0.5, 2);
        break;
      case 'goal':
        state.flash = 0.28;
        burst(event.x, event.y, 30, ['#ffffff', '#ffe9b0', '#bdeee6', '#f6c9c2'], 230, 1.2, 3);
        ring(event.x, event.y, 'rgba(255,255,255,0.85)', 40, 0.9);
        break;
      default:
        break;
    }
  }

  function update(dt, reducedMotion) {
    state.time += dt;
    if (!reducedMotion) {
      state.particles = state.particles.filter(particle => {
        particle.life -= dt;
        if (particle.life <= 0) return false;
        particle.vy += particle.gravity * dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vx *= 0.99;
        return true;
      });
      state.rings = state.rings.filter(item => {
        item.life -= dt;
        return item.life > 0;
      });
      state.shake = Math.max(0, state.shake - dt);
      state.flash = Math.max(0, state.flash - dt * 1.6);
    } else {
      state.particles = [];
      state.rings = [];
      state.shake = 0;
      state.flash = Math.min(state.flash, 0.12);
    }
  }

  function drawSky(theme, camera, time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, theme.sky[0]);
    gradient.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const sunX = VIEW.width * theme.sun.x;
    const sunY = VIEW.height * theme.sun.y - camera.y * 0.02;
    ellipseGlow(ctx, sunX, sunY, theme.sun.r * 3.4, theme.sun.r * 3.4, theme.glow, 0.55);
    ctx.fillStyle = 'rgba(255,255,255,0.86)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, theme.sun.r * 0.62, 0, TAU);
    ctx.fill();

    const drift = time * 3;
    for (let layer = 0; layer < 3; layer++) {
      const sprite = clouds[layer];
      const factor = 0.08 + layer * 0.07;
      const span = VIEW.width + 260;
      const offset = ((-camera.x * factor + drift * (0.5 + layer * 0.25)) % span + span) % span;
      const baseY = 60 + layer * 78 - camera.y * factor * 0.35;
      for (let index = -1; index < 3; index++) {
        const x = offset + index * span - 130;
        const y = baseY + (layer === 1 ? 26 : 0);
        ctx.globalAlpha = 0.5 + layer * 0.14;
        ctx.drawImage(sprite, x, y, sprite.width / 2 * (0.9 + layer * 0.18), sprite.height / 2 * (0.9 + layer * 0.18));
      }
      ctx.globalAlpha = 1;
    }

    const far = theme.far;
    ctx.fillStyle = far;
    const bandY = VIEW.height * 0.74 - camera.y * 0.04;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(0, bandY + 40);
    for (let x = 0; x <= VIEW.width; x += 48) {
      const wave = Math.sin((x + camera.x * 0.16) * 0.011) * 12 + Math.sin((x + camera.x * 0.12) * 0.023) * 7;
      ctx.lineTo(x, bandY + wave);
    }
    ctx.lineTo(VIEW.width, VIEW.height);
    ctx.lineTo(0, VIEW.height);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawIslet(x, y, scale, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - 46 * scale, y);
    ctx.quadraticCurveTo(x - 30 * scale, y - 16 * scale, x, y - 18 * scale);
    ctx.quadraticCurveTo(x + 34 * scale, y - 16 * scale, x + 48 * scale, y);
    ctx.quadraticCurveTo(x + 16 * scale, y + 24 * scale, x, y + 22 * scale);
    ctx.quadraticCurveTo(x - 18 * scale, y + 22 * scale, x - 46 * scale, y);
    ctx.fill();
    ctx.restore();
  }

  function drawDistantIsles(theme, camera) {
    const factor = 0.3;
    for (let index = 0; index < 4; index++) {
      const span = 620;
      const x = ((index * 260 - camera.x * factor) % span + span) % span - 120;
      const y = 170 + (index % 3) * 92 - camera.y * 0.05;
      drawIslet(x, y, 0.8 + (index % 2) * 0.35, theme.far, 0.42);
    }
  }

  function solidVisual(world, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) return false;
    const index = ty * world.cols + tx;
    return world.solid[index] === 1 || world.crumbleAt[index] >= 0;
  }

  function drawSolidTile(world, theme, tx, ty, run) {
    const x = tx * TILE;
    const y = ty * TILE;
    const index = ty * world.cols + tx;
    const crumbleId = world.crumbleAt[index];
    const crumble = crumbleId >= 0 ? run.crumbles[crumbleId] : null;
    if (crumble && crumble.state === 'broken') return;
    let offsetX = 0;
    let offsetY = 0;
    if (crumble && crumble.state === 'shake') {
      offsetX = Math.sin(crumble.shake * 70) * 2.2;
      offsetY = Math.cos(crumble.shake * 53) * 1.2;
    }
    const top = !solidVisual(world, tx, ty - 1);
    const left = !solidVisual(world, tx - 1, ty);
    const right = !solidVisual(world, tx + 1, ty);
    const radius = top ? 9 : 0;
    const gradient = ctx.createLinearGradient(x, y, x, y + TILE);
    gradient.addColorStop(0, theme.stone[0]);
    gradient.addColorStop(0.42, theme.stone[1]);
    gradient.addColorStop(1, theme.stone[2]);
    ctx.save();
    ctx.translate(offsetX, offsetY);
    roundedPath(ctx, x - 0.5, y - (top ? 1 : 0.5), TILE + 1, TILE + 1.5, radius);
    ctx.fillStyle = gradient;
    ctx.fill();
    if (top) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 0.5, y - 1, TILE + 1, 12);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      roundedPath(ctx, x + 1, y - 2, TILE - 2, 12, 7);
      ctx.fill();
      ctx.restore();
    }
    if (left) {
      ctx.fillStyle = 'rgba(60, 52, 48, 0.09)';
      ctx.fillRect(x, y + 6, 5, TILE - 6);
    }
    if (right) {
      ctx.fillStyle = 'rgba(60, 52, 48, 0.06)';
      ctx.fillRect(x + TILE - 5, y + 6, 5, TILE - 6);
    }
    const random = mulberry32(tx * 73856093 + ty * 19349663);
    ctx.fillStyle = 'rgba(90, 74, 64, 0.14)';
    for (let dot = 0; dot < 2; dot++) {
      const dotX = x + 8 + random() * (TILE - 16);
      const dotY = y + 16 + random() * (TILE - 24);
      ctx.beginPath();
      ctx.arc(dotX, dotY, 1.4 + random() * 1.2, 0, TAU);
      ctx.fill();
    }
    if (crumble) {
      ctx.strokeStyle = 'rgba(88, 68, 86, 0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 6);
      ctx.lineTo(x + 16, y + 20);
      ctx.lineTo(x + 11, y + 34);
      ctx.moveTo(x + 30, y + 4);
      ctx.lineTo(x + 26, y + 18);
      ctx.lineTo(x + 37, y + 30);
      ctx.lineTo(x + 33, y + 44);
      ctx.stroke();
      if (crumble.state === 'shake') {
        const pulse = 0.35 + Math.abs(Math.sin(crumble.shake * 30)) * 0.5;
        ctx.strokeStyle = `rgba(255, 246, 220, ${pulse})`;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x + 2.5, y + 2.5, TILE - 5, TILE - 5);
      }
    } else if (top) {
      ctx.fillStyle = 'rgba(120, 100, 88, 0.1)';
      ctx.fillRect(x, y + TILE - 1, TILE, 1);
    }
    ctx.restore();
  }

  function drawLedge(theme, tx, ty, time) {
    const x = tx * TILE;
    const y = ty * TILE;
    const gradient = ctx.createLinearGradient(x, y, x, y + 14);
    gradient.addColorStop(0, theme.stone[0]);
    gradient.addColorStop(1, theme.stone[2]);
    ctx.fillStyle = gradient;
    roundedPath(ctx, x - 1, y - 1, TILE + 2, 14, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    roundedPath(ctx, x + 2, y, TILE - 4, 5, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    for (let index = 0; index < 2; index++) {
      const bx = x + 12 + index * 22 + Math.sin(time * 1.3 + tx + index) * 2;
      ctx.beginPath();
      ctx.arc(bx, y + 17, 4.2, 0, TAU);
      ctx.fill();
    }
  }

  function drawMover(mover, theme) {
    const x = mover.x;
    const y = mover.y;
    const w = mover.w;
    const h = mover.h;
    ctx.save();
    ctx.fillStyle = 'rgba(90, 100, 118, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h + 14, w * 0.46, 7, 0, 0, TAU);
    ctx.fill();
    const gradient = ctx.createLinearGradient(x, y, x, y + h + 10);
    gradient.addColorStop(0, theme.stone[0]);
    gradient.addColorStop(0.55, theme.stone[1]);
    gradient.addColorStop(1, theme.stone[2]);
    ctx.fillStyle = gradient;
    roundedPath(ctx, x, y - 2, w, h + 10, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    roundedPath(ctx, x + 3, y - 1, w - 6, 8, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    for (let index = 0; index < 3; index++) {
      ctx.beginPath();
      ctx.arc(x + w * (0.2 + index * 0.3), y + h + 13 + Math.sin(time * 2 + index) * 1.5, 6.5, 0, TAU);
      ctx.fill();
    }
    const pulse = 0.55 + Math.sin(time * 2.4 + mover.id) * 0.25;
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = pulse;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 5);
    ctx.lineTo(x + w / 2 + 5, y + h / 2 + 2);
    ctx.lineTo(x + w / 2, y + h - 2);
    ctx.lineTo(x + w / 2 - 5, y + h / 2 + 2);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawSpring(spring, theme, time) {
    const x = spring.x + spring.w / 2;
    const top = spring.top;
    const press = spring.press;
    const height = 16 - press * 8;
    ctx.save();
    ctx.fillStyle = 'rgba(70, 80, 96, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, top + 26, 22, 6, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 108, 96, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let index = 0; index <= 4; index++) {
      const yy = top + 12 + (height / 4) * index;
      const xx = x + (index % 2 === 0 ? -9 : 9);
      if (index === 0) ctx.moveTo(xx, yy);
      else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    const gradient = ctx.createLinearGradient(x, top, x, top + 12);
    gradient.addColorStop(0, '#fff3cf');
    gradient.addColorStop(1, theme.accent);
    ctx.fillStyle = gradient;
    roundedPath(ctx, x - 20, top - press * 5, 40, 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    roundedPath(ctx, x - 14, top - press * 5 + 2, 28, 4, 2);
    ctx.fill();
    const glow = 0.35 + Math.sin(time * 3) * 0.1;
    ellipseGlow(ctx, x, top, 30, 16, theme.glow, glow);
    ctx.restore();
  }

  function drawSpike(tx, ty, theme, time) {
    const x = tx * TILE;
    const y = ty * TILE;
    const random = mulberry32(tx * 2654435761 + ty * 40503);
    for (let index = 0; index < 3; index++) {
      const cx = x + 10 + index * 14;
      const top = y + 20 + (index % 2) * 4;
      const gradient = ctx.createLinearGradient(cx, top, cx, y + TILE);
      gradient.addColorStop(0, '#fdf7f4');
      gradient.addColorStop(0.5, theme.hazard);
      gradient.addColorStop(1, 'rgba(120, 60, 58, 0.9)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(cx + 7, y + TILE - 1);
      ctx.lineTo(cx - 7, y + TILE - 1);
      ctx.closePath();
      ctx.fill();
      const glint = 0.4 + Math.sin(time * 3 + random() * TAU) * 0.3;
      ctx.strokeStyle = `rgba(255, 255, 255, ${glint})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, top + 3);
      ctx.lineTo(cx - 2.5, y + TILE - 5);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(70, 50, 52, 0.25)';
    ctx.fillRect(x + 2, y + TILE - 3, TILE - 4, 3);
  }

  function drawSaw(saw, theme, time) {
    const cx = saw.cx;
    const cy = saw.cy;
    const radius = saw.radius;
    ctx.save();
    const halo = 0.4 + Math.sin(time * 4 + saw.id) * 0.12;
    ellipseGlow(ctx, cx, cy, radius * 2.4, radius * 2.4, theme.hazard, halo * 0.5);
    ctx.translate(cx, cy);
    ctx.rotate(time * (3.2 + saw.id * 0.4));
    const gradient = ctx.createRadialGradient(0, 0, radius * 0.2, 0, 0, radius);
    gradient.addColorStop(0, '#f7e6df');
    gradient.addColorStop(0.62, '#b98a80');
    gradient.addColorStop(1, '#7d5651');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    const teeth = 8;
    for (let index = 0; index < teeth * 2; index++) {
      const angle = (index / (teeth * 2)) * TAU;
      const length = index % 2 === 0 ? radius : radius * 0.76;
      const px = Math.cos(angle) * length;
      const py = Math.sin(angle) * length;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(60, 44, 48, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(-radius * 0.1, -radius * 0.12, radius * 0.1, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = `rgba(220, 120, 110, ${0.28 + Math.sin(time * 3 + saw.id) * 0.12})`;
    ctx.setLineDash([4, 9]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.5, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawCheckpoint(checkpoint, theme, time, active) {
    const x = checkpoint.x + checkpoint.w / 2;
    const base = checkpoint.baseY;
    ctx.save();
    ctx.fillStyle = 'rgba(80, 90, 100, 0.2)';
    ctx.beginPath();
    ctx.ellipse(x, base, 14, 4, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 102, 112, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, base - 2);
    ctx.lineTo(x, base - 40);
    ctx.stroke();
    ctx.fillStyle = active ? theme.accent : 'rgba(140, 148, 158, 0.8)';
    ctx.beginPath();
    ctx.moveTo(x + 1, base - 40);
    ctx.quadraticCurveTo(x + 16, base - 36, x + 21, base - 28);
    ctx.quadraticCurveTo(x + 12, base - 26, x + 1, base - 30);
    ctx.closePath();
    ctx.fill();
    const lampY = base - 40;
    const glowStrength = active ? 0.75 + Math.sin(time * 2.6) * 0.18 : 0.28;
    ellipseGlow(ctx, x, lampY, 30, 30, active ? '#ffe6a8' : '#dfe9f0', glowStrength);
    ctx.fillStyle = active ? '#fff4ce' : 'rgba(226, 234, 240, 0.9)';
    ctx.beginPath();
    ctx.arc(x, lampY, 6.5, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90, 82, 76, 0.5)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, lampY, 9.5, 0, TAU);
    ctx.stroke();
    if (active) {
      const beam = ctx.createLinearGradient(x, lampY, x, base - 96);
      beam.addColorStop(0, 'rgba(255, 240, 190, 0.4)');
      beam.addColorStop(1, 'rgba(255, 240, 190, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - 12, lampY - 4);
      ctx.lineTo(x + 12, lampY - 4);
      ctx.lineTo(x + 22, base - 110);
      ctx.lineTo(x - 22, base - 110);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGoal(goal, theme, time) {
    const cx = goal.x + goal.w / 2;
    const base = goal.y + goal.h;
    ctx.save();
    const pulse = 0.55 + Math.sin(time * 1.8) * 0.14;
    ellipseGlow(ctx, cx, base - 44, 54, 66, theme.accent, pulse * 0.55);
    const pillarColor = 'rgba(108, 104, 116, 0.92)';
    ctx.fillStyle = pillarColor;
    roundedPath(ctx, cx - 27, base - 62, 9, 62, 4);
    ctx.fill();
    roundedPath(ctx, cx + 18, base - 62, 9, 62, 4);
    ctx.fill();
    ctx.fillStyle = theme.stone[0];
    roundedPath(ctx, cx - 33, base - 68, 66, 9, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    roundedPath(ctx, cx - 29, base - 67, 58, 3, 1.5);
    ctx.fill();
    for (let index = 0; index < 3; index++) {
      const t = (time * 0.5 + index / 3) % 1;
      const radius = 8 + t * 22;
      ctx.strokeStyle = `rgba(255, 244, 208, ${(1 - t) * 0.6})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, base - 40, radius, radius * 1.25, 0, 0, TAU);
      ctx.stroke();
    }
    for (let index = 0; index < 5; index++) {
      const angle = time * 0.7 + (index / 5) * TAU;
      const radius = 20 + Math.sin(time * 1.1 + index) * 6;
      const px = cx + Math.cos(angle) * radius;
      const py = base - 44 + Math.sin(angle) * radius * 1.2;
      ctx.fillStyle = `rgba(255, 250, 224, ${0.35 + Math.sin(time * 2 + index) * 0.2})`;
      ctx.beginPath();
      ctx.arc(px, py, 1.8, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(cx, base - 68, 4, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawWisp(wisp, theme, time, collected) {
    if (collected) return;
    const bob = Math.sin(time * 2.2 + wisp.id * 1.7) * 4;
    const cx = wisp.cx;
    const cy = wisp.cy + bob;
    ellipseGlow(ctx, cx, cy, 30, 30, '#fff3c4', 0.5 + Math.sin(time * 2 + wisp.id) * 0.1);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 0.9 + wisp.id);
    const gradient = ctx.createLinearGradient(-8, -8, 8, 8);
    gradient.addColorStop(0, '#fffdf2');
    gradient.addColorStop(1, '#f0c979');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    for (let index = 0; index < 8; index++) {
      const angle = (index / 8) * TAU;
      const radius = index % 2 === 0 ? 9 : 4.2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = `rgba(255, 250, 228, ${0.5 + Math.sin(time * 4 + wisp.id) * 0.3})`;
    for (let index = 0; index < 2; index++) {
      const angle = time * 1.6 + index * Math.PI;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * 15, cy + Math.sin(angle) * 9, 1.6, 0, TAU);
      ctx.fill();
    }
  }

  function drawTraveler(player, time, theme) {
    const feetX = player.x + player.w / 2;
    const feetY = player.y + player.h;
    const facing = player.face >= 0 ? 1 : -1;
    const running = player.onGround && Math.abs(player.vx) > 24;
    const phase = player.runPhase;
    const bob = running ? Math.abs(Math.sin(phase)) * 1.6 : Math.sin(time * 2) * 0.8;
    const squash = player.squash;
    const stretch = player.onGround ? 0 : Math.min(0.12, Math.abs(player.vy) / 5200);

    ctx.save();
    ctx.globalAlpha = player.invuln > 0 ? 0.55 + Math.sin(time * 26) * 0.25 : 1;
    if (player.onGround) {
      ctx.fillStyle = 'rgba(74, 78, 92, 0.2)';
      ctx.beginPath();
      ctx.ellipse(feetX, feetY + 1, 12, 3.4, 0, 0, TAU);
      ctx.fill();
    }
    ctx.translate(feetX, feetY);
    ctx.scale(facing * (1 + squash * 0.16), 1 - squash * 0.16 + stretch);

    const hipY = -13 + bob * 0.2;
    const legSwing = running ? Math.sin(phase) * 6 : (player.onGround ? 0 : 3.2);
    ctx.strokeStyle = '#2c3550';
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (player.onGround) {
      ctx.moveTo(-2.5, hipY);
      ctx.lineTo(-2.5 + legSwing, -2.5);
      ctx.moveTo(2.5, hipY);
      ctx.lineTo(2.5 - legSwing, -2.5);
    } else {
      ctx.moveTo(-2, hipY);
      ctx.lineTo(-6, -6);
      ctx.moveTo(3, hipY);
      ctx.lineTo(7, -9);
    }
    ctx.stroke();
    ctx.fillStyle = '#20283d';
    ctx.beginPath();
    ctx.ellipse(-2.5 + legSwing, -2, 3.4, 2.2, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(2.5 - legSwing, -2, 3.4, 2.2, 0, 0, TAU);
    ctx.fill();

    // 围巾：两段飘带，随速度与时间摆动
    const flow = Math.min(1, Math.abs(player.vx) / 260);
    const scarfWave = Math.sin(time * 7 + phase) * (2 + flow * 2);
    ctx.strokeStyle = 'rgba(93, 201, 184, 0.95)';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-4, -34 + bob * 0.2);
    ctx.quadraticCurveTo(-12 - flow * 6, -33 + scarfWave, -20 - flow * 10, -28 + scarfWave * 1.4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130, 222, 206, 0.7)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-5, -30 + bob * 0.2);
    ctx.quadraticCurveTo(-11 - flow * 4, -27 - scarfWave * 0.6, -17 - flow * 8, -21 - scarfWave);
    ctx.stroke();

    // 斗篷
    const cloak = ctx.createLinearGradient(-8, -36, 9, -10);
    cloak.addColorStop(0, '#586b93');
    cloak.addColorStop(0.6, '#3b4a6b');
    cloak.addColorStop(1, '#2b3552');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(-7.5, -33 + bob * 0.2);
    ctx.quadraticCurveTo(-11.5, -24, -9.5, hipY + 2);
    ctx.quadraticCurveTo(0, hipY + 5, 9.5, hipY + 2);
    ctx.quadraticCurveTo(11.5, -24, 7.5, -33 + bob * 0.2);
    ctx.quadraticCurveTo(0, -37 + bob * 0.2, -7.5, -33 + bob * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 205, 236, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8.5, -20);
    ctx.quadraticCurveTo(0, -17, 8.5, -20);
    ctx.stroke();
    ctx.fillStyle = 'rgba(233, 200, 138, 0.9)';
    ctx.beginPath();
    ctx.arc(0, -21, 1.6, 0, TAU);
    ctx.fill();

    // 手臂
    const armSwing = running ? Math.sin(phase + Math.PI) * 4 : (player.onGround ? 0 : -3);
    ctx.strokeStyle = '#394663';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(5.5, -29 + bob * 0.2);
    ctx.lineTo(8 + armSwing * 0.4, -20 + armSwing);
    ctx.stroke();
    ctx.fillStyle = '#f0dccb';
    ctx.beginPath();
    ctx.arc(8 + armSwing * 0.4, -19 + armSwing, 1.8, 0, TAU);
    ctx.fill();

    // 头部与兜帽
    const headY = -38 + bob * 0.2;
    ctx.fillStyle = '#f3e3d4';
    ctx.beginPath();
    ctx.arc(0.5, headY, 6.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#394663';
    ctx.beginPath();
    ctx.moveTo(-7.4, headY - 1.2);
    ctx.quadraticCurveTo(-6, headY - 9.6, 1, headY - 9.2);
    ctx.quadraticCurveTo(7.6, headY - 8.4, 7.6, headY - 1.4);
    ctx.quadraticCurveTo(2, headY - 4.4, -7.4, headY - 1.2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e7eff8';
    ctx.beginPath();
    ctx.moveTo(3.4, headY - 6.6);
    ctx.quadraticCurveTo(9.4, headY - 5.4, 8.4, headY + 1.2);
    ctx.quadraticCurveTo(6.4, headY - 2.6, 3, headY - 3.6);
    ctx.closePath();
    ctx.fill();
    const blinking = Math.sin(time * 0.9) > 0.985;
    if (!blinking) {
      ctx.fillStyle = '#2b3552';
      ctx.beginPath();
      ctx.arc(3.9, headY - 0.2, 1.15, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(6.7, headY - 0.3, 1, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(214, 132, 122, 0.55)';
    ctx.beginPath();
    ctx.ellipse(2.4, headY + 2.6, 1.8, 1, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    if (player.groundKind === 'mover' && player.onGround) {
      ctx.fillStyle = 'rgba(93, 201, 184, 0.3)';
      ctx.beginPath();
      ctx.ellipse(feetX, feetY + 3, 15, 4, 0, 0, TAU);
      ctx.fill();
    }
  }

  function drawParticles() {
    for (const particle of state.particles) {
      const alpha = Math.max(0, Math.min(1, particle.life / particle.max));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      if (particle.shape === 'spark') {
        ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size * 0.7);
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    for (const item of state.rings) {
      const progress = 1 - item.life / item.max;
      ctx.globalAlpha = (1 - progress) * 0.7;
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(item.x, item.y, item.radius + progress * 26, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function draw({ world, run, camera, theme, paused }) {
    const width = VIEW.width;
    const height = VIEW.height;
    ctx.setTransform(state.ratio, 0, 0, state.ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 8 * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 8 * state.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawSky(theme, camera, state.time);
    drawDistantIsles(theme, camera);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);

    const left = Math.max(0, Math.floor(camera.x / TILE) - 1);
    const right = Math.min(world.cols - 1, Math.ceil((camera.x + width) / TILE) + 1);
    const top = Math.max(0, Math.floor(camera.y / TILE) - 1);
    const bottom = Math.min(world.rows - 1, Math.ceil((camera.y + height) / TILE) + 1);

    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        if (world.oneway[ty * world.cols + tx]) drawLedge(theme, tx, ty, state.time);
      }
    }
    for (let ty = top; ty <= bottom; ty++) {
      for (let tx = left; tx <= right; tx++) {
        const index = ty * world.cols + tx;
        if (world.solid[index] || world.crumbleAt[index] >= 0) drawSolidTile(world, theme, tx, ty, run);
        if (world.spike[index]) drawSpike(tx, ty, theme, state.time);
      }
    }
    for (const mover of run.movers) drawMover(mover, theme);
    for (const spring of run.springs) drawSpring(spring, theme, state.time);
    for (const saw of run.saws) drawSaw(saw, theme, state.time);
    for (const checkpoint of world.checkpoints) drawCheckpoint(checkpoint, theme, state.time, run.activated.has(checkpoint.id));
    drawGoal(world.goal, theme, state.time);
    for (const wisp of world.wisps) drawWisp(wisp, theme, state.time, run.wisps.has(wisp.id));
    if (run.status !== 'dying' || run.deathTimer > 0.3) drawTraveler(run.player, state.time, theme);
    drawParticles();
    ctx.restore();

    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 250, 244, ${Math.min(0.5, state.flash)})`;
      ctx.fillRect(0, 0, width, height);
    }
    if (paused) {
      ctx.fillStyle = 'rgba(250, 246, 238, 0.18)';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  return { resize, emit, update, draw, state };
}
