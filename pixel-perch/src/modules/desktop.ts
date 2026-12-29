import type { ElyaDesktopSystemResources } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, confirmed, el, empty, input, percent, report, row, select } from '../dom'
import { glyph, iconButton } from '../icons'
import { bytes, language, t } from '../i18n'
import { strings } from '../store'

export async function processes(p: Panel) {
  const summary = el('div', 'process-summary')
  const query = input('search', t('search'))
  const sort = select(['cpu', 'memory', 'name'] as const, t, 'cpu')
  const list = el('div', 'list')
  let offset = 0, generation = 0, timer = 0
  let loading = false
  const load = async (append = false) => {
    const token = ++generation
    loading = true
    try {
      const page = await p.rt.call('processes.list', { query: query.value, sort: sort.value as 'cpu' | 'memory' | 'name', offset, limit: 20 })
      if (!p.alive || token !== generation) return
      if (!append) list.replaceChildren()
      list.querySelector('.more')?.remove()
      for (const process of page.items) {
        const end = process.canTerminate && confirmed('terminate', 'confirmTerminate', async () => {
          if (!(await p.rt.call('processes.terminate', { id: process.id })).terminated) throw new Error('WEB_PET_DESKTOP_FAILED')
          offset = 0; await load()
        })
        if (end) { end.className = 'icon-button process-end'; end.replaceChildren(glyph('close', 14)); end.title = t('terminate') }
        const item = el('article', 'process-row', el('span', 'process-icon', process.name.slice(0, 1)), el('span', 'process-name', process.name), el('span', '', percent(process.cpuPercent)), el('span', 'muted', bytes(process.memoryBytes)), end)
        item.title = `${process.name} · PID ${process.pid}`; list.append(item)
      }
      if (page.hasMore) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
      if (!page.total) list.append(empty())
    } finally { if (token === generation) loading = false }
  }
  const history: number[][] = Array.from({ length: 5 }, () => [])
  const paint = (snapshot: ElyaDesktopSystemResources) => {
    const memory = snapshot.systemMemoryTotalBytes ? snapshot.systemMemoryUsedBytes / snapshot.systemMemoryTotalBytes * 100 : 0
    const disk = snapshot.drives.reduce((n, d) => n + (d.readBytesPerSecond ?? 0) + (d.writeBytesPerSecond ?? 0), 0)
    const values = [snapshot.cpuPercent, memory, snapshot.gpuPercent, disk, snapshot.networkDownloadBytesPerSecond]
    const labels = [t('cpu'), t('memory'), t('gpu'), t('drives'), t('network')]
    const colors = ['#2be4ea', '#b58aff', '#71dd94', '#ffc95a', '#63b5ff']
    summary.replaceChildren(...values.map((value, index) => {
      const samples = history[index]; if (value !== null) { samples.push(value); if (samples.length > 40) samples.shift() }
      const chart = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); chart.setAttribute('viewBox', '0 0 80 23'); chart.setAttribute('aria-hidden', 'true')
      if (samples.length > 1) {
        const line = document.createElementNS(chart.namespaceURI, 'polyline'); line.setAttribute('fill', 'none'); line.setAttribute('stroke', colors[index]); line.setAttribute('stroke-width', '1.6')
        const max = index < 3 ? 100 : Math.max(1, ...samples)
        line.setAttribute('points', samples.map((v, i) => `${i * 78 / (samples.length - 1) + 1},${22 - Math.min(1, v / max) * 20}`).join(' ')); chart.append(line)
      }
      return el('div', 'process-stat', el('div', '', el('small', 'muted', labels[index]), el('strong', '', index < 3 ? percent(value) : value === null ? t('unknown') : `${bytes(value)}/s`)), chart)
    }))
  }
  p.root.append(summary, el('div', 'form', el('div', 'pill-input', glyph('search', 12), query), sort, iconButton('refresh', async () => { offset = 0; await load() })), list)
  query.addEventListener('input', () => { ++generation; clearTimeout(timer); timer = window.setTimeout(() => { offset = 0; void load().catch(report) }, 200) })
  sort.addEventListener('change', () => { offset = 0; void load().catch(report) })
  p.cleanup(() => { ++generation; clearTimeout(timer) })
  await load()
  if (p.rt.supports('system.resources')) { paint(await p.rt.call('system.resources', {})); await p.watch('system.resources', paint) }
  if (p.rt.supports('processes.changed')) await p.watch('processes.changed', () => { if (!loading && offset === 0 && !list.contains(document.activeElement)) void load().catch(report) })
}

export async function notifications(p: Panel) {
  let read = await p.store.read('readNotifications', strings, [])
  const query = input('search', t('apps'))
  const list = el('div', 'list')
  let offset = 0, generation = 0, timer = 0
  const load = async (append = false) => {
    const token = ++generation
    const page = await p.rt.call('notifications.list', { app: query.value, offset, limit: 20 })
    if (!p.alive || token !== generation) return
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    const groups = new Map<string, HTMLElement>()
    for (const item of page.items) {
      let group = groups.get(item.appName)
      if (!group) { group = el('section', 'notification-group', el('h3', '', glyph('notifications', 13), item.appName)); groups.set(item.appName, group); list.append(group) }
      const entry = row(item.title || item.appName, item.body, !read.includes(item.id) && iconButton('markRead', async () => { const next = [...read, item.id].slice(-200); await p.store.write('readNotifications', next); read = next; offset = 0; await load() }, 'check'))
      entry.append(el('time', 'caption muted', new Date(item.arrivalTime).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' })))
      entry.classList.toggle('read', read.includes(item.id)); group.append(entry)
    }
    if (page.hasMore) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
    if (!page.total) list.append(empty())
  }
  const information = iconButton('notifications', () => { const existing = p.root.querySelector('.notification-info'); if (existing) { existing.remove(); return } p.root.append(el('p', 'note muted notification-info', t('notifyNote'))) }, 'more')
  p.root.append(el('div', 'form', query, iconButton('refresh', async () => { offset = 0; await load() }), information), list)
  query.addEventListener('input', () => { ++generation; clearTimeout(timer); timer = window.setTimeout(() => { offset = 0; void load().catch(report) }, 200) })
  p.cleanup(() => { ++generation; clearTimeout(timer) })
  await load()
  if (p.rt.supports('notifications.events')) await p.watch('notifications.events', event => { if (event.kind === 'received') { offset = 0; void load().catch(report) } })
}
