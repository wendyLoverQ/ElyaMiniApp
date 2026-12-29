import { Panel } from '../panel'
import { button, el, empty, field, hit, input, report, row, select } from '../dom'
import { id, object } from '../store'
import { t, language } from '../i18n'
import { glyph, iconButton } from '../icons'
import { saveWithReminder } from '../schedule'

interface Task { id: string; text: string; completed: boolean; due: string }
interface Note { id: string; title: string; body: string; updated: string }
const validTasks = (v: unknown): v is Task[] => Array.isArray(v) && v.length <= 100 && v.every(x => object(x) && typeof x.id === 'string' && typeof x.text === 'string' && typeof x.completed === 'boolean' && typeof x.due === 'string')
const validNotes = (v: unknown): v is Note[] => Array.isArray(v) && v.length <= 24 && v.every(x => object(x) && typeof x.id === 'string' && typeof x.title === 'string' && typeof x.body === 'string' && typeof x.updated === 'string')

export async function tasks(p: Panel) {
  let items = await p.store.read('tasks', validTasks, [])
  const text = input('text', t('taskPlaceholder')); text.maxLength = 180
  const due = input('datetime-local'); due.className = 'task-due'; due.title = t('remind'); due.setAttribute('aria-label', t('remind'))
  const list = el('div', 'task-list')
  let doneOpen = false
  const save = async (next: Task[]) => {
    if (new TextEncoder().encode(JSON.stringify(next)).length > 60000) throw new Error('WEB_PET_STORAGE_LIMIT')
    await p.store.write('tasks', next); items = next; if (p.alive) render()
  }
  const reminder = (item: Task) => item.due && !item.completed && Date.parse(item.due) > Date.now()
    ? { id: `task-${item.id}`, dueAt: item.due, intervalSeconds: 0, title: item.text, body: t('tasks') } : null
  let busy = false
  const mutate = async (action: () => Promise<void>) => {
    if (busy) return
    busy = true
    try { await action() } finally { busy = false }
  }
  const drawItem = (item: Task) => {
    const check = input('checkbox'); check.checked = item.completed; check.setAttribute('aria-label', item.text)
    check.addEventListener('change', () => {
      if (busy) { check.checked = item.completed; return }
      check.disabled = true
      void mutate(async () => {
        const next = { ...item, completed: check.checked }
        const write = () => save(items.map(x => x.id === item.id ? next : x))
        if (item.due) await saveWithReminder(p.rt, `task-${item.id}`, reminder(item), reminder(next), write)
        else await write()
      }).catch(e => { check.checked = item.completed; report(e) }).finally(() => { check.disabled = false })
    })
    const r = row(item.text, item.due ? new Date(item.due).toLocaleString(language(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '', iconButton('remove', () => mutate(async () => {
      const write = () => save(items.filter(x => x.id !== item.id))
      if (item.due) await saveWithReminder(p.rt, `task-${item.id}`, reminder(item), null, write)
      else await write()
    }), 'close'))
    if (item.due && !item.completed && Date.parse(item.due) < Date.now()) r.querySelector('small')?.classList.add('overdue')
    r.prepend(check); r.classList.toggle('completed', item.completed); return r
  }
  const render = () => {
    const pending = items.filter(item => !item.completed), completed = items.filter(item => item.completed)
    list.replaceChildren(...pending.map(drawItem))
    if (completed.length) {
      const group = el('details', 'done-group', el('summary', '', `${completed.length} ${t('done')}`), ...completed.map(drawItem))
      group.open = doneOpen; group.addEventListener('toggle', () => { doneOpen = group.open }); list.append(group)
    }
    if (!items.length) list.append(empty())
  }
  const add = () => mutate(async () => {
    if (!text.value.trim()) return
    if (items.length >= 100) throw new Error('WEB_PET_STORAGE_LIMIT')
    const item: Task = { id: id(), text: text.value.trim(), completed: false, due: due.value ? new Date(due.value).toISOString() : '' }
    if (item.due && Date.parse(item.due) <= Date.now()) throw new Error('WEB_PET_DESKTOP_INVALID:due')
    if (item.due) await saveWithReminder(p.rt, `task-${item.id}`, null, reminder(item), () => save([...items, item]))
    else await save([...items, item])
    text.value = ''; due.value = ''; text.focus()
  })
  p.root.append(el('div', 'pill-input', iconButton('add', add), text, due), list)
  text.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); void add().catch(report) } })
  render()
}

