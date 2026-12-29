import type { ElyaPetApi } from '../sdk/elya-mini-app'
import { Runtime } from './runtime'
import { Store, strings } from './store'
import { Context, Panel } from './panel'
import { button, el, hit, note, report, toast } from './dom'
import { glyph, iconButton } from './icons'
import { language, locale, t, type TextKey } from './i18n'
import { ClipboardHistory } from './clipboard'
import { processes, notifications } from './modules/desktop'
import { controls } from './modules/controls'
import { applications } from './modules/apps'
import { media } from './modules/music'
import { tasks, notes, usage } from './modules/personal'
import { shelf, conversion } from './modules/files'
import { calendar } from './modules/calendar-view'
import { history } from './modules/history'
import { widgets } from './modules/widgets'
import { followBackdrop } from './backdrop'

const api = (window as unknown as { elyaPet?: ElyaPetApi }).elyaPet
const root = document.getElementById('app')!
if (!api) root.append(hit(el('div', 'island', t('noHost'))))
else boot(api).catch(report)

async function boot(api: ElyaPetApi) {
  const rt = new Runtime(api)
  await rt.load()
  locale(api.locale ?? 'en')
  document.documentElement.lang = language()
  const store = new Store(api.storage)
  await store.namespace()
  const clips = new ClipboardHistory(rt, store)
  if (!rt.auxiliary) await clips.load().catch(report)
  let current: TextKey = rt.auxiliary === 'dock' ? 'dock' : rt.auxiliary === 'start' ? 'start' : 'search'
  if (!rt.auxiliary) current = 'music'
  let expanded = !!rt.auxiliary
  let panel: Panel | null = null
  let musicTitle = ''
  let musicPlaying = false
  let suppress = false
  let subscribing: Promise<void> = Promise.resolve()
  let background = new AbortController()
  let subscriptionGeneration = 0
  const surfaces = new Map<string, { id: string; displayId: string; x: number; y: number; width: number; height: number; visible: boolean }>()
  const openingSurfaces = new Set<string>()
  const shortcuts = new Map<string, TextKey>()
  const shell = hit(el('section', 'island'))
  const shoulderLeft = el('i', 'shoulder left')
  const shoulderRight = el('i', 'shoulder right')
  const header = hit(el('header', 'island-header'))
  const clock = el('time', 'clock')
  const date = el('span', 'closed-date')
  const status = el('span', 'island-status')
  const waveform = el('span', 'equalizer', ...Array.from({ length: 5 }, () => el('i')))
  const nav = hit(el('nav', 'navigation'), 'drag')
  nav.setAttribute('aria-label', 'PixelPerch'); nav.setAttribute('role', 'tablist')
  const content = hit(el('div', 'content'))
  shell.append(shoulderLeft, shoulderRight, header, nav, content); root.append(shell)
  const stopBackdrop = followBackdrop(api, shell)
  const tabs: TextKey[] = ['music', 'search', 'ai', 'calendar', 'tasks', 'notes', 'widgets', 'convert', 'shelf', 'processes', 'usage', 'clipboard', 'notifications', 'controls']
  let hoverTimer = 0, closeTimer = 0, switchTimer = 0
  const expand = () => { if (!expanded) { expanded = true; repaint() } }
  const collapse = () => { if (expanded && !rt.auxiliary) { expanded = false; repaint() } }
  shell.addEventListener('pointerenter', () => { clearTimeout(closeTimer); if (!rt.auxiliary) hoverTimer = window.setTimeout(expand, 250) })
  shell.addEventListener('pointerleave', () => { clearTimeout(hoverTimer); if (!rt.auxiliary) closeTimer = window.setTimeout(() => { if (!shell.contains(document.activeElement)) collapse() }, 350) })
  shell.addEventListener('focusout', () => { clearTimeout(closeTimer); closeTimer = window.setTimeout(() => { if (!shell.matches(':hover') && !shell.contains(document.activeElement)) collapse() }, 350) })
  shell.addEventListener('dragover', event => {
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault(); clearTimeout(closeTimer); clearTimeout(hoverTimer)
    event.dataTransfer.dropEffect = 'copy'; shell.classList.add('file-drag-over')
    if (!expanded) { current = 'shelf'; suppress = false; expand() }
  })
  shell.addEventListener('dragleave', event => {
    if (!(event.relatedTarget instanceof Node) || !shell.contains(event.relatedTarget)) shell.classList.remove('file-drag-over')
  })
  shell.addEventListener('drop', event => {
    shell.classList.remove('file-drag-over')
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    const files = Array.from(event.dataTransfer.files)
    if (!files.length) return
    void rt.importFiles(files).then(async result => {
      const ids = [...new Set([...(await store.read('shelf', strings, [])), ...result.items.map(file => file.id)])]
      if (ids.length > 100) throw new Error('WEB_PET_STORAGE_LIMIT')
      await store.write('shelf', ids)
      if (!rt.disposed) { current = 'shelf'; expanded = true; repaint() }
    }).catch(report)
  })
  header.addEventListener('click', expand)
  header.tabIndex = 0; header.setAttribute('role', 'button'); header.setAttribute('aria-label', t('expand'))
  header.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); expand() } })
  let wheel = 0
  nav.addEventListener('wheel', event => { event.preventDefault(); const delta = event.deltaY || event.deltaX; if (Math.sign(wheel) !== Math.sign(delta)) wheel = 0; wheel += delta; if (Math.abs(wheel) >= 80) { const step = Math.sign(wheel); wheel = 0; context.navigate(tabs[Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(current) + step))]) } }, { passive: false })
  let boundsBusy = false
  let boundsPending = false
  const applyBounds = async () => {
    if (rt.auxiliary || !api.placement || rt.disposed || rt.paused || !api.permissions.includes('hostInteraction')) return
    if (boundsBusy) { boundsPending = true; return }
    boundsBusy = true
    try { const r = shell.getBoundingClientRect(); await api.placement.setBounds({ x: r.x, y: r.y, width: r.width, height: r.height }) }
    catch (e) { report(e) }
    finally { boundsBusy = false; if (boundsPending) { boundsPending = false; void applyBounds() } }
  }
  const observer = new ResizeObserver(() => { void applyBounds() }); observer.observe(shell)
  const context: Context = {
    runtime: rt, store,
    navigate: name => {
      if (current === name && expanded) return
      current = name; expanded = true; suppress = false
      clearTimeout(switchTimer)
      content.classList.add('switching')
      switchTimer = window.setTimeout(() => { repaint(); content.classList.remove('switching') }, api.settings.reduceMotion === true ? 0 : 90)
    },
    openSurface: async name => {
      if (openingSurfaces.has(name)) return
      openingSurfaces.add(name)
      try {
      const existing = surfaces.get(name)
      if (existing) { await rt.call('surfaces.close', { id: existing.id }); surfaces.delete(name); return }
      const { displays } = await rt.call('presentation.displays', {})
      const requested = String(api.settings.displayId ?? '')
      const display = displays.find(d => d.id === requested) ?? displays.find(d => d.primary)
      if (!display) throw new Error('WEB_PET_DESKTOP_NOT_FOUND:display')
      const width = Math.min(name === 'dock' ? 660 : name === 'search' ? 560 : 640, display.workArea.width)
      const height = Math.min(name === 'dock' ? 78 : name === 'search' ? 260 : 486, display.workArea.height)
      const bounds = { displayId: display.id, x: Math.round(display.workArea.x + (display.workArea.width - width) / 2), y: Math.round(display.workArea.y + (name === 'dock' ? display.workArea.height - height : 20)), width, height, visible: true }
      const opened = await rt.call('surfaces.open', { name, ...bounds })
      if (rt.paused || rt.disposed) { await api.desktop.call('surfaces.close', { id: opened.id }); return }
      surfaces.set(name, { id: opened.id, ...bounds })
      } finally { openingSurfaces.delete(name) }
    },
  }
  const mounts: Partial<Record<TextKey, (panel: Panel) => Promise<void>>> = {
    music: media, search: p => applications(p, 'search'), calendar, tasks, notes, shelf, widgets,
    convert: conversion, processes, usage, clipboard: p => history(p, clips), notifications,
    controls, dock: p => applications(p, 'dock'), start: p => applications(p, 'start'),
    ai: async p => {
      p.root.classList.add('ai-panel')
      const open = button('ai', () => api.requestHostAction('open-chat'), 'ai-launch')
      open.prepend(glyph('ai', 30)); p.root.append(open)
    },
  }
  function updateClosed() {
    const now = new Date()
    clock.textContent = now.toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' })
    date.textContent = now.toLocaleDateString(language(), { month: 'short', day: 'numeric' })
    status.textContent = musicTitle
    clock.hidden = date.hidden = !!musicTitle
    status.hidden = waveform.hidden = !musicTitle
    waveform.classList.toggle('playing', musicPlaying)
    shell.classList.toggle('has-media', !!musicTitle && !expanded)
  }
  function repaint() {
    panel?.dispose(); panel = null
    header.replaceChildren(clock, date, waveform, status)
    shell.classList.toggle('expanded', expanded)
    shell.classList.toggle('slim', suppress && !expanded)
    shell.classList.toggle('auxiliary', !!rt.auxiliary)
    shell.classList.toggle('dock-surface', rt.auxiliary === 'dock')
    shell.classList.toggle('start-surface', rt.auxiliary === 'start')
    shell.classList.toggle('reduced-motion', api.settings.reduceMotion === true)
    header.hidden = expanded; nav.hidden = !expanded || !!rt.auxiliary; content.hidden = !expanded
    nav.replaceChildren(...tabs.map(key => { const b = iconButton(key, () => context.navigate(key), key, key === current ? 'active' : ''); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(key === current)); return b }))
    updateClosed()
    if (expanded && rt.paused) content.replaceChildren(note('securityNote'), button('resume', resume))
    else if (expanded) {
      const next = new Panel(context); panel = next; next.root.classList.add(`${current}-panel`); content.replaceChildren(next.root)
      const mount = mounts[current]
      if (mount) mount(next).catch(e => { if (next.alive) report(e) })
    } else content.replaceChildren()
  }
  const clockTimer = window.setInterval(updateClosed, 1000)
  const keydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !rt.auxiliary) { (document.activeElement as HTMLElement | null)?.blur(); collapse() }
    if (event.target instanceof HTMLElement && nav.contains(event.target) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); context.navigate(tabs[Math.max(0, Math.min(tabs.length - 1, tabs.indexOf(current) + (event.key === 'ArrowRight' ? 1 : -1)))]) }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); context.navigate('search') }
  }
  document.addEventListener('keydown', keydown)
  async function releaseNative() {
    const ids = [...shortcuts.keys()]
    const windows = [...surfaces.values()]
    shortcuts.clear(); surfaces.clear()
    const results = await Promise.allSettled([
      ...ids.map(id => api.desktop.call('shortcuts.release', { id })),
      ...windows.map(surface => api.desktop.call('surfaces.close', { id: surface.id })),
    ])
    for (const result of results) if (result.status === 'rejected') report(result.reason)
  }
  async function releaseShortcuts() {
    const ids = [...shortcuts.keys()]
    shortcuts.clear()
    const results = await Promise.allSettled(ids.map(id => api.desktop.call('shortcuts.release', { id })))
    for (const result of results) if (result.status === 'rejected') report(result.reason)
  }
  async function resume() {
    await rt.load()
    rt.paused = false
    if (!rt.auxiliary) await clips.load()
    await subscribeBackground()
    repaint()
    await applyBounds()
  }
  function subscribeBackground() {
    const generation = ++subscriptionGeneration
    background.abort()
    background = new AbortController()
    const signal = background.signal
    panel?.dispose()
    const work = async () => {
      await rt.clear()
      await releaseNative()
      if (generation !== subscriptionGeneration || rt.paused || rt.disposed) return
      repaint()
      const watch = async <K extends Parameters<Runtime['supports']>[0]>(name: K, start: () => Promise<unknown>) => {
        if (signal.aborted || !rt.supports(name)) return
        try { await start() } catch (e) { if (!signal.aborted) report(e) }
      }
      await watch('surfaces.get', () => rt.watch('surfaces.get', snapshot => { for (const [name, surface] of surfaces) { const state = snapshot.surfaces.find(s => s.id === surface.id); if (state?.closed) { surfaces.delete(name); void api.desktop.call('surfaces.close', { id: surface.id }).catch(report) } } }))
      if (rt.auxiliary) return
      await watch('media.get', () => rt.watch('media.get', snapshot => { const session = snapshot.sessions.find(s => s.state === 'playing'); musicTitle = session?.title ?? ''; musicPlaying = !!session; updateClosed() }))
      if (api.settings.clipboardHistory !== false) await watch('clipboard.get', () => rt.watch('clipboard.get', snapshot => clips.capture(snapshot)))
      await watch('activity.get', () => rt.watch('activity.get', snapshot => { const next = api.settings.hideFullscreen === true && snapshot.fullscreen; if (next !== suppress) { suppress = next; if (next) expanded = false; repaint() } }))
      let previousVolume: number | null = null
      await watch('audio.get', () => rt.watch('audio.get', snapshot => { const device = snapshot.devices.find(d => d.isDefault); if (device?.volume !== null && device?.volume !== undefined) { if (previousVolume !== null && previousVolume !== device.volume && api.settings.statusPopups !== false) toast(`${t('volume')} ${Math.round(device.volume * 100)}%`); previousVolume = device.volume } }))
      await watch('notifications.events', () => rt.watch('notifications.events', event => { if (event.kind === 'received' && api.settings.statusPopups !== false) toast(`${event.notification.appName} · ${event.notification.title}`) }))
      if (api.settings.shortcuts === true) await watch('shortcuts.acquire', async () => {
        let resolveReady!: () => void
        let rejectReady!: (error: Error) => void
        const ready = new Promise<void>((resolve, reject) => { resolveReady = resolve; rejectReady = reject })
        void ready.catch(() => undefined)
        const abort = () => rejectReady(new Error('WEB_PET_DESKTOP_CANCELLED'))
        const timer = window.setTimeout(() => rejectReady(new Error('WEB_PET_DESKTOP_FAILED:shortcuts-ready')), 5000)
        signal.addEventListener('abort', abort, { once: true })
        let stop: (() => Promise<void>) | undefined
        try {
          stop = await rt.watch('shortcuts.events', event => {
            if (event.kind === 'ready') resolveReady()
            else if (!signal.aborted) { const name = shortcuts.get(event.id); if (name) context.navigate(name) }
          }, error => { rejectReady(error); report(error); releaseShortcuts().catch(report) })
          await ready
          for (const [key, tab] of [['Space', 'search'], ['V', 'clipboard']] as const) {
            if (signal.aborted) return
            const result = await rt.call('shortcuts.acquire', { key, modifiers: ['alt', 'shift'] })
            if (result.acquired && signal.aborted) await api.desktop.call('shortcuts.release', { id: result.id })
            else if (result.acquired) shortcuts.set(result.id, tab)
            else toast(`${t('shortcutConflict')} · Alt+Shift+${key}`)
          }
        } catch (e) { await stop?.(); await releaseShortcuts(); throw e }
        finally { clearTimeout(timer); signal.removeEventListener('abort', abort) }
      })
    }
    subscribing = subscribing.catch(report).then(work)
    return subscribing
  }
  let permissions = api.permissions.join(',')
  api.onPermissionsChange(() => {
    const next = api.permissions.join(',')
    if (permissions === next) return
    permissions = next
    ++subscriptionGeneration
    background.abort(); rt.paused = true
    clips.cancel()
    rt.clear().catch(report); releaseNative().catch(report); panel?.dispose(); repaint()
    toast(t('resume'))
  })
  api.onLocaleChange(next => { locale(next); document.documentElement.lang = next; repaint() })
  let backgroundSettings = JSON.stringify([api.settings.clipboardHistory, api.settings.shortcuts])
  api.onSettingsChange(() => {
    shell.classList.toggle('reduced-motion', api.settings.reduceMotion === true)
    const next = JSON.stringify([api.settings.clipboardHistory, api.settings.shortcuts])
    if (next !== backgroundSettings) {
      backgroundSettings = next
      clips.cancel()
      if (!rt.paused && !rt.disposed) subscribeBackground().catch(report)
    }
  })
  api.onDispose(() => { stopBackdrop(); ++subscriptionGeneration; background.abort(); clips.cancel(); clearInterval(clockTimer); clearTimeout(hoverTimer); clearTimeout(closeTimer); clearTimeout(switchTimer); observer.disconnect(); document.removeEventListener('keydown', keydown); panel?.dispose(); rt.dispose().catch(report) })
  await subscribeBackground()
  if (!rt.auxiliary) {
    if (api.settings.topDock === true && api.placement) await api.placement.dock({ edge: 'top', visibleExtent: 30 })
  }
}
