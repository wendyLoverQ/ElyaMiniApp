import type { ElyaDesktopFile, ElyaDesktopConversionFormat } from '../../sdk/elya-mini-app'
import { Panel } from '../panel'
import { button, confirmed, el, empty, input, note, report, row } from '../dom'
import { glyph, iconButton } from '../icons'
import { bytes, t } from '../i18n'
import { strings } from '../store'

// TRAE / GPT-6 / 模型 ID 无法确认：原生文件由宿主换成当前资源句柄；页面仅编排暂存架和转换输入。
function acceptDrops(target: HTMLElement, p: Panel, receive: (files: ElyaDesktopFile[]) => Promise<void> | void) {
  const over = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = 'copy'; target.classList.add('file-drag-over')
  }
  const leave = (event: DragEvent) => { if (!(event.relatedTarget instanceof Node) || !target.contains(event.relatedTarget)) target.classList.remove('file-drag-over') }
  const drop = (event: DragEvent) => {
    if (!event.dataTransfer?.types.includes('Files')) return
    event.preventDefault(); event.stopPropagation(); target.classList.remove('file-drag-over'); target.closest('.island')?.classList.remove('file-drag-over')
    const files = Array.from(event.dataTransfer.files)
    if (!files.length) return
    void p.rt.importFiles(files).then(result => { if (p.alive) return receive(result.items) }).catch(report)
  }
  target.addEventListener('dragover', over); target.addEventListener('dragleave', leave); target.addEventListener('drop', drop)
  p.cleanup(() => { target.removeEventListener('dragover', over); target.removeEventListener('dragleave', leave); target.removeEventListener('drop', drop) })
}

