// 星矿挂机 · 界面层
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// 只负责呈现与交互，所有数值变化都交给 js/economy.js。

import {
  ASSEMBLER, CONTRACT, DRONE, MILESTONES, REFINERY, RESEARCH, SELL_PRICE, SITE, WAREHOUSE, ZONES,
} from './config.js'
import {
  assemblerUpgradeCost, canAfford, contractRefreshRemaining, derived, droneUpgradeCost,
  milestoneProgress, refineryUpgradeCost, researchStatus, siteUpgradeCost, warehouseUpgradeCost,
  zoneUnlockCost,
} from './economy.js'
import { formatClock, formatDuration, formatNumber, formatRate } from './i18n.js'

const TABS = ['devices', 'orders', 'research', 'milestones']
const RESOURCE_KEYS = ['ore', 'alloy', 'core', 'credits', 'data']
const RESOURCE_TONE = { ore: 'ore', alloy: 'alloy', core: 'core', credits: 'credits', data: 'data' }

const ICONS = {
  ore: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M7.5 19 5 11l5.5-4.5L16 9l3 7-3.5 3z"/><path d="m5.6 11 4.6 2 5-3.4"/></svg>',
  alloy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="m5 4 3-2h8l3 2-3 5H8z"/><path d="m5 12 3-2h8l3 2-3 5H8z"/><path d="m5 20 3-2h8l3 2"/></svg>',
  core: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="3.4"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="3.6" ry="9"/></svg>',
  credits: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="8"/><path d="M12 7.5v9M9.5 9.5h4a2 2 0 0 1 0 4h-4M9.5 13.5h5"/></svg>',
  data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>',
  upgrade: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
}

function svgIcon(name, size = 16) {
  const icon = ICONS[name] ?? ''
  return `<span class="res__icon" style="width:${size}px;height:${size}px">${icon}</span>`
}

function statusLabel(t, status) {
  return t(`status.${status}`)
}

export class GameUI {
  constructor(options) {
    this.i18n = options.i18n
    this.actions = options.actions
    this.state = null
    this.tab = 'devices'
    this.updaters = []
    this.toastTimers = new Set()
    this.settings = { fxLevel: 'full', sfx: true, numbers: true }
    this.saveState = 'saved'
    this.modalDismissible = false

    this.el = {
      app: document.querySelector('#app'),
      title: document.querySelector('#appTitle'),
      subtitle: document.querySelector('#appSubtitle'),
      zoneBadge: document.querySelector('#zoneBadge'),
      saveDot: document.querySelector('#saveDot'),
      soundBtn: document.querySelector('#soundBtn'),
      helpBtn: document.querySelector('#helpBtn'),
      canvas: document.querySelector('#scene'),
      hint: document.querySelector('#hintBar'),
      resources: document.querySelector('#resourceBar'),
      tabs: document.querySelector('#tabs'),
      panel: document.querySelector('#panel'),
      advice: document.querySelector('#advice'),
      drone: document.querySelector('#droneStatus'),
      collect: document.querySelector('#collectBtn'),
      toasts: document.querySelector('#toasts'),
      modal: document.querySelector('#modalRoot'),
      boot: document.querySelector('#bootScreen'),
      bootText: document.querySelector('#bootText'),
    }
  }

