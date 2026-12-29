import { Panel } from '../panel'
import { button, el, field, input, report, toast } from '../dom'
import { duration, t } from '../i18n'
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
  const minutes = input('number', t('minute'), '25'); minutes.min = '1'; minutes.max = '1440'
  const countdown = el('output', 'timer-display')
  const stopwatch = el('output', 'timer-display')
  const save = async (next: TimerState) => { await p.store.write('timer', next); state = next; paint() }
  const reminder = (deadline: number | null) => deadline !== null && deadline > Date.now()
    ? { id: scheduleId, dueAt: new Date(deadline).toISOString(), intervalSeconds: 0, title: t('countdown'), body: 'PixelPerch' } : null
  let busy = false
  const change = async (next: TimerState) => {
    if (busy) throw new Error('WEB_PET_DESKTOP_BUSY')
    busy = true
    try { await saveWithReminder(p.rt, scheduleId, reminder(state.deadline), reminder(next.deadline), () => save(next)) }
    finally { busy = false }
  }
  const paint = () => { countdown.textContent = duration(state.deadline === null ? state.remaining : Math.max(0, state.deadline - Date.now())); stopwatch.textContent = duration(state.elapsed + (state.started ? Date.now() - state.started : 0)) }
  const ticking = window.setInterval(paint, 250); p.cleanup(() => clearInterval(ticking))
  p.root.append(el('div', 'widget', el('h3', '', t('timer')), countdown, field('minute', minutes), el('div', 'toolbar', button('play', async () => {
    if (state.deadline && state.deadline > Date.now()) return
    const remaining = state.deadline !== null || state.remaining <= 0 ? Number(minutes.value) * 60000 : state.remaining
    if (!Number.isFinite(remaining) || remaining < 1000 || remaining > 86400000) throw new Error('WEB_PET_DESKTOP_INVALID:duration')
    const deadline = Date.now() + remaining
    await change({ ...state, deadline, remaining })
  }), button('pause', async () => { if (!state.deadline) return; await change({ ...state, remaining: Math.max(0, state.deadline - Date.now()), deadline: null }) }), button('reset', async () => {
    const remaining = Number(minutes.value) * 60000
    if (!Number.isFinite(remaining) || remaining < 60000 || remaining > 86400000) throw new Error('WEB_PET_DESKTOP_INVALID:duration')
    await change({ ...state, deadline: null, remaining })
  }))))
  p.root.append(el('div', 'widget', el('h3', '', t('stopwatch')), stopwatch, el('div', 'toolbar', button('play', () => save({ ...state, started: state.started ?? Date.now() })), button('pause', () => save({ ...state, elapsed: state.elapsed + (state.started ? Date.now() - state.started : 0), started: null })), button('reset', () => save({ ...state, elapsed: 0, started: null })))))
  const expression = input('text', '(24 + 8) / 2'); expression.maxLength = 200
  const result = el('output', 'metric')
  p.root.append(el('div', 'widget', el('h3', '', t('calculator')), el('div', 'form', expression, button('done', () => { result.textContent = String(calculate(expression.value)) })), result))
  let lease: string | null = null
  const awake = button('keepAwake', async () => {
    if (lease) { const response = await p.rt.call('power.release', { id: lease }); if (!response.released) throw new Error('WEB_PET_DESKTOP_FAILED'); lease = null }
    else lease = (await p.rt.call('power.keepAwake', { mode: 'display' })).id
    awake.textContent = t(lease ? 'disable' : 'keepAwake'); toast(t('done'))
  })
  p.cleanup(async () => { if (lease) { const current = lease; lease = null; await p.rt.call('power.release', { id: current }) } })
  p.root.append(awake)
  expression.addEventListener('keydown', e => { if (e.key === 'Enter') { try { result.textContent = String(calculate(expression.value)) } catch (e) { report(e) } } })
  paint()
}
