import type { ElyaDesktopAudio, ElyaDesktopSystemControls } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, el, field, percent, range, report } from '../dom'
import { glyph, iconButton } from '../icons'
import { t } from '../i18n'

export async function controls(p: Panel) {
  const sliders = el('div', 'control-sliders'), tiles = el('div', 'control-tiles'), footer = el('div', 'control-footer')
  const volume = el('div', 'control-slider'), brightness = el('div', 'control-slider'), battery = el('span', 'battery-label')
  let selectedDevice = ''
  let hardware: ElyaDesktopSystemControls | undefined, sound: ElyaDesktopAudio | undefined
  const settings = async (page: Parameters<typeof p.rt.call<'system.openSettings'>>[1]['page']) => { if (!(await p.rt.call('system.openSettings', { page })).opened) throw new Error('WEB_PET_DESKTOP_FAILED') }
  const paintAudio = (snapshot: ElyaDesktopAudio) => {
    sound = snapshot
    if (volume.contains(document.activeElement)) return
    const device = snapshot.devices.find(d => d.id === selectedDevice) ?? snapshot.devices.find(d => d.isDefault)
    volume.replaceChildren(el('div', 'control-slider-title', glyph('volume', 16), el('strong', '', t('volume')), el('span', '', device?.volume === null || device?.volume === undefined ? t('unknown') : percent(device.volume * 100))))
    if (!device) { volume.append(button('sound', () => settings('sound'))); return }
    selectedDevice = device.id
    if (device.volume !== null) {
      const slider = range(device.volume, async value => { if (!(await p.rt.call('audio.setDevice', { id: device.id, volume: value })).applied) throw new Error('WEB_PET_DESKTOP_FAILED'); paintAudio(await p.rt.call('audio.get', {})) }); slider.disabled = !device.canSetVolume; slider.setAttribute('aria-label', t('volume')); volume.append(slider)
    }
    const choice = button(device.name, () => {
      p.root.querySelector('.calendar-overlay')?.remove()
      const box: HTMLDivElement = el('div', 'calendar-overlay device-options', el('h3', '', t('sound')), iconButton('close', () => box.remove(), 'close', 'close-overlay'))
      for (const item of snapshot.devices) {
        const option = button(item.name, () => {
          selectedDevice = item.id
          box.remove()
          paintAudio(sound ?? snapshot)
        }, 'device-option', true)
        option.setAttribute('aria-pressed', String(item.id === selectedDevice))
        box.append(option)
      }
      p.root.append(box)
      box.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
    }, 'device-choice', true)
    choice.title = device.name
    choice.replaceChildren(el('span', '', device.name), glyph('deviceList', 14))
    volume.append(el('div', 'toolbar', choice, iconButton(device.muted ? 'enable' : 'muted', async () => { if (!(await p.rt.call('audio.setDevice', { id: device.id, muted: !device.muted })).applied) throw new Error('WEB_PET_DESKTOP_FAILED'); paintAudio(await p.rt.call('audio.get', {})) }, device.muted ? 'muted' : 'volume'), ...(snapshot.applicationVolumeSupported ? [iconButton('apps', mixer, 'more')] : [])))
    const mute = volume.querySelector<HTMLButtonElement>('.icon-button'); if (mute) mute.disabled = !device.canSetMute
  }
  const mixer = () => {
    p.root.querySelector('.calendar-overlay')?.remove()
    const box: HTMLDivElement = el('div', 'calendar-overlay', el('h3', '', t('sound')), iconButton('close', () => box.remove(), 'close', 'close-overlay'))
    for (const session of sound?.sessions ?? []) box.append(field('volume', el('div', 'toolbar', el('span', '', session.name), range(session.volume, async value => { if (!(await p.rt.call('audio.setSession', { deviceId: session.deviceId, id: session.id, volume: value })).applied) throw new Error('WEB_PET_DESKTOP_FAILED') }), iconButton(session.muted ? 'enable' : 'muted', async () => { if (!(await p.rt.call('audio.setSession', { deviceId: session.deviceId, id: session.id, muted: !session.muted })).applied) throw new Error('WEB_PET_DESKTOP_FAILED'); paintAudio(await p.rt.call('audio.get', {})); mixer() }, 'volume'))))
    p.root.append(box)
  }
  const paintHardware = (snapshot: ElyaDesktopSystemControls) => {
    hardware = snapshot
    if (!brightness.contains(document.activeElement)) {
      const display = snapshot.controls.find(control => control.kind === 'brightness')
      brightness.replaceChildren(el('div', 'control-slider-title', glyph('brightness', 16), el('strong', '', t('brightness')), el('span', '', display?.value === null || display?.value === undefined ? t('unknown') : percent(display.value * 100))))
      if (display?.value !== null && display?.value !== undefined) {
        const slider = range(display.value, async value => { if (!(await p.rt.call('system.set', { id: display.id, value })).accepted) throw new Error('WEB_PET_DESKTOP_FAILED'); paintHardware(await p.rt.call('system.controls', {})) }); slider.disabled = !display.writable; slider.setAttribute('aria-label', t('brightness')); brightness.append(slider)
      } else brightness.append(button('display', () => settings('display')))
    }
    tiles.replaceChildren()
    for (const kind of ['wifi', 'bluetooth', 'radio', 'hotspot'] as const) {
      const control = snapshot.controls.find(control => control.kind === kind)
      const tile = button(kind, async () => { if (!control?.writable) return; if (!(await p.rt.call('system.set', { id: control.id, enabled: !control.enabled })).accepted) throw new Error('WEB_PET_DESKTOP_FAILED'); paintHardware(await p.rt.call('system.controls', {})) }, `control-tile ${control?.enabled ? 'on' : ''}`)
      tile.prepend(glyph(kind === 'radio' || kind === 'hotspot' ? 'wifi' : kind, 22)); tile.disabled = !control?.writable; tile.title = control?.name || t(kind)
      tiles.append(tile)
    }
    for (const page of ['notifications', 'privacy'] as const) { const tile = button(page, () => settings(page), 'control-tile'); tile.prepend(glyph(page === 'privacy' ? 'lock' : page, 22)); tile.title = t('settings'); tiles.append(tile) }
    battery.replaceChildren(glyph(snapshot.battery.charging ? 'charging' : 'battery', 14), snapshot.battery.present ? percent(snapshot.battery.level === null ? null : snapshot.battery.level * 100) : t('unknown'))
  }
  footer.append(battery, iconButton('settings', () => settings('sound'), 'controls'))
  sliders.append(volume, brightness, footer); p.root.append(el('div', 'control-layout', sliders, tiles))
  const results = await Promise.allSettled([
    p.rt.call('audio.get', {}).then(snapshot => paintAudio(snapshot)),
    p.rt.call('system.controls', {}).then(snapshot => paintHardware(snapshot)),
  ])
  results.forEach(result => { if (result.status === 'rejected') report(result.reason) })
  if (sound) await p.watch('audio.get', paintAudio)
  if (hardware) await p.watch('system.controls', paintHardware)
}

export async function desktop(p: Panel) {
  const box = el('div', 'toolbar display-toolbar', button('dock', () => p.context.openSurface('dock')), button('start', () => p.context.openSurface('start')))
  p.root.append(box)
  const placement = p.rt.api.placement
  if (!placement || !p.rt.api.permissions.includes('hostInteraction')) return
  const { displays } = await p.rt.call('presentation.displays', {})
  if (!p.alive) return
  let display = displays.find(d => d.primary) ?? displays[0]
  if (!display) return
  const options = el('div', 'display-options')
  options.setAttribute('role', 'group')
  options.setAttribute('aria-label', t('displayId'))
  for (const item of displays) {
    const option = button(item.id + (item.primary ? ' \u2605' : ''), () => {
      display = item
      for (const child of options.children) child.setAttribute('aria-pressed', String(child === option))
    }, '', true)
    option.setAttribute('aria-pressed', String(item === display))
    options.append(option)
  }
  box.append(el('span', 'caption', t('displayId')), options, button('open', async () => {
    const state = await placement.get(); await placement.moveTo({ x: display.workArea.x + (display.workArea.width - state.width) / 2, y: display.workArea.y + (display.workArea.height - state.height) / 2 })
  }))
}
