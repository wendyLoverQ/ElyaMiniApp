// Codex / GPT-6 / 模型 ID 无法确认：用临界阻尼解析解推进尺寸，目标改变时沿用当前位置和速度。
class Spring {
  velocity = 0
  constructor(public value: number) {}
  step(target: number, seconds: number, rate: number, snap: boolean) {
    const offset = this.value - target
    const impulse = this.velocity + rate * offset
    const decay = Math.exp(-rate * seconds)
    this.value = target + (offset + impulse * seconds) * decay
    this.velocity = (this.velocity - rate * impulse * seconds) * decay
    if (snap || (Math.abs(this.value - target) < .12 && Math.abs(this.velocity) < 4)) {
      this.value = target
      this.velocity = 0
      return false
    }
    return true
  }
}

function fade(from: number, to: number, value: number) {
  const x = Math.max(0, Math.min(1, (value - from) / (to - from)))
  return x * x * (3 - 2 * x)
}

export function islandMotion(shell: HTMLElement, header: HTMLElement, body: HTMLElement, settle: () => void) {
  const width = new Spring(172), height = new Spring(38)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let open = false, media = false, instant = false, frame = 0, last = 0
  function draw(now: number) {
    frame = 0
    const seconds = Math.max(0, now - last) / 1000
    last = now
    const snap = instant || reduced.matches
    const changingWidth = width.step(open ? 554 : media ? 210 : 172, seconds, open ? 28 : 32, snap)
    const changingHeight = height.step(open ? 256 : 38, seconds, open ? 25 : 34, snap)
    const progress = (height.value - 38) / 218
    shell.style.width = width.value + 'px'
    shell.style.height = height.value + 'px'
    shell.style.borderRadius = (19 + 7 * progress) + 'px'
    header.style.opacity = String(1 - fade(0, .32, progress))
    body.style.opacity = String(fade(.34, .95, progress))
    body.style.transform = 'translate(-50%, ' + (-6 * (1 - progress)) + 'px)'
    if (changingWidth || changingHeight) frame = requestAnimationFrame(draw)
    else settle()
  }
  return {
    get closing() { return !open && height.value > 38 },
    target(next: boolean, playing: boolean, skip: boolean) {
      if (open === next && media === playing && instant === skip) return
      open = next
      media = playing
      instant = skip
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw) }
    },
    dispose() { cancelAnimationFrame(frame) }
  }
}
