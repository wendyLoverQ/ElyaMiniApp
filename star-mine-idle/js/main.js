// 星矿挂机 · 入口与主循环
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// 存档、离线结算与生命周期都走 Elya Runtime；这里只做编排与交互反馈。

import {
  OFFLINE, RESEARCH, SELL_PRICE, ZONES,
} from './config.js'
import {
  buyResearch, claimMilestone, claimOffline, collectAll, collectStation, createState,
  derived, dismissOffline, fulfillContract, maintainContracts, parseState,
  refreshContracts, sellResource, settleOffline, simulate, unlockZone, upgradeAssembler,
  upgradeDrone, upgradeRefinery, upgradeSite, upgradeWarehouse, buildAssembler,
} from './economy.js'
import { createI18n } from './i18n.js'
import { MineScene } from './scene.js'
import { SaveStore } from './save.js'
import { SoundFx } from './sfx.js'
import { GameUI } from './ui.js'

const runtime = window.elyaPet ?? null
const HINTS = ['hint.collect', 'hint.upgrade', 'hint.order', 'hint.research']
const SAVE_INTERVAL_MS = 15000
const OFFLINE_CAP_SECONDS = 8 * 3600

let i18n = createI18n(runtime?.locale ?? 'zh-CN')
const sfx = new SoundFx(true)
const saveStore = new SaveStore(runtime)
let state = null
let scene = null
let paused = false
let hazard = false
let loopId = 0
let lastUiAt = 0
let lastContractAt = 0
let lastPersistAt = 0
let saving = false
let saveQueued = false
let retryTimer = 0
let tapPointer = null

const ui = new GameUI({
  i18n,
  actions: {
    onCollectAll,
    onCollectStation,
    onUpgradeSite,
    onUpgradeRefinery,
    onUpgradeAssembler,
    onBuildAssembler,
    onUpgradeWarehouse,
    onUpgradeDrone,
    onBuyResearch,
    onClaimMilestone,
    onFulfillContract,
    onRefreshContracts,
    onSell,
    onToggleSound,
    onClaimOffline,
    onDismissOffline,
    onRetryLoad: () => { void startLoad() },
    onResetSave: () => { void resetSave() },
    onRetrySave: () => { void persist(true) },
    onSettings,
  },
})

// ---------------------------------------------------------------- 启动

async function bootstrap() {
  ui.mount()
  if (!runtime) {
    ui.showBootError(i18n.t('modal.error.noRuntime'))
    return
  }
  try {
    await runtime.whenReady()
  } catch (error) {
    ui.showBootError(`${i18n.t('modal.error.noRuntime')} ${describeError(error)}`)
    return
  }
  applySettings(runtime.settings ?? {})
  runtime.onSettingsChange?.((snapshot) => applySettings(snapshot))
  runtime.onLocaleChange?.((locale) => {
    i18n = createI18n(locale)
    ui.relocalize(i18n)
    refreshHint()
  })
  runtime.onLifecycle?.((event) => handleLifecycle(event))
  runtime.onDispose?.(() => {
    if (!state || hazard) return
    advanceTo(Date.now())
    void saveStore.save(state)
  })
  document.addEventListener('visibilitychange', handleVisibility)
  window.addEventListener('pointerdown', () => sfx.unlock(), { once: true, passive: true })

  await startLoad()
}

function describeError(error) {
  if (error && typeof error === 'object' && typeof error.message === 'string') return error.message
  return String(error ?? '')
}

