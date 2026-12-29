import type { ElyaDesktopApplication, ElyaDesktopMedia, ElyaDesktopWindow } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, confirmed, el, empty, field, input, note, percent, range, report, row, select, toast } from '../dom'
import { bytes, t, type TextKey } from '../i18n'
import { strings } from '../store'

function accepted(value: boolean) { toast(t(value ? 'accepted' : 'cancelled')) }

export async function media(p: Panel) {
  const list = el('div', 'list')
  const covers = new Map<string, string>()
  const failedCovers = new Set<string>()
  const pending = new Set<string>()
  const urls = new Set<string>()
  let selected = ''
  const paint = (snapshot: ElyaDesktopMedia) => {
    if (list.contains(document.activeElement)) return
    list.replaceChildren()
    if (!snapshot.sessions.length) { list.append(empty()); return }
    const session = snapshot.sessions.find(s => s.id === selected) ?? snapshot.sessions[0]
    selected = session.id
    if (snapshot.sessions.length > 1) list.append(select(snapshot.sessions.map(s => s.id), v => snapshot.sessions.find(s => s.id === v)!.app, selected, v => { selected = v; paint(snapshot) }))
    const key = `${session.id}:${session.revision}`
    const art = el('div', 'album-art', '♫')
    const apply = (url: string) => { const img = el('img'); img.src = url; img.alt = t('artwork'); art.replaceChildren(img) }
    if (covers.has(key)) apply(covers.get(key)!)
    else if (!failedCovers.has(key) && !pending.has(key) && p.rt.supports('media.artwork')) {
      pending.add(key)
      p.rt.call('media.artwork', { id: session.id, revision: session.revision }).then(async result => {
        let url: string | null = null
        if (result?.image) url = `data:${result.image.mime};base64,${result.image.dataBase64}`
        else if (result?.sourceUrl) {
          if (!p.rt.api.network) throw new Error('WEB_PET_NETWORK_DENIED')
          const response = await p.rt.api.network.fetch({ url: result.sourceUrl, responseType: 'blob' })
          if (response.status !== 200 || !response.blob || !response.blob.type.startsWith('image/')) throw new Error('WEB_PET_NETWORK_FAILED')
          if (!p.alive) return
          url = URL.createObjectURL(response.blob); urls.add(url)
        }
        if (!p.alive) return
        if (url) { covers.set(key, url); if (art.isConnected) apply(url) }
        else failedCovers.add(key)
      }).catch(e => { failedCovers.add(key); if (p.alive) report(e) }).finally(() => pending.delete(key))
    }
    const controls = el('div', 'transport')
    for (const command of ['previous', session.state === 'playing' ? 'pause' : 'play', 'next'] as const) {
      if (session.commands.includes(command)) controls.append(button(command, async () => accepted((await p.rt.call('media.control', { id: session.id, action: command })).accepted)))
    }
    list.append(el('div', 'now-playing', art, el('div', '', el('h2', '', session.title || session.app), el('p', 'muted', session.artist), el('small', 'muted', session.album), controls)))
    if (session.durationMs > 0 && session.commands.includes('seek')) list.append(range(session.positionMs, async positionMs => accepted((await p.rt.call('media.control', { id: session.id, action: 'seek', positionMs })).accepted), session.durationMs))
  }
  p.cleanup(() => { urls.forEach(url => URL.revokeObjectURL(url)); covers.clear() })
  p.root.append(note('mediaNote'), list)
  paint(await p.rt.call('media.get', {}))
  await p.watch('media.get', paint)
}

async function icon(p: Panel, app: ElyaDesktopApplication, target: HTMLElement) {
  if (!p.rt.supports('apps.icon')) return
  try { const image = await p.rt.call('apps.icon', { id: app.id }); if (p.alive && target.isConnected && image) { const img = el('img'); img.src = `data:${image.mime};base64,${image.dataBase64}`; img.alt = ''; target.replaceChildren(img) } }
  catch (e) { if (p.alive) report(e) }
}

