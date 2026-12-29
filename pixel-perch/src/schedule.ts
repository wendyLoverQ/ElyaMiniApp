import type { ElyaDesktopOperations } from '../sdk/elya-mini-app'
import type { Runtime } from './runtime'

type Reminder = ElyaDesktopOperations['schedule.set']['input']

export async function saveWithReminder(rt: Runtime, id: string, previous: Reminder | null, next: Reminder | null, save: () => Promise<void>) {
  if (next) await rt.call('schedule.set', next)
  else await rt.call('schedule.delete', { id })
  try { await save() }
  catch (error) {
    try {
      if (previous && Date.parse(previous.dueAt) > Date.now()) await rt.call('schedule.set', previous)
      else await rt.call('schedule.delete', { id })
    } catch (rollback) {
      throw new AggregateError([error, rollback], `WEB_PET_STORAGE_FAILED:reminder-rollback:${String(rollback)}`)
    }
    throw error
  }
}