export async function notes(p: Panel) {
  let items = await p.store.read('notes', validNotes, [])
  let selected = items[0]?.id ?? null
  let timer = 0
  let queue: Promise<void> = Promise.resolve()
  let dirty = false
  const title = input('text', t('newNote')); title.maxLength = 100
  const body = hit(el('textarea')); body.placeholder = t('notePlaceholder'); body.maxLength = 1600; body.spellcheck = true
  const status = el('span', '', t('saved'))
  const list = el('div', 'note-list')
  const editor = el('div', 'note-editor')
  const flush = () => {
    clearTimeout(timer)
    if (!dirty) return queue
    dirty = false
    const snapshot = items.map(item => ({ ...item }))
    const save = queue.catch(() => undefined).then(() => p.store.write('notes', snapshot))
    queue = save.then(() => { if (p.alive && !dirty) status.textContent = t('saved') }).catch(e => { dirty = true; status.textContent = t('failed'); throw e })
    void queue.catch(report)
    return queue
  }
  const pick = async (key: string) => { await flush(); selected = key; show(); renderList() }
  const renderList = () => {
    list.replaceChildren(...items.map(item => {
      const b = button(item.title || t('newNote'), () => pick(item.id), `note-item ${item.id === selected ? 'active' : ''}`, true)
      b.title = item.title || t('newNote'); return b
    }))
  }
  const show = () => {
    const item = items.find(item => item.id === selected)
    title.value = item?.title ?? ''; body.value = item?.body ?? ''; title.disabled = body.disabled = !item
    editor.classList.toggle('empty-editor', !item); status.textContent = t('saved')
  }
  const add = async () => {
    await flush()
    if (items.length >= 24) throw new Error('WEB_PET_STORAGE_LIMIT')
    const item: Note = { id: id(), title: '', body: '', updated: new Date().toISOString() }
    items = [item, ...items]; selected = item.id; dirty = true; await flush()
    if (!p.alive) return
    show(); renderList(); title.focus()
  }
  const edit = () => {
    if (!selected) return
    const next = items.map(item => item.id === selected ? { ...item, title: title.value, body: body.value, updated: new Date().toISOString() } : item)
    if (new TextEncoder().encode(JSON.stringify(next)).length > 60000) { report(new Error('WEB_PET_STORAGE_LIMIT')); return }
    items = next; dirty = true; status.textContent = t('saving'); renderList()
    clearTimeout(timer); timer = window.setTimeout(() => { void flush().catch(() => undefined) }, 400)
  }
  title.addEventListener('input', edit); body.addEventListener('input', edit)
  const remove = iconButton('remove', async () => {
    if (!selected) return
    await flush()
    const next = items.filter(item => item.id !== selected)
    await p.store.write('notes', next); items = next; selected = items[0]?.id ?? null
    show(); renderList()
  })
  const create = button('newNote', add, 'pill-input'); create.prepend(glyph('add', 14))
  editor.append(title, body, el('div', 'note-editor-footer', status, remove))
  p.root.append(el('aside', 'note-sidebar', create, list), editor)
  p.cleanup(flush); show(); renderList()
}

export async function reminders(p: Panel) {
  const title = input('text', t('title')); title.maxLength = 120
  const due = input('datetime-local')
  const repetition = select(['once', 'daily', 'weekly'] as const, t, 'once')
  const list = el('div', 'list')
  let offset = 0
  const load = async (append = false) => {
    const page = await p.rt.call('schedule.list', { offset, limit: 20 })
    if (!p.alive) return
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    for (const item of page.items) list.append(row(item.title, `${new Date(item.dueAt).toLocaleString()} · ${t(item.state)}${item.errorCode ? ` · ${item.errorCode}` : ''}`, button('remove', async () => { await p.rt.call('schedule.delete', { id: item.id }); offset = 0; await load() })))
    if (page.hasMore) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
    if (!page.total) list.append(empty())
  }
  p.root.append(el('div', 'form', title, field('date', due), field('repeat', repetition), button('add', async () => {
    const at = new Date(due.value)
    if (!title.value.trim() || !Number.isFinite(at.getTime()) || at.getTime() <= Date.now()) throw new Error('WEB_PET_DESKTOP_INVALID')
    await p.rt.call('schedule.set', { id: `reminder-${id()}`, dueAt: at.toISOString(), intervalSeconds: repetition.value === 'daily' ? 86400 : repetition.value === 'weekly' ? 604800 : 0, title: title.value.trim(), body: t('remind') })
    title.value = ''; offset = 0; await load()
  })), list)
  await load()
}

