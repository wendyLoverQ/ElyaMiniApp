import type { ElyaDesktopClipboard, ElyaDesktopFile } from '../sdk/elya-mini-app'
import type { Runtime } from './runtime'
import type { Store } from './store'
import { id, object, strings } from './store'
import { report } from './dom'
import { t } from './i18n'
export interface Clip {
  id: string; hash: string; kind: 'text' | 'image' | 'files'; label: string; created: number; pinned: boolean;
  size: number; blobId: string | null; fileIds: string[]
}
const validClip = (x: unknown): x is Clip => object(x) && typeof x.id === 'string' && typeof x.hash === 'string' && ['text', 'image', 'files'].includes(String(x.kind)) && typeof x.label === 'string' && typeof x.created === 'number' && typeof x.pinned === 'boolean' && typeof x.size === 'number' && (x.blobId === null || typeof x.blobId === 'string') && strings(x.fileIds)
const encoder = new TextEncoder()
export class ClipboardHistory {
  items: Clip[] = []
  paused = false
  private queue: Promise<unknown> = Promise.resolve()
  private listeners = new Set<() => void>()
  private latestRevision = ''
  private epoch = 0
  private loaded = false
  constructor(private rt: Runtime, private store: Store) {}
  async load() {
    const ids = await this.store.read('clips', (v): v is string[] => strings(v) && v.length <= 200, [])
    const items: Clip[] = []
    for (let start = 0; start < ids.length; start += 4) {
      const group = await Promise.all(ids.slice(start, start + 4).map(async key => {
        const value = await this.store.read(`clipMeta.${key}`, (v): v is Clip | null => v === null || validClip(v), null)
        if (!value || value.id !== key) throw new Error('WEB_PET_STORAGE_INVALID:clipboard')
        return value
      }))
      items.push(...group)
    }
    this.items = items
    this.loaded = true
    for (const key of await this.store.keys()) {
      if (key.startsWith('clipMeta.') && !ids.includes(key.slice(9))) {
        const orphan = await this.store.read(key, (v): v is Clip | null => v === null || validClip(v), null)
        if (orphan) await this.cleanup(orphan).catch(report)
      } else if (key.startsWith('clip.') && !ids.includes(key.slice(5))) await this.store.delete(key)
    }
  }
  cancel() { ++this.epoch; this.latestRevision = '' }
  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  private enqueue<T>(action: () => Promise<T>) { const result = this.queue.then(action); this.queue = result.catch(report); return result }
  private async save(items: Clip[]) {
    const changed = items.filter(item => this.items.find(x => x.id === item.id) !== item)
    try {
      for (const item of changed) await this.store.write(`clipMeta.${item.id}`, item)
      await this.store.write('clips', items.map(item => item.id))
    } catch (error) {
      const rollback = await Promise.allSettled(changed.map(item => {
        const previous = this.items.find(x => x.id === item.id)
        return previous ? this.store.write(`clipMeta.${item.id}`, previous) : this.store.delete(`clipMeta.${item.id}`)
      }))
      for (const result of rollback) if (result.status === 'rejected') report(result.reason)
      throw error
    }
    this.items = items
    this.listeners.forEach(fn => { try { fn() } catch (error) { report(error) } })
  }
  capture(snapshot: ElyaDesktopClipboard) {
    if (this.paused || snapshot.sensitive || !snapshot.revision || snapshot.revision === this.latestRevision) return
    this.latestRevision = snapshot.revision
    const epoch = this.epoch
    void this.enqueue(async () => {
      if (!this.loaded || this.paused || epoch !== this.epoch || this.rt.disposed || this.rt.paused || !this.rt.supports('clipboard.get') || this.rt.api.settings.clipboardHistory === false) return
      if (!snapshot.image && !snapshot.files.length && !snapshot.text) return
      const text = snapshot.text ?? ''
      if (!snapshot.image && !snapshot.files.length && encoder.encode(text).length > 16384) { report(new Error('WEB_PET_STORAGE_LIMIT')); return }
      const identity = snapshot.image ? snapshot.revision : snapshot.files.length ? snapshot.revision : text
      let hash = `text:${Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(identity)))).map(n => n.toString(16).padStart(2, '0')).join('')}`
      if (epoch !== this.epoch || this.rt.paused || this.rt.disposed) return
      const same = !snapshot.image && !snapshot.files.length && this.items.find(item => item.hash === hash)
      if (same) { await this.save([{ ...same, created: Date.now() }, ...this.items.filter(x => x.id !== same.id)]); return }
      const projectedSize = snapshot.image?.size ?? (snapshot.files.length ? 0 : encoder.encode(text).length)
      const kind = snapshot.image ? 'image' : snapshot.files.length ? 'files' : 'text'
      await this.reserve(projectedSize, kind)
      let blobId: string | null = null
      let fileHandles: ElyaDesktopFile[] = []
      let size = projectedSize
      if (kind !== 'text') {
        const captured = await this.rt.call('clipboard.capture', { revision: snapshot.revision })
        blobId = captured.blob?.id ?? null; size = captured.blob?.size ?? 0; fileHandles = captured.fileHandles ?? []
        hash = captured.blob ? `image:${captured.blob.sha256}` : `files:${fileHandles.map(file => file.id).sort().join(',')}`
        if ((kind === 'image' && !blobId) || (kind === 'files' && !fileHandles.length)) throw new Error('WEB_PET_DESKTOP_CHANGED')
      }
      const item: Clip = { id: id(), hash, kind, label: kind === 'text' ? text.slice(0, 120) : kind === 'files' ? fileHandles.map(f => f.name).join(', ').slice(0, 120) : `${snapshot.image!.width} × ${snapshot.image!.height}`, created: Date.now(), pinned: false, size, blobId, fileIds: fileHandles.map(f => f.id) }
      try {
        if (epoch !== this.epoch || this.rt.paused || this.rt.disposed) { await this.cleanup(item); return }
        const duplicate = this.items.find(entry => entry.hash === hash)
        if (duplicate) {
          await this.save([{ ...duplicate, created: Date.now() }, ...this.items.filter(entry => entry.id !== duplicate.id)])
          await this.cleanup(item)
          return
        }
        if (size > projectedSize) await this.reserve(size, kind)
        await this.store.write(`clipMeta.${item.id}`, item)
        if (kind === 'text') await this.store.write(`clip.${item.id}`, text)
        await this.save([item, ...this.items])
      } catch (e) { await this.cleanup(item); throw e }
    })
  }
  private async reserve(size: number, kind: Clip['kind']) {
    const next = [...this.items]
    const removed: Clip[] = []
    const quota = kind === 'image' ? await this.rt.call('blobs.list', { offset: 0, limit: 1 }) : null
    const imageBytes = this.items.filter(item => item.kind === 'image').reduce((n, item) => n + item.size, 0)
    const imageBudget = quota ? Math.min(160 * 1048576, quota.quotaBytes - Math.max(0, quota.usedBytes - imageBytes)) : 0
    const over = () => next.length >= 200 || (kind === 'text' && next.filter(c => c.kind === 'text').reduce((n, c) => n + c.size, 0) + size > 384 * 1024) || (kind === 'image' && next.filter(c => c.kind === 'image').reduce((n, c) => n + c.size, 0) + size > imageBudget)
    while (over()) {
      let index = next.length - 1
      while (index >= 0 && next[index].pinned) index--
      if (index < 0) throw new Error(t('clipboardFull'))
      removed.push(...next.splice(index, 1))
    }
    if (removed.length) { await this.save(next); for (const c of removed) await this.cleanup(c) }
  }
  private async cleanup(item: Clip) {
    if (item.kind === 'text') await this.store.delete(`clip.${item.id}`)
    if (item.blobId && !this.items.some(c => c.id !== item.id && c.blobId === item.blobId)) await this.rt.call('blobs.delete', { id: item.blobId })
    await this.store.delete(`clipMeta.${item.id}`)
  }
  remove(item: Clip) { return this.enqueue(async () => { if (!this.loaded) throw new Error('WEB_PET_STORAGE_INVALID:clipboard'); await this.save(this.items.filter(x => x.id !== item.id)); await this.cleanup(item) }) }
  pin(item: Clip) { return this.enqueue(async () => { await this.save(this.items.map(x => x.id === item.id ? { ...x, pinned: !x.pinned } : x)) }) }
  async copy(item: Clip) {
    const text = item.kind === 'text' ? await this.store.read(`clip.${item.id}`, (v): v is string | null => v === null || typeof v === 'string', null) : null
    if (item.kind === 'text' && text === null) throw new Error('WEB_PET_STORAGE_INVALID:clipboard-text')
    const value = item.kind === 'text' ? { text: text! } : item.blobId ? { blobId: item.blobId } : { fileIds: item.fileIds }
    const result = await this.rt.call('clipboard.write', value)
    if (!result.written) throw new Error('WEB_PET_DESKTOP_FAILED')
  }
}
