import { Panel } from '../panel'
import { button, el, report } from '../dom'
import { strings } from '../store'

// TRAE / GPT-6 / 模型 ID 无法确认：原作 AI 页的入口、顺序、素材及弹簧参数来自 src/ai，网站经宿主声明来源打开。
const links = [
  ['chatgpt', 'ChatGPT', 'chatgpt', 'https://chatgpt.com/'],
  ['claude', 'Claude', 'claude', 'https://claude.ai/'],
  ['gemini', 'Gemini', 'gemini', 'https://gemini.google.com/'],
  ['perplexity', 'Perplexity', 'perplexity', 'https://www.perplexity.ai/'],
  ['copilot', 'Copilot', 'copilot', 'https://copilot.microsoft.com/'],
  ['grok', 'Grok', 'grok', 'https://grok.com/'],
  ['deepseek', 'DeepSeek', 'deepseek', 'https://chat.deepseek.com/'],
  ['meta', 'Meta AI', 'metaai', 'https://www.meta.ai/'],
  ['mistral', 'Mistral', 'mistral', 'https://chat.mistral.ai/'],
  ['qwen', 'Qwen', 'qwen', 'https://chat.qwen.ai/'],
  ['kimi', 'Kimi', 'kimi', 'https://www.kimi.com/'],
  ['notebooklm', 'NotebookLM', 'notebooklm', 'https://notebooklm.google.com/'],
  ['poe', 'Poe', 'poe', 'https://poe.com/'],
  ['huggingchat', 'HuggingChat', 'huggingface', 'https://huggingface.co/chat/'],
] as const

type Spring = { pos: number; vel: number }
const spring = (pos: number): Spring => ({ pos, vel: 0 })
function step(s: Spring, target: number, rate: number, dt: number, rest = .15, velocity = 3) {
  const from = s.pos - target, carry = (s.vel + rate * from) * dt, decay = Math.exp(-rate * dt)
  s.pos = target + (from + carry) * decay; s.vel = (s.vel - rate * carry) * decay
  if (Math.abs(s.pos - target) <= rest && Math.abs(s.vel) <= velocity) { s.pos = target; s.vel = 0; return false }
  return true
}

