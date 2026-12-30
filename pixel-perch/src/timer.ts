import type { Runtime } from './runtime'
import { Store, object } from './store'
import { saveWithReminder } from './schedule'
import { t } from './i18n'

interface TimerState { deadline: number | null; remaining: number; elapsed: number; started: number | null }
const milliseconds = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const valid = (v: unknown): v is TimerState => object(v) && (v.deadline === null || milliseconds(v.deadline)) && milliseconds(v.remaining) && milliseconds(v.elapsed) && (v.started === null || milliseconds(v.started))

export function countdownText(ms: number) {
  const seconds = Math.ceil(ms / 1000), hours = Math.floor(seconds / 3600)
  const minutes = hours ? Math.floor(seconds / 60) % 60 : Math.floor(seconds / 60)
  return `${hours ? hours + ':' : ''}${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}

// TRAE / GPT-6 / 模型 ID 无法确认：岛头与小组件共享同一份已提交状态；串行计算变更，关闭面板不终止计时。
export class Timer {
  private state: TimerState = { deadline: null, remaining: 25 * 60000, elapsed: 0, started: null }
  private queue: Promise<void> = Promise.resolve()
  private listeners = new Set<() => void>()
  private scheduleId = ''
  constructor(private rt: Runtime, private store: Store) {}
  async load() {
    await this.queue
    this.scheduleId = `timer-${await this.store.namespace()}`
    this.state = await this.store.read('timer', valid, this.state)
    this.notify()
  }
  get remaining() { return this.state.deadline === null ? this.state.remaining : Math.max(0, this.state.deadline - Date.now()) }
  get running() { return this.state.deadline !== null && this.remaining > 0 }
  get elapsed() { return this.state.elapsed + (this.state.started === null ? 0 : Math.max(0, Date.now() - this.state.started)) }
  subscribe(listener: () => void) { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  start(minutes?: number) { return this.change(state => { const remaining = minutes === undefined ? Math.max(1000, state.remaining) : minutes * 60000; return { ...state, remaining, deadline: Date.now() + remaining } }, true) }
  pause() { return this.change(state => ({ ...state, remaining: state.deadline === null ? state.remaining : Math.max(0, state.deadline - Date.now()), deadline: null }), true) }
  reset() { return this.change(state => ({ ...state, deadline: null, remaining: 25 * 60000 }), true) }
  startWatch() { return this.change(state => ({ ...state, started: state.started ?? Date.now() })) }
  pauseWatch() { return this.change(state => ({ ...state, elapsed: this.elapsed, started: null })) }
  resetWatch() { return this.change(state => ({ ...state, elapsed: 0, started: null })) }
  private notify() { for (const listener of this.listeners) listener() }
  private change(update: (state: TimerState) => TimerState, reminderChanged = false) {
    const work = this.queue.then(async () => {
      const next = update(this.state)
      if (!valid(next)) throw new Error('WEB_PET_STORAGE_INVALID:timer')
      const save = async () => { await this.store.write('timer', next); this.state = next; this.notify() }
      const reminder = (deadline: number | null) => deadline !== null && deadline > Date.now()
        ? { id: this.scheduleId, dueAt: new Date(deadline).toISOString(), intervalSeconds: 0, title: t('countdown'), body: 'PixelPerch' } : null
      if (reminderChanged) await saveWithReminder(this.rt, this.scheduleId, reminder(this.state.deadline), reminder(next.deadline), save)
      else await save()
    })
    this.queue = work.catch(() => undefined)
    return work
  }
}
