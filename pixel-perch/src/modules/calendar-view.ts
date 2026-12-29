import { Panel } from '../panel'
import { button, el, empty, field, input, note, row, select, toast } from '../dom'
import { parseCalendar, type CalendarEvent } from '../calendar'
import { t } from '../i18n'
import { reminders } from './personal'

export async function calendar(p: Panel) {
  const namespace = await p.store.namespace()
  const source = select(['calendar1', 'calendar2', 'calendar3'], v => `${t('source')} ${v.slice(-1)}`, 'calendar1')
  const list = el('div', 'list')
  const token = input('password', t('token')); token.autocomplete = 'off'
  let events: CalendarEvent[] = []
  let generation = 0
  const credentialKey = async (source: string, url: string) => {
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url)))).map(b => b.toString(16).padStart(2, '0')).join('')
    return `${source}.${hash.slice(0, 32)}`
  }
  const draw = () => {
    list.replaceChildren(...events.map(event => row(event.title, `${new Date(event.start).toLocaleString()}${event.allDay ? ` · ${t('date')}` : ''}\n${event.description}`, button('remind', async () => {
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${namespace}:${source.value}:${event.id}`)))).map(b => b.toString(16).padStart(2, '0')).join('')
      await p.rt.call('schedule.set', { id: `calendar-${hash.slice(0, 32)}`, dueAt: new Date(event.start).toISOString(), intervalSeconds: 0, title: event.title.slice(0, 120), body: event.description.slice(0, 2000) }); toast(t('saved'))
    }))))
    if (!events.length) list.append(empty())
  }
  p.root.append(note('feedSettings'), el('div', 'form', source, button('refresh', async () => {
    const selected = source.value
    const url = p.rt.api.settings[selected]
    const current = ++generation
    if (typeof url !== 'string' || !url || !p.rt.api.network) throw new Error('WEB_PET_NETWORK_DENIED')
    const credential = await p.rt.call('secrets.get', { key: await credentialKey(selected, url) })
    const result = await p.rt.api.network.fetch({ url, headers: credential.found && credential.value ? { Authorization: `Bearer ${credential.value}` } : {} })
    if (result.status !== 200) throw new Error(`WEB_PET_NETWORK_FAILED:HTTP_${result.status}`)
    if (current !== generation || !p.alive) return
    events = parseCalendar(result.body); draw()
  }), button('importIcs', async () => {
    const current = ++generation
    const result = await p.rt.call('files.pick', { multiple: false, directory: false })
    if (result.cancelled) return
    const file = result.items[0]
    if (!file || file.size === null || file.size > 2097152) throw new Error('WEB_PET_DESKTOP_LIMIT')
    const chunks: Uint8Array[] = []
    let offset = 0
    while (offset < file.size) { const chunk = await p.rt.call('files.read', { id: file.id, offset, length: 262144 }); const bytes = Uint8Array.from(atob(chunk.base64), c => c.charCodeAt(0)); if (!bytes.length && !chunk.eof) throw new Error('WEB_PET_DESKTOP_FAILED'); chunks.push(bytes); offset += bytes.length; if (chunk.eof) break }
    const bytes = new Uint8Array(offset); let start = 0; for (const chunk of chunks) { bytes.set(chunk, start); start += chunk.length }
    if (offset !== file.size) throw new Error('WEB_PET_DESKTOP_CHANGED')
    if (current !== generation || !p.alive) return
    events = parseCalendar(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); draw()
  })), el('details', '', el('summary', '', t('token')), field('token', token), button('save', async () => {
    const url = p.rt.api.settings[source.value]
    if (typeof url !== 'string' || !url) throw new Error('WEB_PET_NETWORK_DENIED')
    const key = await credentialKey(source.value, url)
    if (token.value) await p.rt.call('secrets.set', { key, value: token.value })
    else await p.rt.call('secrets.delete', { key })
    token.value = ''; toast(t('saved'))
  })), note('calendarLimit'), list, el('h3', '', t('remind')))
  source.addEventListener('change', () => { ++generation; events = []; token.value = ''; draw() })
  draw(); await reminders(p)
}
