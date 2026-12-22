// 下落画面：位置完全由音频时间换算，动画帧只负责绘制。反馈只在命中时出现，
// 衰减柔和，不做整屏频闪。

const LANE_COLORS = ['#57e2ff', '#ff6fd8', '#ffcc66', '#a58bff'];
const LANE_SOFT = ['rgba(87, 226, 255,', 'rgba(255, 111, 216,', 'rgba(255, 204, 102,', 'rgba(165, 139, 255,'];
const KEYS = ['D', 'F', 'J', 'K'];
const MARGIN = 16;
const GAP = 8;
const HIT_OFFSET = 96;
const FLASH_DECAY = 210;

const SPEED_APPROACH = { relaxed: 1.65, normal: 1.2, fast: 0.92 };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.stars = [];
    this.flash = [0, 0, 0, 0];
    this.flashAt = [0, 0, 0, 0];
    this.pops = [];
    this.sparks = [];
    this.chart = null;
    this.engine = null;
    this.beatDur = 1;
    this.comboPulseAt = 0;
    this.lastCombo = 0;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = dpr;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.buildStars();
  }

  buildStars() {
    const count = Math.round((this.width * this.height) / 9000);
    let seed = 0x1f2e3d4c;
    const random = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      seed >>>= 0;
      return seed / 0xffffffff;
    };
    this.stars = Array.from({ length: count }, () => ({
      x: random() * this.width,
      y: random() * this.height * 0.82,
      r: 0.5 + random() * 1.1,
      phase: random() * Math.PI * 2,
      alpha: 0.16 + random() * 0.34,
    }));
  }

  begin(chart, engine, beatDur) {
    this.chart = chart;
    this.engine = engine;
    this.beatDur = beatDur;
    this.flash = [0, 0, 0, 0];
    this.flashAt = [0, 0, 0, 0];
    this.pops = [];
    this.sparks = [];
    this.comboPulseAt = 0;
    this.lastCombo = 0;
  }

  laneGeometry() {
    const laneWidth = (this.width - MARGIN * 2 - GAP * 3) / 4;
    const hitY = this.height - HIT_OFFSET;
    return { laneWidth, hitY, top: -48 };
  }

  yFor(time, now, approach) {
    const { hitY, top } = this.laneGeometry();
    const perSecond = (hitY - top) / approach;
    return hitY - (time - now) * perSecond;
  }

  flashLevel(lane, stamp) {
    const at = this.flashAt[lane];
    if (!at) return 0;
    const remain = 1 - (stamp - at) / FLASH_DECAY;
    return remain > 0 ? this.flash[lane] * remain : 0;
  }

  touch(lane, power) {
    const stamp = performance.now();
    this.flash[lane] = Math.max(power, this.flashLevel(lane, stamp));
    this.flashAt[lane] = stamp;
  }

  press(lane) {
    this.touch(lane, 0.85);
  }

  judge(kind, lane) {
    this.touch(lane, kind === 'miss' ? 0.3 : 1);
    this.pops.unshift({ kind, at: performance.now() });
    if (this.pops.length > 3) this.pops.pop();
    if (kind !== 'miss') {
      this.sparks.push({ lane, at: performance.now() });
      if (this.sparks.length > 12) this.sparks.shift();
    }
  }

  draw(now, options) {
    const ctx = this.ctx;
    const { reduceMotion, speed, progress } = options;
    const stamp = performance.now();
    const { laneWidth, hitY } = this.laneGeometry();
    const approach = SPEED_APPROACH[speed] || SPEED_APPROACH.normal;
    const beatDur = this.beatDur;
    const barDur = beatDur * 4;

    ctx.clearRect(0, 0, this.width, this.height);

    const backdrop = ctx.createLinearGradient(0, 0, 0, this.height);
    backdrop.addColorStop(0, '#0b1026');
    backdrop.addColorStop(0.55, '#080b1c');
    backdrop.addColorStop(1, '#05060f');
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, this.width, this.height);

    const halo = ctx.createRadialGradient(this.width / 2, hitY, 10, this.width / 2, hitY, this.width * 0.85);
    halo.addColorStop(0, 'rgba(72, 132, 255, 0.22)');
    halo.addColorStop(0.55, 'rgba(72, 132, 255, 0.05)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, this.width, this.height);

    if (!reduceMotion) {
      for (const star of this.stars) {
        const twinkle = 0.78 + 0.22 * Math.sin(now * 0.5 + star.phase);
        ctx.globalAlpha = star.alpha * twinkle;
        ctx.fillStyle = '#cfe2ff';
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    for (let lane = 0; lane < 4; lane += 1) {
      const level = this.flashLevel(lane, stamp);
      const x = MARGIN + lane * (laneWidth + GAP);
      const shade = ctx.createLinearGradient(x, 0, x + laneWidth, 0);
      shade.addColorStop(0, 'rgba(255, 255, 255, 0.012)');
      shade.addColorStop(0.5, `${LANE_SOFT[lane]}0.035)`);
      shade.addColorStop(1, 'rgba(255, 255, 255, 0.012)');
      ctx.fillStyle = shade;
      ctx.fillRect(x, 0, laneWidth, hitY);
      const glow = ctx.createLinearGradient(0, hitY - 130, 0, hitY);
      glow.addColorStop(0, `${LANE_SOFT[lane]}0)`);
      glow.addColorStop(1, `${LANE_SOFT[lane]}${(0.05 + level * 0.26).toFixed(3)})`);
      ctx.fillStyle = glow;
      ctx.fillRect(x, hitY - 130, laneWidth, 130);
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let lane = 0; lane <= 4; lane += 1) {
      const x = MARGIN + lane * (laneWidth + GAP) - (lane === 0 || lane === 4 ? 0 : GAP / 2);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, hitY);
      ctx.stroke();
    }

    const firstBeat = Math.max(0, Math.floor((now - 0.1) / beatDur));
    const lastBeat = Math.ceil((now + approach) / beatDur);
    for (let beat = firstBeat; beat <= lastBeat; beat += 1) {
      const y = this.yFor(beat * beatDur, now, approach);
      if (y < -2 || y > hitY) continue;
      const strong = beat % 4 === 0;
      ctx.strokeStyle = strong ? 'rgba(160, 196, 255, 0.22)' : 'rgba(160, 196, 255, 0.08)';
      ctx.lineWidth = strong ? 1.4 : 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN, y);
      ctx.lineTo(this.width - MARGIN, y);
      ctx.stroke();
    }

    if (!reduceMotion) {
      const phase = (((now % barDur) + barDur) % barDur) / barDur;
      ctx.strokeStyle = `rgba(126, 242, 213, ${(0.16 * (1 - phase)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.width / 2, hitY, 40 + phase * 120, 12 + phase * 42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.shadowColor = 'rgba(126, 242, 213, 0.65)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(126, 242, 213, 0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(MARGIN, hitY);
    ctx.lineTo(this.width - MARGIN, hitY);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(126, 242, 213, 0.18)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(MARGIN, hitY);
    ctx.lineTo(this.width - MARGIN, hitY);
    ctx.stroke();

    if (this.engine) this.drawNotes(now, approach, laneWidth, hitY);
    if (!reduceMotion) this.drawSparks(stamp, hitY, laneWidth);
    this.drawPopups(stamp, hitY);
    this.drawCombo(hitY);
    this.drawKeys(stamp, hitY, laneWidth, progress);
  }

  drawNotes(now, approach, laneWidth, hitY) {
    const ctx = this.ctx;
    const noteHeight = Math.max(12, Math.min(20, this.height * 0.022));
    const radius = 7;
    for (const note of this.engine.notes) {
      if (note.head !== null && !note.holding) continue;
      const headY = this.yFor(note.t, now, approach);
      const endY = this.yFor(note.end || note.t, now, approach);
      if (note.holding) {
        if (endY >= hitY + 2) continue;
        this.drawHoldBody(note.lane, endY, hitY, laneWidth);
        continue;
      }
      if (headY < -60) continue;
      if (headY > hitY + noteHeight) continue;
      const x = MARGIN + note.lane * (laneWidth + GAP);
      if (note.hold) {
        const top = Math.max(endY, -40);
        const bottom = Math.min(headY, hitY + noteHeight);
        if (bottom > top) this.drawHoldBody(note.lane, top, bottom, laneWidth, false);
      }
      this.drawNoteHead(x, headY, laneWidth, noteHeight, radius, LANE_COLORS[note.lane], note.lane);
    }
  }

  drawHoldBody(lane, top, bottom, laneWidth, solid = true) {
    const ctx = this.ctx;
    const height = bottom - top;
    if (height < 2) return;
    const x = MARGIN + lane * (laneWidth + GAP) + laneWidth * 0.3;
    const width = laneWidth * 0.4;
    const gradient = ctx.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, `${LANE_SOFT[lane]}${solid ? 0.5 : 0.28})`);
    gradient.addColorStop(1, `${LANE_SOFT[lane]}${solid ? 0.66 : 0.42})`);
    ctx.fillStyle = gradient;
    this.roundRect(x, top, width, height, 6);
    ctx.fill();
    ctx.strokeStyle = `${LANE_SOFT[lane]}0.55)`;
    ctx.lineWidth = 1;
    this.roundRect(x, top, width, height, 6);
    ctx.stroke();
  }

  drawNoteHead(x, y, laneWidth, noteHeight, radius, color, lane) {
    const ctx = this.ctx;
    const w = laneWidth * 0.82;
    const left = x + (laneWidth - w) / 2;
    ctx.fillStyle = `${LANE_SOFT[lane]}0.2)`;
    this.roundRect(left - 3, y - noteHeight / 2 - 3, w + 6, noteHeight + 6, radius + 2);
    ctx.fill();
    const gradient = ctx.createLinearGradient(0, y - noteHeight / 2, 0, y + noteHeight / 2);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.55, '#ffffff');
    gradient.addColorStop(1, color);
    ctx.fillStyle = gradient;
    this.roundRect(left, y - noteHeight / 2, w, noteHeight, radius);
    ctx.fill();
  }

  drawSparks(stamp, hitY, laneWidth) {
    const ctx = this.ctx;
    const live = [];
    for (const spark of this.sparks) {
      const age = (stamp - spark.at) / 280;
      if (age > 1) continue;
      live.push(spark);
      const x = MARGIN + spark.lane * (laneWidth + GAP) + laneWidth / 2;
      ctx.strokeStyle = `${LANE_SOFT[spark.lane]}${(0.5 * (1 - age)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, hitY, 8 + age * 26, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.sparks = live;
  }

  drawPopups(stamp, hitY) {
    const ctx = this.ctx;
    const live = [];
    const labels = { perfect: 'PERFECT', good: 'GOOD', miss: 'MISS' };
    for (const popup of this.pops) {
      const age = (stamp - popup.at) / 420;
      if (age > 1) continue;
      live.push(popup);
      ctx.globalAlpha = 1 - age;
      ctx.font = `700 ${Math.round(15 + this.width * 0.008)}px "SF Pro Display", -apple-system, "PingFang SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = popup.kind === 'perfect' ? '#7ef2d5' : popup.kind === 'good' ? '#8fb6ff' : '#ff8f9c';
      ctx.fillText(labels[popup.kind], this.width / 2, hitY - 42 - age * 14);
    }
    ctx.globalAlpha = 1;
    this.pops = live;
  }

  drawCombo(hitY) {
    if (!this.engine) return;
    const combo = this.engine.combo;
    if (combo < 2) {
      this.lastCombo = 0;
      return;
    }
    if (combo !== this.lastCombo) {
      this.comboPulseAt = performance.now();
      this.lastCombo = combo;
    }
    const since = (performance.now() - this.comboPulseAt) / 180;
    const scale = since < 1 ? 1 + (1 - since) * 0.12 : 1;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(this.width / 2, hitY - 118);
    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(231, 240, 255, 0.92)';
    ctx.font = `700 ${Math.round(this.width * 0.075)}px "SF Pro Display", -apple-system, sans-serif`;
    ctx.fillText(String(combo), 0, 0);
    ctx.fillStyle = 'rgba(150, 170, 214, 0.8)';
    ctx.font = `600 ${Math.round(this.width * 0.021)}px "SF Pro Text", -apple-system, sans-serif`;
    ctx.fillText('COMBO', 0, Math.round(this.width * 0.032));
    ctx.restore();
  }

  drawKeys(stamp, hitY, laneWidth, progress) {
    const ctx = this.ctx;
    const top = hitY + 16;
    const height = Math.max(28, this.height - top - 18);
    for (let lane = 0; lane < 4; lane += 1) {
      const x = MARGIN + lane * (laneWidth + GAP);
      const level = this.flashLevel(lane, stamp);
      const active = level > 0.3;
      ctx.fillStyle = active ? `${LANE_SOFT[lane]}${(0.12 + level * 0.16).toFixed(3)})` : 'rgba(255, 255, 255, 0.05)';
      this.roundRect(x, top, laneWidth, height, 10);
      ctx.fill();
      ctx.strokeStyle = active ? `${LANE_SOFT[lane]}0.7)` : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      this.roundRect(x, top, laneWidth, height, 10);
      ctx.stroke();
      ctx.fillStyle = active ? '#ffffff' : 'rgba(203, 217, 245, 0.72)';
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.round(height * 0.36)}px "SF Mono", ui-monospace, monospace`;
      ctx.fillText(KEYS[lane], x + laneWidth / 2, top + height * 0.62);
    }
    if (typeof progress === 'number') {
      const y = this.height - 7;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      this.roundRect(MARGIN, y, this.width - MARGIN * 2, 3, 2);
      ctx.fill();
      const width = (this.width - MARGIN * 2) * Math.max(0, Math.min(1, progress));
      if (width > 0.5) {
        ctx.fillStyle = 'rgba(126, 242, 213, 0.75)';
        this.roundRect(MARGIN, y, width, 3, 2);
        ctx.fill();
      }
    }
  }

  roundRect(x, y, width, height, radius) {
    const ctx = this.ctx;
    const r = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, width, height, r);
      return;
    }
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }
}
