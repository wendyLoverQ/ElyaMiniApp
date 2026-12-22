// 月轨跑酷 · 轻量合成音效（无外部音频文件）
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
export class Sfx {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.failed = false;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  /** 必须在真实用户手势中调用，浏览器才允许创建/恢复音频上下文。 */
  unlock() {
    if (this.failed || !this.enabled) return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { this.failed = true; });
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) throw new Error('AudioContext 不可用');
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.3;
      this.master.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { this.failed = true; });
    } catch (error) {
      this.failed = true;
      console.warn('[moonrail] 音效不可用：', error);
    }
  }

  tone({ freq = 440, to = freq, type = 'sine', dur = 0.12, gain = 0.2, delay = 0, curve = 'exp' }) {
    if (!this.enabled || this.failed || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (curve === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + dur);
    else osc.frequency.linearRampToValueAtTime(Math.max(20, to), now + dur);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(0.02, dur * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp).connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise({ dur = 0.2, gain = 0.12, freq = 1200, q = 0.9, delay = 0 }) {
    if (!this.enabled || this.failed || !this.ctx) return;
    if (!this.noiseBuffer) {
      const length = Math.floor(this.ctx.sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const now = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(now);
    source.stop(now + dur + 0.02);
  }

  ui() { this.tone({ freq: 520, to: 660, type: 'triangle', dur: 0.07, gain: 0.1 }); }
  countdown(last = false) { this.tone({ freq: last ? 720 : 500, to: last ? 960 : 500, type: 'triangle', dur: last ? 0.24 : 0.1, gain: 0.14 }); }
  jump() { this.tone({ freq: 320, to: 620, type: 'sine', dur: 0.16, gain: 0.14 }); }
  slide() { this.tone({ freq: 420, to: 170, type: 'triangle', dur: 0.2, gain: 0.11 }); this.noise({ dur: 0.22, gain: 0.05, freq: 900 }); }
  lane() { this.tone({ freq: 640, to: 740, type: 'square', dur: 0.045, gain: 0.045 }); }
  shard() { this.tone({ freq: 880, to: 1180, type: 'triangle', dur: 0.07, gain: 0.1 }); }
  shardBulk() { this.tone({ freq: 760, to: 1240, type: 'triangle', dur: 0.12, gain: 0.12 }); this.tone({ freq: 1240, to: 1560, type: 'sine', dur: 0.1, gain: 0.06, delay: 0.05 }); }
  power() {
    this.tone({ freq: 460, to: 690, type: 'triangle', dur: 0.12, gain: 0.12 });
    this.tone({ freq: 690, to: 980, type: 'sine', dur: 0.16, gain: 0.1, delay: 0.08 });
  }
  shieldBreak() {
    this.tone({ freq: 900, to: 240, type: 'sawtooth', dur: 0.3, gain: 0.12 });
    this.noise({ dur: 0.32, gain: 0.14, freq: 1800 });
  }
  hit() {
    this.tone({ freq: 200, to: 52, type: 'sawtooth', dur: 0.5, gain: 0.22 });
    this.noise({ dur: 0.4, gain: 0.18, freq: 300, q: 0.7 });
  }
  missionDone() {
    this.tone({ freq: 660, to: 660, type: 'triangle', dur: 0.1, gain: 0.1 });
    this.tone({ freq: 880, to: 880, type: 'triangle', dur: 0.1, gain: 0.1, delay: 0.09 });
    this.tone({ freq: 1180, to: 1180, type: 'sine', dur: 0.18, gain: 0.09, delay: 0.18 });
  }
  levelUp() {
    [523, 659, 784, 1046].forEach((freq, index) => this.tone({ freq, to: freq, type: 'triangle', dur: 0.16, gain: 0.1, delay: index * 0.09 }));
  }
  gameOver() {
    [392, 330, 262].forEach((freq, index) => this.tone({ freq, to: freq * 0.94, type: 'sine', dur: 0.3, gain: 0.12, delay: index * 0.14 }));
  }
}