export async function shelf(p: Panel) {
  let ids = await p.store.read('shelf', strings, [])
  const list = el('div', 'shelf-grid')
  const query = input('search', t('search')); query.className = 'shelf-query'
  const title = el('strong', 'shelf-count')
  let folder: ElyaDesktopFile | null = null
  let offset = 0, generation = 0, timer = 0
  const urls = new Set<string>()
  const add = async (newIds: string[]) => {
    const next = [...new Set([...ids, ...newIds])]
    if (next.length > 100) throw new Error('WEB_PET_STORAGE_LIMIT')
    await p.store.write('shelf', next); ids = next; await load()
  }
  const thumbnail = async (file: ElyaDesktopFile, target: HTMLElement, token: number) => {
    const mime: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp' }
    const type = mime[file.name.split('.').pop()!.toLowerCase()]
    if (!type || !file.size || file.size > 4 * 1048576) return
    const chunks: Uint8Array<ArrayBuffer>[] = []; let at = 0
    try {
      while (at < file.size && p.alive && token === generation) {
        const result = await p.rt.call('files.read', { id: file.id, offset: at, length: Math.min(262144, file.size - at) })
        const data = Uint8Array.from(atob(result.base64), c => c.charCodeAt(0))
        if (!data.length || at + data.length > file.size) throw new Error('WEB_PET_DESKTOP_CHANGED')
        chunks.push(data); at += data.length; if (result.eof) break
      }
      if (!p.alive || token !== generation || !target.isConnected) return
      if (at !== file.size) throw new Error('WEB_PET_DESKTOP_CHANGED')
      const url = URL.createObjectURL(new Blob(chunks, { type })); urls.add(url)
      const image = el('img'); image.src = url; image.alt = file.name; target.replaceChildren(image)
    } catch (error) { if (p.alive && token === generation) report(error) }
  }
  const fileCell = (file: ElyaDesktopFile, token: number) => {
    const extension = file.name.split('.').pop()!.toLowerCase()
    const kind = file.directory ? 'files' : /^(mp3|m4a|wav|flac|ogg)$/.test(extension) ? 'music' : /^(png|jpg|jpeg|webp|gif|bmp)$/.test(extension) ? 'image' : 'documents'
    const icon = el('span', `shelf-icon ${kind} ext-${extension.replace(/[^a-z0-9]/g, '').slice(0, 6)}`, glyph(kind, 28))
    const open = button('', async () => {
      if (file.directory) { folder = file; offset = 0; await load() }
      else if (!(await p.rt.call('files.open', { id: file.id })).completed) throw new Error('WEB_PET_DESKTOP_FAILED')
    }, 'file-open', true)
    open.append(icon, el('span', '', file.name)); open.title = `${file.name} · ${bytes(file.size)}`
    open.draggable = true
    open.addEventListener('dragstart', event => { event.preventDefault(); event.stopPropagation(); void p.rt.call('files.drag', { ids: [file.id] }).catch(report) })
    const actions = el('div', 'actions', iconButton('reveal', async () => { if (!(await p.rt.call('files.reveal', { id: file.id })).completed) throw new Error('WEB_PET_DESKTOP_FAILED') }, 'files'))
    if (!file.directory) for (const action of ['copy', 'move'] as const) actions.append(iconButton(action, async () => {
      const destination = await p.rt.call('files.saveDialog', { name: file.name })
      if (destination.cancelled) return
      if (destination.items.length !== 1) throw new Error('WEB_PET_DESKTOP_FAILED')
      const result = await p.rt.call(action === 'copy' ? 'files.copy' : 'files.move', { id: file.id, destination: destination.items[0].id })
      if (!result.completed) throw new Error('WEB_PET_DESKTOP_FAILED')
      if (action === 'move') {
        const next = ids.filter(id => id !== file.id)
        await p.store.write('shelf', next); ids = next
      }
      await load()
    }, action === 'copy' ? 'copy' : 'right'))
    const remove = iconButton(ids.includes(file.id) ? 'remove' : 'pin', async () => {
      if (!ids.includes(file.id)) { await add([file.id]); return }
      const next = ids.filter(id => id !== file.id); await p.store.write('shelf', next); ids = next; await load()
    }, ids.includes(file.id) ? 'close' : 'pin', 'shelf-remove')
    const cell = el('article', 'shelf-file', open, actions, remove)
    return { cell, load: () => thumbnail(file, icon, token) }
  }
  const load = async (append = false) => {
    const token = ++generation
    const files: ElyaDesktopFile[] = []
    const unavailable: { id: string; error: unknown }[] = []
    let more = false
    if (folder) {
      const page = await p.rt.call('files.children', { id: folder.id, query: query.value, offset, limit: 20 }); files.push(...page.items); more = page.hasMore
    } else for (const id of ids) {
      if (!p.alive || token !== generation) return
      try { const file = await p.rt.call('files.stat', { id }); if (file.name.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())) files.push(file) }
      catch (error) { report(error); unavailable.push({ id, error }) }
    }
    if (!p.alive || token !== generation) return
    title.textContent = folder ? folder.name : `${ids.length} ${t('shelf')}`
    back.hidden = !folder
    if (!append) { urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); list.replaceChildren() }
    list.querySelector('.more')?.remove()
    const cells = files.map(file => fileCell(file, token)); list.append(...cells.map(item => item.cell))
    for (const item of unavailable) {
      const remove = iconButton('remove', async () => { const next = ids.filter(id => id !== item.id); await p.store.write('shelf', next); ids = next; await load() }, 'close', 'shelf-remove')
      list.append(el('article', 'shelf-file unavailable', el('div', 'file-open', el('span', 'shelf-icon', glyph('documents', 28)), el('span', '', t('unavailable'))), remove))
    }
    if (more) list.append(button('more', async () => { offset += 20; await load(true) }, 'more'))
    if (!list.childElementCount) list.append(empty())
    for (let i = 0; i < cells.length && p.alive && token === generation; i += 2) await Promise.all(cells.slice(i, i + 2).map(cell => cell.load()))
  }
  const back = iconButton('shelf', async () => { folder = null; offset = 0; await load() }, 'left'); back.hidden = true
  const clear = confirmed('clear', 'clearShelf', async () => { await p.store.write('shelf', []); ids = []; folder = null; await load() })
  p.root.append(el('div', 'shelf-toolbar', back, title, query, iconButton('choose', async () => { const result = await p.rt.call('files.pick', { multiple: true, directory: false }); if (!result.cancelled) await add(result.items.map(file => file.id)) }, 'add'), iconButton('files', async () => { const result = await p.rt.call('files.pick', { multiple: false, directory: true }); if (!result.cancelled) await add(result.items.map(file => file.id)) }), clear), list)
  query.addEventListener('input', () => { ++generation; clearTimeout(timer); timer = window.setTimeout(() => { offset = 0; void load().catch(report) }, 160) })
  p.cleanup(() => { ++generation; clearTimeout(timer); urls.forEach(url => URL.revokeObjectURL(url)) })
  acceptDrops(p.root, p, async files => { folder = null; offset = 0; await add(files.map(file => file.id)) })
  await load()
}

