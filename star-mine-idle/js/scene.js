// 星矿挂机 · 小行星矿站场景
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// Canvas 2D 手绘矿站：地表熔炼炉、装配台、发射台，地下分层矿区、矿工与矿车、升降井与无人机。

const VW = 460
const VH = 330

const LAYOUT = {
  surfaceY: 142,
  refinery: { x: 150, y: 50, w: 112, h: 92 },
  chimney: { x: 168, y: 26, w: 14, h: 26 },
  hopper: { x: 262, y: 104, w: 24, h: 38 },
  assembler: { x: 286, y: 94, w: 106, h: 48 },
  pad: { x: 18, y: 116, w: 96, h: 26 },
  warehouse: { x: 400, y: 114, w: 48, h: 28 },
  lift: { x: 260, y: 142, w: 24, h: 158 },
  tunnels: [
    { id: 'z1', x: 36, y: 162, w: 224, h: 30, rigX: 72 },
    { id: 'z2', x: 36, y: 197, w: 224, h: 28, rigX: 86 },
    { id: 'z3', x: 36, y: 230, w: 224, h: 28, rigX: 100 },
  ],
  chamber: { x: 36, y: 263, w: 424, h: 62 },
  z4: { x: 100, y: 300 },
  z5: { x: 300, y: 300 },
  crystal: { x: 382, y: 296 },
}