  mount() {
    const { t } = this.i18n
    document.documentElement.lang = this.i18n.lang === 'zh' ? 'zh-CN' : 'en'
    this.el.title.textContent = t('app.title')
    this.el.subtitle.textContent = t('app.station')
    this.el.helpBtn.setAttribute('aria-label', t('header.help'))
    this.el.helpBtn.title = t('header.help')
    this.el.collect.textContent = t('footer.collectAll')

    this.el.resources.innerHTML = RESOURCE_KEYS.map((key) => {
      const clickable = ['ore', 'alloy', 'core'].includes(key)
      return `
      <div class="res" data-tone="${RESOURCE_TONE[key]}" data-key="${key}" ${clickable ? 'data-clickable="true" data-elya-hit="interactive"' : ''}>
        ${svgIcon(key, 15)}
        <span class="res__body">
          <span class="res__value" data-res-value="${key}">0</span>
          <span class="res__label" data-res-label="${key}">${t(`res.${key}`)}</span>
        </span>
      </div>
    `
    }).join('')
    for (const node of this.el.resources.querySelectorAll('.res[data-clickable="true"]')) {
      node.classList.add('res--button')
      node.addEventListener('click', () => this.setTab('devices'))
    }

    this.el.tabs.innerHTML = TABS.map((tab) => `
      <button class="tab" type="button" data-tab="${tab}">
        <span>${this.i18n.t(`tab.${tab}`)}</span>
        <span class="tab__badge" data-badge="${tab}"></span>
      </button>
    `).join('')
    for (const button of this.el.tabs.querySelectorAll('.tab')) {
      button.addEventListener('click', () => this.setTab(button.dataset.tab))
    }

    this.el.collect.addEventListener('click', () => this.actions.onCollectAll())
    this.el.soundBtn.addEventListener('click', () => this.actions.onToggleSound())
    this.el.helpBtn.addEventListener('click', () => this.showHelp())
    this.el.saveDot.addEventListener('click', () => this.actions.onRetrySave?.())
    this.el.saveDot.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      this.actions.onRetrySave?.()
    })
    this.el.modal.addEventListener('click', (event) => {
      if (event.target === this.el.modal && this.modalDismissible) this.closeModal()
    })

    this.renderSoundButton()
    this.setBootVisible(true)
  }

  setBootVisible(visible, text) {
    this.el.boot.dataset.hidden = visible ? 'false' : 'true'
    if (text) this.el.bootText.textContent = text
  }

  renderSoundButton() {
    const enabled = this.settings.sfx !== false
    this.el.soundBtn.innerHTML = enabled
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h3l5 4V5L7 9z"/><path d="M16 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h3l5 4V5L7 9z"/><path d="m16 9 5 6M21 9l-5 6"/></svg>'
    this.el.soundBtn.title = enabled ? this.i18n.t('header.soundOn') : this.i18n.t('header.soundOff')
    this.el.soundBtn.setAttribute('aria-label', this.el.soundBtn.title)
  }

  applySettings(settings) {
    if (!settings) return
    this.settings = { ...this.settings, ...settings }
    this.renderSoundButton()
    this.actions.onSettings?.(this.settings)
  }

  relocalize(i18n) {
    this.i18n = i18n
    const { t } = i18n
    document.documentElement.lang = i18n.lang === 'zh' ? 'zh-CN' : 'en'
    this.el.title.textContent = t('app.title')
    this.el.subtitle.textContent = t('app.station')
    this.el.helpBtn.setAttribute('aria-label', t('header.help'))
    this.el.helpBtn.title = t('header.help')
    this.el.collect.textContent = t('footer.collectAll')
    for (const key of RESOURCE_KEYS) {
      const label = this.el.resources.querySelector(`[data-res-label="${key}"]`)
      if (label) label.textContent = t(`res.${key}`)
    }
    for (const button of this.el.tabs.querySelectorAll('.tab')) {
      const label = button.querySelector('span')
      if (label) label.textContent = t(`tab.${button.dataset.tab}`)
    }
    this.renderSoundButton()
    this.renderTabs()
    if (this.state) {
      this.refreshPanel()
      this.update(this.state)
    }
  }

  setTab(tab) {
    if (!TABS.includes(tab) || this.tab === tab) {
      if (TABS.includes(tab)) this.renderTabs()
      return
    }
    this.tab = tab
    this.renderTabs()
    this.renderPanel(false)
  }

  renderTabs() {
    for (const button of this.el.tabs.querySelectorAll('.tab')) {
      button.dataset.active = button.dataset.tab === this.tab ? 'true' : 'false'
    }
  }

  setSaveState(kind, message) {
    this.saveState = kind
    this.el.saveDot.dataset.state = kind
    const text = message ?? this.i18n.t(kind === 'error' ? 'header.saveError' : kind === 'saving' ? 'header.saving' : 'header.saved')
    this.el.saveDot.title = text
    this.el.saveDot.setAttribute('aria-label', text)
  }

  showBootError(message) {
    this.setBootVisible(true, message)
  }

  hideBoot() {
    this.setBootVisible(false)
  }

  // -------------------------------------------------------- 实时刷新

  update(state) {
    this.state = state
    const d = derived(state)
    const { t, number } = this.i18n

    this.el.zoneBadge.textContent = t('header.zoneCount', { count: d.zonesUnlocked })

    const caps = d.warehouse.caps
    for (const key of RESOURCE_KEYS) {
      const valueNode = this.el.resources.querySelector(`[data-res-value="${key}"]`)
      if (!valueNode) continue
      const value = state[key]
      valueNode.textContent = key === 'credits' || key === 'data'
        ? number(Math.floor(value))
        : `${number(Math.floor(value))}/${number(Math.floor(caps[key]))}`
    }

    const collectable = state.sites.some((site) => site.unlocked && site.buffer >= 0.5)
      || state.refinery.out >= 0.5
      || (state.assembler.unlocked && state.assembler.out >= 0.5)
    this.el.collect.disabled = !collectable

    const advice = this.buildAdvice(state, d)
    this.el.advice.textContent = advice.text
    this.el.advice.dataset.tone = advice.tone

    const showDrone = d.drone.active
    this.el.drone.textContent = showDrone
      ? t('footer.drone', { seconds: Math.max(0, Math.ceil(d.drone.interval - state.autoTimer)) })
      : t('footer.droneLocked')

    this.updateBadges(state, d)

    for (const updater of this.updaters) updater()
  }

  updateBadges(state, d) {
    const contractReady = state.contracts.filter((contract) => state.warehouse[contract.resource] >= contract.amount).length
    const milestoneReady = MILESTONES.filter((item) => !state.milestones[item.id] && milestoneProgress(state, item) >= item.goal.value).length
    const researchReady = RESEARCH.filter((node) => researchStatus(state, node) === 'ready').length
    const counts = { orders: contractReady, milestones: milestoneReady, research: researchReady }
    for (const badge of this.el.tabs.querySelectorAll('.tab__badge')) {
      const count = counts[badge.dataset.badge] ?? 0
      badge.dataset.show = count > 0 ? 'true' : 'false'
      badge.textContent = count > 9 ? '9+' : String(count)
    }
    void d
  }

  buildAdvice(state, d) {
    const code = this.diagnose(state, d)
    const toneMap = {
      warehouseFull: 'bad', siteFull: 'warn', refineryFull: 'warn', assemblerFull: 'warn',
      buildAssembler: 'warn', oreShort: 'warn', alloyShort: 'warn', manual: 'info', smooth: 'good',
    }
    return { text: this.i18n.t(`footer.advice.${code}`), tone: toneMap[code] ?? 'info' }
  }

  diagnose(state, d) {
    const caps = d.warehouse.caps
    if (['ore', 'alloy', 'core'].every((key) => state.warehouse[key] >= caps[key] - 0.01)) return 'warehouseFull'
    const unlocked = state.sites.filter((site) => site.unlocked)
    if (unlocked.length > 0 && unlocked.every((site) => {
      const index = state.sites.indexOf(site)
      return site.buffer >= d.sites[index].cap - 0.05
    })) return 'siteFull'
    if (state.refinery.out >= d.refinery.cap - 0.05) return 'refineryFull'
    if (state.assembler.unlocked && state.assembler.out >= d.assembler.cap - 0.05) return 'assemblerFull'
    if (!state.assembler.unlocked) return 'buildAssembler'
    if (d.rates.ore < (d.refinery.throughput / d.refinery.ratio) * 0.95) return 'oreShort'
    if (d.rates.alloy < (d.assembler.throughput / d.assembler.alloyPerCore) * 0.95) return 'alloyShort'
    if (!d.drone.active) return 'manual'
    return 'smooth'
  }

  // -------------------------------------------------------- 面板

  renderPanel(preserveScroll = true) {
    if (!this.state) return
    const scrollTop = this.el.panel.scrollTop
    this.updaters = []
    if (this.tab === 'devices') this.renderDevices()
    else if (this.tab === 'orders') this.renderOrders()
    else if (this.tab === 'research') this.renderResearch()
    else this.renderMilestones()
    this.el.panel.scrollTop = preserveScroll ? scrollTop : 0
  }

  refreshPanel(preserveScroll = true) {
    this.renderPanel(preserveScroll)
  }

  // -------------------------------------------------------- 设备

  renderDevices() {
    const state = this.state
    const d = derived(state)
    const { t, number } = this.i18n
    const sections = []

    // 采矿
    const siteCards = state.sites.map((site, index) => {
      const zone = ZONES[index]
      const info = d.sites[index]
      const status = site.unlocked
        ? (info.cap > 0 && site.buffer >= info.cap - 0.05 ? 'blocked' : 'running')
        : 'locked'
      const nextRate = site.unlocked
        ? zone.mult * SITE.baseRate * (1 + SITE.levelRate * site.level) * d.bonus.ore
        : zone.mult * SITE.baseRate * d.bonus.ore
      let foot = ''
      if (!site.unlocked) {
        const unlock = zoneUnlockCost(index)
        foot = `
          <span class="cost" data-bind-cost="site-${zone.id}">${this.costText({ credits: unlock.credits, data: unlock.data })}</span>
          <button class="btn btn--small" type="button" data-action="unlock-zone" data-zone="${zone.id}">${t('device.unlock')}</button>
        `
      } else if (site.level >= SITE.maxLevel) {
        foot = `<span class="cost">${t('device.maxLevel')}</span>`
      } else {
        foot = `
          <span class="cost" data-bind-cost="site-${zone.id}">${this.costText({ credits: siteUpgradeCost(index, site.level) })}</span>
          <button class="btn btn--small" type="button" data-action="upgrade-site" data-zone="${zone.id}">${t('device.upgrade')}</button>
        `
      }
      return `
        <article class="card" data-card="site-${zone.id}" ${site.unlocked ? '' : 'data-dim="true"'}>
          <div class="card__head">
            <div class="card__title">
              <span class="dot" data-status="${status}"></span>
              <strong>${t('station.site')} · ${t(`zone.${zone.id}.name`)}</strong>
              <span class="tag">${site.unlocked ? t('device.level', { level: site.level }) : t('status.locked')}</span>
            </div>
            <span class="card__status" data-bind-status="site-${zone.id}">${statusLabel(t, status)}</span>
          </div>
          <div class="card__stats">
            <span>${t('device.rate', { rate: `${formatRate(info.rate)}` })}</span>
            <span>${site.unlocked ? t('device.after', { rate: formatRate(nextRate) }) : t('device.zoneMult', { mult: zone.mult })}</span>
            <span>${site.unlocked ? t('device.buffer', { value: number(Math.floor(site.buffer)), cap: number(Math.floor(info.cap)) }) : t('device.unlockCost', { credits: number(zone.unlock.credits), data: number(zone.unlock.data) })}</span>
          </div>
          <div class="card__foot">
            ${foot}
          </div>
        </article>
      `
    }).join('')

    sections.push(`<section class="group"><div class="group__head"><h2>${t('section.mine')}</h2><span>${t('header.zoneCount', { count: d.zonesUnlocked })}</span></div>${siteCards}</section>`)

    // 精炼
    const refinery = state.refinery
    const refineryFoot = refinery.level >= REFINERY.maxLevel
      ? `<span class="cost">${t('device.maxLevel')}</span>`
      : `<span class="cost" data-bind-cost="refinery">${this.costText({ credits: refineryUpgradeCost(refinery.level) })}</span>
         <button class="btn btn--small" type="button" data-action="upgrade-refinery">${t('device.upgrade')}</button>`
    const nextThroughput = REFINERY.baseThroughput * (1 + REFINERY.levelThroughput * refinery.level) * d.bonus.alloy

    const assembler = state.assembler
    let assemblerFoot
    if (!assembler.unlocked) {
      assemblerFoot = `<span class="cost" data-bind-cost="assembler">${this.costText({ credits: ASSEMBLER.buildCost })}</span>
        <button class="btn btn--small btn--primary" type="button" data-action="build-assembler">${t('device.build')}</button>`
    } else if (assembler.level >= ASSEMBLER.maxLevel) {
      assemblerFoot = `<span class="cost">${t('device.maxLevel')}</span>`
    } else {
      assemblerFoot = `<span class="cost" data-bind-cost="assembler">${this.costText({ credits: assemblerUpgradeCost(assembler.level) })}</span>
        <button class="btn btn--small" type="button" data-action="upgrade-assembler">${t('device.upgrade')}</button>`
    }
    const nextAssembler = ASSEMBLER.baseThroughput * (1 + ASSEMBLER.levelThroughput * Math.max(1, assembler.level)) * d.bonus.core

    sections.push(`<section class="group">
      <div class="group__head"><h2>${t('section.refine')}</h2></div>
      <article class="card" data-card="refinery">
        <div class="card__head">
          <div class="card__title">
            <span class="dot" data-status="${this.stationStatus('refinery')}"></span>
            <strong>${t('station.refinery')}</strong>
            <span class="tag">${t('device.level', { level: refinery.level })}</span>
          </div>
          <span class="card__status" data-bind-status="refinery">${statusLabel(t, this.stationStatus('refinery'))}</span>
        </div>
        <div class="card__stats">
          <span>${t('device.throughput', { rate: formatRate(d.refinery.throughput) })}</span>
          <span>${t('device.throughputAfter', { rate: formatRate(nextThroughput) })}</span>
          <span>${t('device.refineRatio', { ratio: this.trim(d.refinery.ratio) })}</span>
          <span>${t('device.out', { value: number(Math.floor(state.refinery.out)), cap: number(Math.floor(d.refinery.cap)) })}</span>
        </div>
        <div class="card__foot">${refineryFoot}</div>
      </article>
      <article class="card" data-card="assembler" ${assembler.unlocked ? '' : 'data-dim="true"'}>
        <div class="card__head">
          <div class="card__title">
            <span class="dot" data-status="${this.stationStatus('assembler')}"></span>
            <strong>${t('station.assembler')}</strong>
            <span class="tag">${assembler.unlocked ? t('device.level', { level: assembler.level }) : t('status.locked')}</span>
          </div>
          <span class="card__status" data-bind-status="assembler">${statusLabel(t, this.stationStatus('assembler'))}</span>
        </div>
        <div class="card__stats">
          <span>${t('device.throughput', { rate: formatRate(d.assembler.throughput) })}</span>
          <span>${assembler.unlocked ? t('device.throughputAfter', { rate: formatRate(nextAssembler) }) : t('device.assembleRatio', { ratio: ASSEMBLER.alloyPerCore })}</span>
          <span>${t('device.assembleRatio', { ratio: ASSEMBLER.alloyPerCore })}</span>
          <span>${t('device.out', { value: number(Math.floor(state.assembler.out)), cap: number(Math.floor(d.assembler.cap)) })}</span>
        </div>
        <div class="card__foot">${assemblerFoot}</div>
      </article>
    </section>`)

    // 仓储
    const nextCaps = {
      ore: WAREHOUSE.base.ore + WAREHOUSE.perLevel.ore * state.warehouseLevel,
      alloy: WAREHOUSE.base.alloy + WAREHOUSE.perLevel.alloy * state.warehouseLevel,
      core: WAREHOUSE.base.core + WAREHOUSE.perLevel.core * state.warehouseLevel,
    }
    const warehouseFoot = state.warehouseLevel >= WAREHOUSE.maxLevel
      ? `<span class="cost">${t('device.maxLevel')}</span>`
      : `<span class="cost" data-bind-cost="warehouse">${this.costText({ credits: warehouseUpgradeCost(state.warehouseLevel) })}</span>
         <button class="btn btn--small" type="button" data-action="upgrade-warehouse">${t('device.upgrade')}</button>`

    const drone = d.drone
    let droneFoot
    if (!drone.unlocked) droneFoot = `<span class="cost">${t('device.droneLocked')}</span>`
    else if (drone.level >= DRONE.maxLevel) droneFoot = `<span class="cost">${t('device.maxLevel')}</span>`
    else droneFoot = `<span class="cost" data-bind-cost="drone">${this.costText({ credits: droneUpgradeCost(Math.max(1, drone.level)) })}</span>
      <button class="btn btn--small" type="button" data-action="upgrade-drone">${t('device.upgrade')}</button>`

    const nextDroneInterval = Math.max(DRONE.minInterval, DRONE.baseInterval / (1 + DRONE.intervalPerLevel * Math.max(1, drone.level)))

    sections.push(`<section class="group">
      <div class="group__head"><h2>${t('section.store')}</h2></div>
      <article class="card" data-card="warehouse">
        <div class="card__head">
          <div class="card__title">
            <span class="dot" data-status="running"></span>
            <strong>${t('station.warehouse')}</strong>
            <span class="tag">${t('device.level', { level: state.warehouseLevel })}</span>
          </div>
        </div>
        <div class="card__stats">
          <span>${t('device.warehouseCaps', { ore: number(Math.floor(d.warehouse.caps.ore)), alloy: number(Math.floor(d.warehouse.caps.alloy)), core: number(Math.floor(d.warehouse.caps.core)) })}</span>
          <span>${t('device.warehouseAfter', { ore: number(nextCaps.ore), alloy: number(nextCaps.alloy), core: number(nextCaps.core) })}</span>
        </div>
        <div class="card__foot">${warehouseFoot}</div>
      </article>
      ${['ore', 'alloy', 'core'].map((resource) => `
        <article class="card" data-card="stock-${resource}">
          <div class="card__head">
            <div class="card__title">
              ${svgIcon(resource, 14)}
              <strong>${t(`res.${resource}`)}</strong>
              <span class="tag">${t('device.level', { level: state.warehouseLevel })}</span>
            </div>
            <span class="card__status" data-bind-stock="${resource}">${number(Math.floor(state.warehouse[resource]))}</span>
          </div>
          <div class="card__foot">
            <span class="cost" data-bind-sell="${resource}">${this.costText({ credits: Math.floor(state.warehouse[resource] * SELL_PRICE[resource]) })}</span>
            <button class="btn btn--small btn--ghost" type="button" data-action="sell" data-resource="${resource}">${t('device.sell')}</button>
          </div>
        </article>
      `).join('')}
      <article class="card" data-card="drone" ${drone.unlocked ? '' : 'data-dim="true"'}>
        <div class="card__head">
          <div class="card__title">
            <span class="dot" data-status="${drone.active ? 'running' : 'locked'}"></span>
            <strong>${t('station.drone')}</strong>
            <span class="tag">${drone.unlocked ? t('device.level', { level: Math.max(1, drone.level) }) : t('status.locked')}</span>
          </div>
          <span class="card__status" data-bind-drone-status>${drone.active ? t('status.running') : t('status.locked')}</span>
        </div>
        <div class="card__stats">
          <span>${drone.active
            ? t('device.droneInterval', { seconds: this.trim(drone.interval) })
            : t('device.droneLocked')}</span>
          <span>${drone.unlocked ? t('device.droneAfter', { seconds: this.trim(nextDroneInterval) }) : t('device.droneOffline')}</span>
        </div>
        <div class="card__foot">${droneFoot}</div>
      </article>
    </section>`)

    this.el.panel.innerHTML = sections.join('')
    this.bindDevices()
  }

  trim(value) {
    return formatRate(value)
  }

  costText(cost) {
    const { t, number } = this.i18n
    if (cost.data) return t('device.unlockCost', { credits: number(cost.credits), data: number(cost.data) })
    return t('device.cost', { credits: number(cost.credits) })
  }

  stationStatus(station) {
    const state = this.state
    const d = derived(state)
    if (station === 'refinery') {
      if (!state.refinery.unlocked) return 'locked'
      if (state.refinery.out >= d.refinery.cap - 0.05) return 'blocked'
      const ore = state.sites.reduce((sum, site) => sum + (site.unlocked ? site.buffer : 0), 0)
      return ore < 0.05 ? 'starved' : 'running'
    }
    if (station === 'assembler') {
      if (!state.assembler.unlocked) return 'locked'
      if (state.assembler.out >= d.assembler.cap - 0.05) return 'blocked'
      return state.refinery.out < 0.05 ? 'starved' : 'running'
    }
    return 'locked'
  }

  bindDevices() {
    const state = this.state
    const d = derived(state)
    const { t, number } = this.i18n

    this.el.panel.querySelectorAll('[data-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const action = button.dataset.action
        if (action === 'upgrade-site' || action === 'unlock-zone') this.actions.onUpgradeSite(button.dataset.zone)
        else if (action === 'upgrade-refinery') this.actions.onUpgradeRefinery()
        else if (action === 'upgrade-assembler') this.actions.onUpgradeAssembler()
        else if (action === 'build-assembler') this.actions.onBuildAssembler()
        else if (action === 'upgrade-warehouse') this.actions.onUpgradeWarehouse()
        else if (action === 'upgrade-drone') this.actions.onUpgradeDrone()
        else if (action === 'sell') this.actions.onSell(button.dataset.resource)
      })
    })

    // 动态刷新：按钮可负担性、成本颜色、库存与状态
    const costButtons = [
      ...state.sites.map((site, index) => ({
        card: `site-${site.id}`,
        button: this.el.panel.querySelector(`[data-action="${site.unlocked ? 'upgrade-site' : 'unlock-zone'}"][data-zone="${site.id}"]`),
        costNode: this.el.panel.querySelector(`[data-bind-cost="site-${site.id}"]`),
        cost: site.unlocked ? { credits: siteUpgradeCost(index, site.level) } : zoneUnlockCost(index),
        disabled: site.unlocked && site.level >= SITE.maxLevel,
      })),
      {
        card: 'refinery',
        button: this.el.panel.querySelector('[data-action="upgrade-refinery"]'),
        costNode: this.el.panel.querySelector('[data-bind-cost="refinery"]'),
        cost: { credits: refineryUpgradeCost(state.refinery.level) },
        disabled: state.refinery.level >= REFINERY.maxLevel,
      },
      {
        card: 'assembler',
        button: this.el.panel.querySelector(state.assembler.unlocked ? '[data-action="upgrade-assembler"]' : '[data-action="build-assembler"]'),
        costNode: this.el.panel.querySelector('[data-bind-cost="assembler"]'),
        cost: { credits: state.assembler.unlocked ? assemblerUpgradeCost(state.assembler.level) : ASSEMBLER.buildCost },
        disabled: state.assembler.unlocked && state.assembler.level >= ASSEMBLER.maxLevel,
      },
      {
        card: 'warehouse',
        button: this.el.panel.querySelector('[data-action="upgrade-warehouse"]'),
        costNode: this.el.panel.querySelector('[data-bind-cost="warehouse"]'),
        cost: { credits: warehouseUpgradeCost(state.warehouseLevel) },
        disabled: state.warehouseLevel >= WAREHOUSE.maxLevel,
      },
      {
        card: 'drone',
        button: this.el.panel.querySelector('[data-action="upgrade-drone"]'),
        costNode: this.el.panel.querySelector('[data-bind-cost="drone"]'),
        cost: { credits: droneUpgradeCost(Math.max(1, d.drone.level)) },
        disabled: !d.drone.unlocked || d.drone.level >= DRONE.maxLevel,
      },
    ]

    for (const entry of costButtons) {
      if (!entry.button) continue
      const update = () => {
        const affordable = !entry.disabled && canAfford(this.state, entry.cost)
        entry.button.disabled = entry.disabled || !canAfford(this.state, entry.cost)
        entry.button.dataset.disabled = entry.button.disabled ? 'true' : 'false'
        if (entry.costNode) entry.costNode.classList.toggle('cost--off', !affordable)
      }
      update()
      this.updaters.push(update)
    }

    for (const resource of ['ore', 'alloy', 'core']) {
      const stockNode = this.el.panel.querySelector(`[data-bind-stock="${resource}"]`)
      const sellCost = this.el.panel.querySelector(`[data-bind-sell="${resource}"]`)
      const sellButton = this.el.panel.querySelector(`[data-action="sell"][data-resource="${resource}"]`)
      const update = () => {
        if (stockNode) stockNode.textContent = number(Math.floor(this.state.warehouse[resource]))
        if (sellCost) sellCost.textContent = this.costText({ credits: Math.floor(this.state.warehouse[resource] * SELL_PRICE[resource]) })
        if (sellButton) sellButton.disabled = this.state.warehouse[resource] < 0.5
      }
      update()
      this.updaters.push(update)
    }

    for (const zoneId of ZONES.map((zone) => zone.id)) {
      const statusNode = this.el.panel.querySelector(`[data-bind-status="site-${zoneId}"]`)
      if (!statusNode) continue
      const dot = statusNode.closest('.card')?.querySelector('.dot')
      const update = () => {
        const index = this.state.sites.findIndex((site) => site.id === zoneId)
        const site = this.state.sites[index]
        const info = derived(this.state).sites[index]
        const status = !site.unlocked
          ? 'locked'
          : (site.buffer >= info.cap - 0.05 ? 'blocked' : 'running')
        statusNode.textContent = statusLabel(this.i18n.t, status)
        if (dot) dot.dataset.status = status
      }
      this.updaters.push(update)
    }

    for (const station of ['refinery', 'assembler']) {
      const statusNode = this.el.panel.querySelector(`[data-bind-status="${station}"]`)
      if (!statusNode) continue
      const dot = statusNode.closest('.card')?.querySelector('.dot')
      const update = () => {
        const status = this.stationStatus(station)
        statusNode.textContent = statusLabel(this.i18n.t, status)
        if (dot) dot.dataset.status = status
      }
      this.updaters.push(update)
    }

    const droneStatus = this.el.panel.querySelector('[data-bind-drone-status]')
    if (droneStatus) {
      this.updaters.push(() => {
        const drone = derived(this.state).drone
        droneStatus.textContent = drone.active ? this.i18n.t('status.running') : this.i18n.t('status.locked')
      })
    }
  }

  // -------------------------------------------------------- 订单

  renderOrders() {
    const state = this.state
    const { t, number } = this.i18n
    const cooldown = contractRefreshRemaining(state, Date.now())
    const cards = state.contracts.map((contract) => `
      <article class="card" data-contract="${contract.id}">
        <div class="card__head">
          <div class="card__title">
            ${svgIcon(contract.resource, 14)}
            <strong>${t('order.need', { amount: number(contract.amount), resource: t(`res.${contract.resource}`) })}</strong>
          </div>
          <span class="order__time" data-bind-time="${contract.id}">${t('order.time', { time: formatClock((contract.expiresAt - Date.now()) / 1000, this.i18n.lang) })}</span>
        </div>
        <div class="card__stats">
          <span>${t('order.have', { value: number(Math.floor(state.warehouse[contract.resource])) })}</span>
          <span>${t('order.reward', { credits: number(contract.credits), data: number(contract.data) })}</span>
        </div>
        <div class="card__foot">
          <span class="order__stock" data-bind-order-stock="${contract.id}">${t('order.have', { value: number(Math.floor(state.warehouse[contract.resource])) })} / ${number(contract.amount)}</span>
          <button class="btn btn--small btn--primary" type="button" data-action="fulfill" data-contract="${contract.id}">${t('order.fulfill')}</button>
        </div>
      </article>
    `).join('')

    this.el.panel.innerHTML = `
      <div class="group">
        <div class="group__head">
          <h2>${t('section.offers')}</h2>
          <button class="btn btn--small btn--ghost" type="button" data-action="refresh-orders" ${cooldown > 0 ? 'disabled' : ''}>
            <span data-bind-refresh>${cooldown > 0 ? t('order.refreshCooldown', { seconds: Math.ceil(cooldown / 1000) }) : t('order.refresh')}</span>
          </button>
        </div>
        ${cards || `<div class="empty">${t('order.empty')}</div>`}
      </div>
      <div class="modal__note">${t('modal.help.3')}</div>
    `

    this.el.panel.querySelectorAll('[data-action="fulfill"]').forEach((button) => {
      button.addEventListener('click', () => this.actions.onFulfillContract(button.dataset.contract))
    })
    const refreshButton = this.el.panel.querySelector('[data-action="refresh-orders"]')
    if (refreshButton) refreshButton.addEventListener('click', () => this.actions.onRefreshContracts())

    const refreshText = this.el.panel.querySelector('[data-bind-refresh]')

    this.updaters.push(() => {
      const now = Date.now()
      for (const contract of this.state.contracts) {
        const timeNode = this.el.panel.querySelector(`[data-bind-time="${contract.id}"]`)
        const stockNode = this.el.panel.querySelector(`[data-bind-order-stock="${contract.id}"]`)
        const button = this.el.panel.querySelector(`[data-action="fulfill"][data-contract="${contract.id}"]`)
        if (!timeNode) continue
        const remaining = Math.max(0, (contract.expiresAt - now) / 1000)
        timeNode.textContent = t('order.time', { time: formatClock(remaining, this.i18n.lang) })
        timeNode.dataset.urgent = remaining < 90 ? 'true' : 'false'
        const have = this.state.warehouse[contract.resource]
        if (stockNode) {
          stockNode.textContent = `${number(Math.floor(have))} / ${number(contract.amount)}`
          stockNode.dataset.enough = have >= contract.amount ? 'true' : 'false'
        }
        if (button) {
          button.disabled = have < contract.amount
          button.dataset.disabled = button.disabled ? 'true' : 'false'
        }
      }
      const remaining = contractRefreshRemaining(this.state, now)
      if (refreshButton) {
        refreshButton.disabled = remaining > 0
        refreshButton.dataset.disabled = remaining > 0 ? 'true' : 'false'
      }
      if (refreshText) {
        refreshText.textContent = remaining > 0
          ? t('order.refreshCooldown', { seconds: Math.ceil(remaining / 1000) })
          : t('order.refresh')
      }
    })
  }

  // -------------------------------------------------------- 研究

  renderResearch() {
    const state = this.state
    const { t, number } = this.i18n
    const cards = RESEARCH.map((node) => {
      const status = researchStatus(state, node)
      const requiresText = node.requires.length > 0
        ? t('research.locked', { name: t(`research.${node.requires[0]}.name`) })
        : ''
      const button = status === 'owned'
        ? `<span class="tag tag--green">${t('research.owned')}</span>`
        : `<button class="btn btn--small ${status === 'ready' ? 'btn--primary' : ''}" type="button" data-action="research" data-node="${node.id}" ${status === 'locked' ? 'disabled' : ''}>${t('research.buy')}</button>`
      return `
        <article class="card" data-node="${node.id}" ${status === 'owned' ? 'data-dim="true"' : ''}>
          <div class="card__head">
            <div class="card__title">
              <span class="dot" data-status="${status === 'owned' ? 'running' : status === 'ready' ? 'starved' : 'locked'}"></span>
              <strong>${t(`research.${node.id}.name`)}</strong>
              <span class="tag ${status === 'owned' ? 'tag--green' : 'tag--amber'}">${status === 'owned' ? t('research.owned') : t('research.cost', { value: number(node.cost) })}</span>
            </div>
          </div>
          <div class="card__stats">
            <span>${t(`research.${node.id}.desc`)}</span>
            ${requiresText ? `<span class="bad">${requiresText}</span>` : ''}
          </div>
          <div class="card__foot">
            <span class="cost" data-bind-research-cost="${node.id}">${status === 'owned' ? '' : t('research.cost', { value: number(node.cost) })}</span>
            ${button}
          </div>
        </article>
      `
    }).join('')

    this.el.panel.innerHTML = `
      <div class="group">
        <div class="group__head">
          <h2>${t('tab.research')}</h2>
          <span>${t('research.balance', { value: number(Math.floor(state.data)) })}</span>
        </div>
        ${cards}
      </div>
    `

    this.el.panel.querySelectorAll('[data-action="research"]').forEach((button) => {
      button.addEventListener('click', () => this.actions.onBuyResearch(button.dataset.node))
    })

    this.updaters.push(() => {
      for (const node of RESEARCH) {
        const button = this.el.panel.querySelector(`[data-action="research"][data-node="${node.id}"]`)
        if (!button) continue
        const status = researchStatus(this.state, node)
        button.disabled = status !== 'ready'
        button.dataset.disabled = status !== 'ready' ? 'true' : 'false'
        button.classList.toggle('btn--primary', status === 'ready')
      }
    })
  }

  // -------------------------------------------------------- 里程碑

  renderMilestones() {
    const state = this.state
    const { t, number } = this.i18n
    const cards = MILESTONES.map((item) => {
      const value = milestoneProgress(state, item)
      const claimed = Boolean(state.milestones[item.id])
      const progress = Math.min(1, value / item.goal.value)
      const ready = !claimed && value >= item.goal.value
      const button = claimed
        ? `<span class="tag tag--green">${t('milestone.claimed')}</span>`
        : `<button class="btn btn--small ${ready ? 'btn--primary' : ''}" type="button" data-action="milestone" data-id="${item.id}" ${ready ? '' : 'disabled'}>${t('milestone.claim')}</button>`
      return `
        <article class="card" data-milestone="${item.id}" ${claimed ? 'data-dim="true"' : ''}>
          <div class="card__head">
            <div class="card__title">
              <span class="dot" data-status="${claimed ? 'locked' : ready ? 'running' : 'starved'}"></span>
              <strong>${t(`milestone.${item.id}.name`)}</strong>
              <span class="tag tag--violet">${t('milestone.bonus')}</span>
            </div>
            <span class="card__status">${t(`milestone.${item.id}.bonus`)}</span>
          </div>
          <div class="milestone__goal">${t(`milestone.${item.id}.goal`)}</div>
          <div class="milestone__progress">
            <div class="bar"><div class="bar__fill" data-bind-bar="${item.id}" style="width:${(progress * 100).toFixed(1)}%"></div></div>
            <span class="milestone__num" data-bind-progress="${item.id}">${t('milestone.progress', { value: number(Math.floor(value)), goal: number(item.goal.value) })}</span>
          </div>
          <div class="card__foot">
            <span class="cost">${t('milestone.reward', { credits: number(item.reward.credits), data: number(item.reward.data) })}</span>
            ${button}
          </div>
        </article>
      `
    }).join('')

    this.el.panel.innerHTML = `<div class="group"><div class="group__head"><h2>${t('tab.milestones')}</h2></div>${cards}</div>`

    this.el.panel.querySelectorAll('[data-action="milestone"]').forEach((button) => {
      button.addEventListener('click', () => this.actions.onClaimMilestone(button.dataset.id))
    })

    this.updaters.push(() => {
      for (const item of MILESTONES) {
        const bar = this.el.panel.querySelector(`[data-bind-bar="${item.id}"]`)
        const label = this.el.panel.querySelector(`[data-bind-progress="${item.id}"]`)
        const button = this.el.panel.querySelector(`[data-action="milestone"][data-id="${item.id}"]`)
        const value = milestoneProgress(this.state, item)
        if (bar) bar.style.width = `${Math.min(100, (value / item.goal.value) * 100).toFixed(1)}%`
        if (label) label.textContent = t('milestone.progress', { value: number(Math.floor(value)), goal: number(item.goal.value) })
        if (button) {
          const ready = !this.state.milestones[item.id] && value >= item.goal.value
          button.disabled = !ready
          button.dataset.disabled = ready ? 'false' : 'true'
          button.classList.toggle('btn--primary', ready)
        }
      }
    })
  }

  // -------------------------------------------------------- 提示

  toast(text, tone = 'info', duration = 2200) {
    const node = document.createElement('div')
    node.className = 'toast'
    node.dataset.tone = tone
    node.textContent = text
    this.el.toasts.appendChild(node)
    while (this.el.toasts.children.length > 4) this.el.toasts.removeChild(this.el.toasts.firstElementChild)
    const timer = setTimeout(() => {
      node.dataset.leaving = 'true'
      setTimeout(() => node.remove(), 240)
      this.toastTimers.delete(timer)
    }, duration)
    this.toastTimers.add(timer)
  }

  showHint(text) {
    if (!text) {
      this.el.hint.hidden = true
      return
    }
    this.el.hint.textContent = text
    this.el.hint.hidden = false
  }

  // -------------------------------------------------------- 弹窗

  openModal(html, { dismissible = false } = {}) {
    this.modalDismissible = dismissible
    this.el.modal.hidden = false
    this.el.modal.innerHTML = `<div class="modal">${html}</div>`
    const close = this.el.modal.querySelector('[data-modal-close]')
    if (close) close.addEventListener('click', () => this.closeModal())
    return this.el.modal.querySelector('.modal')
  }

  closeModal() {
    this.el.modal.hidden = true
    this.el.modal.innerHTML = ''
    this.modalDismissible = false
  }

  showHelp() {
    const { t } = this.i18n
    const modal = this.openModal(`
      <div class="modal__title">${t('modal.help.title')}</div>
      <p class="modal__subtitle">${t('app.station')}</p>
      <div class="modal__body">
        <p>${t('modal.help.intro')}</p>
        <ul class="modal__list">
          <li>${t('modal.help.1')}</li>
          <li>${t('modal.help.2')}</li>
          <li>${t('modal.help.3')}</li>
          <li>${t('modal.help.4')}</li>
          <li>${t('modal.help.5')}</li>
          <li>${t('modal.help.6')}</li>
        </ul>
      </div>
      <div class="modal__actions">
        <button class="btn btn--primary" type="button" data-modal-close>${t('modal.offline.close')}</button>
      </div>
    `, { dismissible: true })
    return modal
  }

  showConfirm(title, body, onConfirm) {
    const { t } = this.i18n
    const modal = this.openModal(`
      <div class="modal__title">${title}</div>
      <div class="modal__body"><p>${body}</p></div>
      <div class="modal__actions">
        <button class="btn btn--ghost" type="button" data-cancel>${t('modal.confirm.cancel')}</button>
        <button class="btn btn--primary" type="button" data-ok>${t('modal.confirm.ok')}</button>
      </div>
    `, { dismissible: true })
    modal.querySelector('[data-cancel]').addEventListener('click', () => this.closeModal())
    modal.querySelector('[data-ok]').addEventListener('click', () => {
      this.closeModal()
      onConfirm()
    })
  }

  showOffline(report) {
    if (!report) return
    const { t, number, duration } = this.i18n
    const produced = report.produced
    const collected = report.collected
    const remaining = {
      ore: Math.max(0, produced.ore - collected.ore),
      alloy: Math.max(0, produced.alloy - collected.alloy),
      core: Math.max(0, produced.core - collected.core),
    }
    const modal = this.openModal(`
      <div class="modal__title">${t('modal.offline.title')}</div>
      <p class="modal__subtitle">${t('modal.offline.left', { time: duration(report.seconds) })}</p>
      <div class="modal__body">
        ${report.capped ? `<p class="modal__note">${t('modal.offline.capped', { hours: Math.round(report.capSeconds / 3600) })}</p>` : ''}
        <p><strong>${t('modal.offline.produced')}</strong></p>
        <div class="modal__rows">
          <div class="modal__row"><span>${t('res.ore')}</span><b>${number(Math.floor(produced.ore))}</b></div>
          <div class="modal__row"><span>${t('res.alloy')}</span><b>${number(Math.floor(produced.alloy))}</b></div>
          <div class="modal__row"><span>${t('res.core')}</span><b>${number(Math.floor(produced.core))}</b></div>
        </div>
        <p style="margin-top:8px"><strong>${t('modal.offline.collected')}</strong></p>
        <div class="modal__rows">
          <div class="modal__row"><span>${t('res.ore')}</span><b>${number(Math.floor(collected.ore))}</b></div>
          <div class="modal__row"><span>${t('res.alloy')}</span><b>${number(Math.floor(collected.alloy))}</b></div>
          <div class="modal__row"><span>${t('res.core')}</span><b>${number(Math.floor(collected.core))}</b></div>
        </div>
        ${(remaining.ore + remaining.alloy + remaining.core) > 1
          ? `<p style="margin-top:8px">${t('modal.offline.remaining')}：${t('res.ore')} ${number(Math.floor(remaining.ore))} · ${t('res.alloy')} ${number(Math.floor(remaining.alloy))} · ${t('res.core')} ${number(Math.floor(remaining.core))}</p>`
          : ''}
        <p class="modal__note">${t('modal.offline.fullTip')}</p>
      </div>
      <div class="modal__actions">
        <button class="btn btn--ghost" type="button" data-close>${t('modal.offline.close')}</button>
        <button class="btn btn--primary" type="button" data-claim>${t('modal.offline.claim')}</button>
      </div>
    `)
    modal.querySelector('[data-close]').addEventListener('click', () => {
      this.actions.onDismissOffline?.(report.id)
      this.closeModal()
    })
    modal.querySelector('[data-claim]').addEventListener('click', () => {
      this.actions.onClaimOffline(report.id)
    })
  }

  showSaveError({ title, message, onRetry, onReset }) {
    const { t } = this.i18n
    const showError = () => {
      const modal = this.openModal(`
        <div class="modal__title">${title ?? t('modal.error.title')}</div>
        <div class="modal__body"><p>${message}</p></div>
        <div class="modal__actions">
          ${onReset ? `<button class="btn btn--ghost" type="button" data-reset>${t('modal.error.reset')}</button>` : ''}
          <button class="btn btn--primary" type="button" data-retry>${t('modal.error.retry')}</button>
        </div>
      `)
      modal.querySelector('[data-retry]').addEventListener('click', () => {
        this.closeModal()
        onRetry?.()
      })
      const resetButton = modal.querySelector('[data-reset]')
      if (resetButton) {
        resetButton.addEventListener('click', () => {
          const confirmModal = this.openModal(`
            <div class="modal__title">${t('modal.error.reset')}</div>
            <div class="modal__body"><p>${t('modal.error.resetConfirm')}</p></div>
            <div class="modal__actions">
              <button class="btn btn--ghost" type="button" data-cancel>${t('modal.confirm.cancel')}</button>
              <button class="btn btn--primary" type="button" data-ok>${t('modal.confirm.ok')}</button>
            </div>
          `)
          confirmModal.querySelector('[data-cancel]').addEventListener('click', showError)
          confirmModal.querySelector('[data-ok]').addEventListener('click', () => {
            this.closeModal()
            onReset?.()
          })
        })
      }
    }
    showError()
  }

  showFatal(message) {
    const { t } = this.i18n
    this.setBootVisible(true, message ?? t('modal.error.unsupported'))
  }
}
