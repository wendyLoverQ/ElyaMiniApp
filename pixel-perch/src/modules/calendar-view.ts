import type { ElyaDesktopSchedule } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, el, empty, field, input, note, report, row, select, toast } from '../dom'
import { glyph, iconButton } from '../icons'
import { parseCalendar, type CalendarEvent } from '../calendar'
import { t, language } from '../i18n'
import { id } from '../store'

const dateKey = (value: Date | number) => { const d = new Date(value); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}` }
export async function calendar(p: Panel) {
  const namespace = await p.store.namespace()
  const now = new Date()
  let selected = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  let month = new Date(now.getFullYear(), now.getMonth(), 1)
  let events: CalendarEvent[] = []
  let reminders: ElyaDesktopSchedule[] = []
  let generation = 0
  let reminderGeneration = 0
  let sourceName = await p.store.read('calendarSource', (v): v is string => typeof v === 'string', 'local')
  const bigDay = el('span', 'calendar-day'), weekday = el('span', 'calendar-weekday'), subtitle = el('span', 'muted caption'), clock = el('time', 'calendar-clock')
  const agenda = el('div', 'agenda-list')
  const heading = el('strong'), grid = el('div', 'month-grid')
  const tick = () => { clock.textContent = new Date().toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }) }
  const timer = window.setInterval(tick, 1000); p.cleanup(() => { clearInterval(timer); ++generation })
  const forDay = (date: Date) => events.filter(event => { const start = new Date(date).setHours(0, 0, 0, 0), end = new Date(date).setHours(24, 0, 0, 0); return event.start < end && Math.max(event.start + 1, event.end) > start })
  const localForDay = (date: Date) => reminders.filter(item => dateKey(Date.parse(item.dueAt)) === dateKey(date))
  const draw = () => {
    if (!p.alive) return
    bigDay.textContent = String(selected.getDate())
    weekday.textContent = selected.toLocaleDateString(language(), { weekday: 'long' })
    subtitle.textContent = dateKey(selected) === dateKey(Date.now()) ? t('today') : selected.toLocaleDateString(language(), { month: 'short', day: 'numeric' })
    heading.textContent = month.toLocaleDateString(language(), { month: 'long', year: 'numeric' })
    const selectedEvents = forDay(selected)
    agenda.replaceChildren(...selectedEvents.map(event => {
      const reminder = iconButton('remind', async () => {
        const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${namespace}:${sourceName}:${event.id}`)))).map(b => b.toString(16).padStart(2, '0')).join('')
        if (event.start <= Date.now()) throw new Error('WEB_PET_DESKTOP_INVALID:due')
        await p.rt.call('schedule.set', { id: `calendar-${hash.slice(0, 32)}`, dueAt: new Date(event.start).toISOString(), intervalSeconds: 0, title: event.title.slice(0, 120), body: event.description.slice(0, 2000) })
        toast(t('saved'))
      }, 'notifications')
      const r = row(event.title, event.allDay ? t('allDay') : new Date(event.start).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }), reminder)
      r.title = event.description; return r
    }), ...localForDay(selected).map(item => {
      const r = row(item.title, new Date(item.dueAt).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }), iconButton('remove', async () => { await p.rt.call('schedule.delete', { id: item.id }); await loadReminders() }, 'close'))
      r.prepend(glyph('notifications', 13)); return r
    }))
    if (!agenda.childElementCount) agenda.append(empty())
    const first = new Date(month); first.setDate(1 - (first.getDay() + 6) % 7)
    grid.replaceChildren(...Array.from({ length: 7 }, (_, index) => el('span', 'weekday', new Date(2024, 0, 1 + index).toLocaleDateString(language(), { weekday: 'short' }))))
    for (let i = 0; i < 42; i++) {
      const date = new Date(first); date.setDate(first.getDate() + i)
      const day = button(String(date.getDate()), () => { selected = date; draw() }, 'day-button', true)
      day.classList.toggle('outside', date.getMonth() !== month.getMonth()); day.classList.toggle('today', dateKey(date) === dateKey(Date.now())); day.classList.toggle('selected', dateKey(date) === dateKey(selected)); day.classList.toggle('has-event', !!forDay(date).length || !!localForDay(date).length)
      day.title = date.toLocaleDateString(language()); day.setAttribute('aria-label', day.title); grid.append(day)
    }
  }
  const loadReminders = async () => {
    if (!p.rt.supports('schedule.list')) return
    const revision = ++reminderGeneration
    const all: ElyaDesktopSchedule[] = []
    for (let offset = 0; p.alive && revision === reminderGeneration; offset += 50) {
      const page = await p.rt.call('schedule.list', { offset, limit: 50 })
      if (!p.alive || revision !== reminderGeneration) return
      all.push(...page.items.filter(item => item.id.startsWith(`reminder-${namespace}-`)))
      if (!page.hasMore) break
      if (!page.items.length) throw new Error('WEB_PET_DESKTOP_CHANGED')
    }
    if (p.alive && revision === reminderGeneration) { reminders = all; draw() }
  }
  const overlay = (title: string) => {
    p.root.querySelector('.calendar-overlay')?.remove()
    const box = el('div', 'calendar-overlay', el('h3', '', title))
    box.append(iconButton('close', () => box.remove(), 'close', 'close-overlay')); p.root.append(box); return box
  }
  const createReminder = () => {
    const box = overlay(t('remind'))
    const text = input('text', t('title')), due = input('datetime-local')
    text.maxLength = 120
    const initial = new Date(selected); initial.setHours(now.getHours() + 1, 0, 0, 0)
    due.value = new Date(initial.getTime() - initial.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    const repetition = select(['once', 'daily', 'weekly'] as const, t, 'once')
    const add = async () => {
      const at = new Date(due.value)
      if (!text.value.trim() || !Number.isFinite(at.getTime()) || at.getTime() <= Date.now()) throw new Error('WEB_PET_DESKTOP_INVALID:due')
      await p.rt.call('schedule.set', { id: `reminder-${namespace}-${id()}`, dueAt: at.toISOString(), intervalSeconds: repetition.value === 'daily' ? 86400 : repetition.value === 'weekly' ? 604800 : 0, title: text.value.trim(), body: t('remind') })
      box.remove(); await loadReminders()
    }
    box.append(text, el('div', 'form', field('date', due), field('repeat', repetition), button('add', add)))
    text.focus(); text.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) void add().catch(report) })
  }
  const credentialKey = async (source: string, url: string) => {
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)))).map(b => b.toString(16).padStart(2, '0')).join('')
    return `${source}.${hash.slice(0, 32)}`
  }
  const readFile = async (fileId: string) => {
    const file = await p.rt.call('files.stat', { id: fileId })
    if (file.size === null || file.size > 2097152) throw new Error('WEB_PET_DESKTOP_LIMIT')
    const bytes = new Uint8Array(file.size)
    let offset = 0
    while (offset < bytes.length) {
      const chunk = await p.rt.call('files.read', { id: file.id, offset, length: Math.min(262144, bytes.length - offset) })
      const data = Uint8Array.from(atob(chunk.base64), c => c.charCodeAt(0))
      if (!data.length || offset + data.length > bytes.length) throw new Error('WEB_PET_DESKTOP_CHANGED')
      bytes.set(data, offset); offset += data.length; if (chunk.eof) break
    }
    if (offset !== bytes.length) throw new Error('WEB_PET_DESKTOP_CHANGED')
    return parseCalendar(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  }
  const loadSource = async () => {
    const current = ++generation
    let next: CalendarEvent[]
    if (sourceName === 'local') {
      const file = await p.store.read('calendarFile', (v): v is string => typeof v === 'string', '')
      next = file ? await readFile(file) : []
    } else {
      const url = p.rt.api.settings[sourceName]
      if (typeof url !== 'string' || !url || !p.rt.api.network) throw new Error('WEB_PET_NETWORK_DENIED')
      const credential = await p.rt.call('secrets.get', { key: await credentialKey(sourceName, url) })
      const result = await p.rt.api.network.fetch({ url, headers: credential.found && credential.value ? { Authorization: `Bearer ${credential.value}` } : {} })
      if (result.status !== 200) throw new Error(`WEB_PET_NETWORK_FAILED:HTTP_${result.status}`)
      next = parseCalendar(result.body)
    }
    if (current === generation && p.alive) { events = next; draw() }
  }
  const openFeeds = () => {
    const box = overlay(t('feed'))
    const sources = select(['local', 'calendar1', 'calendar2', 'calendar3'], v => v === 'local' ? t('local') : `${t('source')} ${v.slice(-1)}`, sourceName, async value => { ++generation; sourceName = value; events = []; draw(); await p.store.write('calendarSource', value); await loadSource() })
    const token = input('password', t('token')); token.autocomplete = 'off'
    box.append(note('feedSettings'), el('div', 'form', sources, button('refresh', loadSource), button('importIcs', async () => {
      const result = await p.rt.call('files.pick', { multiple: false, directory: false })
      if (result.cancelled || !result.items[0]) return
      const next = await readFile(result.items[0].id)
      await p.store.write('calendarFile', result.items[0].id); await p.store.write('calendarSource', 'local')
      ++generation; sourceName = 'local'; sources.value = 'local'; events = next; draw(); box.remove()
    })), el('details', '', el('summary', '', t('token')), token, button('save', async () => {
      const url = p.rt.api.settings[sourceName]
      if (typeof url !== 'string' || !url) throw new Error('WEB_PET_NETWORK_DENIED')
      const key = await credentialKey(sourceName, url)
      if (token.value) await p.rt.call('secrets.set', { key, value: token.value }); else await p.rt.call('secrets.delete', { key })
      token.value = ''; toast(t('saved'))
    })), note('calendarLimit'))
  }
  const composer = button('reminderPlaceholder', createReminder, 'pill-input'); composer.prepend(glyph('add', 14))
  p.root.append(el('div', 'calendar-agenda', el('div', 'calendar-today', bigDay, el('div', 'calendar-meta', weekday, subtitle, clock)), agenda, composer),
    el('div', 'month-view', el('div', 'month-heading', heading, iconButton('feed', openFeeds, 'refresh'), iconButton('previous', () => { month = new Date(month.getFullYear(), month.getMonth() - 1, 1); draw() }, 'left'), iconButton('next', () => { month = new Date(month.getFullYear(), month.getMonth() + 1, 1); draw() }, 'right')), grid))
  tick(); draw()
  await Promise.all([loadReminders(), loadSource()])
}