async function startLoad() {
  const loaded = await saveStore.load()
  if (!loaded.ok) {
    if (loaded.reason === 'no-runtime') {
      ui.showBootError(i18n.t('modal.error.noRuntime'))
      return
    }
    hazard = true
    ui.hideBoot()
    ui.showSaveError({
      title: i18n.t('modal.error.title'),
      message: i18n.t('modal.error.readFailed', { detail: loaded.error?.message ?? '' }),
      onRetry: () => { void startLoad() },
      onReset: () => { void resetSave() },
    })
    return
  }

  if (loaded.value === undefined) {
    state = createState()
    maintainContracts(state, Date.now())
    hazard = false
    startGame({ fresh: true })
    return
  }

  const parsed = parseState(loaded.value)
  if (!parsed.ok) {
    hazard = true
    ui.hideBoot()
    const message = parsed.reason === 'version'
      ? i18n.t('modal.error.version')
      : i18n.t('modal.error.unsupported')
    ui.showSaveError({
      title: i18n.t('modal.error.title'),
      message,
      onRetry: () => { void startLoad() },
      onReset: () => { void resetSave() },
    })
    return
  }

  state = parsed.state
  if (!Number.isFinite(state.tutorialStep)) state.tutorialStep = 0
  maintainContracts(state, Date.now())
  const settlement = settleOffline(state, Date.now())
  hazard = false
  startGame({ fresh: false, settlement })
}

function startGame({ fresh, settlement }) {
  if (!scene) {
    scene = new MineScene(ui.el.canvas, {
      fxLevel: ui.settings.fxLevel,
      reducedMotion: false,
      onStationTap: (id) => onCollectStation(id),
      onSparkTap: onSpark,
      onEmptyTap: () => sfx.play('tap'),
    })
    const observer = new ResizeObserver(() => scene?.resize())
    observer.observe(ui.el.canvas)
    window.addEventListener('resize', () => scene?.resize())
    ui.el.canvas.addEventListener('pointerdown', onCanvasPointerDown)
    window.addEventListener('pointermove', onCanvasPointerMove, true)
    window.addEventListener('pointerup', onCanvasPointerUp, true)
    window.addEventListener('pointercancel', clearTapPointer, true)
    window.addEventListener('pointerleave', onCanvasPointerLeave, true)
    window.addEventListener('blur', clearTapPointer)
    ui.el.canvas.addEventListener('lostpointercapture', clearTapPointer)
    ui.el.hint.addEventListener('click', () => {
      if (!state) return
      state.tutorialStep = Math.min(HINTS.length, (state.tutorialStep ?? 0) + 1)
      refreshHint()
      void persist(true)
    })
  }
  scene.setFxLevel(ui.settings.fxLevel)
  scene.setNumbersEnabled(ui.settings.numbers !== false)
  applySettings(runtime?.settings ?? ui.settings)

  ui.hideBoot()
  ui.update(state)
  ui.renderTabs()
  ui.refreshPanel()
  refreshHint()

  if (settlement?.kind === 'offline' && settlement.report) ui.showOffline(settlement.report)
  else if (state.pendingOffline) ui.showOffline(state.pendingOffline)
  if (settlement?.kind === 'rollback') ui.toast(clockRollbackText(), 'warn', 3600)
  if (fresh) {
    state.tutorialStep = 0
    refreshHint()
    void persist(true)
  }

  paused = false
  lastUiAt = 0
  lastContractAt = 0
  lastPersistAt = performance.now()
  startLoop()
}

function clockRollbackText() {
  return i18n.lang === 'zh'
    ? '检测到系统时间回退，已重新校准计时，未发放离线性收益'
    : 'System clock moved backwards; timing was recalibrated and no offline earnings were granted'
}

// 指针意图判定：只有按下后未移动、并在画布内抬起的指针才算一次点击。
// 拖动、取消、失焦或页面隐藏都会丢弃本次按下，避免拖动窗口/列表或切走时误领取。
function onCanvasPointerDown(event) {
  if (event.button !== 0 || event.isPrimary === false) return
  if (tapPointer !== null && event.timeStamp - tapPointer.at <= 4000) return
  tapPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, at: event.timeStamp }
}

function onCanvasPointerMove(event) {
  if (tapPointer === null || event.pointerId !== tapPointer.id) return
  if (Math.hypot(event.clientX - tapPointer.x, event.clientY - tapPointer.y) > 6) tapPointer.moved = true
}

function onCanvasPointerLeave(event) {
  if (tapPointer !== null && event.pointerId === tapPointer.id) clearTapPointer()
}