const COLORS = {
  ore: '#e8a765',
  alloy: '#6fe0ff',
  core: '#b78cff',
  amber: '#ffb15c',
  amberDeep: '#ff7a2f',
  cyan: '#62e9ff',
  green: '#7df0a9',
  red: '#ff6a6a',
  metal: '#2b3550',
  metalLight: '#465a80',
  rock: '#131a29',
  rockLight: '#1c2438',
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function seedy(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

export class MineScene {
  constructor(canvas, options = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.fxLevel = options.fxLevel ?? 'full'
    this.onStationTap = options.onStationTap ?? (() => {})
    this.onSparkTap = options.onSparkTap ?? (() => {})
    this.onEmptyTap = options.onEmptyTap ?? (() => {})

    this.state = null
    this.derived = null
    this.dpr = 1
    this.scale = 1
    this.offsetX = 0
    this.offsetY = 0
    this.width = VW
    this.height = VH
    this.lastFrameAt = 0
    this.clock = 0
    this.particles = []
    this.floaters = []
    this.ripples = []
    this.spark = null
    this.sparkCooldown = 18 + Math.random() * 16
    this.ship = { launchAt: -1, duration: 2400 }
    this.drone = { collectAt: -9999, targetX: 0, targetY: 0, x: 420, y: 96 }
    this.spawnAcc = 0
    this.stars = []
    this.nebula = null
    this.reduced = options.reducedMotion === true
    this.numbersEnabled = true
    this.buildStars()
    this.resize()
  }

  setNumbersEnabled(value) {
    this.numbersEnabled = value !== false
  }

  buildStars() {
    const count = this.fxLevel === 'lite' ? 36 : 78
    this.stars = Array.from({ length: count }, (_, index) => ({
      x: 6 + seedy(index * 3 + 1) * (VW - 12),
      y: 4 + seedy(index * 5 + 2) * 118,
      r: 0.4 + seedy(index * 7 + 3) * 1.1,
      phase: seedy(index * 11 + 4) * Math.PI * 2,
      hue: seedy(index * 13 + 5) > 0.8 ? 'warm' : 'cool',
    }))
  }

  setFxLevel(level) {
    this.fxLevel = level === 'lite' ? 'lite' : 'full'
    this.buildStars()
    this.buildNebula()
  }

  setReducedMotion(value) {
    this.reduced = value === true
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect()
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round(height * this.dpr)
    this.width = width
    this.height = height
    this.scale = Math.min(width / VW, height / VH)
    this.offsetX = (width - VW * this.scale) / 2
    this.offsetY = (height - VH * this.scale) / 2
    this.buildNebula()
  }

  buildNebula() {
    const canvas = document.createElement('canvas')
    canvas.width = VW
    canvas.height = 142
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createLinearGradient(0, 0, 0, 142)
    gradient.addColorStop(0, '#040811')
    gradient.addColorStop(0.55, '#071021')
    gradient.addColorStop(1, '#0d1b33')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, VW, 142)
    const blobs = [
      { x: 90, y: 40, r: 90, color: 'rgba(70, 110, 220, 0.20)' },
      { x: 330, y: 30, r: 80, color: 'rgba(150, 90, 230, 0.18)' },
      { x: 220, y: 96, r: 110, color: 'rgba(30, 150, 190, 0.12)' },
      { x: 410, y: 90, r: 70, color: 'rgba(255, 150, 90, 0.08)' },
    ]
    for (const blob of blobs) {
      const radial = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r)
      radial.addColorStop(0, blob.color)
      radial.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = radial
      ctx.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2)
    }
    this.nebula = canvas
  }

  update(state, derived) {
    this.state = state
    this.derived = derived
  }

  screenToScene(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale,
    }
  }

  hitTest(x, y) {
    if (!this.state) return null
    if (this.spark) {
      const distance = Math.hypot(x - this.spark.x, y - this.spark.y)
      if (distance < 20) return { type: 'spark' }
    }
    for (let index = 0; index < 3; index += 1) {
      const tunnel = LAYOUT.tunnels[index]
      if (this.state.sites[index] && x >= tunnel.rigX - 20 && x <= tunnel.rigX + 34 && y >= tunnel.y - 22 && y <= tunnel.y + tunnel.h + 4) {
        return { type: 'site', index, id: `site:${this.state.sites[index].id}` }
      }
    }
    if (this.state.sites[3] && x >= 58 && x <= 168 && y >= 276 && y <= 326) {
      return { type: 'site', index: 3, id: 'site:z4' }
    }
    if (this.state.sites[4] && x >= 246 && x <= 352 && y >= 276 && y <= 326) {
      return { type: 'site', index: 4, id: 'site:z5' }
    }
    const ref = LAYOUT.refinery
    if (x >= ref.x && x <= ref.x + ref.w + 32 && y >= ref.y && y <= ref.y + ref.h + 6) return { type: 'station', id: 'refinery' }
    const asm = LAYOUT.assembler
    if (x >= asm.x && x <= asm.x + asm.w && y >= asm.y - 8 && y <= asm.y + asm.h + 4) return { type: 'station', id: 'assembler' }
    return null
  }

  handleTap(x, y) {
    const hit = this.hitTest(x, y)
    this.ripples.push({ x, y, born: this.clock, life: 0.5 })
    if (!hit) {
      this.onEmptyTap()
      return
    }
    if (hit.type === 'spark') {
      this.spark = null
      this.sparkCooldown = 34 + Math.random() * 26
      this.onSparkTap()
      return
    }
    this.onStationTap(hit.id)
  }

  burst(x, y, color, count = 14) {
    const total = this.fxLevel === 'lite' ? Math.ceil(count / 2) : count
    for (let index = 0; index < total; index += 1) {
      const angle = Math.random() * Math.PI * 2
      const speed = 18 + Math.random() * 46
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0.5 + Math.random() * 0.45,
        max: 0.95,
        size: 1 + Math.random() * 1.7,
        color,
      })
    }
  }

  floatText(text, x, y, color) {
    if (!this.numbersEnabled) return
    this.floaters.push({ text, x, y, born: this.clock, life: 1.35, color })
  }

  flashDrone(targetX, targetY) {
    this.drone.collectAt = this.clock
    this.drone.targetX = targetX
    this.drone.targetY = targetY
  }

  launchShip() {
    this.ship.launchAt = this.clock
    const pad = LAYOUT.pad
    this.burst(pad.x + pad.w / 2, pad.y + 12, COLORS.amberDeep, 22)
  }

  stationPoint(stationId) {
    if (stationId === 'refinery') {
      const ref = LAYOUT.refinery
      return { x: ref.x + ref.w - 30, y: ref.y + 26 }
    }
    if (stationId === 'assembler') {
      const asm = LAYOUT.assembler
      return { x: asm.x + asm.w / 2, y: asm.y + 6 }
    }
    if (stationId.startsWith('site:')) {
      const zoneId = stationId.slice(5)
      const index = ['z1', 'z2', 'z3', 'z4', 'z5'].indexOf(zoneId)
      return this.rigPoint(index)
    }
    return { x: 300, y: 120 }
  }

  rigPoint(index) {
    if (index < 3) {
      const tunnel = LAYOUT.tunnels[index]
      return { x: tunnel.rigX + 12, y: tunnel.y + 10 }
    }
    const pos = index === 3 ? LAYOUT.z4 : LAYOUT.z5
    return { x: pos.x, y: pos.y - 18 }
  }

  // ------------------------------------------------------------ 渲染

  render(now = performance.now()) {
    const ctx = this.ctx
    const dt = this.lastFrameAt === 0 ? 0.016 : Math.min(0.05, (now - this.lastFrameAt) / 1000)
    this.lastFrameAt = now
    this.clock += this.reduced ? dt * 0.35 : dt
    const t = this.clock

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, this.dpr * this.offsetX, this.dpr * this.offsetY)

    this.drawSky(ctx, t)
    this.drawSurface(ctx, t)
    this.drawUnderground(ctx, t)
    this.drawLift(ctx, t)
    this.drawPad(ctx, t)
    this.drawRefinery(ctx, t)
    this.drawAssembler(ctx, t)
    this.drawWarehouse(ctx, t)
    this.drawDrone(ctx, t)
    this.drawSpawn(ctx, t, dt)
    this.drawParticles(ctx, t)
    this.drawSpark(ctx, t, dt)
    this.drawFloating(ctx, t)
    this.drawVignette(ctx)
  }

  drawSky(ctx, t) {
    if (this.nebula) ctx.drawImage(this.nebula, 0, 0, VW, 142)
    else {
      ctx.fillStyle = '#050a16'
      ctx.fillRect(0, 0, VW, 142)
    }

    for (const star of this.stars) {
      const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.6 + star.phase))
      ctx.globalAlpha = twinkle
      ctx.fillStyle = star.hue === 'warm' ? '#ffd9a8' : '#cfe9ff'
      ctx.beginPath()
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // 带环行星
    const planetX = 372
    const planetY = 44
    ctx.save()
    ctx.shadowColor = 'rgba(120, 170, 255, 0.45)'
    ctx.shadowBlur = this.fxLevel === 'lite' ? 0 : 16
    const planetGradient = ctx.createRadialGradient(planetX - 8, planetY - 8, 2, planetX, planetY, 26)
    planetGradient.addColorStop(0, '#5b7fc7')
    planetGradient.addColorStop(0.6, '#2c3f74')
    planetGradient.addColorStop(1, '#101a35')
    ctx.fillStyle = planetGradient
    ctx.beginPath()
    ctx.arc(planetX, planetY, 24, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(planetX, planetY + 2, 37, 9, -0.32, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(120, 160, 230, 0.16)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.ellipse(planetX, planetY + 2, 39, 10, -0.32, 0, Math.PI * 2)
    ctx.stroke()

    // 远处货船
    const shipX = ((t * 9) % (VW + 160)) - 80
    ctx.save()
    ctx.globalAlpha = 0.5
    ctx.fillStyle = '#7f9ec4'
    ctx.beginPath()
    ctx.moveTo(shipX, 74)
    ctx.lineTo(shipX + 16, 77)
    ctx.lineTo(shipX + 16, 80)
    ctx.lineTo(shipX, 83)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(120, 200, 255, 0.75)'
    ctx.fillRect(shipX - 5, 77.5, 5, 1.4)
    ctx.restore()

    // 大气辉光
    const glow = ctx.createLinearGradient(0, 112, 0, 146)
    glow.addColorStop(0, 'rgba(90, 150, 230, 0)')
    glow.addColorStop(1, 'rgba(120, 170, 240, 0.16)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 112, VW, 34)
  }

  drawSurface(ctx, t) {
    const y = LAYOUT.surfaceY
    const gradient = ctx.createLinearGradient(0, y - 6, 0, y + 16)
    gradient.addColorStop(0, '#2a3450')
    gradient.addColorStop(0.35, '#1a2135')
    gradient.addColorStop(1, '#101626')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(0, y + 4)
    ctx.lineTo(38, y - 2)
    ctx.lineTo(70, y + 1)
    ctx.lineTo(104, y - 4)
    ctx.lineTo(150, y - 1)
    ctx.lineTo(196, y + 3)
    ctx.lineTo(240, y - 1)
    ctx.lineTo(286, y + 2)
    ctx.lineTo(320, y - 3)
    ctx.lineTo(368, y + 1)
    ctx.lineTo(408, y - 2)
    ctx.lineTo(460, y + 2)
    ctx.lineTo(460, y + 20)
    ctx.lineTo(0, y + 20)
    ctx.closePath()
    ctx.fill()

    // 地表碎石
    ctx.fillStyle = '#202a41'
    for (let index = 0; index < 16; index += 1) {
      const x = seedy(index * 2 + 9) * 460
      const size = 1 + seedy(index * 3 + 4) * 2.4
      ctx.beginPath()
      ctx.ellipse(x, y + 4 + seedy(index + 2) * 8, size, size * 0.6, 0, 0, Math.PI * 2)
      ctx.fill()
    }

    // 发射台
    const pad = LAYOUT.pad
    ctx.fillStyle = '#222c44'
    roundRect(ctx, pad.x, pad.y + 8, pad.w, pad.h - 4, 5)
    ctx.fill()
    ctx.fillStyle = '#2d3956'
    roundRect(ctx, pad.x + 6, pad.y + 10, pad.w - 12, pad.h - 8, 4)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 177, 92, 0.5)'
    ctx.lineWidth = 1
    for (let index = 0; index < 5; index += 1) {
      ctx.beginPath()
      ctx.moveTo(pad.x + 12 + index * 14, pad.y + 14)
      ctx.lineTo(pad.x + 19 + index * 14, pad.y + 14)
      ctx.stroke()
    }
    for (let index = 0; index < 3; index += 1) {
      const blink = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2 + index * 2))
      ctx.fillStyle = `rgba(125, 240, 169, ${blink})`
      ctx.beginPath()
      ctx.arc(pad.x + 14 + index * 34, pad.y + pad.h + 4, 1.8, 0, Math.PI * 2)
      ctx.fill()
    }

    // 火箭：发射动画
    const launchProgress = this.ship.launchAt >= 0 ? (this.clock - this.ship.launchAt) / (this.ship.duration / 1000) : 1
    if (launchProgress < 1) {
      const rocketY = pad.y + 6 - launchProgress * launchProgress * 260
      this.drawRocket(ctx, pad.x + pad.w / 2, rocketY, t, 1 - launchProgress)
    } else {
      this.drawRocket(ctx, pad.x + pad.w / 2, pad.y + 2, t, 1)
    }

    // 天线
    ctx.strokeStyle = '#3a4a6c'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(130, y)
    ctx.lineTo(132, y - 22)
    ctx.stroke()
    ctx.fillStyle = `rgba(98, 233, 255, ${0.5 + 0.5 * Math.sin(t * 2.2)})`
    ctx.beginPath()
    ctx.arc(132, y - 24, 2, 0, Math.PI * 2)
    ctx.fill()
  }

  drawRocket(ctx, x, y, t, alpha) {
    ctx.save()
    ctx.globalAlpha = clamp(alpha, 0, 1)
    ctx.translate(x, y)
    ctx.fillStyle = '#d7e2f5'
    ctx.beginPath()
    ctx.moveTo(0, -18)
    ctx.quadraticCurveTo(6, -10, 6, -2)
    ctx.lineTo(6, 6)
    ctx.lineTo(-6, 6)
    ctx.lineTo(-6, -2)
    ctx.quadraticCurveTo(-6, -10, 0, -18)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ff9a4d'
    ctx.beginPath()
    ctx.moveTo(6, 0)
    ctx.lineTo(11, 8)
    ctx.lineTo(6, 6)
    ctx.closePath()
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-6, 0)
    ctx.lineTo(-11, 8)
    ctx.lineTo(-6, 6)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = 'rgba(98, 233, 255, 0.9)'
    ctx.beginPath()
    ctx.arc(0, -6, 2.2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = `rgba(255, 160, 80, ${0.65 + 0.35 * Math.sin(t * 22)})`
    ctx.beginPath()
    ctx.moveTo(-3.4, 7)
    ctx.lineTo(0, 14 + Math.sin(t * 18) * 2)
    ctx.lineTo(3.4, 7)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  drawUnderground(ctx, t) {
    const top = LAYOUT.surfaceY + 12
    const gradient = ctx.createLinearGradient(0, top, 0, VH)
    gradient.addColorStop(0, '#141a2a')
    gradient.addColorStop(0.5, '#101623')
    gradient.addColorStop(1, '#0a0f1a')
    ctx.fillStyle = gradient
    ctx.fillRect(0, top, VW, VH - top)

    // 岩层纹理
    ctx.strokeStyle = 'rgba(60, 80, 120, 0.18)'
    ctx.lineWidth = 1
    for (let index = 0; index < 6; index += 1) {
      const y = top + 14 + index * 27
      ctx.beginPath()
      ctx.moveTo(0, y)
      for (let x = 0; x <= VW; x += 40) {
        ctx.lineTo(x, y + Math.sin(x * 0.04 + index) * 3)
      }
      ctx.stroke()
    }

    // 隧道
    for (let index = 0; index < LAYOUT.tunnels.length; index += 1) {
      const tunnel = LAYOUT.tunnels[index]
      const site = this.state?.sites[index]
      const unlocked = Boolean(site?.unlocked)
      this.drawTunnel(ctx, tunnel, unlocked, index, t)
      if (unlocked) {
        this.drawRig(ctx, tunnel.rigX, tunnel.y + tunnel.h - 4, index, t)
        this.drawMiner(ctx, tunnel, index, t)
        this.drawCart(ctx, tunnel, index, t)
      }
    }

    // 深层空腔
    const chamber = LAYOUT.chamber
    ctx.save()
    roundRect(ctx, chamber.x, chamber.y, chamber.w, chamber.h, 10)
    ctx.clip()
    const chamberFill = ctx.createLinearGradient(0, chamber.y, 0, chamber.y + chamber.h)
    chamberFill.addColorStop(0, '#0c1420')
    chamberFill.addColorStop(1, '#080d16')
    ctx.fillStyle = chamberFill
    ctx.fillRect(chamber.x, chamber.y, chamber.w, chamber.h)
    // 星核晶簇
    const coreGlow = 0.35 + 0.25 * Math.sin(t * 1.6)
    const crystal = LAYOUT.crystal
    const radial = ctx.createRadialGradient(crystal.x, crystal.y, 2, crystal.x, crystal.y, 46)
    radial.addColorStop(0, `rgba(183, 140, 255, ${0.55 + coreGlow * 0.4})`)
    radial.addColorStop(1, 'rgba(183, 140, 255, 0)')
    ctx.fillStyle = radial
    ctx.fillRect(crystal.x - 48, crystal.y - 48, 96, 96)
    ctx.fillStyle = `rgba(183, 140, 255, ${0.75 + coreGlow * 0.25})`
    ctx.beginPath()
    ctx.moveTo(crystal.x, crystal.y - 22)
    ctx.lineTo(crystal.x + 9, crystal.y - 6)
    ctx.lineTo(crystal.x + 5, crystal.y + 12)
    ctx.lineTo(crystal.x - 5, crystal.y + 12)
    ctx.lineTo(crystal.x - 9, crystal.y - 6)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(230, 210, 255, 0.7)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.moveTo(crystal.x, crystal.y - 18)
    ctx.lineTo(crystal.x, crystal.y + 8)
    ctx.stroke()
    ctx.restore()
    ctx.strokeStyle = 'rgba(120, 100, 190, 0.28)'
    ctx.lineWidth = 1
    roundRect(ctx, chamber.x, chamber.y, chamber.w, chamber.h, 10)
    ctx.stroke()

    // 深层钻机
    if (this.state?.sites[3]?.unlocked) {
      this.drawDeepRig(ctx, LAYOUT.z4.x, LAYOUT.z4.y, 3, t)
      this.drawDeepMiner(ctx, 3, t)
    } else {
      this.drawLockBarrier(ctx, LAYOUT.z4.x, LAYOUT.z4.y, 3)
    }
    if (this.state?.sites[4]?.unlocked) {
      this.drawDeepRig(ctx, LAYOUT.z5.x, LAYOUT.z5.y, 4, t)
      this.drawDeepMiner(ctx, 4, t)
    } else {
      this.drawLockBarrier(ctx, LAYOUT.z5.x, LAYOUT.z5.y, 4)
    }

    // 隧道灯
    for (let index = 0; index < 6; index += 1) {
      const x = 56 + index * 66
      const flicker = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3 + index * 1.7))
      const lampY = LAYOUT.tunnels[index % 3].y + 4
      ctx.fillStyle = `rgba(255, 205, 140, ${0.18 * flicker})`
      ctx.beginPath()
      ctx.arc(x, lampY, 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = `rgba(255, 205, 140, ${0.7 * flicker})`
      ctx.beginPath()
      ctx.arc(x, lampY, 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  drawTunnel(ctx, tunnel, unlocked, index, t) {
    ctx.save()
    roundRect(ctx, tunnel.x, tunnel.y, tunnel.w, tunnel.h, 6)
    ctx.clip()
    ctx.fillStyle = unlocked ? 'rgba(6, 10, 18, 0.92)' : 'rgba(8, 11, 18, 0.8)'
    ctx.fillRect(tunnel.x, tunnel.y, tunnel.w, tunnel.h)
    // 支撑柱
    ctx.strokeStyle = 'rgba(90, 110, 150, 0.22)'
    ctx.lineWidth = 2
    for (let x = tunnel.x + 46; x < tunnel.x + tunnel.w; x += 58) {
      ctx.beginPath()
      ctx.moveTo(x, tunnel.y + 2)
      ctx.lineTo(x, tunnel.y + tunnel.h - 5)
      ctx.stroke()
    }
    // 铁轨
    const railY = tunnel.y + tunnel.h - 5
    ctx.strokeStyle = 'rgba(120, 140, 180, 0.4)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(tunnel.x + 6, railY)
    ctx.lineTo(tunnel.x + tunnel.w - 4, railY)
    ctx.moveTo(tunnel.x + 6, railY + 3)
    ctx.lineTo(tunnel.x + tunnel.w - 4, railY + 3)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(80, 96, 130, 0.28)'
    for (let x = tunnel.x + 8; x < tunnel.x + tunnel.w; x += 9) {
      ctx.beginPath()
      ctx.moveTo(x, railY)
      ctx.lineTo(x, railY + 3)
      ctx.stroke()
    }
    if (!unlocked) {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'
      ctx.fillRect(tunnel.x, tunnel.y, tunnel.w, tunnel.h)
      this.drawLockBarrier(ctx, tunnel.x + 26, tunnel.y + tunnel.h - 4, index)
    }
    ctx.restore()
    ctx.strokeStyle = unlocked ? 'rgba(96, 130, 190, 0.22)' : 'rgba(70, 84, 110, 0.2)'
    ctx.lineWidth = 1
    roundRect(ctx, tunnel.x, tunnel.y, tunnel.w, tunnel.h, 6)
    ctx.stroke()

    // 矿区编号
    ctx.fillStyle = 'rgba(170, 196, 235, 0.4)'
    ctx.font = '8px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`Z${index + 1}`, tunnel.x + 6, tunnel.y + 10)
    void t
  }

  drawRig(ctx, x, baseY, index, t) {
    const site = this.state.sites[index]
    const info = this.derived.sites[index]
    const unlocked = site.unlocked
    const fill = info.cap > 0 ? clamp(site.buffer / info.cap, 0, 1) : 0
    const status = this.siteStatus(index)
    const tint = ['#e8a765', '#b78cff', '#ff9a4d', '#6fe3ff', '#ffd166'][index]

    ctx.save()
    // 支架
    ctx.strokeStyle = '#4a5c80'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 12, baseY)
    ctx.lineTo(x, baseY - 26)
    ctx.lineTo(x + 12, baseY)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(90, 110, 150, 0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x - 7, baseY - 12)
    ctx.lineTo(x + 7, baseY - 12)
    ctx.stroke()

    // 钻杆
    const spin = status === 'running' ? t * 9 : t * 0.4
    ctx.strokeStyle = '#93a7c9'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x, baseY - 24)
    ctx.lineTo(x, baseY - 4)
    ctx.stroke()
    ctx.fillStyle = status === 'running' ? tint : '#5a6885'
    ctx.save()
    ctx.translate(x, baseY - 4)
    ctx.rotate(spin)
    ctx.beginPath()
    for (let index2 = 0; index2 < 3; index2 += 1) {
      const angle = (index2 / 3) * Math.PI * 2
      ctx.lineTo(Math.cos(angle) * 5, Math.sin(angle) * 5)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // 料斗
    const hopperX = x + 16
    const hopperY = baseY - 22
    ctx.fillStyle = '#212b40'
    roundRect(ctx, hopperX, hopperY, 18, 22, 3)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 140, 180, 0.5)'
    ctx.lineWidth = 1
    ctx.stroke()
    const fillHeight = (22 - 6) * fill
    if (fillHeight > 0.5) {
      const oreGradient = ctx.createLinearGradient(hopperX, hopperY + 22 - fillHeight, hopperX, hopperY + 22)
      oreGradient.addColorStop(0, tint)
      oreGradient.addColorStop(1, 'rgba(120, 80, 40, 0.9)')
      ctx.fillStyle = oreGradient
      ctx.fillRect(hopperX + 2, hopperY + 22 - fillHeight - 2, 14, fillHeight)
    }

    // 状态灯
    const beaconColor = status === 'blocked' ? COLORS.red : status === 'starved' ? COLORS.amber : COLORS.green
    const blink = status === 'blocked' ? 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 6)) : 0.75
    ctx.globalAlpha = blink
    ctx.fillStyle = beaconColor
    ctx.beginPath()
    ctx.arc(x - 13, baseY - 30, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1

    // 收取提示光圈
    if (fill > 0.05) {
      const pulse = 0.16 + 0.14 * Math.sin(t * 2.4 + index)
      ctx.strokeStyle = status === 'blocked' ? `rgba(255, 106, 106, ${pulse + 0.2})` : `rgba(255, 220, 160, ${pulse})`
      ctx.lineWidth = 1
      roundRect(ctx, hopperX - 4, hopperY - 4, 26, 30, 5)
      ctx.stroke()
    }

    // 数字
    ctx.fillStyle = 'rgba(226, 236, 250, 0.8)'
    ctx.font = '8px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${Math.floor(site.buffer)}`, hopperX + 9, hopperY - 4)
    void unlocked
    ctx.restore()
  }

  drawDeepRig(ctx, x, baseY, index, t) {
    const site = this.state.sites[index]
    const info = this.derived.sites[index]
    const fill = info.cap > 0 ? clamp(site.buffer / info.cap, 0, 1) : 0
    const status = this.siteStatus(index)
    const tint = index === 3 ? '#6fe3ff' : '#ffd166'
    ctx.save()
    ctx.strokeStyle = '#4a5c80'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 14, baseY)
    ctx.lineTo(x, baseY - 28)
    ctx.lineTo(x + 14, baseY)
    ctx.stroke()
    const spin = status === 'running' ? t * 9 : t * 0.4
    ctx.fillStyle = status === 'running' ? tint : '#5a6885'
    ctx.save()
    ctx.translate(x, baseY - 8)
    ctx.rotate(spin)
    ctx.beginPath()
    for (let i = 0; i < 3; i += 1) {
      const angle = (i / 3) * Math.PI * 2
      ctx.lineTo(Math.cos(angle) * 6, Math.sin(angle) * 6)
    }
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    // 料箱
    ctx.fillStyle = '#212b40'
    roundRect(ctx, x + 16, baseY - 24, 20, 24, 3)
    ctx.fill()
    const fillHeight = 18 * fill
    if (fillHeight > 0.5) {
      ctx.fillStyle = tint
      ctx.globalAlpha = 0.85
      ctx.fillRect(x + 18, baseY - 2 - fillHeight, 16, fillHeight)
      ctx.globalAlpha = 1
    }
    const beaconColor = status === 'blocked' ? COLORS.red : status === 'starved' ? COLORS.amber : COLORS.green
    ctx.fillStyle = beaconColor
    ctx.beginPath()
    ctx.arc(x - 15, baseY - 32, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(226, 236, 250, 0.8)'
    ctx.font = '8px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`${Math.floor(site.buffer)}`, x + 26, baseY - 28)
    ctx.restore()
  }

  drawLockBarrier(ctx, x, baseY, index) {
    ctx.save()
    ctx.strokeStyle = 'rgba(150, 120, 80, 0.65)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 14, baseY)
    ctx.lineTo(x - 14, baseY - 20)
    ctx.moveTo(x + 14, baseY)
    ctx.lineTo(x + 14, baseY - 20)
    ctx.moveTo(x - 14, baseY - 14)
    ctx.lineTo(x + 14, baseY - 6)
    ctx.stroke()
    ctx.fillStyle = 'rgba(150, 120, 80, 0.35)'
    ctx.fillRect(x - 8, baseY - 12, 16, 8)
    ctx.fillStyle = 'rgba(180, 196, 220, 0.45)'
    ctx.font = '8px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(`Z${index + 1}`, x, baseY - 24)
    ctx.restore()
  }

  drawMiner(ctx, tunnel, index, t) {
    const unlocked = this.state.sites[index].unlocked
    if (!unlocked) return
    const running = this.siteStatus(index) === 'running'
    const span = tunnel.w - 90
    const phase = (t * (running ? 0.16 : 0.05) + index * 0.37) % 1
    const walk = Math.sin(phase * Math.PI * 2)
    const x = tunnel.rigX + 34 + (0.5 + 0.5 * walk) * span
    const y = tunnel.y + tunnel.h - 8
    const facing = walk > 0 ? 1 : -1
    const swing = Math.sin(t * 7 + index) * 0.5

    ctx.save()
    ctx.translate(x, y)
    ctx.scale(facing, 1)
    // 腿
    ctx.strokeStyle = '#7f92b5'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-1.5, -4)
    ctx.lineTo(-1.5 + Math.sin(t * 8 + index) * 1.6, 0)
    ctx.moveTo(1.5, -4)
    ctx.lineTo(1.5 - Math.sin(t * 8 + index) * 1.6, 0)
    ctx.stroke()
    // 身体
    ctx.fillStyle = '#e0a35c'
    roundRect(ctx, -2.6, -9, 5.2, 5.4, 1.4)
    ctx.fill()
    // 头与灯
    ctx.fillStyle = '#f0d7ae'
    ctx.beginPath()
    ctx.arc(0, -10.6, 2.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffd166'
    ctx.beginPath()
    ctx.arc(1.1, -11.3, 1, 0, Math.PI * 2)
    ctx.fill()
    // 镐
    ctx.strokeStyle = '#9db1d2'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(2.4, -8)
    ctx.lineTo(5.4, -5 + swing * 2)
    ctx.stroke()
    ctx.restore()

    // 头盔光
    const light = 0.1 + 0.08 * Math.sin(t * 2 + index)
    ctx.fillStyle = `rgba(255, 210, 140, ${light})`
    ctx.beginPath()
    ctx.arc(x + facing * 2, y - 10, 10, 0, Math.PI * 2)
    ctx.fill()
  }

  drawDeepMiner(ctx, index, t) {
    const pos = index === 3 ? LAYOUT.z4 : LAYOUT.z5
    const x = pos.x + 46 + Math.sin(t * 0.6 + index) * 12
    const y = pos.y + 2
    ctx.save()
    ctx.strokeStyle = '#7f92b5'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(-1.5, -4)
    ctx.lineTo(-1.5 + Math.sin(t * 7 + index) * 1.6, 0)
    ctx.moveTo(1.5, -4)
    ctx.lineTo(1.5 - Math.sin(t * 7 + index) * 1.6, 0)
    ctx.stroke()
    ctx.fillStyle = '#e0a35c'
    roundRect(ctx, x - 2.6, y - 9, 5.2, 5.4, 1.4)
    ctx.fill()
    ctx.fillStyle = '#f0d7ae'
    ctx.beginPath()
    ctx.arc(x, y - 10.6, 2.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffd166'
    ctx.beginPath()
    ctx.arc(x + 1.1, y - 11.3, 1, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  drawCart(ctx, tunnel, index, t) {
    const unlocked = this.state.sites[index].unlocked
    if (!unlocked) return
    const info = this.derived.sites[index]
    const fill = info.cap > 0 ? clamp(this.state.sites[index].buffer / info.cap, 0, 1) : 0
    const running = this.siteStatus(index) === 'running'
    const span = tunnel.w - 100
    const phase = (t * (running ? 0.08 : 0.01) + index * 0.25) % 1
    const x = tunnel.rigX + 52 + phase * span
    const y = tunnel.y + tunnel.h - 4
    ctx.save()
    ctx.fillStyle = '#33405e'
    roundRect(ctx, x - 7, y - 8, 14, 7, 1.5)
    ctx.fill()
    ctx.fillStyle = '#1b2338'
    ctx.beginPath()
    ctx.arc(x - 4, y - 1, 1.6, 0, Math.PI * 2)
    ctx.arc(x + 4, y - 1, 1.6, 0, Math.PI * 2)
    ctx.fill()
    if (fill > 0.05) {
      const tint = ['#e8a765', '#b78cff', '#ff9a4d'][index]
      ctx.fillStyle = tint
      const lumps = 1 + Math.floor(fill * 2)
      for (let lump = 0; lump < lumps; lump += 1) {
        ctx.beginPath()
        ctx.arc(x - 3 + lump * 3, y - 10 - lump * 1.5, 2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }

  drawLift(ctx, t) {
    const lift = LAYOUT.lift
    ctx.save()
    // 井道
    ctx.fillStyle = 'rgba(5, 9, 16, 0.9)'
    ctx.fillRect(lift.x, lift.y, lift.w, lift.h)
    ctx.strokeStyle = 'rgba(110, 130, 170, 0.35)'
    ctx.lineWidth = 1
    ctx.strokeRect(lift.x + 0.5, lift.y, lift.w, lift.h)
    // 导轨
    ctx.strokeStyle = 'rgba(120, 140, 180, 0.3)'
    ctx.beginPath()
    ctx.moveTo(lift.x + 4, lift.y)
    ctx.lineTo(lift.x + 4, lift.y + lift.h)
    ctx.moveTo(lift.x + lift.w - 4, lift.y)
    ctx.lineTo(lift.x + lift.w - 4, lift.y + lift.h)
    ctx.stroke()

    const running = this.state.refinery.unlocked && this.derived.rates.ore > 0
    const speed = running ? 0.42 : 0.08
    const cycle = (t * speed) % 2
    const progress = cycle < 1 ? cycle : 2 - cycle
    const platformY = lift.y + 8 + progress * (lift.h - 30)
    ctx.fillStyle = '#3b4a6b'
    roundRect(ctx, lift.x + 2, platformY, lift.w - 4, 6, 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(160, 180, 215, 0.5)'
    ctx.beginPath()
    ctx.moveTo(lift.x + lift.w / 2, lift.y + 4)
    ctx.lineTo(lift.x + lift.w / 2, platformY)
    ctx.stroke()
    // 矿石箱
    if (running) {
      ctx.fillStyle = '#e8a765'
      ctx.fillRect(lift.x + 6, platformY - 5, 5, 5)
      ctx.fillStyle = '#b78cff'
      ctx.fillRect(lift.x + 12, platformY - 4, 4, 4)
    }
    const lamp = 0.5 + 0.5 * Math.sin(t * 4)
    ctx.fillStyle = `rgba(98, 233, 255, ${0.35 + lamp * 0.5})`
    ctx.beginPath()
    ctx.arc(lift.x + lift.w / 2, lift.y + 4, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  drawRefinery(ctx, t) {
    const ref = LAYOUT.refinery
    const unlocked = this.state.refinery.unlocked
    const status = this.statusFor('refinery')
    const running = status === 'running'
    const glowPulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1))

    ctx.save()
    // 主体
    const bodyGradient = ctx.createLinearGradient(ref.x, ref.y, ref.x, ref.y + ref.h)
    bodyGradient.addColorStop(0, '#38445f')
    bodyGradient.addColorStop(0.5, '#28334c')
    bodyGradient.addColorStop(1, '#1b2338')
    ctx.fillStyle = bodyGradient
    roundRect(ctx, ref.x, ref.y, ref.w, ref.h, 8)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 145, 190, 0.45)'
    ctx.lineWidth = 1
    ctx.stroke()

    // 顶部斜顶
    ctx.fillStyle = '#2f3b56'
    ctx.beginPath()
    ctx.moveTo(ref.x + 8, ref.y)
    ctx.lineTo(ref.x + ref.w - 14, ref.y)
    ctx.lineTo(ref.x + ref.w - 30, ref.y - 12)
    ctx.lineTo(ref.x + 22, ref.y - 12)
    ctx.closePath()
    ctx.fill()

    // 烟囱
    const chimney = LAYOUT.chimney
    ctx.fillStyle = '#3a4763'
    roundRect(ctx, chimney.x, chimney.y, chimney.w, chimney.h, 3)
    ctx.fill()
    ctx.fillStyle = '#1a2336'
    ctx.fillRect(chimney.x + 3, chimney.y + 2, chimney.w - 6, 4)

    // 面板与窗
    ctx.fillStyle = '#1f2940'
    roundRect(ctx, ref.x + 10, ref.y + 18, 42, 30, 4)
    ctx.fill()
    ctx.strokeStyle = 'rgba(110, 135, 175, 0.4)'
    ctx.stroke()
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const on = running ? 0.35 + 0.65 * (Math.sin(t * 2 + row + col) > 0) : 0.12
        ctx.fillStyle = `rgba(98, 233, 255, ${on * 0.7})`
        ctx.fillRect(ref.x + 14 + col * 9, ref.y + 22 + row * 8, 4, 3)
      }
    }

    // 管道
    ctx.strokeStyle = '#4b5b7e'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(ref.x + ref.w - 16, ref.y + ref.h)
    ctx.lineTo(ref.x + ref.w - 16, ref.y + 58)
    ctx.lineTo(ref.x + ref.w - 34, ref.y + 58)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(98, 233, 255, 0.35)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(ref.x + ref.w - 16, ref.y + ref.h - 4)
    ctx.lineTo(ref.x + ref.w - 16, ref.y + 58)
    ctx.stroke()

    // 炉门
    const doorX = ref.x + 18
    const doorY = ref.y + 58
    ctx.fillStyle = '#131a29'
    roundRect(ctx, doorX, doorY, 56, 30, 5)
    ctx.fill()
    const fireLevel = status === 'starved' ? 0.12 : status === 'blocked' ? 0.3 : 0.75 + 0.25 * glowPulse
    if (this.fxLevel === 'full') {
      ctx.save()
      ctx.shadowColor = 'rgba(255, 140, 60, 0.9)'
      ctx.shadowBlur = 14 * fireLevel
      ctx.fillStyle = `rgba(255, 150, 60, ${0.45 + fireLevel * 0.4})`
      roundRect(ctx, doorX + 6, doorY + 8, 44, 18, 4)
      ctx.fill()
      ctx.restore()
    } else {
      ctx.fillStyle = `rgba(255, 150, 60, ${0.4 + fireLevel * 0.35})`
      roundRect(ctx, doorX + 6, doorY + 8, 44, 18, 4)
      ctx.fill()
    }
    // 火焰
    ctx.fillStyle = `rgba(255, 214, 140, ${0.6 + 0.3 * Math.sin(t * 6)})`
    for (let flame = 0; flame < 4; flame += 1) {
      const fx = doorX + 12 + flame * 10
      const height = 5 + Math.sin(t * 8 + flame) * 2.4
      ctx.beginPath()
      ctx.moveTo(fx, doorY + 26)
      ctx.quadraticCurveTo(fx + 3, doorY + 26 - height, fx + 6, doorY + 26)
      ctx.closePath()
      ctx.fill()
    }

    // 矿石料斗（升降井顶部）
    const hopper = LAYOUT.hopper
    ctx.fillStyle = '#26314a'
    ctx.beginPath()
    ctx.moveTo(hopper.x, hopper.y)
    ctx.lineTo(hopper.x + hopper.w, hopper.y)
    ctx.lineTo(hopper.x + hopper.w - 6, hopper.y + hopper.h)
    ctx.lineTo(hopper.x + 6, hopper.y + hopper.h)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 145, 190, 0.45)'
    ctx.stroke()
    ctx.fillStyle = 'rgba(232, 167, 101, 0.85)'
    ctx.fillRect(hopper.x + 8, hopper.y + 20, hopper.w - 16, 3)

    // 产出合金堆
    const outRatio = this.derived.refinery.cap > 0 ? clamp(this.state.refinery.out / this.derived.refinery.cap, 0, 1) : 0
    const stackX = ref.x + 82
    const stackBase = ref.y + ref.h - 8
    const ingots = Math.ceil(outRatio * 6)
    for (let index = 0; index < ingots; index += 1) {
      const row = Math.floor(index / 3)
      const col = index % 3
      ctx.fillStyle = index === ingots - 1 ? '#a9f0ff' : '#6fe0ff'
      ctx.globalAlpha = 0.9
      roundRect(ctx, stackX + col * 9 - row * 4, stackBase - row * 5, 8, 4, 1)
      ctx.fill()
    }
    ctx.globalAlpha = 1

    // 状态灯
    const beacon = status === 'blocked' ? COLORS.red : status === 'starved' ? COLORS.amber : COLORS.green
    const blink = status === 'running' ? 0.8 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 5))
    ctx.fillStyle = beacon
    ctx.globalAlpha = blink
    ctx.beginPath()
    ctx.arc(ref.x + ref.w - 10, ref.y + 10, 2.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1

    if (!unlocked) {
      ctx.fillStyle = 'rgba(5, 9, 16, 0.5)'
      roundRect(ctx, ref.x, ref.y, ref.w, ref.h, 8)
      ctx.fill()
    }
    ctx.restore()
  }

  drawAssembler(ctx, t) {
    const asm = LAYOUT.assembler
    if (!this.state.assembler.unlocked) {
      ctx.save()
      ctx.setLineDash([4, 4])
      ctx.strokeStyle = 'rgba(120, 145, 190, 0.35)'
      ctx.lineWidth = 1
      roundRect(ctx, asm.x, asm.y, asm.w, asm.h, 6)
      ctx.stroke()
      ctx.setLineDash([])
      const cx = asm.x + asm.w / 2
      const cy = asm.y + asm.h / 2
      ctx.strokeStyle = 'rgba(160, 180, 215, 0.42)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(cx, cy - 5, 4, Math.PI, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = 'rgba(160, 180, 215, 0.3)'
      roundRect(ctx, cx - 7, cy - 4, 14, 10, 2)
      ctx.fill()
      ctx.restore()
      return
    }

    const status = this.statusFor('assembler')
    const running = status === 'running'
    ctx.save()
    const bodyGradient = ctx.createLinearGradient(asm.x, asm.y, asm.x, asm.y + asm.h)
    bodyGradient.addColorStop(0, '#33405c')
    bodyGradient.addColorStop(1, '#1c2438')
    ctx.fillStyle = bodyGradient
    roundRect(ctx, asm.x, asm.y, asm.w, asm.h, 6)
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 145, 190, 0.5)'
    ctx.lineWidth = 1
    ctx.stroke()

    // 传送带
    ctx.fillStyle = '#161e30'
    ctx.fillRect(asm.x + 6, asm.y + asm.h - 12, asm.w - 12, 6)
    const beltOffset = running ? (t * 26) % 10 : 0
    ctx.fillStyle = 'rgba(120, 145, 190, 0.4)'
    for (let index = 0; index < 12; index += 1) {
      ctx.fillRect(asm.x + 8 + ((index * 10 + beltOffset) % (asm.w - 18)), asm.y + asm.h - 11, 4, 1.5)
    }

    // 机械臂
    const armX = asm.x + 38
    const armY = asm.y + 8
    const swing = running ? Math.sin(t * 2.4) * 0.5 : 0.15
    ctx.strokeStyle = '#8fa6c9'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(armX, armY + 12)
    ctx.lineTo(armX + Math.cos(-1.1 + swing) * 22, armY + 12 + Math.sin(-1.1 + swing) * 22)
    ctx.stroke()
    ctx.fillStyle = '#c9d7ee'
    ctx.beginPath()
    ctx.arc(armX + Math.cos(-1.1 + swing) * 22, armY + 12 + Math.sin(-1.1 + swing) * 22, 2.6, 0, Math.PI * 2)
    ctx.fill()
    if (running) {
      const weldX = armX + Math.cos(-1.1 + swing) * 22
      const weldY = armY + 12 + Math.sin(-1.1 + swing) * 22
      ctx.fillStyle = `rgba(98, 233, 255, ${0.5 + 0.5 * Math.sin(t * 20)})`
      ctx.beginPath()
      ctx.arc(weldX, weldY, 4, 0, Math.PI * 2)
      ctx.fill()
    }

    // 核心箱
    const outRatio = this.derived.assembler.cap > 0 ? clamp(this.state.assembler.out / this.derived.assembler.cap, 0, 1) : 0
    const crateX = asm.x + asm.w - 32
    const crateY = asm.y + asm.h - 20
    ctx.fillStyle = '#212b40'
    roundRect(ctx, crateX, crateY, 24, 12, 2)
    ctx.fill()
    const cores = Math.ceil(outRatio * 4)
    for (let index = 0; index < cores; index += 1) {
      const glow = 0.55 + 0.45 * Math.sin(t * 3 + index)
      ctx.fillStyle = `rgba(183, 140, 255, ${glow})`
      ctx.beginPath()
      ctx.arc(crateX + 5 + index * 5, crateY - 2, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }

    // 天线
    const beacon = status === 'blocked' ? COLORS.red : status === 'starved' ? COLORS.amber : COLORS.green
    ctx.fillStyle = beacon
    ctx.globalAlpha = 0.85
    ctx.beginPath()
    ctx.arc(asm.x + asm.w - 8, asm.y + 6, 2, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    ctx.restore()
  }

  drawWarehouse(ctx, t) {
    const wh = LAYOUT.warehouse
    ctx.save()
    const gradient = ctx.createLinearGradient(wh.x, wh.y, wh.x, wh.y + wh.h)
    gradient.addColorStop(0, '#33405c')
    gradient.addColorStop(1, '#1c2438')
    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(wh.x, wh.y + wh.h)
    ctx.lineTo(wh.x, wh.y + 12)
    ctx.quadraticCurveTo(wh.x + wh.w / 2, wh.y - 10, wh.x + wh.w, wh.y + 12)
    ctx.lineTo(wh.x + wh.w, wh.y + wh.h)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(120, 145, 190, 0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = 'rgba(98, 233, 255, 0.55)'
    ctx.fillRect(wh.x + wh.w / 2 - 6, wh.y + 12, 12, 3)
    const glow = 0.4 + 0.4 * (0.5 + 0.5 * Math.sin(t * 2))
    ctx.fillStyle = `rgba(125, 240, 169, ${glow})`
    ctx.beginPath()
    ctx.arc(wh.x + wh.w / 2, wh.y + 22, 1.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(160, 180, 215, 0.45)'
    ctx.font = '7px "PingFang SC", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('STORE', wh.x + wh.w / 2, wh.y + wh.h - 4)
    ctx.restore()
  }

  drawDrone(ctx, t) {
    const drone = this.derived.drone
    if (!drone.active) return
    const since = this.clock - this.drone.collectAt
    let x = 420
    let y = 96
    if (since >= 0 && since < 1.6) {
      const progress = Math.sin((since / 1.6) * Math.PI)
      x = 420 + (this.drone.targetX - 420) * progress
      y = 96 + (this.drone.targetY - 96) * progress - Math.sin((since / 1.6) * Math.PI) * 14
    } else {
      x = 414 + Math.sin(t * 0.7) * 14
      y = 98 + Math.cos(t * 1.1) * 5
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.fillStyle = '#3f4e6f'
    roundRect(ctx, -7, -3, 14, 5, 2)
    ctx.fill()
    ctx.strokeStyle = '#9fb2d4'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(-10, -4); ctx.lineTo(-5, -4)
    ctx.moveTo(5, -4); ctx.lineTo(10, -4)
    ctx.stroke()
    ctx.fillStyle = `rgba(98, 233, 255, ${0.4 + 0.6 * Math.abs(Math.sin(t * 8))})`
    ctx.beginPath()
    ctx.arc(0, 2, 1.6, 0, Math.PI * 2)
    ctx.fill()
    if (since >= 0 && since < 1.6) {
      ctx.fillStyle = 'rgba(98, 233, 255, 0.16)'
      ctx.beginPath()
      ctx.moveTo(-4, 3)
      ctx.lineTo(4, 3)
      ctx.lineTo(10, 22)
      ctx.lineTo(-10, 22)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }

  siteStatus(index) {
    const site = this.state.sites[index]
    if (!site.unlocked) return 'locked'
    const info = this.derived.sites[index]
    if (info.cap > 0 && site.buffer >= info.cap - 0.05) return 'blocked'
    if (info.rate <= 0) return 'starved'
    return 'running'
  }

  statusFor(station) {
    if (station === 'refinery') {
      if (!this.state.refinery.unlocked) return 'locked'
      if (this.state.refinery.out >= this.derived.refinery.cap - 0.05) return 'blocked'
      const ore = this.state.sites.reduce((sum, site) => sum + (site.unlocked ? site.buffer : 0), 0)
      if (ore < 0.05) return 'starved'
      return 'running'
    }
    if (station === 'assembler') {
      if (!this.state.assembler.unlocked) return 'locked'
      if (this.state.assembler.out >= this.derived.assembler.cap - 0.05) return 'blocked'
      if (this.state.refinery.out < 0.05) return 'starved'
      return 'running'
    }
    return 'locked'
  }

  drawSpawn(ctx, t, dt) {
    const running = this.statusFor('refinery') === 'running'
    const lite = this.fxLevel === 'lite'
    this.spawnAcc += dt
    const smokeInterval = lite ? 1.4 : 0.55
    if (running && this.spawnAcc >= smokeInterval) {
      this.spawnAcc = 0
      const chimney = LAYOUT.chimney
      this.particles.push({
        kind: 'smoke',
        x: chimney.x + chimney.w / 2 + Math.random() * 3,
        y: chimney.y - 2,
        vx: -4 + Math.random() * 8,
        vy: -14 - Math.random() * 10,
        life: 1.6 + Math.random(),
        max: 2.6,
        size: 3 + Math.random() * 3,
        color: 'rgba(190, 205, 230, 0.34)',
      })
    }
    // 钻头火花
    if (!lite) {
      for (let index = 0; index < 3; index += 1) {
        if (this.siteStatus(index) !== 'running' || Math.random() > 0.32) continue
        const tunnel = LAYOUT.tunnels[index]
        this.particles.push({
          kind: 'spark',
          x: tunnel.rigX + Math.random() * 6 - 3,
          y: tunnel.y + tunnel.h - 6,
          vx: -18 + Math.random() * 36,
          vy: -22 - Math.random() * 20,
          life: 0.35 + Math.random() * 0.3,
          max: 0.65,
          size: 0.8 + Math.random() * 1.2,
          color: '#ffd166',
        })
      }
      if (this.state.assembler.unlocked && this.statusFor('assembler') === 'running' && Math.random() < 0.25) {
        const asm = LAYOUT.assembler
        this.particles.push({
          kind: 'spark',
          x: asm.x + 38,
          y: asm.y + 20,
          vx: -10 + Math.random() * 20,
          vy: -12 + Math.random() * 16,
          life: 0.3 + Math.random() * 0.2,
          max: 0.5,
          size: 0.8 + Math.random(),
          color: '#a9f0ff',
        })
      }
    }
    void t
  }

  drawParticles(ctx, t) {
    for (let index = this.particles.length - 1; index >= 0; index -= 1) {
      const particle = this.particles[index]
      particle.life -= 1 / 60
      if (particle.life <= 0) {
        this.particles.splice(index, 1)
        continue
      }
      particle.x += particle.vx / 60
      particle.y += particle.vy / 60
      if (particle.kind === 'smoke') {
        particle.vy -= 2 / 60
        particle.size += 0.06
      } else {
        particle.vy += 90 / 60
      }
      const alpha = clamp(particle.life / particle.max, 0, 1)
      ctx.globalAlpha = alpha
      ctx.fillStyle = particle.color
      ctx.beginPath()
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    void t
  }

  drawSpark(ctx, t, dt) {
    if (!this.spark) {
      this.sparkCooldown -= dt
      if (this.sparkCooldown <= 0) {
        this.spark = {
          x: 60 + Math.random() * 340,
          y: 24 + Math.random() * 84,
          born: this.clock,
          life: 16,
        }
        this.sparkCooldown = 40 + Math.random() * 30
      }
      return
    }
    const age = this.clock - this.spark.born
    if (age > this.spark.life) {
      this.spark = null
      return
    }
    const { x, y } = this.spark
    const bob = Math.sin(t * 1.6) * 4
    const fade = age > this.spark.life - 2 ? (this.spark.life - age) / 2 : 1
    ctx.save()
    ctx.globalAlpha = clamp(fade, 0, 1)
    if (this.fxLevel === 'full') {
      ctx.shadowColor = 'rgba(98, 233, 255, 0.85)'
      ctx.shadowBlur = 14
    }
    ctx.fillStyle = 'rgba(169, 240, 255, 0.95)'
    ctx.beginPath()
    ctx.moveTo(x, y + bob - 9)
    ctx.lineTo(x + 6, y + bob)
    ctx.lineTo(x, y + bob + 9)
    ctx.lineTo(x - 6, y + bob)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    ctx.restore()
  }

  drawFloating(ctx, t) {
    for (let index = this.floaters.length - 1; index >= 0; index -= 1) {
      const floater = this.floaters[index]
      const age = this.clock - floater.born
      if (age > floater.life) {
        this.floaters.splice(index, 1)
        continue
      }
      const progress = age / floater.life
      ctx.save()
      ctx.globalAlpha = 1 - progress
      ctx.fillStyle = floater.color
      ctx.font = 'bold 10px "PingFang SC", "Microsoft YaHei", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(floater.text, floater.x, floater.y - progress * 22)
      ctx.restore()
    }
    // 点击波纹
    for (let index = this.ripples.length - 1; index >= 0; index -= 1) {
      const ripple = this.ripples[index]
      const progress = (this.clock - ripple.born) / ripple.life
      if (progress >= 1) {
        this.ripples.splice(index, 1)
        continue
      }
      ctx.save()
      ctx.globalAlpha = 1 - progress
      ctx.strokeStyle = 'rgba(255, 225, 170, 0.85)'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(ripple.x, ripple.y, 4 + progress * 16, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    void t
  }

  drawVignette(ctx) {
    const gradient = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VH * 0.82)
    gradient.addColorStop(0, 'rgba(0,0,0,0)')
    gradient.addColorStop(1, 'rgba(0,0,0,0.4)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, VW, VH)
  }
}
