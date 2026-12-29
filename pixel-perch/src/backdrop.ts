import type { ElyaPetApi, WebPetInteractionRegion } from '../sdk/elya-mini-app'
import { report } from './dom'

// Codex / GPT-6 / 模型 ID 无法确认：浮岛的可拖动轮廓和原生背景共用同一组圆角坐标。
export function followBackdrop(api: ElyaPetApi, shell: HTMLElement): () => void {
  let disposed = false, nativeFailed = false, pending = false, changed = true, previous = '', frame = 0
  let lastSurface = ''
  const observer = new ResizeObserver(() => { changed = true })
  const mutation = new MutationObserver(() => { changed = true })
  observer.observe(shell)
  mutation.observe(shell, { attributes: true, attributeFilter: ['class'] })
  mutation.observe(shell.querySelector('.island-body')!, { attributes: true, attributeFilter: ['inert'] })
  mutation.observe(shell.querySelector('.navigation')!, { attributes: true, childList: true, attributeFilter: ['hidden'] })
  function update() {
    if (disposed) return
    if (changed) {
      changed = false
      const polygon = contour(shell)
      const regions: WebPetInteractionRegion[] = [{ shape: 'polygon', action: 'drag', points: polygon, hostGestures: ['move'] }]
      const clip = shell.getBoundingClientRect()
      for (const element of shell.querySelectorAll<HTMLElement>('.island-body:not([inert]) .content, .island-body:not([inert]) .navigation button')) {
        if (!element.checkVisibility({ checkVisibilityCSS: true })) continue
        const r = element.getBoundingClientRect()
        const x = Math.max(r.left, clip.left), y = Math.max(r.top, clip.top)
        const width = Math.min(r.right, clip.right) - x, height = Math.min(r.bottom, clip.bottom) - y
        if (width > 0 && height > 0) regions.push({ shape: 'rect', action: 'interactive', x, y, width, height, hostGestures: [] })
      }
      const surface = { width: innerWidth, height: innerHeight, regions }
      const surfaceKey = JSON.stringify(surface)
      if (surfaceKey !== lastSurface) {
        api.setInteractionSurface(surface)
        lastSurface = surfaceKey
      }
      const signature = JSON.stringify(polygon)
      if (!nativeFailed && !pending && signature !== previous) {
        previous = signature; pending = true
        void api.setBackdrop(polygon).catch(error => { nativeFailed = true; report(error) }).finally(() => { pending = false; changed = true })
      } else if (pending) {
        changed = true
      }
    }
    frame = requestAnimationFrame(update)
  }
  update()
  return () => { disposed = true; cancelAnimationFrame(frame); observer.disconnect(); mutation.disconnect() }
}

function contour(shell: HTMLElement): Array<{ x: number; y: number }> {
  const rect = shell.getBoundingClientRect()
  const style = getComputedStyle(shell, '::before')
  const radius = Math.min(parseFloat(style.borderBottomLeftRadius), rect.height / 2, rect.width / 2)
  const points: Array<{ x: number; y: number }> = []
  const point = (x: number, y: number) => points.push({ x: Math.round((rect.x + x) * 100) / 100, y: Math.round((rect.y + y) * 100) / 100 })
  const arc = (x: number, y: number, r: number, from: number, to: number) => {
    for (let i = 0; i <= 12; i++) { const a = (from + (to - from) * i / 12) * Math.PI / 180; point(x + Math.cos(a) * r, y + Math.sin(a) * r) }
  }
  arc(rect.width - radius, radius, radius, -90, 0)
  arc(rect.width - radius, rect.height - radius, radius, 0, 90)
  arc(radius, rect.height - radius, radius, 90, 180)
  arc(radius, radius, radius, 180, 270)
  return points
}
