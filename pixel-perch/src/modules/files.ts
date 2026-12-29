import type { ElyaDesktopFile, ElyaDesktopConversionFormat } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, el, empty, field, input, note, report, row, select, toast } from '../dom'
import { bytes, t } from '../i18n'
import { strings } from '../store'

export async function shelf(p: Panel) {
  let ids = await p.store.read('shelf', strings, [])
  const list = el('div', 'list')
  const query = input('search', t('search'))
  const childList = el('div', 'list')
  let folder: ElyaDesktopFile | null = null
  let childOffset = 0
  const children = async (append = false) => {
    if (!folder) return
    const page = await p.rt.call('files.children', { id: folder.id, query: query.value, offset: childOffset, limit: 20 })
    if (!p.alive) return
    if (!append) childList.replaceChildren(el('h3', '', folder.name))
    childList.querySelector('.more')?.remove()
    for (const file of page.items) childList.append(fileRow(file))
    if (page.hasMore) childList.append(button('more', async () => { childOffset += 20; await children(true) }, 'more'))
    if (!page.total) childList.append(empty())
  }
  const add = async (newIds: string[]) => {
    const next = [...new Set([...ids, ...newIds])]
    if (next.length > 100) throw new Error('WEB_PET_STORAGE_LIMIT')
    await p.store.write('shelf', next); ids = next; await load()
  }
  const fileRow = (file: ElyaDesktopFile) => row(file.name, bytes(file.size), button('open', async () => {
    if (file.directory) { folder = file; childOffset = 0; await children() }
    else { const result = await p.rt.call('files.open', { id: file.id }); toast(t(result.completed ? 'accepted' : 'failed')) }
  }), button('reveal', async () => { const result = await p.rt.call('files.reveal', { id: file.id }); toast(t(result.completed ? 'accepted' : 'failed')) }), button(ids.includes(file.id) ? 'remove' : 'pin', async () => {
    if (!ids.includes(file.id)) { await add([file.id]); return }
    const next = ids.filter(id => id !== file.id); await p.store.write('shelf', next); ids = next; await load()
  }), !file.directory && button('copy', async () => { const dest = await p.rt.call('files.saveDialog', { name: file.name }); if (dest.cancelled) return; if (dest.items.length !== 1) throw new Error('WEB_PET_DESKTOP_FAILED'); const result = await p.rt.call('files.copy', { id: file.id, destination: dest.items[0].id }); toast(t(result.completed ? 'done' : 'failed')) }))
  const load = async () => {
    const nodes: HTMLElement[] = []
    for (const id of ids) {
      try { const file = await p.rt.call('files.stat', { id }); if (file.name.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())) nodes.push(fileRow(file)) }
      catch (e) { report(e); nodes.push(row(id, t('unavailable'), button('remove', async () => { const next = ids.filter(x => x !== id); await p.store.write('shelf', next); ids = next; await load() }))) }
    }
    if (p.alive) list.replaceChildren(...(nodes.length ? nodes : [empty()]))
  }
  p.root.append(note('shelfNote'), el('div', 'form', query, button('refresh', async () => { await load(); if (folder) { childOffset = 0; await children() } }), button('choose', async () => { const result = await p.rt.call('files.pick', { multiple: true, directory: false }); if (!result.cancelled) await add(result.items.map(f => f.id)) }), button('files', async () => { const result = await p.rt.call('files.pick', { multiple: false, directory: true }); if (!result.cancelled) await add(result.items.map(f => f.id)) })), list, childList)
  await load()
}

const groups: Record<'image' | 'audio' | 'video' | 'documents', ElyaDesktopConversionFormat[]> = {
  image: ['png', 'jpg', 'tiff', 'bmp', 'images-pdf'], audio: ['mp3', 'm4a', 'wav', 'flac'], video: ['mp4'], documents: ['pdf-text', 'pdf-images', 'pdf', 'docx', 'txt', 'rtf', 'xlsx', 'csv', 'pptx'],
}
export async function conversion(p: Panel) {
  const formats = await p.rt.call('conversion.formats', {})
  let sources: ElyaDesktopFile[] = []
  let destination: ElyaDesktopFile | undefined
  let format: ElyaDesktopConversionFormat = 'png'
  const sourcesLabel = el('p', 'muted')
  const destinationLabel = el('p', 'muted')
  const picker = el('div', 'toolbar')
  const preset = select(['quality', 'compact'] as const, t, 'quality')
  const group = select(Object.keys(groups) as (keyof typeof groups)[], t, 'image', value => fillFormats(value))
  const fillFormats = (value: keyof typeof groups) => {
    const values = groups[value]
    format = values[0]
    const s = select(values, v => { const supported = formats.formats.find(f => f.id === v); return `${v.toUpperCase()}${supported?.available ? '' : ` · ${supported?.reason ?? t('unavailable')}`}` }, format, v => { format = v })
    picker.replaceChildren(s); preset.hidden = value !== 'video'
  }
  const jobs = el('div', 'list')
  let loading = false
  let offset = 0
  const load = async (append = false) => {
    if (loading) return
    loading = true
    try {
      const page = await p.rt.call('conversion.list', { offset, limit: 12 })
      if (!p.alive) return
      if (!append) jobs.replaceChildren()
      jobs.querySelector('.more')?.remove()
      for (const job of page.items) {
        const item = row(job.format.toUpperCase(), `${t(job.state)}${job.progress !== null ? ` · ${Math.round(job.progress * 100)}%` : ''}${job.errorCode ? ` · ${job.errorCode}` : ''}`, (job.state === 'running' || job.state === 'cancelling') ? button('cancel', async () => { await p.rt.call('conversion.cancel', { id: job.id }); offset = 0; await load() }) : button('remove', async () => { await p.rt.call('conversion.forget', { id: job.id }); offset = 0; await load() }))
        const outputs = el('div', 'list')
        for (const file of job.outputs) outputs.append(row(file.name, bytes(file.size), button('open', async () => { const result = await p.rt.call('files.open', { id: file.id }); toast(t(result.completed ? 'accepted' : 'failed')) })))
        jobs.append(item, outputs)
      }
      if (page.hasMore) jobs.append(button('more', async () => { offset += 12; await load(true) }, 'more'))
    } finally { loading = false }
  }
  p.root.append(note('conversionNote'), el('div', 'form', group, picker, preset), el('div', 'toolbar', button('choose', async () => { const result = await p.rt.call('files.pick', { multiple: true, directory: false }); if (!result.cancelled) { sources = result.items; sourcesLabel.textContent = sources.map(s => s.name).join(', ') } }), button('destination', async () => { const result = await p.rt.call('files.pick', { multiple: false, directory: true, writable: true }); if (!result.cancelled) { destination = result.items[0]; destinationLabel.textContent = destination?.name ?? '' } }), button('run', async () => {
    if (!sources.length || !destination) throw new Error('WEB_PET_DESKTOP_INVALID')
    const supported = formats.formats.find(f => f.id === format)
    if (!supported?.available) throw new Error(`WEB_PET_DESKTOP_UNAVAILABLE:${supported?.reason ?? format}`)
    await p.rt.call('conversion.start', { ids: sources.map(s => s.id), destination: destination.id, format, ...(format === 'mp4' ? { options: preset.value === 'compact' ? { videoCrf: 28, maxWidth: 1280 } : { videoCrf: 20 } } : {}) })
    offset = 0; await load()
  }), button('refresh', async () => { offset = 0; await load() })), field('files', sourcesLabel), field('output', destinationLabel), jobs)
  fillFormats('image'); await load()
  await p.watch('conversion.changed', () => { offset = 0; load().catch(report) })
}