export async function applications(p: Panel, mode: 'search' | 'start' | 'dock') {
  let pins = await p.store.read('pins', strings, [])
  const query = input('search', t('searchPlaceholder'))
  const category = select(['apps', 'files', 'windows'] as const, t, 'apps')
  const list = el('div', mode === 'dock' ? 'dock-items' : 'list')
  const pinned = el('div', 'pinned-grid')
  let generation = 0
  let offset = 0
  const appRow = (app: ElyaDesktopApplication) => {
    const logo = el('div', 'app-icon', app.name.slice(0, 1))
    const launch = button(app.name, async () => accepted((await p.rt.call('apps.launch', { id: app.id })).accepted), 'app-launch', true)
    launch.prepend(logo)
    const cell = el('div', 'app-cell', launch)
    if (!p.rt.auxiliary) cell.append(button(pins.includes(app.id) ? 'unpin' : 'pin', async () => {
      const next = pins.includes(app.id) ? pins.filter(id => id !== app.id) : [...pins, app.id]
      if (next.length > 32) throw new Error('WEB_PET_STORAGE_LIMIT')
      await p.store.write('pins', next); pins = next; await paintPins(); await load()
    }, 'subtle'))
    return { cell, logo, app }
  }
  const populateIcons = async (rows: ReturnType<typeof appRow>[]) => {
    for (let i = 0; i < rows.length && p.alive; i += 2) await Promise.all(rows.slice(i, i + 2).map(r => icon(p, r.app, r.logo)))
  }
  const paintPins = async () => {
    pinned.replaceChildren()
    const rows: ReturnType<typeof appRow>[] = []
    for (const id of pins) {
      try { rows.push(appRow(await p.rt.call('apps.get', { id }))) }
      catch (e) { if (p.alive) { report(e); pinned.append(row(id, t('unavailable'), !p.rt.auxiliary && button('remove', async () => { await p.store.write('pins', pins.filter(x => x !== id)); pins = pins.filter(x => x !== id); await paintPins() }))) } }
    }
    if (!p.alive) return
    pinned.append(...rows.map(r => r.cell)); void populateIcons(rows)
    if (!pins.length) pinned.append(empty())
  }
  const load = async (append = false) => {
    const token = ++generation
    const kind = category.value
    const result = kind === 'apps' ? await p.rt.call('apps.list', { query: query.value, offset, limit: 12 }) : kind === 'files' ? await p.rt.call('files.list', { query: query.value, offset, limit: 12 }) : await p.rt.call('windows.get', {})
    if (!p.alive || token !== generation) return
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    if ('windows' in result) {
      const windows = result.windows.filter(w => `${w.app} ${w.title}`.toLocaleLowerCase().includes(query.value.toLocaleLowerCase()))
      list.append(...windows.map(w => windowRow(p, w)))
      if (!windows.length) list.append(empty())
    } else {
      if (kind === 'apps') { const rows = (result.items as ElyaDesktopApplication[]).map(appRow); list.append(...rows.map(r => r.cell)); void populateIcons(rows) }
      else result.items.forEach(item => list.append(row(item.name, '', button('open', async () => accepted((await p.rt.call('files.open', { id: item.id })).completed)), button('reveal', async () => accepted((await p.rt.call('files.reveal', { id: item.id })).completed)))))
      if (result.hasMore) list.append(button('more', async () => { offset += 12; await load(true) }, 'more'))
      if (!result.total) list.append(empty())
    }
  }
  query.addEventListener('keydown', e => { if (e.key === 'Enter') { offset = 0; load().catch(report) } })
  category.addEventListener('change', () => { offset = 0; load().catch(report) })
  if (mode !== 'dock') p.root.append(el('div', 'form', query, category, button('search', async () => { offset = 0; await load() })), note('shelfNote'))
  if (mode !== 'search') p.root.append(pinned)
  if (mode !== 'dock') p.root.append(list)
  if (!p.rt.auxiliary) p.root.append(el('div', 'toolbar', button('refresh', async () => { await p.rt.call('apps.refresh', {}); offset = 0; await paintPins(); await load() }), button(mode, () => p.context.openSurface(mode))))
  if (mode !== 'search') await paintPins()
  if (mode !== 'dock') await load()
  if (mode === 'start') await account(p)
}

function windowRow(p: Panel, w: ElyaDesktopWindow) {
  return row(w.title || w.app, w.app, button('open', async () => accepted((await p.rt.call('windows.act', { id: w.id, action: 'activate' })).accepted)), button('minimize', async () => accepted((await p.rt.call('windows.act', { id: w.id, action: 'minimize' })).accepted)), button('close', async () => accepted((await p.rt.call('windows.act', { id: w.id, action: 'close' })).accepted)))
}

export async function processes(p: Panel) {
  const query = input('search', t('search'))
  const sort = select(['cpu', 'memory', 'name'] as const, t, 'cpu')
  const list = el('div', 'list')
  let offset = 0
  let generation = 0
  const load = async (append = false) => {
    const token = ++generation
    const page = await p.rt.call('processes.list', { query: query.value, sort: sort.value as 'cpu' | 'memory' | 'name', offset, limit: 20 })
    if (!p.alive || token !== generation) return
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    page.items.forEach(proc => list.append(row(proc.name, `${proc.pid} · CPU ${percent(proc.cpuPercent)} · ${bytes(proc.memoryBytes)}`, proc.canTerminate && confirmed('terminate', 'confirmTerminate', async () => { const result = await p.rt.call('processes.terminate', { id: proc.id }); accepted(result.terminated); offset = 0; await load() }))))
    if (page.hasMore) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
    if (!page.total) list.append(empty())
  }
  p.root.append(el('div', 'form', query, sort, button('refresh', async () => { offset = 0; await load() })), list)
  await load()
}

