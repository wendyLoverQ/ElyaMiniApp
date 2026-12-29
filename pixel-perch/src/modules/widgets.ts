import { Panel } from '../panel'
import { button, el, input, report } from '../dom'
import { glyph, iconButton } from '../icons'
import { bytes, duration, language, t } from '../i18n'
import { object } from '../store'
import { saveWithReminder } from '../schedule'
interface TimerState { deadline: number | null; remaining: number; elapsed: number; started: number | null }
interface Location { name: string; latitude: number; longitude: number }
const valid = (v: unknown): v is TimerState => object(v) && (v.deadline === null || typeof v.deadline === 'number') && typeof v.remaining === 'number' && typeof v.elapsed === 'number' && (v.started === null || typeof v.started === 'number')
const validLocation = (v: unknown): v is Location | null => v === null || object(v) && typeof v.name === 'string' && typeof v.latitude === 'number' && typeof v.longitude === 'number'

function calculate(source: string) {
  const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)|[()+*/%\-]/g) ?? []
  if (tokens.join('') !== source.replace(/\s/g, '') || tokens.length > 120) throw new Error('WEB_PET_DESKTOP_INVALID:expression')
  let index = 0
  const primary = (): number => {
    const token = tokens[index++]
    if (token === '+') return primary()
    if (token === '-') return -primary()
    if (token === '(') { const value = sum(); if (tokens[index++] !== ')') throw new Error('WEB_PET_DESKTOP_INVALID:parenthesis'); return value }
    if (!token || !/^(?:\d|\.)/.test(token)) throw new Error('WEB_PET_DESKTOP_INVALID:number')
    return Number(token)
  }
  const product = (): number => { let value = primary(); while (['*', '/', '%'].includes(tokens[index])) { const op = tokens[index++], operand = primary(); value = op === '*' ? value * operand : op === '/' ? value / operand : value % operand } return value }
  const sum = (): number => { let value = product(); while (['+', '-'].includes(tokens[index])) { const op = tokens[index++], operand = product(); value = op === '+' ? value + operand : value - operand } return value }
  const result = sum()
  if (index !== tokens.length || !Number.isFinite(result)) throw new Error('WEB_PET_DESKTOP_INVALID:expression')
  return Number(result.toPrecision(12))
}

