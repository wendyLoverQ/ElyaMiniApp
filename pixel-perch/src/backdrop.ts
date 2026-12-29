import type { ElyaPetApi, WebPetInteractionRegion } from '../sdk/elya-mini-app'
import { report } from './dom'

// TRAE / GPT-6 / model ID unavailable: match the rendered silhouette, including animated shoulders and lower corners.
export function followBackdrop(api: ElyaPetApi, shell: HTMLElement): () => void {
  let disposed = false, nativeFailed = false, pending = false, changed = true, previous = '', frame = 0
  const observer = new ResizeObserver(() => { changed = true })
  const mutation = new MutationObserver(() => { changed = true })
  observer.observe(shell)
  mutation.observe(shell, { attributes: true, subtree: true, childList: true, attributeFilter: ['class', 'hidden'] })
  function update() {
    if (disposed) return
    if (changed) {
      changed = false
      const polygon = contour(shell)
      const regions: WebPetInteractionRegion[] = [{ shape: 'polygon', action: 'drag', points: polygon, hostGestures: ['move'] }]
      for (const element of shell.querySelectorAll<HTMLElement>('.content, .navigation button')) {
        if (!element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue
        const r = element.getBoundingClientRect()
        if (r.width > 0 && r.height > 0) regions.push({ shape: 'rect', action: 'interactive', x: r.x, y: r.y, width: r.width, height: r.height, hostGestures: [] })
      }
      api.setInteractionSurface({ width: innerWidth, height: innerHeight, regions })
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
  const slim = shell.classList.contains('slim'), auxiliary = shell.classList.contains('auxiliary')
  const shoulder = slim || auxiliary ? 0 : 12
  const style = getComputedStyle(shell, '::before')
  const radius = Math.min(parseFloat(style.borderBottomLeftRadius), rect.height / (auxiliary ? 2 : 1), (rect.width - shoulder * 2) / 2)
  const topRadius = auxiliary ? radius : 0
  const points: Array<{ x: number; y: number }> = []
  const point = (x: number, y: number) => points.push({ x: Math.round((rect.x + x) * 100) / 100, y: Math.round((rect.y + y) * 100) / 100 })
  const arc = (x: number, y: number, r: number, from: number, to: number) => {
    for (let i = 0; i <= 12; i++) { const a = (from + (to - from) * i / 12) * Math.PI / 180; point(x + Math.cos(a) * r, y + Math.sin(a) * r) }
  }
  if (shoulder) {
    point(0, 0); point(rect.width, 0)
    arc(rect.width, 12, 12, -90, -180)
  } else {
    point(topRadius, 0); point(rect.width - topRadius, 0)
    arc(rect.width - topRadius, topRadius, topRadius, -90, 0)
  }
  point(rect.width - shoulder, rect.height - radius)
  arc(rect.width - shoulder - radius, rect.height - radius, radius, 0, 90)
  point(shoulder + radius, rect.height)
  arc(shoulder + radius, rect.height - radius, radius, 90, 180)
  if (shoulder) { point(12, 12); arc(0, 12, 12, 0, -90) }
  else { point(0, topRadius); arc(topRadius, topRadius, topRadius, 180, 270) }
  return points
}
