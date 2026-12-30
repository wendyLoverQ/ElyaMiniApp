import type { ElyaPetApi } from '../sdk/elya-mini-app'
import { Runtime } from './runtime'
import { Store, strings } from './store'
import { Context, Panel } from './panel'
import { button, el, hit, note, report, toast } from './dom'
import { glyph, iconButton } from './icons'
import { language, locale, t, type TextKey } from './i18n'
import { ClipboardHistory } from './clipboard'
import { processes, notifications } from './modules/desktop'
import { controls, desktop } from './modules/controls'
import { applications } from './modules/apps'
import { media } from './modules/music'
import { tasks, notes, usage } from './modules/personal'
import { shelf, conversion } from './modules/files'
import { calendar } from './modules/calendar-view'
import { history } from './modules/history'
import { widgets } from './modules/widgets'
import { islandMotion } from './motion'
import { followBackdrop } from './backdrop'
import { assistants } from './modules/ai'
import { Timer, countdownText } from './timer'
import { Spectrum, spectrumBars } from './spectrum'

const api = (window as unknown as { elyaPet?: ElyaPetApi }).elyaPet
const root = document.getElementById('app')!
if (!api) root.append(hit(el('div', 'island', t('noHost'))))
else boot(api).catch(report)

async function boot(api: ElyaPetApi) {
  const rt = new Runtime(api)
  await rt.load()
  const syncAppearance = () => { document.documentElement.dataset.appearance = api.settings.appearance === 'light' ? 'light' : 'dark' }
  syncAppearance()
  locale(api.locale ?? 'en')
  document.documentElement.lang = language()
  const store = new Store(api.storage)
  const spectrum = new Spectrum(rt)
  await store.namespace()
  const timer = new Timer(rt, store)
  await timer.load()
  const clips = new ClipboardHistory(rt, store)
  if (!rt.auxiliary) await clips.load().catch(report)
  let current: TextKey = rt.auxiliary === 'dock' ? 'dock' : rt.auxiliary === 'start' ? 'start' : 'search'
  if (!rt.auxiliary) current = 'music'
  let expanded = !!rt.auxiliary
  let dropMenu = false
  let panel: Panel | null = null
  let musicTitle = ''
  let musicPlaying = false
  let subscribing: Promise<void> = Promise.resolve()
  let background = new AbortController()
  let subscriptionGeneration = 0
  const surfaces = new Map<string, { id: string; displayId: string; x: number; y: number; width: number; height: number; visible: boolean }>()
  const openingSurfaces = new Set<string>()
  const shortcuts = new Map<string, TextKey>()
  const shell = hit(el('section', 'island'), 'drag')
  const header = hit(el('header', 'island-header'), 'drag')
  const clock = el('time', 'clock')
  const date = el('span', 'closed-date')
  const status = el('span', 'island-status')
  const waveform = el('span', 'equalizer', ...Array.from({ length: 5 }, () => el('i')))
  const timerStatus = el('span', 'closed-timer', glyph('timer', 15), el('time'))
  const nav = hit(el('nav', 'navigation'), 'drag')
  nav.setAttribute('aria-label', 'PixelPerch'); nav.setAttribute('role', 'tablist')
  const content = hit(el('div', 'content'))
  const grip = hit(el('span', 'move-grip'), 'drag')
  grip.setAttribute('aria-hidden', 'true')
  const body = el('div', 'island-body', nav, content)
  body.inert = !expanded
  shell.append(header, body); root.append(shell)
  const stopBackdrop = followBackdrop(api, shell)
  const tabs: TextKey[] = ['music', 'search', 'ai', 'calendar', 'tasks', 'notes', 'widgets', 'convert', 'shelf', 'processes', 'usage', 'clipboard', 'notifications', 'desktop', 'controls']
  let switchTimer = 0
  let dwell = 0
  let inside = false
  const pressed = new Set<number>()
  const cancelDwell = () => { clearTimeout(dwell) }
  const expand = () => { cancelDwell(); if (!expanded) { if (!dropMenu && timer.running) current = 'widgets'; expanded = true; repaint() } }
  const collapse = () => {
    cancelDwell()
    if (!expanded || rt.auxiliary) return
    clearTimeout(switchTimer)
    content.classList.remove('switching')
    dropMenu = false
    shell.classList.remove('file-drag-over')
    expanded = false
    repaint()
  }
  // Codex / GPT-6 / 模型 ID 无法确认：只按指针进出计时，按住控件和拖动期间暂停，窗口焦点变化不直接收起。
  const scheduleCollapse = () => {
    cancelDwell()
    if (!rt.auxiliary && expanded && !inside && !pressed.size) dwell = window.setTimeout(collapse, 150)
  }
  shell.addEventListener('pointerenter', event => {
    inside = true
    cancelDwell()
    if (!rt.auxiliary && !expanded && !pressed.size && !event.buttons && event.pointerType !== 'touch') {
      if (motion?.closing) expand()
      else dwell = window.setTimeout(expand, 80)
    }
  })
  shell.addEventListener('pointerleave', () => { inside = false; scheduleCollapse() })
  shell.addEventListener('pointerdown', event => {
    pressed.add(event.pointerId)
    cancelDwell()
  }, true)
  const release = (event: PointerEvent) => {
    if (!pressed.delete(event.pointerId)) return
    const rect = shell.getBoundingClientRect()
    inside = event.clientX >= rect.left && event.clientX < rect.right && event.clientY >= rect.top && event.clientY < rect.bottom
    scheduleCollapse()
  }
  document.addEventListener('pointerup', release, true)
  document.addEventListener('pointercancel', release, true)
  shell.addEventListener('dragover', event => {
    if (!event.dataTransfer?.types.includes('Files')) return
    cancelDwell()
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'; shell.classList.add('file-drag-over')
    if (!expanded) { dropMenu = true; expand() }
  })
  shell.addEventListener('dragleave', event => {
    if (!(event.relatedTarget instanceof Node) || !shell.contains(event.relatedTarget)) {
      shell.classList.remove('file-drag-over')
      inside = false
      scheduleCollapse()
    }
  })
  shell.addEventListener('drop', event => {
    shell.classList.remove('file-drag-over')
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault()
    const files = Array.from(event.dataTransfer.files)
    if (!files.length) return
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-file-destination]')?.dataset.fileDestination : undefined
    const convert = target === 'convert' || (!dropMenu && current === 'convert')
    void rt.importFiles(files).then(async result => {
      if (convert) {
        if (result.items.some(file => file.directory)) throw new Error('WEB_PET_DESKTOP_INVALID')
        context.conversionSources = result.items
        if (!rt.disposed) { dropMenu = false; current = 'convert'; expanded = true; repaint() }
        return
      }
      const ids = [...new Set([...(await store.read('shelf', strings, [])), ...result.items.map(file => file.id)])]
      if (ids.length > 100) throw new Error('WEB_PET_STORAGE_LIMIT')
      await store.write('shelf', ids)
      if (!rt.disposed) { dropMenu = false; current = 'shelf'; expanded = true; repaint() }
    }).catch(report)
  })
  // Codex / GPT-6 / 模型 ID 无法确认：使用宿主拖动增量区分点击与移动，窗口跟随鼠标时局部坐标可能不变。
  let dx = 0, dy = 0, moved = false
  api.onDragGesture(event => {
    if (event.phase === 'start') { dx = dy = 0; moved = false }
    else if (event.phase === 'move') {
      dx += event.deltaX
      dy += event.deltaY
      if (Math.hypot(dx, dy) >= 6) moved = true
    } else if (event.cancelled) moved = true
  })
  header.addEventListener('click', event => { if (event.detail === 0 || !moved) expand() })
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
  const motion = rt.auxiliary ? null : islandMotion(shell, header, body, () => {
    if (!expanded) content.replaceChildren()
    void applyBounds()
  })
  const syncMotion = () => motion?.target(expanded, !!musicTitle && !timer.running, api.settings.reduceMotion === true)
  void applyBounds()
  const context: Context = {
    runtime: rt, store, timer, spectrum, conversionSources: [],
    navigate: name => {
      if (current === name && expanded) return
      dropMenu = false
      current = name; expanded = true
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
    desktop, controls, dock: p => applications(p, 'dock'), start: p => applications(p, 'start'),
    ai: assistants,
  }
  function updateClosed() {
    const now = new Date()
    clock.textContent = now.toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' })
    date.textContent = now.toLocaleDateString(language(), { month: 'short', day: 'numeric' })
    status.textContent = musicTitle
    const counting = timer.running
    clock.hidden = !counting && !!musicTitle
    date.hidden = counting || !!musicTitle
    status.hidden = waveform.hidden = counting || !musicTitle
    timerStatus.hidden = !counting
    timerStatus.querySelector('time')!.textContent = countdownText(timer.remaining)
    header.setAttribute('aria-label', counting ? `${t('timer')} ${countdownText(timer.remaining)}` : t('expand'))
    syncMotion()
  }
  function repaint() {
    panel?.dispose(); panel = null
    if (!header.childElementCount) header.append(clock, date, waveform, status, timerStatus)
    shell.classList.toggle('expanded', expanded)
    shell.classList.toggle('auxiliary', !!rt.auxiliary)
    shell.classList.toggle('dock-surface', rt.auxiliary === 'dock')
    shell.classList.toggle('start-surface', rt.auxiliary === 'start')
    shell.classList.toggle('reduced-motion', api.settings.reduceMotion === true)
    header.inert = expanded
    header.hidden = !!rt.auxiliary
    nav.hidden = !!rt.auxiliary
    body.inert = !expanded
    nav.replaceChildren(grip, ...tabs.map(key => { const b = iconButton(key, () => context.navigate(key), key, key === current ? 'active' : ''); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(key === current)); return b }), iconButton('collapse', collapse, 'collapse', 'collapse-island'))
    updateClosed()
    if (expanded && rt.paused) content.replaceChildren(note('securityNote'), button('resume', resume))
    else if (expanded && dropMenu) {
      content.replaceChildren(el('div', 'island-drop-choices', ...(['shelf', 'convert'] as const).map(destination => {
        const zone = button(destination, () => { dropMenu = false; current = destination; repaint() }, 'island-drop-choice')
        zone.dataset.fileDestination = destination
        zone.prepend(glyph(destination, 34))
        return zone
      })))
    } else if (expanded) {
      const next = new Panel(context); panel = next; next.root.classList.add(`${current}-panel`); content.replaceChildren(next.root)
      const mount = mounts[current]
      if (mount) mount(next).catch(e => { if (next.alive) report(e) })
    } else if (api.settings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) content.replaceChildren()
  }
  const clockTimer = window.setInterval(updateClosed, 250)
  const waveTimer = window.setInterval(() => {
    const levels = spectrumBars(musicPlaying ? spectrum.frame : null, waveform.children.length)
    Array.from(waveform.children).forEach((bar, index) => { (bar as HTMLElement).style.height = `${2 + levels[index] * 13}px` })
  }, 50)
  const stopTimer = timer.subscribe(updateClosed)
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
    await timer.load()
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
      await spectrum.reset()
      musicPlaying = false; musicTitle = ''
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
      await watch('media.get', () => rt.watch('media.get', snapshot => {
        const session = snapshot.sessions.find(s => s.state === 'playing')
        musicTitle = session?.title ?? ''; musicPlaying = !!session
        spectrum.setPlaying(musicPlaying); updateClosed()
      }, error => { musicPlaying = false; musicTitle = ''; spectrum.setPlaying(false); updateClosed(); report(error) }))
      if (api.settings.clipboardHistory !== false) await watch('clipboard.get', () => rt.watch('clipboard.get', snapshot => clips.capture(snapshot)))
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
            else report(new Error('WEB_PET_SHORTCUT_CONFLICT'))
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
    spectrum.reset().catch(report); musicPlaying = false; musicTitle = ''
    clips.cancel()
    rt.clear().catch(report); releaseNative().catch(report); panel?.dispose(); repaint()
    toast(t('resume'))
  })
  api.onLocaleChange(next => { locale(next); document.documentElement.lang = next; repaint() })
  let backgroundSettings = JSON.stringify([api.settings.clipboardHistory, api.settings.shortcuts])
  api.onSettingsChange(() => {
    syncAppearance()
    syncMotion()
    shell.classList.toggle('reduced-motion', api.settings.reduceMotion === true)
    const next = JSON.stringify([api.settings.clipboardHistory, api.settings.shortcuts])
    if (next !== backgroundSettings) {
      backgroundSettings = next
      clips.cancel()
      if (!rt.paused && !rt.disposed) subscribeBackground().catch(report)
    }
  })
  api.onDispose(() => {
    clearInterval(waveTimer); spectrum.reset().catch(report)
    cancelDwell(); stopTimer()
    document.removeEventListener('pointerup', release, true)
    document.removeEventListener('pointercancel', release, true)
    api.onDragGesture(null); stopBackdrop(); ++subscriptionGeneration; background.abort(); clips.cancel(); clearInterval(clockTimer); clearTimeout(switchTimer); motion?.dispose(); document.removeEventListener('keydown', keydown); panel?.dispose(); rt.dispose().catch(report) })
  await subscribeBackground()
}