function onCanvasPointerUp(event) {
  if (tapPointer === null || event.pointerId !== tapPointer.id) return
  const session = tapPointer
  tapPointer = null
  if (session.moved || !scene || event.button !== 0) return
  const rect = ui.el.canvas.getBoundingClientRect()
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return
  const point = scene.screenToScene(event.clientX, event.clientY)
  scene.handleTap(point.x, point.y)
}

function clearTapPointer() {
  tapPointer = null
}

// ---------------------------------------------------------------- 主循环

function startLoop() {
  cancelAnimationFrame(loopId)
  loopId = requestAnimationFrame(frame)
}

function frame(now) {
  loopId = requestAnimationFrame(frame)
  if (!state || hazard || paused) return
  advanceTo(Date.now())
  const d = derived(state)
  scene.update(state, d)
  scene.render(now)

  if (now - lastUiAt >= 160) {
    lastUiAt = now
    ui.update(state)
    if (now - lastContractAt >= 1000) {
      lastContractAt = now
      if (maintainContracts(state, Date.now())) {
        if (ui.tab === 'orders') ui.refreshPanel()
        ui.update(state)
      }
    }
    if (now - lastPersistAt >= SAVE_INTERVAL_MS) {
      lastPersistAt = now
      void persist()
    }
  }
}

function advanceTo(now) {
  if (!state) return
  const elapsedMs = now - state.lastSettledAt
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return
  const seconds = Math.min(elapsedMs / 1000, OFFLINE_CAP_SECONDS)
  const result = simulate(state, seconds, { offline: seconds >= OFFLINE.reportThresholdMs / 1000 })
  state.lastSettledAt = now
  if (result.collected.ore + result.collected.alloy + result.collected.core > 0 && scene) {
    scene.flashDrone(300, 120)
  }
}

// ---------------------------------------------------------------- 存档

async function persist() {
  if (!state || hazard) return
  if (saving) {
    saveQueued = true
    return
  }
  saving = true
  ui.setSaveState('saving')
  const result = await saveStore.save(state)
  saving = false
  if (result.ok) {
    ui.setSaveState('saved')
    lastPersistAt = performance.now()
    clearTimeout(retryTimer)
  } else {
    ui.setSaveState('error')
    ui.toast(i18n.t('toast.writeError'), 'bad', 3000)
    clearTimeout(retryTimer)
    retryTimer = window.setTimeout(() => { void persist(true) }, 15000)
  }
  if (saveQueued) {
    saveQueued = false
    void persist(true)
  }
}

async function resetSave() {
  state = createState()
  maintainContracts(state, Date.now())
  hazard = false
  const result = await saveStore.save(state)
  if (!result.ok) {
    ui.setSaveState('error')
    ui.toast(i18n.t('toast.writeError'), 'bad')
    return
  }
  ui.setSaveState('saved')
  ui.closeModal()
  ui.update(state)
  ui.renderTabs()
  ui.refreshPanel(false)
  ui.toast(i18n.t('toast.reset'), 'good')
  startGame({ fresh: true })
}

// ---------------------------------------------------------------- 生命周期

function handleLifecycle(event) {
  if (!state) return
  if (event.type === 'hidden' || event.type === 'paused') {
    clearTapPointer()
    if (paused) return
    advanceTo(Date.now())
    paused = true
    void persist(true)
    return
  }
  if (event.type === 'shown' || event.type === 'resumed') {
    if (!paused) return
    paused = false
    const settlement = settleOffline(state, Date.now())
    if (settlement.kind === 'offline' && settlement.report) ui.showOffline(settlement.report)
    else if (settlement.kind === 'rollback') ui.toast(clockRollbackText(), 'warn', 3600)
    ui.update(state)
    ui.refreshPanel()
    void persist(true)
  }
}

function handleVisibility() {
  if (!state) return
  if (document.hidden) {
    clearTapPointer()
    advanceTo(Date.now())
    void persist(true)
  } else {
    const settlement = settleOffline(state, Date.now())
    if (settlement.kind === 'offline' && settlement.report) ui.showOffline(settlement.report)
    else if (settlement.kind === 'rollback') ui.toast(clockRollbackText(), 'warn', 3600)
    ui.update(state)
  }
}

