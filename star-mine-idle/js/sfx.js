// 星矿挂机 · 合成音效
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// 不依赖外部音频文件，使用 WebAudio 生成短促反馈音；首次点击后解锁音频上下文。

export class SoundFx {
  constructor(enabled = true) {
    this.enabled = enabled !== false
    this.context = null
    this.unlocked = false
  }

  setEnabled(value) {
    this.enabled = value !== false
    if (this.enabled) this.unlock()
  }

  unlock() {
    if (this.unlocked) return
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext
      if (!Ctor) return
      this.context = this.context ?? new Ctor()
      if (this.context.state === 'suspended') void this.context.resume()
      this.unlocked = true
    } catch {
      this.context = null
    }
  }

  play(kind) {
    if (!this.enabled) return
    this.unlock()
    const context = this.context
    if (!context) return
    const now = context.currentTime
    const presets = {
      collect: { freq: 660, end: 990, duration: 0.12, type: 'triangle', gain: 0.05 },
      upgrade: { freq: 420, end: 840, duration: 0.18, type: 'sine', gain: 0.06 },
      research: { freq: 520, end: 1040, duration: 0.22, type: 'sine', gain: 0.05 },
      ship: { freq: 300, end: 760, duration: 0.42, type: 'sawtooth', gain: 0.035 },
      spark: { freq: 880, end: 1320, duration: 0.16, type: 'triangle', gain: 0.05 },
      fail: { freq: 220, end: 140, duration: 0.16, type: 'square', gain: 0.03 },
      tap: { freq: 480, end: 520, duration: 0.06, type: 'sine', gain: 0.03 },
    }
    const preset = presets[kind] ?? presets.tap
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = preset.type
    oscillator.frequency.setValueAtTime(preset.freq, now)
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, preset.end), now + preset.duration)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(preset.gain, now + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + preset.duration)
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + preset.duration + 0.02)
  }
}
