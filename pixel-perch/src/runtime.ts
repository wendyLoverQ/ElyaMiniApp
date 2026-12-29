import type { ElyaPetApi, ElyaDesktopCapability, ElyaDesktopOperations, ElyaDesktopTopics } from '../sdk/elya-mini-app'
import { report } from './dom'
export type Op = keyof ElyaDesktopOperations
export class Runtime {
  readonly api: ElyaPetApi
  readonly auxiliary = new URLSearchParams(location.hash.slice(1)).get('surface')
  private catalog = new Map<Op, ElyaDesktopCapability>()
  private watches = new Set<() => Promise<void>>()
  private requests = new Set<AbortController>()
  private epoch = 0
  paused = false
  disposed = false
  awakeId: string | null = null
  constructor(api: ElyaPetApi) { this.api = api }
  async load() { await this.api.whenReady(); const result = await this.api.desktop.catalog(); this.catalog = new Map(result.operations.map(c => [c.name, c])) }
  supports(name: Op) { const c = this.catalog.get(name); return !!c?.available && this.api.permissions.includes(c.permission) }
  available(name: Op) { const c = this.catalog.get(name); if (!c || !c.available) throw new Error(`WEB_PET_DESKTOP_UNAVAILABLE:${name}`); if (!this.api.permissions.includes(c.permission)) throw new Error(`WEB_PET_PERMISSION_DENIED:${c.permission}`) }
  async call<K extends Op>(name: K, data: ElyaDesktopOperations[K]['input']): Promise<ElyaDesktopOperations[K]['output']> {
    this.available(name)
    if (this.disposed || this.paused) throw new Error('WEB_PET_DESKTOP_SESSION')
    const controller = new AbortController()
    this.requests.add(controller)
    try { return await this.api.desktop.call(name, data, { signal: controller.signal }) }
    finally { this.requests.delete(controller) }
  }
  async importFiles(files: File[]) {
    this.available('files.import')
    if (this.disposed || this.paused) throw new Error('WEB_PET_DESKTOP_SESSION')
    const controller = new AbortController()
    this.requests.add(controller)
    try { return await this.api.desktop.importFiles(files, { signal: controller.signal }) }
    finally { this.requests.delete(controller) }
  }
  async watch<K extends keyof ElyaDesktopTopics>(name: K, receive: (value: ElyaDesktopTopics[K]) => void, failed: (error: Error) => void = report) {
    this.available(name)
    if (this.disposed || this.paused) throw new Error('WEB_PET_DESKTOP_SESSION')
    const epoch = this.epoch
    let live = true
    let stop: (() => Promise<void>) | undefined
    let stopping: Promise<void> | undefined
    const cleanup = () => {
      live = false
      this.watches.delete(cleanup)
      return stopping ??= stop ? stop() : Promise.resolve()
    }
    stop = await this.api.desktop.subscribe(name, event => {
      if (!live || this.disposed || this.paused || epoch !== this.epoch) return
      if (event.errorCode) {
        live = false
        if (stop) void cleanup().catch(report)
        failed(new Error(event.errorCode))
      } else if (event.value !== null) receive(event.value)
    })
    if (!live || this.disposed || this.paused || epoch !== this.epoch) await cleanup()
    else this.watches.add(cleanup)
    return cleanup
  }
  async clear() {
    ++this.epoch
    for (const request of this.requests) request.abort()
    if (this.awakeId) { const id = this.awakeId; this.awakeId = null; try { await this.api.desktop.call('power.release', { id }) } catch (error) { report(error) } }
    const results = await Promise.allSettled([...this.watches].map(stop => stop()))
    for (const r of results) if (r.status === 'rejected') report(r.reason)
  }
  async dispose() { this.disposed = true; await this.clear() }
}