export async function controls(p: Panel) {
  const hardware = el('div', 'list')
  const audio = el('div', 'list')
  const drawControls = async () => {
    const snapshot = await p.rt.call('system.controls', {})
    if (!p.alive) return
    hardware.replaceChildren()
    if (snapshot.battery.present) hardware.append(row(t('battery'), `${percent(snapshot.battery.level === null ? null : snapshot.battery.level * 100)}${snapshot.battery.charging ? ` · ${t('charging')}` : ''}`))
    snapshot.controls.forEach(control => hardware.append(row(control.name, `${t(control.kind)}${control.reason ? ` · ${control.reason}` : ''}`, control.writable && (control.kind === 'brightness' && control.value !== null ? range(control.value, async value => { accepted((await p.rt.call('system.set', { id: control.id, value })).accepted); await drawControls() }) : button(control.enabled ? 'disable' : 'enable', async () => { accepted((await p.rt.call('system.set', { id: control.id, enabled: !control.enabled })).accepted); await drawControls() })))))
  }
  const drawAudio = async () => {
    const snapshot = await p.rt.call('audio.get', {})
    if (!p.alive) return
    audio.replaceChildren()
    snapshot.devices.forEach(device => audio.append(row(device.name, device.muted ? t('muted') : '', device.canSetVolume && device.volume !== null && range(device.volume, async volume => { accepted((await p.rt.call('audio.setDevice', { id: device.id, volume })).applied); await drawAudio() }), device.canSetMute && button(device.muted ? 'enable' : 'muted', async () => { accepted((await p.rt.call('audio.setDevice', { id: device.id, muted: !device.muted })).applied); await drawAudio() }))))
    snapshot.sessions.forEach(session => audio.append(row(session.name, '', range(session.volume, async volume => { accepted((await p.rt.call('audio.setSession', { deviceId: session.deviceId, id: session.id, volume })).applied); await drawAudio() }), button(session.muted ? 'enable' : 'muted', async () => { accepted((await p.rt.call('audio.setSession', { deviceId: session.deviceId, id: session.id, muted: !session.muted })).applied); await drawAudio() }))))
  }
  p.root.append(el('div', 'toolbar', button('refresh', async () => { await drawControls(); await drawAudio() })), hardware, el('h3', '', t('sound')), audio)
  const settings = el('div', 'tile-grid')
  for (const page of ['wifi', 'bluetooth', 'display', 'sound', 'notifications', 'battery', 'privacy', 'accounts'] as const) settings.append(button(page, async () => accepted((await p.rt.call('system.openSettings', { page })).opened)))
  p.root.append(el('h3', '', t('settings')), settings)
  await drawControls(); await drawAudio()
}

export async function account(p: Panel) {
  const account = await p.rt.call('session.get', {})
  if (!p.alive) return
  const menu = el('div', 'toolbar', el('strong', '', account.userName))
  account.actions.filter(action => action.available).forEach(action => menu.append(button(action.id, async () => accepted((await p.rt.call('session.request', { action: action.id })).accepted))))
  p.root.append(menu)
}

export async function notifications(p: Panel) {
  let read = await p.store.read('readNotifications', strings, [])
  const query = input('text', t('apps'))
  const list = el('div', 'list')
  let offset = 0
  const load = async (append = false) => {
    const page = await p.rt.call('notifications.list', { app: query.value, offset, limit: 20 })
    if (!p.alive) return
    if (!append) list.replaceChildren()
    list.querySelector('.more')?.remove()
    page.items.forEach(item => list.append(row(item.title || item.appName, `${item.appName} · ${new Date(item.arrivalTime).toLocaleString()}\n${item.body}`, !read.includes(item.id) && button('markRead', async () => { const next = [...read, item.id].slice(-200); await p.store.write('readNotifications', next); read = next; offset = 0; await load() }))))
    if (page.hasMore) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
    if (!page.total) list.append(empty())
  }
  p.root.append(note('notifyNote'), el('div', 'form', field('apps', query), button('refresh', async () => { offset = 0; await load() })), list)
  await load()
}

export async function resources(p: Panel) {
  const grid = el('div', 'tile-grid')
  const paint = (snapshot: Awaited<ReturnType<typeof p.rt.call<'system.resources'>>>) => {
    const facts: [TextKey, string][] = [['cpu', percent(snapshot.cpuPercent)], ['gpu', percent(snapshot.gpuPercent)], ['memory', `${bytes(snapshot.systemMemoryUsedBytes)} / ${bytes(snapshot.systemMemoryTotalBytes)}`], ['download', `${bytes(snapshot.networkDownloadBytesPerSecond)}/s`], ['upload', `${bytes(snapshot.networkUploadBytesPerSecond)}/s`]]
    grid.replaceChildren(...facts.map(([key, value]) => el('div', 'stat', el('small', 'muted', t(key)), el('strong', '', value))))
  }
  p.root.append(grid)
  paint(await p.rt.call('system.resources', {}))
  await p.watch('system.resources', paint)
}
