import { Panel } from '../panel'
import { button, el, input, report } from '../dom'
import { glyph, iconButton } from '../icons'
import { bytes, duration, language, t } from '../i18n'
import { object } from '../store'
import { saveWithReminder } from '../schedule'
interface TimerState { deadline: number | null; remaining: number; elapsed: number; started: number | null }
const valid = (v: unknown): v is TimerState => object(v) && (v.deadline === null || typeof v.deadline === 'number') && typeof v.remaining === 'number' && typeof v.elapsed === 'number' && (v.started === null || typeof v.started === 'number')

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
  const drives = el('div', 'widget drives-widget'), timer = el('div', 'widget timer-widget')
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
  first.append(drives, timer); second.append(watch, calculator, keepAwake); pages.append(first, second)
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
}
