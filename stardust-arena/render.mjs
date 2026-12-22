// 星尘竞技场 Canvas 渲染：世界、摄像机、HUD、小地图、边缘威胁提示与吞噬反馈。
// 只负责像素呈现，所有质量与吞噬结果都来自 sim.mjs。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { t, formatTime } from './i18n.mjs';
import { DASH_COOLDOWN, WORLD_RADIUS } from './sim.mjs';

const TAU = Math.PI * 2;
const COLORS = {
  text: '#e8f6ff',
  muted: '#8fb3c9',
  faint: '#5d7d93',
  accent: '#6fe4ff',
  panel: 'rgba(7, 15, 30, 0.62)',
  panelStrong: 'rgba(7, 15, 30, 0.82)',
  border: 'rgba(134, 219, 255, 0.18)',
  edible: '#8dffc0',
  danger: '#ff7f8f',
  warm: '#ffc07a',
  dust: '#c9f6ff',
};

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, width, height, radius = 12, strong = false) {
  roundRect(ctx, x, y, width, height, radius);
  ctx.fillStyle = strong ? COLORS.panelStrong : COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function font(ctx, size, weight = 500) {
  ctx.font = `${weight} ${size}px -apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif`;
}

function makeGlowSprite(color) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, color);
  gradient.addColorStop(0.45, color);
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const renderer = {
    canvas,
    ctx,
    width: 560,
    height: 674,
    dpr: 1,
    camera: { x: 0, y: 0, zoom: 0.7 },
    shake: 0,
    dustGlow: makeGlowSprite('rgba(150, 236, 255, 0.55)'),
    stars: [],
    resized: false,
  };
  for (let index = 0; index < 90; index += 1) {
    renderer.stars.push({
      x: Math.random() * 480,
      y: Math.random() * 480,
      size: Math.random() < 0.82 ? 1 : 1.8,
      alpha: 0.18 + Math.random() * 0.55,
    });
  }
  resize(renderer);
  return renderer;
}

