// 星矿挂机 · 托管存档
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// 只通过 window.elyaPet.storage 读写完整业务快照；错误必须显式返回，不能伪装成空存档。

import { SAVE_KEY } from './config.js'

const READ_TIMEOUT_MS = 12000
const WRITE_TIMEOUT_MS = 12000

function normalizeError(error) {
  if (error && typeof error === 'object') {
    const code = typeof error.code === 'string' ? error.code : ''
    const message = typeof error.message === 'string' ? error.message : String(error)
    return { code, message }
  }
  return { code: '', message: String(error) }
}

function withTimeout(promise, timeoutMs, code) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error(`Storage request timed out after ${timeoutMs}ms`)
      error.code = code
      reject(error)
    }, timeoutMs)
    Promise.resolve(promise).then(
      (value) => { clearTimeout(timer); resolve(value) },
      (error) => { clearTimeout(timer); reject(error) },
    )
  })
}

export class SaveStore {
  constructor(runtime, key = SAVE_KEY) {
    this.runtime = runtime ?? null
    this.key = key
    this.queue = Promise.resolve()
    this.lastWriteAt = 0
    this.writesThisMinute = 0
    this.minuteWindowStart = 0
  }

  get available() {
    return Boolean(this.runtime && this.runtime.storage && typeof this.runtime.storage.get === 'function')
  }

  async load() {
    if (!this.available) return { ok: false, reason: 'no-runtime' }
    try {
      const value = await withTimeout(this.runtime.storage.get(this.key), READ_TIMEOUT_MS, 'WEB_PET_STORAGE_TIMEOUT')
      return { ok: true, value }
    } catch (error) {
      return { ok: false, reason: 'read', error: normalizeError(error) }
    }
  }

  save(state) {
    if (!this.available) return Promise.resolve({ ok: false, reason: 'no-runtime' })
    const snapshot = JSON.stringify(state)
    const run = this.queue.then(async () => {
      const now = Date.now()
      if (now - this.minuteWindowStart > 60000) {
        this.minuteWindowStart = now
        this.writesThisMinute = 0
      }
      this.writesThisMinute += 1
      try {
        await withTimeout(this.runtime.storage.set(this.key, JSON.parse(snapshot)), WRITE_TIMEOUT_MS, 'WEB_PET_STORAGE_TIMEOUT')
        this.lastWriteAt = Date.now()
        return { ok: true, at: this.lastWriteAt, bytes: snapshot.length }
      } catch (error) {
        return { ok: false, reason: 'write', error: normalizeError(error) }
      }
    })
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }
}
