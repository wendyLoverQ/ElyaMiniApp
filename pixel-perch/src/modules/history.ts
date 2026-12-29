import { ClipboardHistory } from '../clipboard'
import { Panel } from '../panel'
import { button, el, empty, field, input, row, select, toast } from '../dom'
import { bytes, t } from '../i18n'
export async function history(p: Panel, clips: ClipboardHistory) {
  const query = input('search', t('search'))
  const windows = await p.rt.call('windows.get', {})
  const target = select(['', ...windows.windows.map(w => w.id)], v => windows.windows.find(w => w.id === v)?.title || t('none'), '')
  const list = el('div', 'list')
  let count = 20
  const render = () => {
    const filtered = clips.items.filter(c => c.label.toLocaleLowerCase().includes(query.value.toLocaleLowerCase())).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created - a.created)
    list.replaceChildren(...filtered.slice(0, count).map(item => row(item.label || t(item.kind === 'files' ? 'files' : item.kind === 'image' ? 'image' : 'clipboard'), `${new Date(item.created).toLocaleString()} · ${bytes(item.size)}`, button('copy', async () => { await clips.copy(item); toast(t('done')) }), button('paste', async () => { if (!target.value) throw new Error('WEB_PET_DESKTOP_INVALID:target'); await clips.copy(item); const result = await p.rt.call('input.paste', { windowId: target.value }); toast(t(result.sent ? 'submitted' : 'failed')) }), button(item.pinned ? 'unpin' : 'pin', () => clips.pin(item)), button('remove', () => clips.remove(item)))))
    if (filtered.length > count) list.append(button('more', () => { count += 20; render() }))
    if (!filtered.length) list.append(empty())
  }
  query.addEventListener('input', () => { count = 20; render() })
  p.root.append(el('div', 'form', query, field('target', target)), list)
  p.cleanup(clips.subscribe(render)); render()
}