const groups: Record<'image' | 'audio' | 'video' | 'transparentVideo' | 'documents', ElyaDesktopConversionFormat[]> = {
  image: ['png', 'jpg', 'tiff', 'bmp', 'images-pdf'], audio: ['mp3', 'm4a', 'wav', 'flac'], video: ['mp4'], transparentVideo: ['hap', 'webm'], documents: ['pdf-text', 'pdf-images', 'pdf', 'docx', 'txt', 'rtf', 'xlsx', 'csv', 'pptx'],
}
export async function conversion(p: Panel) {
  const formats = await p.rt.call('conversion.formats', {})
  let sources = p.context.conversionSources
  let destination: ElyaDesktopFile | undefined
  let format: ElyaDesktopConversionFormat = 'png'
  let kind: keyof typeof groups = 'image'
  const types = el('div', 'conversion-types')
  const sourcesLabel = el('span', '', t('selectHint')), destinationLabel = el('span', 'muted', t('destination'))
  const picker = el('div', 'conversion-format-buttons')
  const alphaHint = note('alphaNote')
  let quality: 'quality' | 'compact' = 'quality'
  const preset = el('div', 'video-quality')
  preset.setAttribute('role', 'group')
  preset.setAttribute('aria-label', t('options'))
  const choices = (['quality', 'compact'] as const).map(key => {
    const option = button(key, () => {
      quality = key
      for (const choice of choices) choice.setAttribute('aria-pressed', String(choice === option))
    })
    option.setAttribute('aria-pressed', String(key === quality))
    return option
  })
  preset.append(...choices)
  const choose = button('', async () => {
    const result = await p.rt.call('files.pick', { multiple: true, directory: false })
    if (result.cancelled) return
    receive(result.items)
  }, 'conversion-drop', true)
  choose.append(glyph('files', 30), sourcesLabel)
  const receive = (files: ElyaDesktopFile[]) => {
    if (files.some(file => file.directory)) throw new Error('WEB_PET_DESKTOP_INVALID')
    sources = files; p.context.conversionSources = files
    sourcesLabel.textContent = files.length ? files.map(file => file.name).join(', ') : t('selectHint'); sourcesLabel.title = sourcesLabel.textContent
  }
  receive(sources)
  acceptDrops(p.root, p, receive)
  const destinationButton = button('', async () => {
    const result = await p.rt.call('files.pick', { multiple: false, directory: true, writable: true })
    if (!result.cancelled) { destination = result.items[0]; destinationLabel.textContent = destination?.name ?? t('destination') }
  }, 'conversion-destination', true); destinationButton.append(glyph('files', 14), destinationLabel)
  const draw = () => {
    types.replaceChildren(...(Object.keys(groups) as (keyof typeof groups)[]).map(key => {
      const item = button(key, () => { kind = key; format = groups[key].find(id => formats.formats.find(f => f.id === id)?.available) ?? groups[key][0]; draw() }, kind === key ? 'active' : '')
      item.prepend(glyph(key === 'transparentVideo' ? 'video' : key, 18)); return item
    }))
    picker.replaceChildren(...groups[kind].map(id => {
      const info = formats.formats.find(item => item.id === id)
      const item = button(id === 'hap' ? 'HAP Alpha · MOV' : id === 'webm' ? 'VP9 Alpha · WebM' : id.toUpperCase().replace('PDF-', 'PDF → '), () => { format = id; draw() }, format === id ? 'active' : '', true)
      item.disabled = !info?.available; return item
    }))
    preset.hidden = format !== 'mp4' && format !== 'webm'
    alphaHint.hidden = kind !== 'transparentVideo'
  }
  const jobs = el('div', 'conversion-jobs')
  let loading = false, pending = false, offset = 0
  const load = async (append = false) => {
    if (loading) { pending = true; return }
    loading = true
    try {
      const page = await p.rt.call('conversion.list', { offset, limit: 12 })
      if (!p.alive) return
      if (!append) jobs.replaceChildren()
      jobs.querySelector('.more')?.remove()
      for (const job of page.items) {
        const running = job.state === 'running' || job.state === 'cancelling'
        const action = running ? iconButton('cancel', async () => { await p.rt.call('conversion.cancel', { id: job.id }); offset = 0; await load() }, 'close') : iconButton('remove', async () => { await p.rt.call('conversion.forget', { id: job.id }); offset = 0; await load() })
        const item = row(job.format.toUpperCase(), `${t(job.state)}${job.progress !== null ? ` · ${Math.round(job.progress * 100)}%` : ''}`, action)
        if (running) { const bar = el('progress'); if (job.progress !== null) { bar.max = 1; bar.value = job.progress }; item.append(bar) }
        jobs.append(item)
        for (const file of job.outputs) {
          const output = row(file.name, bytes(file.size), iconButton('open', async () => { if (!(await p.rt.call('files.open', { id: file.id })).completed) throw new Error('WEB_PET_DESKTOP_FAILED') }, 'right'), iconButton('reveal', async () => { if (!(await p.rt.call('files.reveal', { id: file.id })).completed) throw new Error('WEB_PET_DESKTOP_FAILED') }, 'files'))
          output.draggable = true
          output.addEventListener('dragstart', event => { event.preventDefault(); event.stopPropagation(); void p.rt.call('files.drag', { ids: [file.id] }).catch(report) })
          jobs.append(output)
        }
      }
      if (page.hasMore) jobs.append(button('more', async () => { offset += 12; await load(true) }, 'more'))
    } finally { loading = false; if (pending && p.alive) { pending = false; void load().catch(report) } }
  }
  const run = button('run', async () => {
    if (!sources.length) { choose.click(); return }
    if (!destination) { destinationButton.click(); return }
    const supported = formats.formats.find(f => f.id === format)
    if (!supported?.available) throw new Error(`WEB_PET_DESKTOP_UNAVAILABLE:${supported?.reason ?? format}`)
    await p.rt.call('conversion.start', { ids: sources.map(file => file.id), destination: destination.id, format, ...(format === 'mp4' || format === 'webm' ? { options: quality === 'compact' ? { videoCrf: 28, maxWidth: 1280 } : { videoCrf: format === 'webm' ? 24 : 20 } } : {}) })
    offset = 0; await load()
  }, 'conversion-run')
  p.root.append(el('div', 'conversion-layout', types, el('div', 'conversion-body', choose, picker, alphaHint, el('div', 'toolbar conversion-actions', destinationButton, preset, run), jobs, el('details', '', el('summary', '', t('options')), note('conversionNote')))))
  draw(); await load()
  await p.watch('conversion.changed', () => { offset = 0; void load().catch(report) })
}