// ---------------------------------------------------------------- 设置

function applySettings(snapshot) {
  const settings = { ...ui.settings, ...snapshot }
  ui.settings = settings
  sfx.setEnabled(settings.sfx !== false)
  if (scene) {
    scene.setFxLevel(settings.fxLevel)
    scene.setNumbersEnabled(settings.numbers !== false)
  }
  ui.renderSoundButton()
}

// ---------------------------------------------------------------- 提示

function refreshHint() {
  if (!state) return
  const step = state.tutorialStep ?? 0
  if (step < HINTS.length) ui.showHint(i18n.t(HINTS[step]))
  else ui.showHint('')
}

function advanceTutorial(step, next) {
  if (!state) return
  if ((state.tutorialStep ?? 0) === step) {
    state.tutorialStep = next
    refreshHint()
    void persist(true)
  }
}

// ---------------------------------------------------------------- 操作

function onCollectAll() {
  if (!state) return
  const result = collectAll(state)
  const total = result.ore + result.alloy + result.core
  if (total <= 0) {
    ui.toast(i18n.t('footer.nothing'), 'warn')
    sfx.play('fail')
    return
  }
  const parts = []
  if (result.ore > 0) parts.push(`+${Math.floor(result.ore)} ${i18n.t('res.short.ore')}`)
  if (result.alloy > 0) parts.push(`+${Math.floor(result.alloy)} ${i18n.t('res.short.alloy')}`)
  if (result.core > 0) parts.push(`+${Math.floor(result.core)} ${i18n.t('res.short.core')}`)
  ui.toast(i18n.t('toast.collect', { parts: parts.join(' · ') }), 'good')
  sfx.play('collect')
  if (scene) {
    if (result.ore > 0) {
      state.sites.forEach((site, index) => {
        if (site.unlocked) {
          const point = scene.rigPoint(index)
          scene.burst(point.x, point.y, '#e8a765', 8)
          if (ui.settings.numbers !== false) scene.floatText(`+${Math.floor(result.ore / Math.max(1, state.sites.filter((item) => item.unlocked).length))}`, point.x, point.y - 12, '#ffd9a0')
        }
      })
    }
    if (result.alloy > 0) {
      const point = scene.stationPoint('refinery')
      scene.burst(point.x, point.y, '#6fe0ff', 10)
      if (ui.settings.numbers !== false) scene.floatText(`+${Math.floor(result.alloy)}`, point.x, point.y - 10, '#a9f0ff')
    }
    if (result.core > 0) {
      const point = scene.stationPoint('assembler')
      scene.burst(point.x, point.y, '#b78cff', 10)
      if (ui.settings.numbers !== false) scene.floatText(`+${Math.floor(result.core)}`, point.x, point.y - 10, '#d8c2ff')
    }
  }
  for (const resource of result.full) {
    ui.toast(i18n.t('toast.full', { resource: i18n.t(`res.${resource}`) }), 'warn')
  }
  advanceTutorial(0, 1)
  ui.update(state)
  void persist(true)
}

function onCollectStation(stationId) {
  if (!state) return
  const result = collectStation(state, stationId)
  if (!result.ok) {
    if (result.reason === 'empty') ui.toast(i18n.t('toast.empty'), 'warn')
    else if (result.reason === 'full') {
      ui.toast(i18n.t('toast.full', { resource: i18n.t(`res.${result.resource}`) }), 'warn')
      const point = scene?.stationPoint(stationId)
      if (point && ui.settings.numbers !== false) scene.floatText(i18n.t('toast.full', { resource: i18n.t(`res.${result.resource}`) }), point.x, point.y - 12, '#ff9b9b')
    } else if (result.reason === 'locked') ui.toast(i18n.t(stationId.startsWith('site:') ? 'toast.zoneLocked' : 'toast.assemblerLocked'), 'warn')
    sfx.play('fail')
    return
  }
  const colorMap = { ore: '#ffd9a0', alloy: '#a9f0ff', core: '#d8c2ff' }
  const point = scene?.stationPoint(stationId)
  if (scene && point) {
    scene.burst(point.x, point.y, colorMap[result.resource], 12)
    if (ui.settings.numbers !== false) {
      scene.floatText(`+${Math.floor(result.amount)} ${i18n.t(`res.short.${result.resource}`)}`, point.x, point.y - 12, colorMap[result.resource])
    }
  }
  ui.toast(i18n.t('toast.collect', { parts: `+${Math.floor(result.amount)} ${i18n.t(`res.short.${result.resource}`)}` }), 'good')
  sfx.play('collect')
  advanceTutorial(0, 1)
  ui.update(state)
  void persist(true)
}