export async function widgets(p: Panel) {
  const scheduleId = `timer-${await p.store.namespace()}`
  let state = await p.store.read('timer', valid, { deadline: null, remaining: 25 * 60000, elapsed: 0, started: null })
  const pages = el('div', 'widget-pages')
  const first = el('div', 'widget-page widget-page-primary'), second = el('div', 'widget-page widget-page-secondary')
  const weather = el('div', 'widget weather-widget'), drives = el('div', 'widget drives-widget'), timer = el('div', 'widget timer-widget')
  const countdown = el('output', 'timer-display'), stopwatch = el('output', 'timer-display')
  const timerActions = el('div', 'toolbar'), presets = el('div', 'timer-presets')
  let busy = false
  const save = async (next: TimerState) => { await p.store.write('timer', next); state = next; paint() }
  const reminder = (deadline: number | null) => deadline !== null && deadline > Date.now()
    ? { id: scheduleId, dueAt: new Date(deadline).toISOString(), intervalSeconds: 0, title: t('countdown'), body: 'PixelPerch' } : null
  const change = async (next: TimerState) => {
    if (busy) return
    busy = true
    try { await saveWithReminder(p.rt, scheduleId, reminder(state.deadline), reminder(next.deadline), () => save(next)) }
    finally { busy = false }
  }
  const play = iconButton('play', () => change({ ...state, deadline: Date.now() + Math.max(1000, state.remaining) }))
  const pause = iconButton('pause', () => change({ ...state, remaining: Math.max(0, (state.deadline ?? 0) - Date.now()), deadline: null }))
  const reset = iconButton('reset', () => change({ ...state, deadline: null, remaining: 25 * 60000 }))
  const paint = () => {
    const now = Date.now()
    const left = state.deadline === null ? state.remaining : Math.max(0, state.deadline - now)
    const seconds = Math.ceil(left / 1000)
    const label = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
    if (countdown.textContent !== label) countdown.textContent = label
    const elapsed = duration(state.elapsed + (state.started ? now - state.started : 0))
    if (stopwatch.textContent !== elapsed) stopwatch.textContent = elapsed
    const running = state.deadline !== null && left > 0
    timer.classList.toggle('timer-running', running)
    play.hidden = running
    pause.hidden = !running
    presets.hidden = running
  }
  const start = (minutes: number) => change({ ...state, deadline: Date.now() + minutes * 60000, remaining: minutes * 60000 })
  for (const minutes of [5, 15, 25, 60]) {
    const label = new Intl.NumberFormat(language(), { style: 'unit', unit: 'minute', unitDisplay: 'narrow' }).format(minutes)
    presets.append(button(label, () => start(minutes), '', true))
  }
  timerActions.append(play, pause, reset)
  timer.append(el('h3', '', glyph('timer', 14), t('timer')), countdown, presets, timerActions)
  const ticking = window.setInterval(paint, 250); p.cleanup(() => clearInterval(ticking))
  const watch = el('div', 'widget', el('h3', '', glyph('timer', 14), t('stopwatch')), stopwatch, el('div', 'toolbar', iconButton('play', () => save({ ...state, started: state.started ?? Date.now() })), iconButton('pause', () => save({ ...state, elapsed: state.elapsed + (state.started ? Date.now() - state.started : 0), started: null })), iconButton('reset', () => save({ ...state, elapsed: 0, started: null }))))
  const expression = input('text', '(24 + 8) / 2'); expression.maxLength = 200; expression.className = 'calculator-input'
  const result = el('output', 'metric')
  const compute = () => { result.textContent = String(calculate(expression.value)) }
  expression.addEventListener('keydown', event => { if (event.key === 'Enter') { try { compute() } catch (error) { report(error) } } })
  const calculator = el('div', 'widget', el('h3', '', t('calculator')), expression, result, button('done', compute))
  const awake = button(p.rt.awakeId ? 'disable' : 'keepAwake', async () => {
    if (p.rt.awakeId) { const response = await p.rt.call('power.release', { id: p.rt.awakeId }); if (!response.released) throw new Error('WEB_PET_DESKTOP_FAILED'); p.rt.awakeId = null }
    else { const lease = await p.rt.call('power.keepAwake', { mode: 'display' }); if (p.rt.paused || p.rt.disposed) { await p.rt.api.desktop.call('power.release', { id: lease.id }); return } p.rt.awakeId = lease.id }
    awake.textContent = t(p.rt.awakeId ? 'disable' : 'keepAwake')
  })
  const keepAwake = el('div', 'widget awake-widget', el('h3', '', t('keepAwake')), glyph('keepAwake', 40), awake)
  first.append(weather, drives, timer); second.append(watch, calculator, keepAwake); pages.append(first, second)
  const tabs = el('div', 'widget-nav')
  const choices = (['timer', 'stopwatch'] as const).map((key, index) => {
    const tab = button(key, () => pages.scrollTo({ left: index * pages.clientWidth, behavior: p.rt.api.settings.reduceMotion === true ? 'instant' : 'smooth' }))
    tab.setAttribute('aria-pressed', String(index === 0))
    return tab
  })
  tabs.append(...choices)
  pages.addEventListener('scroll', () => {
    const index = Math.round(pages.scrollLeft / pages.clientWidth)
    choices.forEach((tab, i) => tab.setAttribute('aria-pressed', String(i === index)))
  })
  p.root.append(pages, tabs); paint()
  const drawDrives = (snapshot: Awaited<ReturnType<typeof p.rt.call<'system.resources'>>>) => {
    drives.replaceChildren(el('h3', '', t('drives')))
    for (const drive of snapshot.drives) {
      const bar = el('progress', 'drive-bar'); bar.max = drive.totalBytes; bar.value = drive.usedBytes
      drives.append(el('div', 'drive-item', el('div', '', el('strong', '', drive.volumeLabel || drive.driveName), el('small', 'muted', bytes(drive.totalBytes - drive.usedBytes))), bar))
    }
    if (!snapshot.drives.length) drives.append(el('p', 'muted', t('unavailable')))
  }
  if (p.rt.supports('system.resources')) { drawDrives(await p.rt.call('system.resources', {})); await p.watch('system.resources', drawDrives) }
  await weatherWidget(p, weather)
}