export async function assistants(p: Panel) {
  p.root.classList.add('ai-panel')
  const saved = await p.store.read('ai.order', strings, [])
  if (!p.alive) return
  const order = [...new Set([...saved.filter(id => links.some(link => link[0] === id)), ...links.map(link => link[0])])]
  const grid = el('div', 'ai-grid'); p.root.append(grid)
  let frame = 0, last = performance.now(), suppressClick = false, saving = false
  let floating: string | undefined
  let drag: { id: string; pointer: number; originX: number; originY: number; grabX: number; grabY: number; x: number; y: number; active: boolean; before: string[] } | undefined
  const positions = new Map<string, { node: HTMLButtonElement; x: Spring; y: Spring; lift: Spring }>()
  const slot = (index: number) => {
    const width = (grid.clientWidth - 36) / 7, height = (grid.clientHeight - 6) / 2
    return { x: index % 7 * (width + 6), y: Math.floor(index / 7) * (height + 6), width, height }
  }
  const animate = (now: number) => {
    frame = 0
    if (!p.alive) return
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now
    let moving = false
    for (const [id, motion] of positions) {
      const target = slot(order.indexOf(id)), lifted = drag?.id === id && drag.active
      const x = lifted ? drag!.x : target.x, y = lifted ? drag!.y : target.y
      const rate = lifted ? 55 : id === floating ? 24 : 22
      if (p.rt.api.settings.reduceMotion === true) { motion.x = spring(x); motion.y = spring(y); motion.lift = spring(lifted ? 1 : 0) }
      else { moving = step(motion.x, x, rate, dt) || moving; moving = step(motion.y, y, rate, dt) || moving; moving = step(motion.lift, lifted ? 1 : 0, 26, dt, .005, .05) || moving }
      const lift = motion.lift.pos
      motion.node.style.width = `${target.width + 5 * lift}px`; motion.node.style.height = `${target.height + 5 * lift}px`
      motion.node.style.transform = `translate(${motion.x.pos - 2.5 * lift}px,${motion.y.pos - 2.5 * lift}px)`
      motion.node.style.setProperty('--logo-size', `${30 + 2 * lift}px`)
      motion.node.style.zIndex = lifted || id === floating ? '2' : ''
      motion.node.classList.toggle('dragging', !!lifted)
    }
    if (moving) frame = requestAnimationFrame(animate)
    else floating = undefined
  }
  const draw = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(animate) } }
  const restore = (before: string[]) => { order.splice(0, order.length, ...before); draw() }
  for (const [id, name, logo, url] of links) {
    const tile = button(name, async () => {
      if (suppressClick) { suppressClick = false; return }
      if (!(await p.rt.call('system.openUrl', { url })).opened) throw new Error('WEB_PET_DESKTOP_FAILED')
    }, 'ai-tile', true)
    const image = el('img', 'brand-dark'); image.src = `assets/brands/${logo}.svg`; image.alt = ''; image.draggable = false
    const lightImage = el('img', 'brand-light'); lightImage.src = `assets/brands-light/${logo}.svg`; lightImage.alt = ''; lightImage.draggable = false
    tile.replaceChildren(image, lightImage, el('span', '', name)); tile.title = name
    tile.addEventListener('pointerdown', event => {
      if (event.button !== 0 || saving || drag) return
      suppressClick = false
      const rect = grid.getBoundingClientRect(), target = slot(order.indexOf(id))
      drag = { id, pointer: event.pointerId, originX: event.clientX, originY: event.clientY, grabX: event.clientX - rect.x - target.x, grabY: event.clientY - rect.y - target.y, x: target.x, y: target.y, active: false, before: [...order] }
      tile.setPointerCapture(event.pointerId)
    })
    tile.addEventListener('pointermove', event => {
      if (!drag || drag.id !== id || drag.pointer !== event.pointerId) return
      if (!drag.active && Math.hypot(event.clientX - drag.originX, event.clientY - drag.originY) < 6) return
      drag.active = true; suppressClick = true
      const area = grid.getBoundingClientRect(), shape = slot(0)
      drag.x = Math.max(-6, Math.min(area.width - shape.width + 6, event.clientX - area.x - drag.grabX))
      drag.y = Math.max(-6, Math.min(area.height - shape.height + 6, event.clientY - area.y - drag.grabY))
      const cx = drag.x + shape.width / 2, cy = drag.y + shape.height / 2
      const target = order.findIndex((_, i) => { const r = slot(i); return cx >= r.x + 2 && cx < r.x + r.width - 2 && cy >= r.y + 2 && cy < r.y + r.height - 2 })
      if (target >= 0 && target !== order.indexOf(id)) { order.splice(order.indexOf(id), 1); order.splice(target, 0, id) }
      draw()
    })
    const end = (cancel: boolean) => {
      if (!drag || drag.id !== id) return
      const completed = drag; drag = undefined
      if (tile.hasPointerCapture(completed.pointer)) tile.releasePointerCapture(completed.pointer)
      if (completed.active) {
        floating = completed.id
        if (cancel) restore(completed.before)
        else { saving = true; void p.store.write('ai.order', [...order]).catch(error => { restore(completed.before); report(error) }).finally(() => { saving = false }) }
      }
      draw()
    }
    tile.addEventListener('pointerup', () => end(false)); tile.addEventListener('pointercancel', () => end(true)); tile.addEventListener('lostpointercapture', () => end(true))
    tile.addEventListener('keydown', event => { if (event.key === 'Escape' && drag) { event.preventDefault(); event.stopPropagation(); end(true) } })
    grid.append(tile)
    const origin = slot(order.indexOf(id)); positions.set(id, { node: tile, x: spring(origin.x), y: spring(origin.y), lift: spring(0) })
  }
  const observer = new ResizeObserver(draw); observer.observe(grid); draw()
  p.cleanup(() => { cancelAnimationFrame(frame); observer.disconnect() })
}