function handleFailure(result) {
  const map = {
    credits: 'toast.credits',
    data: 'toast.data',
    max: 'toast.max',
    research: 'toast.needResearch',
    locked: 'toast.zoneLocked',
    unlocked: 'toast.max',
  }
  const key = map[result.reason]
  if (key) ui.toast(i18n.t(key), 'warn')
  sfx.play('fail')
}

function onUpgradeSite(zoneId) {
  if (!state) return
  const site = state.sites.find((item) => item.id === zoneId)
  if (!site) return
  const before = site.level
  const result = site.unlocked ? upgradeSite(state, zoneId) : unlockZone(state, zoneId)
  if (!result.ok) {
    handleFailure(result)
    return
  }
  const point = scene?.rigPoint(ZONES.findIndex((item) => item.id === zoneId))
  if (scene && point) scene.burst(point.x, point.y, '#ffd166', 14)
  if (before === 0) {
    ui.toast(i18n.t('toast.unlock', { name: i18n.t(`zone.${zoneId}.name`) }), 'good')
  } else {
    ui.toast(i18n.t('toast.upgrade', { name: `${i18n.t('station.site')} · ${i18n.t(`zone.${zoneId}.name`)}`, level: site.level }), 'good')
  }
  sfx.play('upgrade')
  advanceTutorial(1, 2)
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onUpgradeRefinery() {
  if (!state) return
  const result = upgradeRefinery(state)
  if (!result.ok) return handleFailure(result)
  if (scene) scene.burst(scene.stationPoint('refinery').x, scene.stationPoint('refinery').y, '#ffb15c', 14)
  ui.toast(i18n.t('toast.upgrade', { name: i18n.t('station.refinery'), level: state.refinery.level }), 'good')
  sfx.play('upgrade')
  advanceTutorial(1, 2)
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onUpgradeAssembler() {
  if (!state) return
  const result = upgradeAssembler(state)
  if (!result.ok) return handleFailure(result)
  if (scene) scene.burst(scene.stationPoint('assembler').x, scene.stationPoint('assembler').y, '#b78cff', 14)
  ui.toast(i18n.t('toast.upgrade', { name: i18n.t('station.assembler'), level: state.assembler.level }), 'good')
  sfx.play('upgrade')
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onBuildAssembler() {
  if (!state) return
  const result = buildAssembler(state)
  if (!result.ok) return handleFailure(result)
  if (scene) scene.burst(scene.stationPoint('assembler').x, scene.stationPoint('assembler').y, '#b78cff', 18)
  ui.toast(i18n.t('toast.build', { name: i18n.t('station.assembler') }), 'good')
  sfx.play('upgrade')
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onUpgradeWarehouse() {
  if (!state) return
  const result = upgradeWarehouse(state)
  if (!result.ok) return handleFailure(result)
  ui.toast(i18n.t('toast.upgrade', { name: i18n.t('station.warehouse'), level: state.warehouseLevel }), 'good')
  sfx.play('upgrade')
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onUpgradeDrone() {
  if (!state) return
  const result = upgradeDrone(state)
  if (!result.ok) return handleFailure(result)
  ui.toast(i18n.t('toast.upgrade', { name: i18n.t('station.drone'), level: state.droneLevel }), 'good')
  sfx.play('upgrade')
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onBuyResearch(id) {
  if (!state) return
  const result = buyResearch(state, id)
  if (!result.ok) return handleFailure(result)
  ui.toast(i18n.t('toast.research', { name: i18n.t(`research.${id}.name`) }), 'good')
  if (RESEARCH.find((node) => node.id === id)?.effect.drone) ui.toast(i18n.t('toast.drone'), 'good')
  sfx.play('research')
  advanceTutorial(3, 4)
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onClaimMilestone(id) {
  if (!state) return
  const result = claimMilestone(state, id)
  if (!result.ok) {
    if (result.reason === 'incomplete') ui.toast(i18n.t('footer.nothing'), 'warn')
    return
  }
  ui.toast(i18n.t('toast.milestone', { name: i18n.t(`milestone.${id}.name`) }), 'good')
  sfx.play('spark')
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onFulfillContract(contractId) {
  if (!state) return
  const contract = state.contracts.find((item) => item.id === contractId)
  const result = fulfillContract(state, contractId, Date.now())
  if (!result.ok) {
    if (result.reason === 'warehouse' || result.reason === 'missing') ui.toast(i18n.t('toast.contractMiss'), 'warn')
    sfx.play('fail')
    return
  }
  ui.toast(i18n.t('toast.contract', { credits: contract?.credits ?? 0 }), 'good')
  sfx.play('ship')
  scene?.launchShip()
  advanceTutorial(2, 3)
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onRefreshContracts() {
  if (!state) return
  const now = Date.now()
  const result = refreshContracts(state, now)
  if (!result.ok) {
    if (result.reason === 'cooldown') ui.toast(i18n.t('toast.refreshCooldown', { seconds: Math.ceil(result.remaining / 1000) }), 'warn')
    sfx.play('fail')
    return
  }
  sfx.play('tap')
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onSell(resource) {
  if (!state) return
  const amount = Math.floor(state.warehouse[resource])
  if (amount < 1) {
    ui.toast(i18n.t('toast.empty'), 'warn')
    return
  }
  const credits = Math.floor(amount * SELL_PRICE[resource])
  ui.showConfirm(
    i18n.t('device.sell'),
    i18n.t('toast.sold', { amount, resource: i18n.t(`res.${resource}`), credits }),
    () => {
      const result = sellResource(state, resource)
      if (!result.ok) return
      ui.toast(i18n.t('toast.sold', { amount: result.amount, resource: i18n.t(`res.${resource}`), credits: result.credits }), 'good')
      sfx.play('collect')
      ui.update(state)
      void persist(true)
    },
  )
}

function onToggleSound() {
  ui.settings = { ...ui.settings, sfx: ui.settings.sfx === false }
  sfx.setEnabled(ui.settings.sfx)
  ui.renderSoundButton()
  if (ui.settings.sfx) sfx.play('tap')
}

function onSpark() {
  if (!state) return
  const zones = state.sites.filter((site) => site.unlocked).length
  const credits = 8 + zones * 5
  state.credits += credits
  state.stats.creditsEarned += credits
  ui.toast(i18n.t('toast.spark', { credits }), 'good')
  sfx.play('spark')
  ui.update(state)
  void persist(true)
}

function onClaimOffline(reportId) {
  if (!state) return
  const result = claimOffline(state, reportId, Date.now())
  if (!result.ok) {
    ui.toast(i18n.t(result.reason === 'claimed' ? 'toast.alreadyClaimed' : 'toast.empty'), 'warn')
    ui.closeModal()
    ui.update(state)
    return
  }
  ui.toast(i18n.t('toast.offlineClaimed', { credits: result.reward.credits, data: result.reward.data }), 'good')
  sfx.play('spark')
  ui.closeModal()
  ui.refreshPanel()
  ui.update(state)
  void persist(true)
}

function onDismissOffline(reportId) {
  if (!state) return
  dismissOffline(state, reportId)
  void persist(true)
}

// ---------------------------------------------------------------- 工具

void bootstrap()
