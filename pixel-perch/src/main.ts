import type { ElyaPetApi } from '../sdk/elya-mini-app'
import { Runtime } from './runtime'
import { Store } from './store'
import { Context, Panel } from './panel'
import { button, el, field, hit, note, report, select, toast } from './dom'
import { language, locale, t, type TextKey } from './i18n'
import { ClipboardHistory } from './clipboard'
import { media, applications, processes, controls, notifications, resources } from './modules/desktop'
import { tasks, notes, usage } from './modules/personal'
import { shelf, conversion } from './modules/files'
import { calendar } from './modules/calendar-view'
import { history } from './modules/history'
import { widgets } from './modules/widgets'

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
  let current: TextKey = rt.auxiliary === 'dock' ? 'dock' : rt.auxiliary === 'start' ? 'start' : rt.auxiliary === 'search' ? 'search' : 'home'
  let expanded = !!rt.auxiliary
  let panel: Panel | null = null
  let musicTitle = ''
  let suppress = false
  let subscribing: Promise<void> = Promise.resolve()
  let background = new AbortController()
  let subscriptionGeneration = 0
  const surfaces = new Map<string, { id: string; displayId: string; x: number; y: number; width: number; height: number; visible: boolean }>()
  const shortcuts = new Map<string, TextKey>()
  const shell = hit(el('section', 'island'), 'drag')
  const header = hit(el('header', 'island-header'), 'drag')
  const clock = el('time', 'clock')
  const status = el('span', 'island-status')
  const mark = el('span', 'brand-dot')
  const title = el('span', 'wordmark', 'PixelPerch')
  const toggle = button(expanded ? 'collapse' : 'expand', () => { suppress = false; expanded = !expanded; repaint() }, 'icon-button')
  const nav = hit(el('nav', 'navigation'))
  const content = hit(el('div', 'content'))
  const footer = hit(el('footer', 'footer'))
  shell.append(header, nav, content, footer); root.append(shell)
  const tabs: TextKey[] = ['home', 'music', 'search', 'calendar', 'tasks', 'notes', 'shelf', 'widgets', 'convert', 'processes', 'usage', 'clipboard', 'notifications', 'controls', 'dock', 'start']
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
    navigate: name => { current = name; expanded = true; suppress = false; repaint() },
    openSurface: async name => {
      if (rt.auxiliary) throw new Error('WEB_PET_DESKTOP_UNAVAILABLE')
      const existing = surfaces.get(name)
      if (existing) { await rt.call('surfaces.close', { id: existing.id }); surfaces.delete(name); return }
      const { displays } = await rt.call('presentation.displays', {})
      const requested = String(api.settings.displayId ?? '')
      const display = displays.find(d => d.id === requested) ?? displays.find(d => d.primary)
      if (!display) throw new Error('WEB_PET_DESKTOP_NOT_FOUND:display')
      const width = Math.min(name === 'dock' ? 640 : 680, display.workArea.width)
      const height = Math.min(name === 'dock' ? 160 : 620, display.workArea.height)
      const bounds = { displayId: display.id, x: display.workArea.x + (display.workArea.width - width) / 2, y: display.workArea.y + (name === 'dock' ? display.workArea.height - height : 20), width, height, visible: true }
      const opened = await rt.call('surfaces.open', { name, ...bounds })
      if (rt.paused || rt.disposed) { await api.desktop.call('surfaces.close', { id: opened.id }); return }
      surfaces.set(name, { id: opened.id, ...bounds })
    },
  }
  const mounts: Partial<Record<TextKey, (panel: Panel) => Promise<void>>> = {
    music: media, search: p => applications(p, 'search'), calendar, tasks, notes, shelf, widgets,
    convert: conversion, processes, usage, clipboard: p => history(p, clips), notifications,
    controls, dock: p => applications(p, 'dock'), start: p => applications(p, 'start'),
    home: async p => {
      const actions = el('div', 'tile-grid')
      for (const key of ['music', 'search', 'tasks', 'calendar', 'shelf', 'convert'] as const) actions.append(button(key, () => context.navigate(key), 'tile'))
      p.root.append(actions)
      if (api.placement && api.permissions.includes('hostInteraction')) {
        const edge = select(['top', 'left', 'right', 'bottom'] as const, t, 'top')
        p.root.append(el('div', 'toolbar', edge, button('docking', () => api.placement!.dock({ edge: edge.value as 'top' | 'left' | 'right' | 'bottom', visibleExtent: 60 })), button('undock', () => api.placement!.undock())))
        if (rt.supports('presentation.displays')) {
          const { displays } = await rt.call('presentation.displays', {})
          if (!p.alive) return
          const target = select(displays.map(display => display.id), id => `${id}${displays.find(display => display.id === id)?.primary ? ' ★' : ''}`, displays.find(display => display.primary)?.id ?? '')
          p.root.append(el('div', 'toolbar', field('displayId', target), button('open', async () => {
            const display = displays.find(display => display.id === target.value)
            if (!display) throw new Error('WEB_PET_DESKTOP_NOT_FOUND:display')
            await api.placement!.undock()
            const state = await api.placement!.get()
            await api.placement!.moveTo({ x: display.workArea.x + (display.workArea.width - state.width) / 2, y: display.workArea.y + 20 })
          })))
        }
      }
      p.root.append(note('securityNote'))
      if (rt.supports('system.resources')) await resources(p)
    },
  }
  function repaint() {
    panel?.dispose(); panel = null
    header.replaceChildren(mark, title, clock, status, ...(rt.auxiliary ? [] : [toggle]))
    shell.classList.toggle('expanded', expanded)
    shell.classList.toggle('slim', suppress && !expanded)
    shell.classList.toggle('auxiliary', !!rt.auxiliary)
    shell.classList.toggle('dock-surface', rt.auxiliary === 'dock')
    toggle.textContent = expanded ? '−' : '+'; toggle.title = t(expanded ? 'collapse' : 'expand')
    title.hidden = !expanded && !!musicTitle; status.textContent = expanded ? t(current) : musicTitle
    nav.hidden = !expanded || !!rt.auxiliary; content.hidden = !expanded; footer.hidden = !expanded || !!rt.auxiliary
    nav.replaceChildren(...tabs.map(key => { const b = button(key, () => context.navigate(key), key === current ? 'active' : ''); b.setAttribute('aria-current', String(key === current)); return b }))
    footer.replaceChildren(button('ai', () => api.requestHostAction('open-chat')), button('resume', resume), el('span', 'muted', t('tooltip')))
    if (expanded && rt.paused) content.replaceChildren(note('securityNote'), button('resume', resume))
    else if (expanded) {
      const next = new Panel(context); panel = next; content.replaceChildren(next.root)
      const mount = mounts[current]
      if (mount) mount(next).catch(e => { if (next.alive) report(e) })
    } else content.replaceChildren()
  }
  const clockTimer = window.setInterval(() => { clock.textContent = new Date().toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }) }, 1000)
  const keydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !rt.auxiliary) { expanded = false; repaint() }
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
      if (rt.auxiliary) return
      const watch = async <K extends Parameters<Runtime['supports']>[0]>(name: K, start: () => Promise<unknown>) => {
        if (signal.aborted || !rt.supports(name)) return
        try { await start() } catch (e) { if (!signal.aborted) report(e) }
      }
      await watch('media.get', () => rt.watch('media.get', snapshot => { musicTitle = snapshot.sessions.find(s => s.state === 'playing')?.title ?? ''; if (!expanded) { status.textContent = musicTitle; title.hidden = !!musicTitle } }))
      if (api.settings.clipboardHistory !== false) await watch('clipboard.get', () => rt.watch('clipboard.get', snapshot => clips.capture(snapshot)))
      await watch('activity.get', () => rt.watch('activity.get', snapshot => { const next = api.settings.hideFullscreen === true && snapshot.fullscreen; if (next !== suppress) { suppress = next; if (next) expanded = false; repaint() } }))
      let previousVolume: number | null = null
      await watch('audio.get', () => rt.watch('audio.get', snapshot => { const device = snapshot.devices.find(d => d.isDefault); if (device?.volume !== null && device?.volume !== undefined) { if (previousVolume !== null && previousVolume !== device.volume && api.settings.statusPopups !== false) toast(`${t('volume')} ${Math.round(device.volume * 100)}%`); previousVolume = device.volume } }))
      await watch('notifications.events', () => rt.watch('notifications.events', event => { if (event.kind === 'received' && api.settings.statusPopups !== false) toast(`${event.notification.appName} · ${event.notification.title}`) }))
      await watch('surfaces.get', () => rt.watch('surfaces.get', snapshot => { for (const [name, surface] of surfaces) { const state = snapshot.surfaces.find(s => s.id === surface.id); if (state?.closed) surfaces.delete(name) } }))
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
  api.onDispose(() => { ++subscriptionGeneration; background.abort(); clips.cancel(); clearInterval(clockTimer); observer.disconnect(); document.removeEventListener('keydown', keydown); panel?.dispose(); rt.dispose().catch(report) })
  repaint()
  if (!rt.auxiliary) {
    await subscribeBackground()
    if (api.settings.topDock === true && api.placement) await api.placement.dock({ edge: 'top', visibleExtent: 60 })
  }
}
