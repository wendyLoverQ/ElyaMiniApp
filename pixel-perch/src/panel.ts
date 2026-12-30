import type { Runtime } from './runtime'
import type { Store } from './store'
import type { Timer } from './timer'
import type { Spectrum } from './spectrum'
import type { ElyaDesktopFile, ElyaDesktopTopics } from '../sdk/elya-mini-app'
import { el, report } from './dom'
import { t, type TextKey } from './i18n'
export interface Context {
  runtime: Runtime
  store: Store
  timer: Timer
  spectrum: Spectrum
  conversionSources: ElyaDesktopFile[]
  navigate: (name: TextKey) => void
  openSurface: (name: 'dock' | 'start' | 'search') => Promise<void>
}
export class Panel {
  readonly root = el('section', 'panel')
  alive = true
  private cleanups: (() => void | Promise<void>)[] = []
  private revision = 0
  constructor(readonly context: Context) {}
  get rt() { return this.context.runtime }
  get store() { return this.context.store }
  cleanup(fn: () => void | Promise<void>) { if (this.alive) this.cleanups.push(fn); else Promise.resolve().then(fn).catch(report) }
  async watch<K extends keyof ElyaDesktopTopics>(name: K, receive: (value: ElyaDesktopTopics[K]) => void) {
    if (!this.alive) return
    const stop = await this.rt.watch(name, v => { if (this.alive) receive(v) })
    if (!this.alive) await stop(); else this.cleanup(stop)
  }
  async fill(target: HTMLElement, load: () => Promise<Node[]>) {
    const revision = ++this.revision
    target.replaceChildren(el('p', 'muted', t('loading')))
    try { const nodes = await load(); if (this.alive && revision === this.revision) target.replaceChildren(...nodes) }
    catch (e) { if (this.alive && revision === this.revision) { target.replaceChildren(); report(e) } }
  }
  dispose() {
    this.alive = false
    for (const cleanup of this.cleanups) Promise.resolve().then(cleanup).catch(report)
    this.cleanups = []
  }
}