export function resize(renderer) {
  const rect = renderer.canvas.getBoundingClientRect();
  const width = Math.max(200, Math.round(rect.width || 560));
  const height = Math.max(200, Math.round(rect.height || 674));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.width = width;
  renderer.height = height;
  renderer.dpr = dpr;
  renderer.canvas.width = Math.round(width * dpr);
  renderer.canvas.height = Math.round(height * dpr);
  renderer.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function resetCamera(renderer, state) {
  const target = cameraTarget(renderer, state);
  renderer.camera.x = target.x;
  renderer.camera.y = target.y;
  renderer.camera.zoom = target.zoom;
  renderer.shake = 0;
}

function cameraTarget(renderer, state) {
  const focus = state.player;
  const radius = focus?.radius ?? 40;
  return {
    x: focus?.x ?? 0,
    y: focus?.y ?? 0,
    zoom: Math.min(0.95, Math.max(0.34, renderer.width / (700 + radius * 5.2))),
  };
}

export function updateCamera(renderer, state, dt) {
  const target = cameraTarget(renderer, state);
  const ease = Math.min(1, dt * 4.2);
  renderer.camera.x += (target.x - renderer.camera.x) * ease;
  renderer.camera.y += (target.y - renderer.camera.y) * ease;
  renderer.camera.zoom += (target.zoom - renderer.camera.zoom) * Math.min(1, dt * 2.4);
  renderer.shake *= Math.exp(-7 * dt);
}

export function addShake(renderer, amount) {
  renderer.shake = Math.min(9, renderer.shake + amount);
}

function worldToScreen(renderer, x, y) {
  return {
    x: (x - renderer.camera.x) * renderer.camera.zoom + renderer.width / 2,
    y: (y - renderer.camera.y) * renderer.camera.zoom + renderer.height / 2,
  };
}

function drawBackground(renderer, state) {
  const { ctx, width, height } = renderer;
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#0a1226');
  gradient.addColorStop(0.55, '#070c1a');
  gradient.addColorStop(1, '#05080f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const nebula = ctx.createRadialGradient(width * 0.78, height * 0.18, 10, width * 0.78, height * 0.18, width * 0.75);
  nebula.addColorStop(0, 'rgba(58, 118, 190, 0.20)');
  nebula.addColorStop(1, 'rgba(8, 12, 24, 0)');
  ctx.fillStyle = nebula;
  ctx.fillRect(0, 0, width, height);

  const warm = ctx.createRadialGradient(width * 0.12, height * 0.86, 8, width * 0.12, height * 0.86, width * 0.6);
  warm.addColorStop(0, 'rgba(92, 62, 160, 0.16)');
  warm.addColorStop(1, 'rgba(8, 12, 24, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, width, height);

  const offsetX = -renderer.camera.x * 0.05 - state.elapsed * 2;
  const offsetY = -renderer.camera.y * 0.05;
  for (let tileX = -1; tileX <= 1; tileX += 1) {
    for (let tileY = -1; tileY <= 1; tileY += 1) {
      for (const star of renderer.stars) {
        const x = ((star.x + offsetX + tileX * 480) % (width + 480) + width + 480) % (width + 480) - 240;
        const y = ((star.y + offsetY + tileY * 480) % (height + 480) + height + 480) % (height + 480) - 240;
        ctx.globalAlpha = star.alpha * 0.55;
        ctx.fillStyle = '#cfeaff';
        ctx.fillRect(x, y, star.size, star.size);
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawArena(renderer) {
  const { ctx } = renderer;
  const center = worldToScreen(renderer, 0, 0);
  const radius = WORLD_RADIUS * renderer.camera.zoom;

  const disc = ctx.createRadialGradient(center.x, center.y, radius * 0.15, center.x, center.y, radius);
  disc.addColorStop(0, 'rgba(20, 40, 74, 0.55)');
  disc.addColorStop(0.72, 'rgba(13, 27, 52, 0.5)');
  disc.addColorStop(1, 'rgba(24, 57, 96, 0.42)');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(105, 180, 230, 0.09)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius * (ring / 5), 0, TAU);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(124, 226, 255, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(124, 226, 255, 0.12)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(center.x, center.y, radius + 7, 0, TAU);
  ctx.stroke();
}

function drawDust(renderer, state) {
  const { ctx } = renderer;
  const zoom = renderer.camera.zoom;
  const halfWidth = renderer.width / 2 + 30;
  const halfHeight = renderer.height / 2 + 30;
  for (const pellet of state.dust) {
    const screen = worldToScreen(renderer, pellet.x, pellet.y);
    if (Math.abs(screen.x - renderer.width / 2) > halfWidth || Math.abs(screen.y - renderer.height / 2) > halfHeight) continue;
    const size = Math.max(2.2, (3 + pellet.mass * 0.22) * zoom);
    const twinkle = 0.62 + Math.sin(state.elapsed * 2.4 + pellet.phase) * 0.22;
    ctx.globalAlpha = twinkle;
    ctx.drawImage(renderer.dustGlow, screen.x - size * 3, screen.y - size * 3, size * 6, size * 6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.dust;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, size * 0.52, 0, TAU);
    ctx.fill();
  }
}

function drawTrail(renderer, orb) {
  const { ctx } = renderer;
  const zoom = renderer.camera.zoom;
  for (const ghost of orb.trail) {
    const screen = worldToScreen(renderer, ghost.x, ghost.y);
    ctx.globalAlpha = Math.max(0, ghost.life / 0.3) * 0.28;
    ctx.fillStyle = orb.glow;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, ghost.radius * zoom * 0.85, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawOrb(renderer, state, orb, playerReady) {
  const { ctx } = renderer;
  const zoom = renderer.camera.zoom;
  const screen = worldToScreen(renderer, orb.x, orb.y);
  const radius = Math.max(3, orb.radius * zoom);
  const margin = radius + 120;
  if (screen.x < -margin || screen.x > renderer.width + margin || screen.y < -margin || screen.y > renderer.height + margin) return;

  drawTrail(renderer, orb);

  const body = ctx.createRadialGradient(
    screen.x - radius * 0.35,
    screen.y - radius * 0.4,
    radius * 0.1,
    screen.x,
    screen.y,
    radius,
  );
  body.addColorStop(0, orb.glow);
  body.addColorStop(0.55, orb.color);
  body.addColorStop(1, 'rgba(9, 20, 40, 0.95)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = orb.isPlayer ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = orb.isPlayer ? 2 : 1.2;
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius, 0, TAU);
  ctx.stroke();

  if (orb.halo) {
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(210, 228, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.55, radius * 0.42, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
  } else if (orb.isPlayer) {
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(state.elapsed * 0.6);
    ctx.setLineDash([radius * 0.42, radius * 0.3]);
    ctx.strokeStyle = orb.ring;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 5, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  // 面朝方向的高光弧，让转向有可读反馈。
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1.5, radius * 0.08);
  ctx.beginPath();
  ctx.arc(screen.x, screen.y, radius * 0.82, orb.facing - 0.5, orb.facing + 0.5);
  ctx.stroke();

  if (orb.protect > 0) {
    ctx.save();
    ctx.translate(screen.x, screen.y);
    ctx.rotate(state.elapsed * 1.4);
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(190, 245, 255, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 7, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }

  if (playerReady && !orb.isPlayer && orb.protect <= 0) {
    const player = state.player;
    const distance = Math.hypot(orb.x - player.x, orb.y - player.y);
    if (distance < 380) {
      let color = null;
      if (player.mass > orb.mass * 1.16) color = COLORS.edible;
      else if (orb.mass > player.mass * 1.16) color = COLORS.danger;
      if (color !== null) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, radius + 4, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  }

  font(ctx, orb.isPlayer ? 11 : 10.5, 600);
  ctx.textAlign = 'center';
  ctx.fillStyle = orb.isPlayer ? '#ffffff' : 'rgba(226, 244, 255, 0.92)';
  const name = orb.isPlayer ? t('hudYou') : `CPU · ${t(orb.profile.key)}`;
  ctx.fillText(name, screen.x, screen.y - radius - 9);
  font(ctx, 10, 500);
  ctx.fillStyle = orb.isPlayer ? 'rgba(255, 255, 255, 0.82)' : 'rgba(173, 208, 230, 0.78)';
  ctx.fillText(String(Math.round(orb.mass)), screen.x, screen.y + radius + 14);
  ctx.textAlign = 'left';
}

function drawParticles(renderer, state) {
  const { ctx } = renderer;
  const zoom = renderer.camera.zoom;
  for (const item of state.particles) {
    const screen = worldToScreen(renderer, item.x, item.y);
    const alpha = Math.max(0, item.life / item.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(screen.x, screen.y, item.size * zoom + 0.6, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const item of state.floats) {
    const screen = worldToScreen(renderer, item.x, item.y);
    const alpha = Math.max(0, item.life / item.maxLife);
    ctx.globalAlpha = alpha;
    font(ctx, item.small ? 10 : 13, 700);
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, screen.x, screen.y - 6);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawThreatArrows(renderer, state) {
  const { ctx, width, height } = renderer;
  const player = state.player;
  if (!player) return;
  for (const orb of state.orbs) {
    if (orb === player || !orb.alive) continue;
    if (orb.mass <= player.mass * 1.16) continue;
    const screen = worldToScreen(renderer, orb.x, orb.y);
    const inside = screen.x > 24 && screen.x < width - 24 && screen.y > 24 && screen.y < height - 24;
    if (inside) continue;
    const centerX = width / 2;
    const centerY = height / 2;
    let dx = screen.x - centerX;
    let dy = screen.y - centerY;
    const length = Math.hypot(dx, dy) || 1;
    dx /= length;
    dy /= length;
    const margin = 30;
    const scaleX = (width / 2 - margin) / Math.abs(dx || 0.0001);
    const scaleY = (height / 2 - margin) / Math.abs(dy || 0.0001);
    const reach = Math.min(scaleX, scaleY);
    const x = centerX + dx * reach;
    const y = centerY + dy * reach;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = 'rgba(255, 122, 134, 0.82)';
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-6, -6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawLeaderboard(renderer, state) {
  const { ctx, width } = renderer;
  const ranking = state.rankingLive ?? [];
  if (ranking.length === 0) return;
  const boardWidth = 172;
  const rows = Math.min(5, ranking.length);
  const height = 26 + rows * 19;
  const x = width - 14 - boardWidth;
  const y = 12;
  panel(ctx, x, y, boardWidth, height, 12);
  font(ctx, 10, 600);
  ctx.fillStyle = COLORS.faint;
  ctx.fillText(t('hudLeaderboard'), x + 12, y + 16);

  const playerIndex = ranking.indexOf(state.player);
  const visible = ranking.slice(0, 5);
  const showPlayer = playerIndex >= 5;
  const rowsToDraw = showPlayer ? [...visible.slice(0, 4), state.player] : visible;
  let cursor = y + 34;
  for (const orb of rowsToDraw) {
    const index = ranking.indexOf(orb);
    const isPlayer = orb.isPlayer;
    font(ctx, 10.5, isPlayer ? 700 : 500);
    ctx.fillStyle = isPlayer ? '#ffffff' : COLORS.muted;
    ctx.fillText(String(index + 1).padStart(2, ' '), x + 12, cursor);
    ctx.fillStyle = orb.color;
    ctx.beginPath();
    ctx.arc(x + 37, cursor - 3.5, 3.4, 0, TAU);
    ctx.fill();
    ctx.fillStyle = isPlayer ? '#ffffff' : 'rgba(222, 242, 255, 0.9)';
    const label = isPlayer ? t('hudYou') : t(orb.profile.key);
    ctx.fillText(label, x + 48, cursor, 74);
    ctx.textAlign = 'right';
    ctx.fillStyle = isPlayer ? '#bfefff' : COLORS.faint;
    ctx.fillText(String(Math.round(orb.mass)), x + boardWidth - 12, cursor);
    ctx.textAlign = 'left';
    cursor += 19;
  }
}

function drawMinimap(renderer, state) {
  const { ctx, width, height } = renderer;
  const size = 120;
  const x = width - 14 - size;
  const y = height - 14 - size;
  const cx = x + size / 2;
  const cy = y + size / 2;
  const mapRadius = size / 2 - 6;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, mapRadius + 6, 0, TAU);
  ctx.fillStyle = 'rgba(6, 13, 26, 0.72)';
  ctx.fill();
  ctx.strokeStyle = COLORS.border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, mapRadius, 0, TAU);
  ctx.clip();
  ctx.fillStyle = 'rgba(22, 46, 84, 0.5)';
  ctx.fillRect(cx - mapRadius, cy - mapRadius, mapRadius * 2, mapRadius * 2);

  for (const orb of state.orbs) {
    if (!orb.alive) continue;
    const px = cx + (orb.x / WORLD_RADIUS) * mapRadius;
    const py = cy + (orb.y / WORLD_RADIUS) * mapRadius;
    const dot = Math.max(1.6, Math.min(5, orb.radius * 0.1));
    ctx.fillStyle = orb.color;
    ctx.globalAlpha = orb.isPlayer ? 1 : 0.85;
    ctx.beginPath();
    ctx.arc(px, py, dot, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const viewWidth = (renderer.width / renderer.camera.zoom) / (WORLD_RADIUS * 2) * mapRadius * 2;
  const viewHeight = (renderer.height / renderer.camera.zoom) / (WORLD_RADIUS * 2) * mapRadius * 2;
  const viewX = cx + (renderer.camera.x / WORLD_RADIUS) * mapRadius;
  const viewY = cy + (renderer.camera.y / WORLD_RADIUS) * mapRadius;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(viewX - viewWidth / 2, viewY - viewHeight / 2, viewWidth, viewHeight);
  ctx.restore();

  font(ctx, 9, 600);
  ctx.fillStyle = COLORS.faint;
  ctx.textAlign = 'center';
  ctx.fillText(t('minimap'), cx, y + size - 2);
  ctx.textAlign = 'left';
}

function drawHud(renderer, state, options) {
  const { ctx, width, height } = renderer;
  const player = state.player;
  const standing = state.standing ?? { rank: 1, total: 10 };

  panel(ctx, 14, 12, 158, 24, 12);
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath();
  ctx.arc(26, 24, 3.2, 0, TAU);
  ctx.fill();
  font(ctx, 10.5, 600);
  ctx.fillStyle = COLORS.muted;
  ctx.fillText(t('offlineChip'), 34, 27.5);

  panel(ctx, 14, 42, 118, 52, 12);
  font(ctx, 9.5, 600);
  ctx.fillStyle = COLORS.faint;
  ctx.fillText(t('hudRankLabel'), 26, 58);
  font(ctx, 20, 700);
  ctx.fillStyle = player && player.protect > 0 ? COLORS.accent : COLORS.text;
  ctx.fillText(`${standing.rank}/${standing.total}`, 26, 82);

  const timerWidth = 116;
  panel(ctx, width / 2 - timerWidth / 2, 12, timerWidth, 40, 12);
  font(ctx, 19, 700);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.timeLeft <= 20 ? COLORS.warm : COLORS.text;
  ctx.fillText(formatTime(state.timeLeft), width / 2, 38);
  ctx.textAlign = 'left';

  if (state.timeLeft <= 20) {
    font(ctx, 10, 600);
    ctx.fillStyle = COLORS.warm;
    ctx.textAlign = 'center';
    ctx.fillText(t('finalStretch'), width / 2, 64);
    ctx.textAlign = 'left';
  }

  drawLeaderboard(renderer, state);
  if (options.minimap) drawMinimap(renderer, state);

  const massWidth = 148;
  const massY = height - 14 - 62;
  panel(ctx, 14, massY, massWidth, 62, 12);
  font(ctx, 10, 600);
  ctx.fillStyle = COLORS.faint;
  ctx.fillText(t('hudMassLabel'), 26, massY + 18);
  font(ctx, 18, 700);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(Math.round(player?.mass ?? 0)), 26, massY + 39);

  const cooldown = Math.max(0, player?.dashCooldown ?? 0);
  const progress = 1 - Math.min(1, cooldown / DASH_COOLDOWN);
  const barX = 26;
  const barY = massY + 48;
  const barWidth = massWidth - 24;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  roundRect(ctx, barX, barY, barWidth, 4, 2);
  ctx.fill();
  ctx.fillStyle = progress >= 1 ? COLORS.edible : COLORS.accent;
  if (progress > 0.01) {
    roundRect(ctx, barX, barY, barWidth * progress, 4, 2);
    ctx.fill();
  }
  font(ctx, 9, 600);
  ctx.fillStyle = progress >= 1 ? 'rgba(141, 255, 192, 0.9)' : COLORS.faint;
  ctx.textAlign = 'right';
  ctx.fillText(
    progress >= 1 ? t('hudDashReady') : t('hudDashCooldown', { seconds: cooldown.toFixed(1) }),
    14 + massWidth - 12,
    massY + 18,
  );
  ctx.textAlign = 'left';

  if (player && player.protect > 0) {
    const screen = worldToScreen(renderer, player.x, player.y);
    ctx.textAlign = 'center';
    font(ctx, 10.5, 600);
    ctx.fillStyle = 'rgba(190, 245, 255, 0.9)';
    ctx.fillText(t('hudProtected'), screen.x, screen.y + player.radius * renderer.camera.zoom + 28);
    ctx.textAlign = 'left';
  }

  const danger = state.nearestThreat;
  if (state.phase === 'playing' && danger) {
    const screen = worldToScreen(renderer, danger.x, danger.y);
    const away = Math.hypot(screen.x - width / 2, screen.y - height / 2);
    if (away < Math.max(width, height) * 0.42) {
      ctx.globalAlpha = 0.5 + Math.sin(state.elapsed * 6) * 0.2;
      font(ctx, 10.5, 700);
      ctx.fillStyle = COLORS.danger;
      ctx.textAlign = 'center';
      ctx.fillText(t('threatNear'), width / 2, 92);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
  }
}

function drawCountdown(renderer, state) {
  const { ctx, width, height } = renderer;
  let label = null;
  if (state.phase === 'countdown') label = String(Math.max(1, Math.ceil(state.countdown)));
  else if (state.phase === 'playing' && state.elapsed < 0.75) label = t('countdownGo');
  if (label === null) return;
  const scale = state.phase === 'countdown' ? 1 + (1 - (state.countdown % 1)) * 0.06 : 1;
  ctx.save();
  ctx.translate(width / 2, height / 2 - 24);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  font(ctx, 46, 800);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = state.phase === 'countdown' ? COLORS.text : COLORS.accent;
  ctx.fillText(label, 0, 0);
  ctx.textAlign = 'left';
  ctx.restore();
  ctx.globalAlpha = 1;
}

export function renderFrame(renderer, state, options = {}) {
  const { ctx } = renderer;
  const settings = options.settings ?? {};
  ctx.setTransform(renderer.dpr, 0, 0, renderer.dpr, 0, 0);
  ctx.save();
  if (renderer.shake > 0.2 && !settings.reduceMotion) {
    ctx.translate((Math.random() - 0.5) * renderer.shake, (Math.random() - 0.5) * renderer.shake);
  }
  drawBackground(renderer, state);
  drawArena(renderer);
  drawDust(renderer, state);

  const orbs = state.orbs.filter((orb) => orb.alive).sort((a, b) => a.radius - b.radius);
  for (const orb of orbs) drawOrb(renderer, state, orb, state.phase === 'playing');

  drawParticles(renderer, state);
  ctx.restore();

  if (options.hud !== false && state.phase !== 'ambient') {
    drawHud(renderer, state, settings);
    drawThreatArrows(renderer, state);
    drawCountdown(renderer, state);
  }
}

export { worldToScreen };
