import { Panel } from '../panel'
import { button, el, empty, field, hit, input, note, report, row, select, toast } from '../dom'
import { id, object } from '../store'
import { t } from '../i18n'
import { saveWithReminder } from '../schedule'

interface Task { id: string; text: string; completed: boolean; due: string }
interface Note { id: string; title: string; body: string; updated: string }
const validTasks = (v: unknown): v is Task[] => Array.isArray(v) && v.length <= 100 && v.every(x => object(x) && typeof x.id === 'string' && typeof x.text === 'string' && typeof x.completed === 'boolean' && typeof x.due === 'string')
const validNotes = (v: unknown): v is Note[] => Array.isArray(v) && v.length <= 24 && v.every(x => object(x) && typeof x.id === 'string' && typeof x.title === 'string' && typeof x.body === 'string' && typeof x.updated === 'string')

export async function tasks(p: Panel) {
  let items = await p.store.read('tasks', validTasks, [])
  const text = input('text', t('title')); text.maxLength = 180
  const due = input('datetime-local')
  const list = el('div', 'list')
  const save = async (next: Task[]) => {
    if (new TextEncoder().encode(JSON.stringify(next)).length > 60000) throw new Error('WEB_PET_STORAGE_LIMIT')
    await p.store.write('tasks', next); items = next; render()
  }
  const reminder = (item: Task) => item.due && !item.completed && Date.parse(item.due) > Date.now()
    ? { id: `task-${item.id}`, dueAt: item.due, intervalSeconds: 0, title: item.text, body: t('tasks') } : null
  let busy = false
  const mutate = async (action: () => Promise<void>) => {
    if (busy) throw new Error('WEB_PET_DESKTOP_BUSY')
    busy = true
    try { await action() } finally { busy = false }
  }
  const render = () => list.replaceChildren(...(items.length ? items.map(item => {
    const check = input('checkbox'); check.checked = item.completed
    check.addEventListener('change', () => { check.disabled = true; mutate(async () => {
      if (item.due && !check.checked && Date.parse(item.due) <= Date.now()) throw new Error('WEB_PET_DESKTOP_INVALID:due')
      const next = { ...item, completed: check.checked }
      const write = () => save(items.map(x => x.id === item.id ? next : x))
      if (item.due) await saveWithReminder(p.rt, `task-${item.id}`, reminder(item), reminder(next), write)
      else await write()
    }).catch(e => { check.checked = item.completed; report(e) }).finally(() => { check.disabled = false }) })
    const r = row(item.text, item.due ? new Date(item.due).toLocaleString() : '', button('remove', () => mutate(async () => {
      const write = () => save(items.filter(x => x.id !== item.id))
      if (item.due) await saveWithReminder(p.rt, `task-${item.id}`, reminder(item), null, write)
      else await write()
    })))
    r.prepend(check); r.classList.toggle('completed', item.completed); return r
  }) : [empty()]))
  p.root.append(el('div', 'form', text, due, button('add', () => mutate(async () => {
    if (!text.value.trim() || items.length >= 100) throw new Error('WEB_PET_DESKTOP_INVALID:task')
    const item: Task = { id: id(), text: text.value.trim(), completed: false, due: due.value ? new Date(due.value).toISOString() : '' }
    if (item.due && Date.parse(item.due) <= Date.now()) throw new Error('WEB_PET_DESKTOP_INVALID:due')
    if (item.due) await saveWithReminder(p.rt, `task-${item.id}`, null, reminder(item), () => save([...items, item]))
    else await save([...items, item])
    text.value = ''; due.value = ''
  }))), list)
  render()
}

export async function notes(p: Panel) {
  let items = await p.store.read('notes', validNotes, [])
  let selected: string | null = null
  const title = input('text', t('title')); title.maxLength = 100
  const body = hit(el('textarea')); body.placeholder = t('body'); body.maxLength = 1600; body.rows = 9
  const list = el('div', 'list')
  const render = () => list.replaceChildren(...items.map(item => row(item.title, new Date(item.updated).toLocaleString(), button('open', () => { selected = item.id; title.value = item.title; body.value = item.body }), button('remove', async () => { const next = items.filter(x => x.id !== item.id); await p.store.write('notes', next); items = next; if (selected === item.id) { selected = null; title.value = ''; body.value = '' } render() }))))
  p.root.append(el('div', 'toolbar', button('add', () => { selected = null; title.value = ''; body.value = ''; title.focus() }), button('save', async () => {
    if (!title.value.trim() || (!selected && items.length >= 24)) throw new Error('WEB_PET_STORAGE_LIMIT')
    const item: Note = { id: selected ?? id(), title: title.value.trim(), body: body.value, updated: new Date().toISOString() }
    const next = [item, ...items.filter(x => x.id !== item.id)]
    if (new TextEncoder().encode(JSON.stringify(next)).length > 60000) throw new Error('WEB_PET_STORAGE_LIMIT')
    await p.store.write('notes', next); items = next; selected = item.id; render(); toast(t('saved'))
  })), title, body, list)
  render()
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
  const from = input('date', '', new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10))
  const to = input('date', '', new Date().toISOString().slice(0, 10))
  const query = input('search', t('search'))
  const list = el('div', 'list')
  const total = el('strong', 'metric')
  let offset = 0
  const load = async (append = false) => {
    const page = await p.rt.call('activity.history', { from: from.value, to: to.value, query: query.value, offset, limit: 20 })
    if (!p.alive) return
    total.textContent = `${(page.totalMilliseconds / 3600000).toFixed(1)} h · UTC`
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    page.items.forEach(item => { const r = row(item.app, item.date, `${(item.milliseconds / 60000).toFixed(0)} min`); const bar = el('progress'); bar.max = Math.max(1, page.totalMilliseconds); bar.value = item.milliseconds; r.append(bar); list.append(r) })
    if (page.hasMore) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
    if (!page.total) list.append(empty())
  }
  const toggle = button(settings.enabled ? 'disable' : 'record', async () => { settings = await p.rt.call('activity.configure', { enabled: !settings.enabled, retentionDays: 30, idleSeconds: 60 }); toggle.textContent = t(settings.enabled ? 'disable' : 'record') })
  p.root.append(el('div', 'toolbar', toggle, total), note('usageNote'), el('div', 'form', field('from', from), field('to', to), query, button('refresh', async () => { offset = 0; await load() })), list)
  if (settings.errorCode) throw new Error(settings.errorCode)
  await load()
}
