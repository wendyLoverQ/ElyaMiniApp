import type { ElyaPetStorage } from '../sdk/elya-mini-app'
export class Store {
  private queue: Promise<unknown> = Promise.resolve()
  constructor(private storage: ElyaPetStorage) {}
  async read<T>(key: string, validate: (v: unknown) => v is T, initial: T): Promise<T> { const value = await this.storage.get(`pp.${key}`); if (value === undefined) return initial; if (!validate(value)) throw new Error(`WEB_PET_STORAGE_INVALID:${key}`); return value }
  write(key: string, value: unknown) { const next = this.queue.then(() => this.storage.set(`pp.${key}`, value)); this.queue = next.catch(() => undefined); return next }
  delete(key: string) { const next = this.queue.then(() => this.storage.delete(`pp.${key}`)); this.queue = next.catch(() => undefined); return next }
  async keys() { return (await this.storage.keys()).filter(key => key.startsWith('pp.')).map(key => key.slice(3)) }
  async namespace() {
    const existing = await this.read('namespace', (v): v is string | null => v === null || typeof v === 'string', null)
    if (existing !== null) return existing
    const value = id()
    await this.write('namespace', value)
    return value
  }
}
export function object(v: unknown): v is Record<string, unknown> { return !!v && typeof v === 'object' && !Array.isArray(v) }
export function strings(v: unknown): v is string[] { return Array.isArray(v) && v.every(x => typeof x === 'string') }
export function id() { return crypto.randomUUID() }
