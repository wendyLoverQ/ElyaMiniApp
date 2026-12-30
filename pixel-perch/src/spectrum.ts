import type { ElyaDesktopAudioSpectrum } from '../sdk/elya-mini-app'
import type { Runtime } from './runtime'
import { report, toast } from './dom'
import { t } from './i18n'

// TRAE / GPT-6 / 模型 ID 无法确认：只消费最近的宿主真实采样；播放停止、撤权或断流立即归零，失败后不自动重订。
export class Spectrum {
  private latest: ElyaDesktopAudioSpectrum | null = null
  private receivedAt = 0
  private stop: (() => Promise<void>) | undefined
  private transition: Promise<void> = Promise.resolve()
  private playing = false
  private failed = false
  private generation = 0
  constructor(private readonly runtime: Runtime) {}

  get frame() {
    return this.playing && !this.runtime.paused && !this.runtime.disposed && performance.now() - this.receivedAt <= 250 ? this.latest : null
  }

  setPlaying(value: boolean) {
    if (value === this.playing) return
    this.playing = value
    if (!value) this.latest = null
    void this.enqueue().catch(report)
  }

  async reset() {
    ++this.generation
    this.playing = false
    this.latest = null
    this.failed = false
    await this.enqueue()
  }

  private enqueue() {
    const generation = this.generation
    const work = async () => {
      if (this.stop) { const stop = this.stop; this.stop = undefined; await stop() }
      if (generation !== this.generation || !this.playing || this.failed || this.runtime.paused || this.runtime.disposed) return
      const fail = (error: Error) => {
        if (generation !== this.generation) return
        this.failed = true; this.latest = null
        report(error)
        const code = error.message
        toast(t(code.includes('WEB_PET_DESKTOP_OS_DENIED') ? 'audioCaptureDenied' : code.includes('WEB_PET_PERMISSION_DENIED') ? 'denied' : 'audioCaptureFailed'))
      }
      try {
        this.stop = await this.runtime.watch('audio.spectrum', frame => {
          if (generation !== this.generation || !this.playing) return
          this.latest = frame; this.receivedAt = performance.now()
        }, fail)
      } catch (error) { fail(error instanceof Error ? error : new Error(String(error))) }
    }
    this.transition = this.transition.then(work, work)
    return this.transition
  }
}

export function spectrumBars(frame: ElyaDesktopAudioSpectrum | null, count: number): number[] {
  const audible = frame !== null && Math.max(frame.leftRms, frame.rightRms) > 0.0001
  return Array.from({ length: count }, (_, index) => {
    if (!frame || !audible) return 0
    const start = Math.max(1, Math.floor(Math.pow(frame.frequencyRaw.length, index / count)))
    const end = Math.min(frame.frequencyRaw.length, Math.ceil(Math.pow(frame.frequencyRaw.length, (index + 1) / count)))
    let peak = -160
    for (let bin = start; bin < end; bin++) peak = Math.max(peak, frame.frequencyRaw[bin])
    return Math.max(0, Math.min(1, (peak + 75) / 65))
  })
}