async function weatherWidget(p: Panel, target: HTMLElement) {
  let location = await p.store.read('weatherLocation', validLocation, null)
  let generation = 0
  p.cleanup(() => { ++generation })
  const pick = () => {
    p.root.querySelector('.calendar-overlay')?.remove()
    const box: HTMLDivElement = el('div', 'calendar-overlay', el('h3', '', t('city')), iconButton('close', () => box.remove(), 'close', 'close-overlay'))
    const search = input('search', t('city')), options = el('div', 'list')
    const find = async () => {
      if (!search.value.trim() || !p.rt.api.network) return
      const result = await p.rt.api.network.fetch({ url: `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(search.value.trim())}&count=5&language=${language().startsWith('zh') ? 'zh' : 'en'}&format=json` })
      if (!p.alive || !box.isConnected) return
      if (result.status !== 200) throw new Error('WEB_PET_NETWORK_FAILED')
      const data: unknown = JSON.parse(result.body)
      if (!object(data)) throw new Error('WEB_PET_NETWORK_FAILED')
      options.replaceChildren()
      if (Array.isArray(data.results)) for (const city of data.results) {
        if (!object(city) || typeof city.name !== 'string' || typeof city.latitude !== 'number' || typeof city.longitude !== 'number') continue
        const value: Location = { name: city.name, latitude: city.latitude, longitude: city.longitude }
        options.append(button(`${city.name}, ${typeof city.admin1 === 'string' ? city.admin1 : ''} ${typeof city.country === 'string' ? city.country : ''}`, async () => { await p.store.write('weatherLocation', value); location = value; box.remove(); await load() }, '', true))
      }
      if (!options.childElementCount) options.append(el('p', 'muted', t('noResults')))
    }
    box.append(el('div', 'form', search, iconButton('search', find)), options); p.root.append(box); search.focus()
    search.addEventListener('keydown', event => { if (event.key === 'Enter') void find().catch(report) })
  }
  const condition = (code: number) => code === 0 ? 'sunny' : code <= 3 || code === 45 || code === 48 ? 'cloudy' : code >= 71 && code <= 77 || code === 85 || code === 86 ? 'snowy' : 'rainy'
  const load = async () => {
    const token = ++generation
    target.replaceChildren(el('div', 'weather-heading', el('strong', '', location?.name ?? t('weather')), iconButton('city', pick, 'notes')))
    if (!location) { target.append(button('city', pick)); return }
    if (!p.rt.api.network) throw new Error('WEB_PET_NETWORK_DENIED')
    const result = await p.rt.api.network.fetch({ url: `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,apparent_temperature,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4` })
    if (!p.alive || token !== generation) return
    if (result.status !== 200) throw new Error('WEB_PET_NETWORK_FAILED')
    const data: unknown = JSON.parse(result.body)
    if (!object(data) || !object(data.current) || typeof data.current.temperature_2m !== 'number' || typeof data.current.weather_code !== 'number') throw new Error('WEB_PET_NETWORK_FAILED')
    const current = data.current, code = condition(current.weather_code as number)
    target.append(el('div', 'weather-current', el('span', 'weather-temp', `${Math.round(current.temperature_2m as number)}°C`), glyph(code === 'sunny' ? 'brightness' : 'cloud', 42)), el('small', '', t(code)))
    const daily = data.daily, forecast = el('div', 'weather-forecast')
    if (object(daily) && Array.isArray(daily.time) && Array.isArray(daily.weather_code) && Array.isArray(daily.temperature_2m_min) && Array.isArray(daily.temperature_2m_max)) for (let i = 1; i <= 3; i++) {
      if (typeof daily.time[i] !== 'string' || typeof daily.weather_code[i] !== 'number' || typeof daily.temperature_2m_min[i] !== 'number' || typeof daily.temperature_2m_max[i] !== 'number') continue
      forecast.append(el('div', '', el('small', 'muted', new Date(`${daily.time[i]}T12:00:00`).toLocaleDateString(language(), { weekday: 'short' })), glyph(condition(daily.weather_code[i]) === 'sunny' ? 'brightness' : 'cloud', 23), el('small', '', `${Math.round(daily.temperature_2m_min[i])}°–${Math.round(daily.temperature_2m_max[i])}°`)))
    }
    target.append(forecast); target.title = 'Weather data: Open-Meteo'
  }
  await load()
}