export async function usage(p: Panel) {
  let settings = await p.rt.call('activity.settings', {})
  let period: 'today' | 'week' | 'month' | 'year' = 'month'
  let anchor = new Date()
  let generation = 0
  const periods = el('div', 'segments')
  const total = el('strong', 'usage-total'), label = el('span', 'muted'), average = el('small', 'muted')
  const heatmap = el('div', 'usage-calendar'), list = el('div', 'usage-apps')
  const days = new Map<string, number>(), apps = new Map<string, number>()
  const utcDate = (date: Date) => date.toISOString().slice(0, 10)
  const bounds = () => {
    const year = anchor.getUTCFullYear(), month = anchor.getUTCMonth(), day = anchor.getUTCDate()
    if (period === 'year') return [new Date(Date.UTC(year, 0, 1)), new Date(Date.UTC(year, 11, 31))]
    if (period === 'month') return [new Date(Date.UTC(year, month, 1)), new Date(Date.UTC(year, month + 1, 0))]
    if (period === 'week') return [new Date(Date.UTC(year, month, day - 6)), new Date(Date.UTC(year, month, day))]
    return [new Date(Date.UTC(year, month, day)), new Date(Date.UTC(year, month, day))]
  }
  const format = (ms: number) => `${Math.floor(ms / 3600000)} h ${Math.floor(ms / 60000 % 60)} min`
  const paint = () => {
    const [from, to] = bounds()
    label.textContent = period === 'year' ? String(anchor.getUTCFullYear()) : period === 'month' ? anchor.toLocaleDateString(language(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : `${utcDate(from)} — ${utcDate(to)}`
    list.replaceChildren(...[...apps].sort((a, b) => b[1] - a[1]).map(([app, ms]) => {
      const bar = el('progress'); bar.max = Math.max(1, ...apps.values()); bar.value = ms
      return el('div', 'usage-app', el('span', 'process-icon', app.slice(0, 1)), el('div', '', el('div', 'usage-app-label', el('strong', '', app), el('small', 'muted', format(ms))), bar))
    }))
    if (!apps.size) list.append(empty())
    heatmap.replaceChildren()
    const max = Math.max(1, ...days.values())
    if (period === 'year') {
      const values = Array.from({ length: 12 }, (_, month) => [...days].filter(([day]) => Number(day.slice(5, 7)) === month + 1).reduce((n, [, ms]) => n + ms, 0))
      const maxMonth = Math.max(1, ...values)
      for (let month = 0; month < 12; month++) { const cell = el('span', 'heat-cell', new Date(Date.UTC(anchor.getUTCFullYear(), month, 1)).toLocaleDateString(language(), { month: 'short', timeZone: 'UTC' })); cell.style.background = `rgb(43 228 234 / ${.07 + values[month] / maxMonth * .8})`; cell.title = format(values[month]); heatmap.append(cell) }
    } else {
      for (let i = 0; i < 7; i++) heatmap.append(el('small', 'muted', new Date(Date.UTC(2024, 0, i + 1)).toLocaleDateString(language(), { weekday: 'short', timeZone: 'UTC' })))
      const first = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1))
      for (let i = 0; i < (first.getUTCDay() + 6) % 7; i++) heatmap.append(el('span'))
      const length = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0)).getUTCDate()
      for (let day = 1; day <= length; day++) {
        const date = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), day)), ms = days.get(utcDate(date)) ?? 0
        const cell = el('span', 'heat-cell', day); cell.style.background = `rgb(43 228 234 / ${.07 + ms / max * .8})`; cell.title = `${utcDate(date)} · ${format(ms)}`; heatmap.append(cell)
      }
    }
    heatmap.classList.toggle('year', period === 'year')
  }
  const load = async () => {
    const token = ++generation
    const [from, to] = bounds()
    days.clear(); apps.clear(); paint()
    let offset = 0
    while (p.alive && token === generation) {
      const page = await p.rt.call('activity.history', { from: utcDate(from), to: utcDate(to), query: '', offset, limit: 50 })
      if (!p.alive || token !== generation) return
      for (const item of page.items) { days.set(item.date, (days.get(item.date) ?? 0) + item.milliseconds); apps.set(item.app, (apps.get(item.app) ?? 0) + item.milliseconds) }
      total.textContent = `${(page.totalMilliseconds / 3600000).toFixed(1)} h`
      const elapsedDays = Math.max(1, Math.floor((Math.min(Date.now(), to.getTime()) - from.getTime()) / 86400000) + 1)
      average.textContent = `${format(page.totalMilliseconds / elapsedDays)} / ${t('date')} · UTC`
      paint()
      if (!page.hasMore) break
      if (!page.items.length) throw new Error('WEB_PET_DESKTOP_FAILED:history-page')
      offset += page.items.length
    }
  }
  const drawPeriods = () => periods.replaceChildren(...(['today', 'week', 'month', 'year'] as const).map(key => button(key, async () => { period = key; drawPeriods(); await load() }, period === key ? 'active' : '')))
  const shift = async (amount: number) => {
    anchor = period === 'year' ? new Date(Date.UTC(anchor.getUTCFullYear() + amount, 0, 1)) : period === 'month' ? new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + amount, 1)) : new Date(anchor.getTime() + amount * (period === 'week' ? 7 : 1) * 86400000)
    await load()
  }
  const toggle = iconButton(settings.enabled ? 'disable' : 'record', async () => { settings = await p.rt.call('activity.configure', { enabled: !settings.enabled, retentionDays: 30, idleSeconds: 60 }); toggle.title = t(settings.enabled ? 'disable' : 'record'); toggle.classList.toggle('active', settings.enabled); await load() }, 'usage', settings.enabled ? 'active' : '')
  toggle.title = t('usageNote')
  p.root.append(el('div', 'usage-overview', periods, el('div', 'usage-total-row', total, toggle), el('div', 'month-heading', label, iconButton('previous', () => shift(-1), 'left'), iconButton('next', () => shift(1), 'right')), average, heatmap), list)
  drawPeriods(); p.cleanup(() => { ++generation })
  if (settings.errorCode) throw new Error(settings.errorCode)
  await load()
}
