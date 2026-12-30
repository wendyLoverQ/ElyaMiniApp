import { ClipboardHistory, type Clip } from '../clipboard'
import { Panel } from '../panel'
import { button, confirmed, el, empty, input, report, select, toast } from '../dom'
import { glyph, iconButton } from '../icons'
import { bytes, t, language } from '../i18n'

export async function history(p: Panel, clips: ClipboardHistory) {
  const query = input('search', t('search'))
  const filters = el('div', 'segments')
  const list = el('div', 'clipboard-cards')
  let filter = 'all'
  let count = 20
  let generation = 0
  const urls = new Map<string, string>()
  const pending = new Map<string, Promise<string | undefined>>()
  const fullText = new Map<string, string>()
  const observer = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { const node = entry.target as HTMLElement; const item = clips.items.find(item => item.id === node.dataset.id); if (item) void preview(item, node).catch(error => { if (p.alive) report(error) }); observer.unobserve(node) } }, { root: list, rootMargin: '140px' })
  const preview = async (item: Clip, target: HTMLElement) => {
    const revision = generation
    if (item.kind === 'text') {
      const text = fullText.get(item.id) ?? await p.store.read(`clip.${item.id}`, (v): v is string => typeof v === 'string', '')
      if (p.alive) fullText.set(item.id, text)
      if (p.alive && revision === generation && target.isConnected) target.textContent = text
      return
    }
    if (item.kind !== 'image' || !item.blobId) return
    const apply = (url: string) => { const image = el('img'); image.src = url; image.alt = item.label; target.replaceChildren(image) }
    if (urls.has(item.id)) { apply(urls.get(item.id)!); return }
    if (item.size > 32 * 1048576) { target.textContent = `${item.label} · ${bytes(item.size)}`; return }
    let reading = pending.get(item.id)
    if (!reading) {
      reading = (async () => {
      const chunks: Uint8Array<ArrayBuffer>[] = []
      let offset = 0
      while (offset < item.size && p.alive) {
        const result = await p.rt.call('blobs.read', { id: item.blobId!, offset, length: Math.min(262144, item.size - offset) })
        const data = Uint8Array.from(atob(result.base64), c => c.charCodeAt(0))
        if (!data.length || data.length + offset > item.size) throw new Error('WEB_PET_DESKTOP_CHANGED')
        chunks.push(data); offset += data.length
        if (result.eof) break
      }
      if (!p.alive || !clips.items.some(clip => clip.id === item.id)) return
      if (offset !== item.size) throw new Error('WEB_PET_DESKTOP_CHANGED')
      while (urls.size >= 8) { const key = urls.keys().next().value!; URL.revokeObjectURL(urls.get(key)!); urls.delete(key) }
      const url = URL.createObjectURL(new Blob(chunks, { type: 'image/png' })); urls.set(item.id, url); return url
      })().finally(() => pending.delete(item.id))
      pending.set(item.id, reading)
    }
    const url = await reading
    if (url && p.alive && revision === generation && target.isConnected) apply(url)
  }
  const paste = async (item: Clip) => {
    const windows = await p.rt.call('windows.get', {})
    const existing = p.root.querySelector('.calendar-overlay'); existing?.remove()
    if (!p.alive) return
    const box = el('div', 'calendar-overlay')
    const target = select(windows.windows.map(w => w.id), id => windows.windows.find(w => w.id === id)?.title || t('unknown'), windows.windows.find(w => w.foreground)?.id ?? windows.windows[0]?.id ?? '')
    box.append(el('h3', '', t('target')), target, button('paste', async () => {
      if (!target.value) throw new Error('WEB_PET_DESKTOP_INVALID:target')
      await clips.copy(item)
      if (!(await p.rt.call('input.paste', { windowId: target.value })).sent) throw new Error('WEB_PET_DESKTOP_FAILED')
      box.remove(); toast(t('submitted'))
    }), iconButton('close', () => box.remove(), 'close', 'close-overlay'))
    p.root.append(box)
  }
  const render = () => {
    ++generation; observer.disconnect()
    const q = query.value.toLocaleLowerCase()
    const filtered = clips.items.filter(item => (filter === 'all' || filter === 'links' && item.kind === 'text' && /^https?:\/\//i.test(item.label) || item.kind === filter) && (fullText.get(item.id) ?? item.label).toLocaleLowerCase().includes(q)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created - a.created)
    list.replaceChildren(...filtered.slice(0, count).map(item => {
      const isLink = item.kind === 'text' && /^https?:\/\//i.test(item.label)
      const copy = button('', async () => { await clips.copy(item); toast(t('done')) }, 'clip-content', true)
      copy.dataset.id = item.id; copy.setAttribute('aria-label', t('copy')); copy.title = t('copy')
      if (item.kind === 'files' && item.fileIds.length) {
        copy.draggable = true
        copy.addEventListener('dragstart', event => { event.preventDefault(); event.stopPropagation(); void p.rt.call('files.drag', { ids: item.fileIds }).catch(report) })
      }
      if (item.kind === 'files') copy.append(glyph('files', 28), el('p', '', item.label))
      else if (item.kind === 'image') copy.append(glyph('image', 28))
      else copy.textContent = fullText.get(item.id) ?? item.label
      const time = el('time', '', new Date(item.created).toLocaleTimeString(language(), { hour: '2-digit', minute: '2-digit' }))
      time.title = new Date(item.created).toLocaleString(language())
      const footer = el('div', 'clip-footer', glyph(isLink ? 'link' : item.kind === 'text' ? 'documents' : item.kind, 12), time, iconButton(item.pinned ? 'unpin' : 'pin', () => clips.pin(item), 'pin', item.pinned ? 'pinned' : ''), iconButton('remove', () => clips.remove(item)))
      if (p.rt.supports('input.paste') && p.rt.supports('windows.get')) footer.append(iconButton('paste', () => paste(item), 'clipboard'))
      const card = el('article', 'clip-card', copy, footer)
      observer.observe(copy); return card
    }))
    if (filtered.length > count) list.append(button('more', () => { count += 20; render() }))
    if (!filtered.length) list.append(empty())
    filters.replaceChildren(...(['all', 'text', 'links', 'image', 'files'] as const).map(key => button(key === 'links' ? 'links' : key, () => { filter = key; count = 20; render() }, filter === key ? 'active' : '')))
    for (const [key, url] of urls) if (!clips.items.some(item => item.id === key)) { URL.revokeObjectURL(url); urls.delete(key) }
  }
  const pause = iconButton('pause', () => { clips.paused = !clips.paused; pause.replaceChildren(glyph(clips.paused ? 'play' : 'pause')); pause.title = t(clips.paused ? 'play' : 'pause') })
  const clear = confirmed('remove', 'clearHistory', async () => { for (const item of [...clips.items].filter(item => !item.pinned)) await clips.remove(item) })
  clear.className = 'icon-button'; clear.replaceChildren(glyph('remove')); clear.title = t('clearHistory')
  query.addEventListener('input', () => { count = 20; render() })
  p.root.append(el('div', 'clipboard-toolbar', filters, query, pause, clear), list)
  p.cleanup(clips.subscribe(render))
  p.cleanup(() => { ++generation; observer.disconnect(); urls.forEach(url => URL.revokeObjectURL(url)); urls.clear() })
  render()
}
