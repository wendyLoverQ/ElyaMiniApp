export interface CalendarEvent { id: string; title: string; description: string; start: number; end: number; allDay: boolean }
type Parts = [number, number, number, number, number, number]
interface Stamp { parts: Parts; zone: string; allDay: boolean }
interface Property { name: string; params: Record<string, string>; value: string }
const day = 86400000
const weekdays = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const fail = (detail: string): never => { throw new Error(`ICS_INVALID:${detail}`) }
const unescape = (s: string) => s.replace(/\\([nN,;\\])/g, (_, c: string) => c.toLowerCase() === 'n' ? '\n' : c)
function property(line: string): Property {
  let quoted = false, index = -1
  for (let i = 0; i < line.length; i++) { if (line[i] === '"') quoted = !quoted; if (line[i] === ':' && !quoted) { index = i; break } }
  if (index < 1) fail('property')
  const [name, ...params] = line.slice(0, index).split(';')
  return { name: name.toUpperCase(), params: Object.fromEntries(params.map(p => { const i = p.indexOf('='); return [p.slice(0, i).toUpperCase(), p.slice(i + 1).replace(/^"|"$/g, '')] })), value: line.slice(index + 1) }
}
function stamp(p: Property): Stamp {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(p.value)
  if (!m) return fail('date')
  const parts: Parts = [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4] ?? 0), Number(m[5] ?? 0), Number(m[6] ?? 0)]
  const zone = m[7] ? 'UTC' : p.params.TZID || Intl.DateTimeFormat().resolvedOptions().timeZone
  const check = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]))
  if (check.getUTCMonth() + 1 !== parts[1] || check.getUTCDate() !== parts[2] || parts[3] > 23 || parts[4] > 59 || parts[5] > 59) fail('date-range')
  return { parts, zone, allDay: !m[4] }
}
function utc(parts: Parts) { return Date.UTC(parts[0], parts[1] - 1, parts[2], parts[3], parts[4], parts[5]) }
function instant(s: Stamp): number {
  const target = utc(s.parts)
  if (s.zone === 'UTC') return target
  let formatter: Intl.DateTimeFormat
  try { formatter = new Intl.DateTimeFormat('en-GB', { timeZone: s.zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) } catch { return fail(`timezone:${s.zone}`) }
  let result = target
  for (let i = 0; i < 4; i++) {
    const fields = Object.fromEntries(formatter.formatToParts(result).map(p => [p.type, p.value]))
    const observed = utc([Number(fields.year), Number(fields.month), Number(fields.day), Number(fields.hour), Number(fields.minute), Number(fields.second)])
    const delta = target - observed
    if (delta === 0) return result
    result += delta
  }
  return fail('nonexistent-local-time')
}
function parts(date: Date): Parts { return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()] }
function numbers(value: string | undefined, max: number) { if (!value) return []; return value.split(',').map(s => { const n = Number(s); if (!Number.isInteger(n) || !n || Math.abs(n) > max) fail('recurrence-number'); return n }) }
function expand(first: Stamp, text: string, limit: number, budget: { remaining: number }) {
  const pairs = text.toUpperCase().split(';').map(s => s.split('='))
  if (pairs.some(p => p.length !== 2) || new Set(pairs.map(p => p[0])).size !== pairs.length) fail('recurrence')
  const rule: Record<string, string | undefined> = Object.fromEntries(pairs)
  const supported = ['FREQ', 'INTERVAL', 'COUNT', 'UNTIL', 'WKST', 'BYDAY', 'BYMONTHDAY', 'BYYEARDAY', 'BYMONTH', 'BYSETPOS']
  if (Object.keys(rule).some(k => !supported.includes(k)) || !['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(rule.FREQ ?? '')) fail('recurrence-rule')
  const interval = Number(rule.INTERVAL ?? 1), count = Number(rule.COUNT ?? Infinity)
  if (!Number.isInteger(interval) || interval < 1 || interval > 65535 || !(count === Infinity || Number.isInteger(count) && count > 0)) fail('recurrence-range')
  const until = rule.UNTIL ? instant(stamp({ name: '', params: { TZID: first.zone }, value: rule.UNTIL })) : Infinity
  const months = numbers(rule.BYMONTH, 12), monthDays = numbers(rule.BYMONTHDAY, 31), yearDays = numbers(rule.BYYEARDAY, 366), positions = numbers(rule.BYSETPOS, 366)
  if (months.some(m => m < 0)) fail('recurrence-month')
  if (rule.COUNT && rule.UNTIL || yearDays.length && rule.FREQ !== 'YEARLY' || monthDays.length && rule.FREQ === 'WEEKLY') fail('recurrence-combination')
  if (positions.length && !rule.BYDAY && !rule.BYMONTHDAY && !rule.BYMONTH && !rule.BYYEARDAY) fail('recurrence-position')
  const byDays = rule.BYDAY?.split(',').map(value => {
    const match = /^([+-]?\d+)?(MO|TU|WE|TH|FR|SA|SU)$/.exec(value)
    if (!match) return fail('recurrence-day')
    const ordinal = Number(match[1] ?? 0)
    if (Math.abs(ordinal) > 53 || (match[1] && ordinal === 0) || ordinal && !['MONTHLY', 'YEARLY'].includes(rule.FREQ ?? '')) fail('recurrence-day-ordinal')
    return { weekday: weekdays.indexOf(match[2]), ordinal }
  }) ?? []
  const weekStart = weekdays.indexOf(rule.WKST ?? 'MO')
  if (weekStart < 0) fail('week-start')
  const base = utc(first.parts), firstDate = new Date(base)
  const firstInstant = instant(first)
  let generated = 1
  const out: number[] = firstInstant <= limit && firstInstant <= until ? [firstInstant] : []
  let bucket: number[] = [], previousPeriod = ''
  const flush = () => {
    const selected = positions.length ? positions.map(n => bucket[n > 0 ? n - 1 : bucket.length + n]).filter((n): n is number => n !== undefined) : bucket
    for (const time of [...new Set(selected)].sort((a, b) => a - b)) {
      if (time <= firstInstant || time > until || generated >= count) continue
      generated++; if (time <= limit) out.push(time)
      if (out.length > 50000) fail('recurrence-size')
    }
    bucket = []
  }
  const periodStart = rule.FREQ === 'WEEKLY' ? -(firstDate.getUTCDay() - weekStart + 7) % 7
    : rule.FREQ === 'MONTHLY' ? 1 - first.parts[2]
      : rule.FREQ === 'YEARLY' ? -Math.floor((base - Date.UTC(first.parts[0], 0, 1, first.parts[3], first.parts[4], first.parts[5])) / day) : 0
  for (let i = periodStart; i <= 100000; i++) {
    if (--budget.remaining < 0) return fail('recurrence-complexity')
    const at = new Date(base + i * day)
    const y = at.getUTCFullYear(), m = at.getUTCMonth(), d = at.getUTCDate(), wd = at.getUTCDay()
    const elapsedWeeks = Math.floor((i + (firstDate.getUTCDay() - weekStart + 7) % 7) / 7)
    const period = rule.FREQ === 'DAILY' ? i : rule.FREQ === 'WEEKLY' ? elapsedWeeks : rule.FREQ === 'MONTHLY' ? (y - firstDate.getUTCFullYear()) * 12 + m - firstDate.getUTCMonth() : y - firstDate.getUTCFullYear()
    const key = String(period)
    if (key !== previousPeriod) { flush(); previousPeriod = key; if (generated >= count || base + i * day > limit + 370 * day) return out }
    if (i === 100000) return fail('recurrence-horizon')
    if (period % interval) continue
    if (months.length && !months.includes(m + 1)) continue
    const monthLength = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
    if (monthDays.length && !monthDays.some(n => d === (n > 0 ? n : monthLength + 1 + n))) continue
    const yearLength = (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / day
    const yearDay = Math.floor((Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / day) + 1
    if (yearDays.length && !yearDays.some(n => yearDay === (n > 0 ? n : yearLength + 1 + n))) continue
    if (byDays.length && !byDays.some(ruleDay => {
      if (ruleDay.weekday !== wd) return false
      if (!ruleDay.ordinal) return true
      const n = rule.FREQ === 'YEARLY' && !months.length ? yearDay : d
      const len = rule.FREQ === 'YEARLY' && !months.length ? yearLength : monthLength
      return ruleDay.ordinal > 0 ? Math.floor((n - 1) / 7) + 1 === ruleDay.ordinal : -(Math.floor((len - n) / 7) + 1) === ruleDay.ordinal
    })) continue
    if (!byDays.length && !monthDays.length && !yearDays.length) {
      if (rule.FREQ === 'WEEKLY' && wd !== firstDate.getUTCDay()) continue
      if (['MONTHLY', 'YEARLY'].includes(rule.FREQ ?? '') && d !== first.parts[2]) continue
      if (rule.FREQ === 'YEARLY' && !months.length && m !== firstDate.getUTCMonth()) continue
    }
    bucket.push(instant({ ...first, parts: parts(at) }))
  }
  return out
}

function eventLength(event: Property[], start: Stamp) {
  const ending = event.find(p => p.name === 'DTEND')
  const duration = event.find(p => p.name === 'DURATION')
  if (ending && duration) return fail('end-and-duration')
  if (duration) {
    const match = /^P(?:(\d+)W|(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?)$/.exec(duration.value)
    if (!match || !match.slice(1).some(Boolean)) return fail('duration')
    const length = Number(match[1] ?? 0) * 7 * day + Number(match[2] ?? 0) * day + Number(match[3] ?? 0) * 3600000 + Number(match[4] ?? 0) * 60000 + Number(match[5] ?? 0) * 1000
    if (!Number.isSafeInteger(length) || start.allDay && length % day) return fail('duration-range')
    return length
  }
  if (!ending) return start.allDay ? day : 0
  const end = stamp(ending)
  if (end.allDay !== start.allDay) return fail('end-type')
  const length = start.allDay ? utc(end.parts) - utc(start.parts) : instant(end) - instant(start)
  if (length < 0) return fail('negative-duration')
  return length
}

function occurrenceEnd(start: Stamp, time: number, length: number) {
  if (!start.allDay) return time + length
  const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: start.zone, year: 'numeric', month: '2-digit', day: '2-digit' })
  const fields = Object.fromEntries(formatter.formatToParts(time).map(p => [p.type, p.value]))
  const end = new Date(Date.UTC(Number(fields.year), Number(fields.month) - 1, Number(fields.day)) + length)
  return instant({ ...start, parts: parts(end) })
}

export function parseCalendar(text: string, now = Date.now()): CalendarEvent[] {
  if (text.length > 2097152 || !/^BEGIN:VCALENDAR/m.test(text)) fail('calendar')
  const lines = text.replace(/\r\n[ \t]|\n[ \t]/g, '').split(/\r?\n/)
  const events: Property[][] = []
  let current: Property[] | null = null, nested = 0
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { if (current) fail('nested-event'); current = []; nested = 0 }
    else if (line === 'END:VEVENT') { if (!current) fail('event-end'); events.push(current!); current = null }
    else if (current) { if (line.startsWith('BEGIN:')) nested++; else if (line.startsWith('END:')) nested--; else if (!nested && line) current.push(property(line)) }
  }
  if (current || events.length > 10000) fail('event-limit')
  const end = now + 90 * day
  const result = new Map<string, CalendarEvent>()
  const overrides: { uid: string; recurrence: number; event: Property[] }[] = []
  const budget = { remaining: 250000 }
  for (const event of events) {
    const get = (key: string) => event.find(p => p.name === key)
    const uid = get('UID')?.value
    if (!uid) fail('uid')
    const recurrence = get('RECURRENCE-ID')
    if (recurrence) { if (recurrence.params.RANGE) fail('recurrence-range'); overrides.push({ uid: uid!, recurrence: instant(stamp(recurrence)), event }); continue }
    if (get('STATUS')?.value === 'CANCELLED') continue
    const dt = get('DTSTART'); if (!dt) fail('start')
    const start = stamp(dt!), first = instant(start)
    if (get('EXRULE') || event.filter(p => p.name === 'RRULE').length > 1) fail('multiple-or-exclusion-rule')
    const length = eventLength(event, start)
    const rule = get('RRULE')
    const times = rule ? expand(start, rule.value, end, budget) : [first]
    const exclusions = new Set<number>()
    for (const item of event) if (item.name === 'EXDATE' || item.name === 'RDATE') for (const value of item.value.split(',')) {
      const time = instant(stamp({ ...item, value })); if (item.name === 'EXDATE') exclusions.add(time); else times.push(time)
    }
    for (const time of new Set(times)) {
      const finish = occurrenceEnd(start, time, length)
      if (exclusions.has(time) || finish < now || time > end) continue
      const key = `${uid}:${time}`
      result.set(key, { id: key, title: unescape(get('SUMMARY')?.value ?? uid!), description: unescape(get('DESCRIPTION')?.value ?? ''), start: time, end: finish, allDay: start.allDay })
    }
  }
  for (const override of overrides) {
    result.delete(`${override.uid}:${override.recurrence}`)
    const get = (key: string) => override.event.find(p => p.name === key)
    if (get('STATUS')?.value === 'CANCELLED') continue
    const dt = get('DTSTART'); if (!dt) fail('override-start')
    const value = stamp(dt!), start = instant(value)
    const ending = occurrenceEnd(value, start, eventLength(override.event, value))
    if (ending >= now && start <= end) { const key = `${override.uid}:${override.recurrence}`; result.set(key, { id: key, title: unescape(get('SUMMARY')?.value ?? override.uid), description: unescape(get('DESCRIPTION')?.value ?? ''), start, end: ending, allDay: value.allDay }) }
  }
  if (result.size > 512) fail('event-limit-512')
  return [...result.values()].sort((a, b) => a.start - b.start)
}
