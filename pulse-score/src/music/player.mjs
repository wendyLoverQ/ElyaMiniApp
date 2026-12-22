// 音频时钟与播放控制。判定与画面都读取这里的音频时间，而不是动画帧计数。

import { renderHitSound } from './synth.mjs';

function audioError(code, cause) {
  const error = new Error(code);
  error.code = code;
  if (cause) error.cause = cause;
  return error;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.source = null;
    this.buffer = null;
    this.startAt = 0;
    this.offset = 0;
    this.frozen = 0;
    this.volume = 0.8;
    this.hitGain = null;
    this.hitBuffers = {};
  }

  async ensureRunning() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) throw audioError('AUDIO_UNSUPPORTED');
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch (error) {
        throw audioError('AUDIO_UNSUPPORTED', error);
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.hitGain = this.ctx.createGain();
      this.hitGain.gain.value = 0.55;
      this.hitGain.connect(this.master);
    }
    if (this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch (error) {
        throw audioError('AUDIO_BLOCKED', error);
      }
    }
    if (this.ctx.state !== 'running') throw audioError('AUDIO_BLOCKED');
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
  }

  latency() {
    if (!this.ctx) return 0;
    return Math.max(0, this.ctx.outputLatency || this.ctx.baseLatency || 0);
  }

  play(buffer, offset) {
    if (!this.ctx || !this.master) throw audioError('AUDIO_UNSUPPORTED');
    this.stopSource();
    const startAt = this.ctx.currentTime + 0.12;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.master);
    source.start(startAt, Math.max(0, Math.min(offset, Math.max(0, buffer.duration - 0.05))));
    this.source = source;
    this.buffer = buffer;
    this.startAt = startAt;
    this.offset = offset;
  }

  position() {
    if (!this.source) return this.frozen;
    const raw = this.ctx.currentTime - this.latency() - this.startAt + this.offset;
    const limit = this.buffer ? this.buffer.duration : 0;
    return Math.max(0, Math.min(raw, limit));
  }

  pause() {
    if (!this.source) return this.frozen;
    this.frozen = this.position();
    this.stopSource();
    return this.frozen;
  }

  stop() {
    this.stopSource();
    this.frozen = 0;
  }

  stopSource() {
    if (!this.source) return;
    try {
      this.source.stop();
    } catch (error) {
      if (error && error.name !== 'InvalidStateError') throw error;
    }
    this.source.disconnect();
    this.source = null;
  }

  async playHit(kind) {
    if (!this.ctx || !this.hitGain) return;
    try {
      if (!this.hitBuffers[kind]) this.hitBuffers[kind] = await renderHitSound(kind, this.ctx.sampleRate);
      const source = this.ctx.createBufferSource();
      source.buffer = this.hitBuffers[kind];
      source.connect(this.hitGain);
      source.start();
    } catch (error) {
      // 击打音效是可选反馈，失败时不伪造成功，也不打断音乐。
      console.warn('hit sound failed', error);
    }
  }

  dispose() {
    this.stop();
    if (this.ctx) this.ctx.close().catch(() => {});
    this.ctx = null;
    this.master = null;
    this.hitGain = null;
  }
}
