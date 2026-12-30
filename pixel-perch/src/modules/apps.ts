import type { ElyaDesktopApplication, ElyaDesktopWindow } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, el, empty, input, report, toast } from '../dom'
import { glyph, iconButton } from '../icons'
import { language, t } from '../i18n'
import { object, strings } from '../store'
import { Artwork } from '../artwork'

interface Recent { id: string; name: string; kind: 'apps' | 'files' }
const validRecents = (value: unknown): value is Recent[] => Array.isArray(value) && value.length <= 32 && value.every(item => object(item) && typeof item.id === 'string' && typeof item.name === 'string' && ['apps', 'files'].includes(String(item.kind)))
export async function applications(p: Panel, mode: 'search' | 'start' | 'dock') {
  let pins = await p.store.read('pins', strings, [])
  let recent = await p.store.read('recent', validRecents, [])
  if (!p.alive) return
  let showRecent = true
  let windows: ElyaDesktopWindow[] = []
  let kind: 'apps' | 'files' | 'windows' = 'apps'
  let generation = 0, pinGeneration = 0, offset = 0, debounce = 0
  const query = input('search', t('search'))
  const list = el('div', mode === 'start' ? 'start-recent' : 'search-results')
  const pinned = el('div', 'pinned-grid')
  const label = el('span', 'section-label', t(recent.length ? 'recent' : 'apps'))
  const categories = el('div', 'segments')
  const icons = new Map<string, string>()
  const populateIcon = async (app: ElyaDesktopApplication, target: HTMLElement) => {
    if (!p.rt.supports('apps.icon')) return
    try {
      let data = icons.get(app.id)
      if (!data) { const image = await p.rt.call('apps.icon', { id: app.id }); if (image) { data = `data:${image.mime};base64,${image.dataBase64}`; if (icons.size >= 64) icons.delete(icons.keys().next().value!); icons.set(app.id, data) } }
      if (data && p.alive && target.isConnected) { const img = el('img'); img.src = data; img.alt = ''; await img.decode(); if (p.alive && target.isConnected) target.replaceChildren(img) }
    } catch (error) { if (p.alive) report(error) }
  }
  const remember = async (item: Recent) => { recent = [item, ...recent.filter(value => value.id !== item.id || value.kind !== item.kind)].slice(0, 10); await p.store.write('recent', recent) }
  const removeRecent = async (id: string) => { const next = recent.filter(item => item.id !== id); await p.store.write('recent', next); recent = next; await load() }
  const launch = async (app: ElyaDesktopApplication) => {
    const running = windows.find(window => window.app.toLocaleLowerCase().replace(/\.exe$/, '') === app.name.toLocaleLowerCase().replace(/\.app$/, ''))
    const result = running ? await p.rt.call('windows.act', { id: running.id, action: 'activate' }) : await p.rt.call('apps.launch', { id: app.id })
    if (!result.accepted) throw new Error('WEB_PET_DESKTOP_FAILED')
    await remember({ id: app.id, name: app.name, kind: 'apps' })
  }
  const appRow = (app: ElyaDesktopApplication) => {
    const logo = el('span', 'app-icon', glyph('apps', 24))
    const open = button('', () => launch(app), 'app-launch', true); open.append(logo, el('span', '', app.name)); open.title = app.name
    const cell = el('div', 'app-cell', open); cell.dataset.appName = app.name
    if (!p.rt.auxiliary || mode === 'start') cell.append(iconButton(pins.includes(app.id) ? 'unpin' : 'pin', async () => {
      const fresh = await p.store.read('pins', strings, [])
      const next = fresh.includes(app.id) ? fresh.filter(id => id !== app.id) : [...fresh, app.id]
      if (next.length > 32) throw new Error('WEB_PET_STORAGE_LIMIT')
      await p.store.write('pins', next); pins = next; await paintPins(); await load()
    }, 'pin'))
    return { cell, logo, app }
  }
  const paintIcons = async (rows: ReturnType<typeof appRow>[]) => { for (let i = 0; i < rows.length && p.alive; i += 2) await Promise.all(rows.slice(i, i + 2).map(row => populateIcon(row.app, row.logo))) }
  const runningIndicators = () => {
    for (const cell of pinned.querySelectorAll<HTMLElement>('.app-cell')) {
      const running = windows.filter(w => w.app.toLocaleLowerCase().replace(/\.exe$/, '') === cell.dataset.appName?.toLocaleLowerCase().replace(/\.app$/, ''))
      cell.classList.toggle('running', !!running.length); cell.classList.toggle('foreground', running.some(w => w.foreground))
    }
  }
  const paintPins = async () => {
    const token = ++pinGeneration
    const rows: ReturnType<typeof appRow>[] = []
    for (const id of pins) { try { rows.push(appRow(await p.rt.call('apps.get', { id }))) } catch (error) { if (p.alive) report(error) } }
    if (!p.alive || token !== pinGeneration) return
    pinned.replaceChildren(...rows.map(row => row.cell)); if (!pins.length) pinned.append(empty()); runningIndicators(); void paintIcons(rows)
  }
  const fileRow = (file: { id: string; name: string }, recentItem = false) => {
    const open = button('', async () => { if (!(await p.rt.call('files.open', { id: file.id })).completed) throw new Error('WEB_PET_DESKTOP_FAILED'); await remember({ ...file, kind: 'files' }) }, 'app-launch', true)
    open.append(el('span', 'app-icon', glyph('documents', 21)), el('span', '', file.name)); open.title = file.name
    const cell = el('div', 'app-cell', open)
    const reveal = iconButton('reveal', async () => { if (!(await p.rt.call('files.reveal', { id: file.id })).completed) throw new Error('WEB_PET_DESKTOP_FAILED') }, 'files', 'file-reveal')
    cell.append(reveal)
    if (recentItem) cell.append(iconButton('remove', () => removeRecent(file.id), 'close'))
    return cell
  }
  const load = async (append = false) => {
    if (mode === 'dock') return
    const token = ++generation, search = query.value.trim(), category = kind
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    const matchingRecent = recent.filter(item => item.kind === category).slice(0, 10)
    clearRecent.hidden = !recent.length || !!search || !showRecent
    label.textContent = t(!search && showRecent && matchingRecent.length ? 'recent' : category)
    if (!search && showRecent && matchingRecent.length) {
      const rows: ReturnType<typeof appRow>[] = [], nodes: HTMLElement[] = []
      for (const item of matchingRecent) {
        if (item.kind === 'files') nodes.push(fileRow(item, true))
        else { const app = appRow({ id: item.id, name: item.name, bundleId: null }); app.cell.append(iconButton('remove', () => removeRecent(item.id), 'close')); rows.push(app); nodes.push(app.cell) }
      }
      if (!p.alive || token !== generation) return
      list.replaceChildren(...nodes); void paintIcons(rows); return
    }
    if (category === 'windows') {
      const result = await p.rt.call('windows.get', {})
      if (!p.alive || token !== generation) return
      const found = result.windows.filter(w => `${w.title} ${w.app}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
      list.replaceChildren(...found.map(w => { const open = button('', async () => { if (!(await p.rt.call('windows.act', { id: w.id, action: 'activate' })).accepted) throw new Error('WEB_PET_DESKTOP_FAILED') }, 'app-launch', true); open.append(glyph('start', 18), el('span', '', w.title || w.app)); return el('div', 'app-cell', open) }))
      if (!found.length) list.append(empty()); return
    }
    const page = category === 'apps' ? await p.rt.call('apps.list', { query: search, offset, limit: 12 }) : await p.rt.call('files.list', { query: search, offset, limit: 12 })
    if (!p.alive || token !== generation) return
    if (category === 'apps') { const rows = (page.items as ElyaDesktopApplication[]).map(appRow); list.append(...rows.map(row => row.cell)); void paintIcons(rows) }
    else list.append(...page.items.map(file => fileRow(file)))
    if (page.hasMore) list.append(button('more', async () => { offset += 12; await load(true) }, 'more'))
    if (!page.total) list.append(empty())
  }
  const drawCategories = () => categories.replaceChildren(...(['apps', 'files', 'windows'] as const).map(key => button(key, async () => { clearTimeout(debounce); kind = key; offset = 0; showRecent = true; drawCategories(); await load() }, kind === key ? 'active' : '')))
  query.addEventListener('input', () => { ++generation; list.replaceChildren(); clearTimeout(debounce); debounce = window.setTimeout(() => { offset = 0; void load().catch(report) }, 160) })
  query.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.isComposing) return
    e.preventDefault(); clearTimeout(debounce); offset = 0
    const pending = load(), revision = generation
    const reveal = e.ctrlKey || e.metaKey
    void pending.then(() => { if (p.alive && revision === generation) list.querySelector<HTMLButtonElement>(reveal && kind === 'files' ? '.file-reveal' : '.app-launch')?.click() }).catch(report)
  })
  const clearRecent = iconButton('clear', async () => { await p.store.write('recent', []); recent = []; await load() }, 'remove')
  if (mode === 'search') {
    const tools = el('div', 'search-heading', label, categories, clearRecent, iconButton('refresh', async () => { await p.rt.call('apps.refresh', {}); offset = 0; await load() }))
    p.root.append(el('div', 'pill-input', glyph('search'), query), tools, list); drawCategories()
  } else if (mode === 'dock') {
    const clock = el('div', 'dock-clock')
    const tick = () => { const now = new Date(); clock.replaceChildren(el('time', '', now.toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' })), el('small', '', now.toLocaleDateString(language()))) }
    const timer = window.setInterval(tick, 1000); p.cleanup(() => clearInterval(timer)); tick()
    p.root.append(iconButton('start', () => p.context.openSurface('start'), 'start'), iconButton('search', () => p.context.openSurface('search')), el('i', 'dock-separator'), pinned, el('i', 'dock-separator'), clock)
  } else {
    const greeting = el('strong'), clock = el('time', 'start-time'), date = el('span', 'muted')
    const tick = () => { const now = new Date(); clock.textContent = now.toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }); date.textContent = now.toLocaleDateString(language(), { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) }
    const timer = window.setInterval(tick, 1000); p.cleanup(() => clearInterval(timer)); tick()
    const music = el('div', 'start-music', glyph('music', 26), el('span', 'muted', t('noMusic')))
    const cover = el('div', 'start-cover')
    const artwork = new Artwork(p, image => { cover.replaceChildren(...(image ? [image] : [])); music.classList.toggle('has-art', !!image) })
    const account = await p.rt.call('session.get', {})
    greeting.textContent = `${t('greeting')}, ${account.userName}`
    const powers = el('div', 'power-menu'); powers.hidden = true
    powers.append(...account.actions.filter(action => action.available).map(action => button(action.id, async () => { const result = await p.rt.call('session.request', { action: action.id }); toast(t(result.accepted ? 'accepted' : 'cancelled')); powers.hidden = true })))
    const pinSection = el('div', 'start-pins', el('div', 'start-section-heading', el('strong', '', t('pinned')), button('apps', () => { query.value = ''; showRecent = false; offset = 0; void load().catch(report); query.focus() }, 'subtle')), pinned)
    p.root.append(el('div', 'start-dashboard', el('div', 'start-greeting', greeting, clock, date), music), el('div', 'start-columns', pinSection, el('div', 'start-recent-section', el('div', 'start-section-heading', label), list)), el('div', 'start-footer', glyph('account', 26), el('div', 'pill-input', glyph('search', 16), query), iconButton('settings', async () => { await p.rt.call('system.openSettings', { page: 'apps' }) }, 'controls'), iconButton('account', () => { powers.hidden = !powers.hidden }, 'power')), powers)
    if (p.rt.supports('media.get')) {
      const paintMedia = (snapshot: Awaited<ReturnType<typeof p.rt.call<'media.get'>>>) => {
        const session = snapshot.sessions.find(s => s.state === 'playing') ?? snapshot.sessions[0]
        if (!p.alive) return
        artwork.update(session)
        if (!session) { music.replaceChildren(glyph('music', 26), el('span', 'muted', t('noMusic'))); return }
        music.replaceChildren(cover, el('strong', '', session.title || session.app), el('small', 'muted', session.artist), el('div', 'toolbar', ...(['previous', session.state === 'playing' ? 'pause' : 'play', 'next'] as const).filter(action => session.commands.includes(action)).map(action => iconButton(action, async () => { if (!(await p.rt.call('media.control', { id: session.id, action })).accepted) throw new Error('WEB_PET_DESKTOP_FAILED') }))))
      }
      paintMedia(await p.rt.call('media.get', {})); await p.watch('media.get', paintMedia)
    }
  }
  p.cleanup(() => { ++generation; ++pinGeneration; clearTimeout(debounce) })
  if (mode !== 'search') {
    await paintPins()
    let reading = false
    const timer = window.setInterval(() => { if (reading || !p.alive) return; reading = true; void p.store.read('pins', strings, []).then(async next => { if (JSON.stringify(next) !== JSON.stringify(pins)) { pins = next; await paintPins() } }).catch(report).finally(() => { reading = false }) }, 3000)
    p.cleanup(() => clearInterval(timer))
  }
  if (p.rt.supports('windows.get')) {
    windows = (await p.rt.call('windows.get', {})).windows
    runningIndicators()
    await p.watch('windows.get', value => { windows = value.windows; runningIndicators() })
  }
  await load()
}
