// 星矿挂机 · 经济模型
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// 纯函数 + 显式状态变更，不依赖 DOM，便于在 Node 中直接验证数值闭环。

import {
  APP_VERSION, ASSEMBLER, CONTRACT, DRONE, HARD_OFFLINE_HOURS, MILESTONES, OFFLINE,
  REFINERY, RESEARCH, SELL_PRICE, SIM_STEP_SECONDS, SITE, START, WAREHOUSE, ZONES,
} from './config.js'

const EPS = 1e-9

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value)
}

function hashString(text) {
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let result = Math.imul(state ^ (state >>> 15), 1 | state)
    result = (result + Math.imul(result ^ (result >>> 7), 61 | result)) ^ result
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296
  }
}

export function createState(now = Date.now()) {
  return {
    version: APP_VERSION,
    createdAt: now,
    lastSettledAt: now,
    credits: START.credits,
    data: START.data,
    warehouse: { ore: START.ore, alloy: START.alloy, core: START.core },
    sites: ZONES.map((zone, index) => ({
      id: zone.id,
      unlocked: index === 0,
      level: index === 0 ? 1 : 0,
      buffer: index === 0 ? START.siteBuffer : 0,
    })),
    refinery: { unlocked: true, level: 1, out: 0 },
    assembler: { unlocked: false, level: 0, out: 0 },
    warehouseLevel: 1,
    droneLevel: 0,
    autoTimer: 0,
    research: {},
    milestones: {},
    contracts: [],
    contractSeq: 0,
    contractRefreshAt: 0,
    stats: {
      oreMined: 0,
      alloyMade: 0,
      coresMade: 0,
      contractsDone: 0,
      offlineClaims: 0,
      creditsEarned: 0,
      soldCredits: 0,
      playSeconds: 0,
    },
    pendingOffline: null,
    claimedOfflineIds: [],
    clockRollbackAt: 0,
    tutorialStep: 0,
  }
}

function applyEffect(bonus, effect) {
  if (!effect) return
  if (effect.ore) bonus.ore *= effect.ore
  if (effect.alloy) bonus.alloy *= effect.alloy
  if (effect.core) bonus.core *= effect.core
  if (effect.caps) bonus.caps *= effect.caps
  if (effect.contract) bonus.contract *= effect.contract
  if (effect.slots) bonus.slots = Math.max(bonus.slots, effect.slots)
  if (effect.offlineHours) bonus.offlineHours = Math.max(bonus.offlineHours, effect.offlineHours)
  if (effect.orePerAlloy) bonus.orePerAlloy = Math.min(bonus.orePerAlloy, effect.orePerAlloy)
  if (effect.drone) bonus.droneUnlocked = true
}

export function researchById(id) {
  return RESEARCH.find((node) => node.id === id) ?? null
}

export function milestoneById(id) {
  return MILESTONES.find((item) => item.id === id) ?? null
}

export function derived(state) {
  const bonus = {
    ore: 1,
    alloy: 1,
    core: 1,
    caps: 1,
    contract: 1,
    slots: CONTRACT.baseSlots,
    offlineHours: 4,
    orePerAlloy: REFINERY.orePerAlloy,
    droneUnlocked: false,
  }
  for (const node of RESEARCH) if (state.research[node.id]) applyEffect(bonus, node.effect)
  for (const item of MILESTONES) if (state.milestones[item.id]) applyEffect(bonus, item.bonus)

  const sites = state.sites.map((site, index) => {
    const zone = ZONES[index]
    const level = site.unlocked ? Math.max(1, site.level) : 0
    const cap = site.unlocked ? (SITE.bufferBase + SITE.bufferPerLevel * (level - 1)) * bonus.caps : 0
    const rate = site.unlocked ? zone.mult * SITE.baseRate * (1 + SITE.levelRate * (level - 1)) * bonus.ore : 0
    return {
      id: site.id,
      index,
      zone,
      unlocked: site.unlocked,
      level,
      cap,
      rate,
      buffer: clamp(site.buffer, 0, cap),
    }
  })

  const refineryLevel = state.refinery.unlocked ? Math.max(1, state.refinery.level) : 0
  const refinery = {
    unlocked: state.refinery.unlocked,
    level: refineryLevel,
    throughput: state.refinery.unlocked
      ? REFINERY.baseThroughput * (1 + REFINERY.levelThroughput * (refineryLevel - 1)) * bonus.alloy
      : 0,
    cap: state.refinery.unlocked ? (REFINERY.baseOut + REFINERY.perLevelOut * (refineryLevel - 1)) * bonus.caps : 0,
    out: clamp(state.refinery.out, 0, 1e9),
    ratio: bonus.orePerAlloy,
  }

  const assemblerLevel = state.assembler.unlocked ? Math.max(1, state.assembler.level) : 0
  const assembler = {
    unlocked: state.assembler.unlocked,
    level: assemblerLevel,
    throughput: state.assembler.unlocked
      ? ASSEMBLER.baseThroughput * (1 + ASSEMBLER.levelThroughput * (assemblerLevel - 1)) * bonus.core
      : 0,
    cap: state.assembler.unlocked ? (ASSEMBLER.baseOut + ASSEMBLER.perLevelOut * (assemblerLevel - 1)) * bonus.caps : 0,
    out: clamp(state.assembler.out, 0, 1e9),
    alloyPerCore: ASSEMBLER.alloyPerCore,
  }

  const warehouseLevel = Math.max(1, state.warehouseLevel)
  const warehouse = {
    level: warehouseLevel,
    caps: {
      ore: (WAREHOUSE.base.ore + WAREHOUSE.perLevel.ore * (warehouseLevel - 1)) * bonus.caps,
      alloy: (WAREHOUSE.base.alloy + WAREHOUSE.perLevel.alloy * (warehouseLevel - 1)) * bonus.caps,
      core: (WAREHOUSE.base.core + WAREHOUSE.perLevel.core * (warehouseLevel - 1)) * bonus.caps,
    },
  }

  const droneLevel = Math.max(0, state.droneLevel)
  const drone = {
    unlocked: bonus.droneUnlocked,
    level: droneLevel,
    active: bonus.droneUnlocked && droneLevel >= 1,
    interval: droneLevel >= 1
      ? Math.max(DRONE.minInterval, DRONE.baseInterval / (1 + DRONE.intervalPerLevel * (droneLevel - 1)))
      : Infinity,
  }

  const zonesUnlocked = sites.filter((site) => site.unlocked).length
  const oreRate = sites.reduce((sum, site) => sum + site.rate, 0)
  const alloyRate = refinery.unlocked ? Math.min(oreRate, refinery.throughput / refinery.ratio) : 0
  const coreRate = assembler.unlocked
    ? Math.min(alloyRate, assembler.throughput / assembler.alloyPerCore)
    : 0

  return {
    bonus,
    sites,
    refinery,
    assembler,
    warehouse,
    drone,
    zonesUnlocked,
    offlineHours: clamp(bonus.offlineHours, 4, HARD_OFFLINE_HOURS),
    slots: bonus.slots,
    rates: { ore: oreRate, alloy: alloyRate, core: coreRate },
  }
}

// ---------------------------------------------------------------- 收取

function collectResource(state, caps, resource, amount, from) {
  const space = Math.max(0, caps[resource] - state.warehouse[resource])
  const moved = Math.min(amount, space)
  if (moved <= 0) return 0
  state.warehouse[resource] += moved
  from.buffer -= moved
  return moved
}

export function autoCollect(state, d = derived(state)) {
  const got = { ore: 0, alloy: 0, core: 0 }
  for (const site of state.sites) {
    if (!site.unlocked || site.buffer <= EPS) continue
    const moved = collectResource(state, d.warehouse.caps, 'ore', site.buffer, site)
    got.ore += moved
  }
  if (state.refinery.out > EPS) {
    const moved = collectResource(state, d.warehouse.caps, 'alloy', state.refinery.out, state.refinery)
    got.alloy += moved
  }
  if (state.assembler.out > EPS) {
    const moved = collectResource(state, d.warehouse.caps, 'core', state.assembler.out, state.assembler)
    got.core += moved
  }
  return got
}

export function collectStation(state, stationId) {
  const d = derived(state)
  const caps = d.warehouse.caps
  if (typeof stationId !== 'string') return { ok: false, reason: 'empty' }

  if (stationId.startsWith('site:')) {
    const zoneId = stationId.slice(5)
    const index = state.sites.findIndex((site) => site.id === zoneId)
    if (index < 0) return { ok: false, reason: 'empty' }
    const site = state.sites[index]
    if (!site.unlocked) return { ok: false, reason: 'locked' }
    if (site.buffer <= EPS) return { ok: false, reason: 'empty' }
    if (state.warehouse.ore >= caps.ore - EPS) return { ok: false, reason: 'full', resource: 'ore' }
    const moved = collectResource(state, caps, 'ore', site.buffer, site)
    return moved > 0 ? { ok: true, resource: 'ore', amount: moved } : { ok: false, reason: 'full', resource: 'ore' }
  }

  if (stationId === 'refinery') {
    if (state.refinery.out <= EPS) return { ok: false, reason: 'empty' }
    if (state.warehouse.alloy >= caps.alloy - EPS) return { ok: false, reason: 'full', resource: 'alloy' }
    const moved = collectResource(state, caps, 'alloy', state.refinery.out, state.refinery)
    return moved > 0 ? { ok: true, resource: 'alloy', amount: moved } : { ok: false, reason: 'full', resource: 'alloy' }
  }

  if (stationId === 'assembler') {
    if (!state.assembler.unlocked) return { ok: false, reason: 'locked' }
    if (state.assembler.out <= EPS) return { ok: false, reason: 'empty' }
    if (state.warehouse.core >= caps.core - EPS) return { ok: false, reason: 'full', resource: 'core' }
    const moved = collectResource(state, caps, 'core', state.assembler.out, state.assembler)
    return moved > 0 ? { ok: true, resource: 'core', amount: moved } : { ok: false, reason: 'full', resource: 'core' }
  }

  return { ok: false, reason: 'empty' }
}

export function collectAll(state) {
  const d = derived(state)
  const result = { ore: 0, alloy: 0, core: 0, full: [] }
  for (const site of state.sites) {
    if (!site.unlocked || site.buffer <= EPS) continue
    result.ore += collectResource(state, d.warehouse.caps, 'ore', site.buffer, site)
  }
  if (state.refinery.out > EPS) {
    result.alloy += collectResource(state, d.warehouse.caps, 'alloy', state.refinery.out, state.refinery)
  }
  if (state.assembler.out > EPS && state.assembler.unlocked) {
    result.core += collectResource(state, d.warehouse.caps, 'core', state.assembler.out, state.assembler)
  }
  for (const resource of ['ore', 'alloy', 'core']) {
    if (state.warehouse[resource] >= d.warehouse.caps[resource] - EPS) result.full.push(resource)
  }
  return result
}

// ---------------------------------------------------------------- 模拟

export function simulate(state, seconds, options = {}) {
  const offline = options.offline === true
  const produced = { ore: 0, alloy: 0, core: 0 }
  const collected = { ore: 0, alloy: 0, core: 0 }
  let wasted = 0
  let remaining = Math.max(0, finite(seconds) ? seconds : 0)
  if (remaining <= EPS) return { produced, collected, wasted }

  const d = derived(state)
  const collectInterval = offline
    ? (d.drone.active ? d.drone.interval : (d.drone.unlocked ? d.drone.interval : 45))
    : (d.drone.active ? d.drone.interval : Infinity)

  while (remaining > EPS) {
    const dt = Math.min(SIM_STEP_SECONDS, remaining)
    remaining -= dt

    for (let index = 0; index < state.sites.length; index += 1) {
      const site = state.sites[index]
      if (!site.unlocked) continue
      const info = d.sites[index]
      const space = Math.max(0, info.cap - site.buffer)
      const amount = info.rate * dt
      const added = Math.min(amount, space)
      site.buffer += added
      produced.ore += added
      state.stats.oreMined += added
      wasted += amount - added
    }

    if (state.refinery.unlocked) {
      const outSpace = Math.max(0, d.refinery.cap - state.refinery.out)
      const wantOre = Math.min(d.refinery.throughput * dt, outSpace * d.refinery.ratio)
      if (wantOre > EPS) {
        let available = 0
        for (const site of state.sites) if (site.unlocked) available += site.buffer
        const take = Math.min(wantOre, available)
        if (take > EPS && available > EPS) {
          let remainingTake = take
          for (let index = 0; index < state.sites.length; index += 1) {
            const site = state.sites[index]
            if (!site.unlocked || site.buffer <= EPS) continue
            const share = index === state.sites.length - 1
              ? Math.min(site.buffer, remainingTake)
              : Math.min(site.buffer, take * (site.buffer / available))
            site.buffer -= share
            remainingTake -= share
            if (remainingTake <= EPS) break
          }
          const made = (take - Math.max(0, remainingTake)) / d.refinery.ratio
          state.refinery.out += made
          produced.alloy += made
          state.stats.alloyMade += made
        }
      }
    }

    if (state.assembler.unlocked) {
      const outSpace = Math.max(0, d.assembler.cap - state.assembler.out)
      const wantAlloy = Math.min(d.assembler.throughput * dt, outSpace * d.assembler.alloyPerCore)
      const take = Math.min(wantAlloy, state.refinery.out)
      if (take > EPS) {
        state.refinery.out -= take
        const made = take / d.assembler.alloyPerCore
        state.assembler.out += made
        produced.core += made
        state.stats.coresMade += made
      }
    }

    if (Number.isFinite(collectInterval)) {
      state.autoTimer += dt
      while (state.autoTimer >= collectInterval - EPS) {
        state.autoTimer -= collectInterval
        const got = autoCollect(state, d)
        collected.ore += got.ore
        collected.alloy += got.alloy
        collected.core += got.core
      }
    }
  }

  return { produced, collected, wasted }
}

// ---------------------------------------------------------------- 诊断

export function diagnose(state, d = derived(state)) {
  const caps = d.warehouse.caps
  const warehouseFull = ['ore', 'alloy', 'core'].every((resource) => state.warehouse[resource] >= caps[resource] - EPS)
  if (warehouseFull) return { code: 'warehouseFull' }

  const unlockedSites = state.sites.filter((site) => site.unlocked)
  if (unlockedSites.length > 0 && unlockedSites.every((site, index) => {
    const info = d.sites[state.sites.indexOf(site)]
    return site.buffer >= info.cap - 0.05
  })) return { code: 'siteFull' }

  if (state.refinery.unlocked && state.refinery.out >= d.refinery.cap - 0.05) return { code: 'refineryFull' }
  if (state.assembler.unlocked && state.assembler.out >= d.assembler.cap - 0.05) return { code: 'assemblerFull' }

  if (!state.assembler.unlocked) return { code: 'buildAssembler' }
  if (state.refinery.unlocked && d.rates.ore < (d.refinery.throughput / d.refinery.ratio) * 0.95) {
    return { code: 'oreShort' }
  }
  if (d.rates.alloy < (d.assembler.throughput / d.assembler.alloyPerCore) * 0.95) {
    return { code: 'alloyShort' }
  }
  if (!d.drone.active) return { code: 'manual' }
  return { code: 'smooth' }
}

// ---------------------------------------------------------------- 升级与解锁

export function siteUpgradeCost(index, level) {
  const zone = ZONES[index]
  if (!zone) return Infinity
  return Math.ceil(SITE.costBase * Math.pow(SITE.costGrowth, Math.max(0, level - 1)) * zone.costFactor)
}

export function refineryUpgradeCost(level) {
  return Math.ceil(REFINERY.costBase * Math.pow(REFINERY.costGrowth, Math.max(0, level - 1)))
}

export function assemblerUpgradeCost(level) {
  return Math.ceil(ASSEMBLER.costBase * Math.pow(ASSEMBLER.costGrowth, Math.max(0, level - 1)))
}

export function warehouseUpgradeCost(level) {
  return Math.ceil(WAREHOUSE.costBase * Math.pow(WAREHOUSE.costGrowth, Math.max(0, level - 1)))
}

export function droneUpgradeCost(level) {
  return Math.ceil(DRONE.costBase * Math.pow(DRONE.costGrowth, Math.max(0, level - 1)))
}

export function zoneUnlockCost(index) {
  return ZONES[index]?.unlock ?? null
}

export function canAfford(state, cost) {
  return state.credits + EPS >= (cost.credits ?? 0) && state.data + EPS >= (cost.data ?? 0)
}

function spendCredits(state, amount) {
  if (state.credits + EPS < amount) return false
  state.credits = Math.max(0, state.credits - amount)
  return true
}

export function upgradeSite(state, zoneId) {
  const index = state.sites.findIndex((site) => site.id === zoneId)
  if (index < 0) return { ok: false, reason: 'invalid' }
  const site = state.sites[index]
  if (!site.unlocked) return unlockZone(state, zoneId)
  if (site.level >= SITE.maxLevel) return { ok: false, reason: 'max' }
  const cost = siteUpgradeCost(index, site.level)
  if (!spendCredits(state, cost)) return { ok: false, reason: 'credits' }
  site.level += 1
  return { ok: true, level: site.level, cost }
}

export function unlockZone(state, zoneId) {
  const index = state.sites.findIndex((site) => site.id === zoneId)
  if (index < 0) return { ok: false, reason: 'invalid' }
  const site = state.sites[index]
  if (site.unlocked) return { ok: false, reason: 'unlocked' }
  const unlock = ZONES[index].unlock
  if (state.credits + EPS < unlock.credits) return { ok: false, reason: 'credits' }
  if (state.data + EPS < unlock.data) return { ok: false, reason: 'data' }
  state.credits -= unlock.credits
  state.data -= unlock.data
  site.unlocked = true
  site.level = 1
  site.buffer = 0
  return { ok: true, zone: ZONES[index] }
}

export function upgradeRefinery(state) {
  if (state.refinery.level >= REFINERY.maxLevel) return { ok: false, reason: 'max' }
  const cost = refineryUpgradeCost(state.refinery.level)
  if (!spendCredits(state, cost)) return { ok: false, reason: 'credits' }
  state.refinery.level += 1
  return { ok: true, level: state.refinery.level, cost }
}

export function buildAssembler(state) {
  if (state.assembler.unlocked) return { ok: false, reason: 'unlocked' }
  if (!spendCredits(state, ASSEMBLER.buildCost)) return { ok: false, reason: 'credits' }
  state.assembler.unlocked = true
  state.assembler.level = 1
  state.assembler.out = 0
  return { ok: true, level: 1, cost: ASSEMBLER.buildCost }
}

export function upgradeAssembler(state) {
  if (!state.assembler.unlocked) return buildAssembler(state)
  if (state.assembler.level >= ASSEMBLER.maxLevel) return { ok: false, reason: 'max' }
  const cost = assemblerUpgradeCost(state.assembler.level)
  if (!spendCredits(state, cost)) return { ok: false, reason: 'credits' }
  state.assembler.level += 1
  return { ok: true, level: state.assembler.level, cost }
}

export function upgradeWarehouse(state) {
  if (state.warehouseLevel >= WAREHOUSE.maxLevel) return { ok: false, reason: 'max' }
  const cost = warehouseUpgradeCost(state.warehouseLevel)
  if (!spendCredits(state, cost)) return { ok: false, reason: 'credits' }
  state.warehouseLevel += 1
  return { ok: true, level: state.warehouseLevel, cost }
}

export function upgradeDrone(state) {
  if (!state.research.droneLogistics) return { ok: false, reason: 'research' }
  if (state.droneLevel >= DRONE.maxLevel) return { ok: false, reason: 'max' }
  const level = Math.max(1, state.droneLevel)
  const cost = droneUpgradeCost(level)
  if (!spendCredits(state, cost)) return { ok: false, reason: 'credits' }
  state.droneLevel = level + 1
  return { ok: true, level: state.droneLevel, cost }
}

// ---------------------------------------------------------------- 研究

export function researchStatus(state, node) {
  if (state.research[node.id]) return 'owned'
  if (node.requires.some((required) => !state.research[required])) return 'locked'
  if (state.data + EPS < node.cost) return 'data'
  return 'ready'
}

export function buyResearch(state, id) {
  const node = researchById(id)
  if (!node) return { ok: false, reason: 'invalid' }
  if (state.research[id]) return { ok: false, reason: 'owned' }
  if (node.requires.some((required) => !state.research[required])) return { ok: false, reason: 'locked' }
  if (state.data + EPS < node.cost) return { ok: false, reason: 'data' }
  state.data -= node.cost
  state.research[id] = true
  if (node.effect.drone) state.droneLevel = Math.max(1, state.droneLevel)
  return { ok: true, node }
}

// ---------------------------------------------------------------- 里程碑

export function milestoneProgress(state, item) {
  if (item.goal.stat === 'zonesUnlocked') return state.sites.filter((site) => site.unlocked).length
  return state.stats[item.goal.stat] ?? 0
}

export function claimMilestone(state, id) {
  const item = milestoneById(id)
  if (!item) return { ok: false, reason: 'invalid' }
  if (state.milestones[id]) return { ok: false, reason: 'claimed' }
  if (milestoneProgress(state, item) + EPS < item.goal.value) return { ok: false, reason: 'incomplete' }
  state.milestones[id] = true
  state.credits += item.reward.credits
  state.data += item.reward.data
  state.stats.creditsEarned += item.reward.credits
  return { ok: true, reward: item.reward }
}

// ---------------------------------------------------------------- 订单

export function contractRefreshRemaining(state, now = Date.now()) {
  const remaining = state.contractRefreshAt + CONTRACT.refreshCooldownMs - now
  return Math.max(0, remaining)
}

export function makeContract(state, now = Date.now(), slot = 0) {
  const d = derived(state)
  const zones = Math.max(1, d.zonesUnlocked)
  const seed = hashString(`${state.createdAt}:${state.contractSeq}:${slot}:${Math.floor(now / 1000)}`)
  state.contractSeq += 1
  const rand = mulberry32(seed)

  const pool = ['ore']
  if (state.refinery.unlocked) pool.push('alloy')
  if (state.assembler.unlocked) pool.push('core')
  const roll = rand()
  const resource = pool.length === 1
    ? 'ore'
    : roll < 0.45 ? 'ore' : roll < 0.8 && pool.includes('alloy') ? 'alloy' : pool.includes('core') ? 'core' : 'alloy'

  const scale = 0.85 + rand() * 0.5
  const amount = Math.max(1, Math.round(CONTRACT.amounts[resource] * zones * scale))
  const value = amount * SELL_PRICE[resource] * CONTRACT.premium * d.bonus.contract
  const credits = Math.round(value + CONTRACT.baseCredits + CONTRACT.creditsPerZone * zones)
  const data = CONTRACT.dataReward[resource]

  return {
    id: `c${state.contractSeq}-${Math.floor(rand() * 1e6).toString(36)}`,
    resource,
    amount,
    credits,
    data,
    createdAt: now,
    expiresAt: now + CONTRACT.expiryMs,
  }
}

export function maintainContracts(state, now = Date.now()) {
  let changed = false
  const slots = derived(state).slots
  if (state.contracts.length > slots) {
    state.contracts = state.contracts.slice(0, slots)
    changed = true
  }
  for (let index = 0; index < state.contracts.length; index += 1) {
    const contract = state.contracts[index]
    if (!contract || contract.expiresAt <= now) {
      state.contracts[index] = makeContract(state, now, index)
      changed = true
    }
  }
  while (state.contracts.length < slots) {
    state.contracts.push(makeContract(state, now, state.contracts.length))
    changed = true
  }
  return changed
}

export function refreshContracts(state, now = Date.now()) {
  if (contractRefreshRemaining(state, now) > 0) {
    return { ok: false, reason: 'cooldown', remaining: contractRefreshRemaining(state, now) }
  }
  maintainContracts(state, now)
  const slots = derived(state).slots
  state.contracts = Array.from({ length: slots }, (_, index) => makeContract(state, now, index))
  state.contractRefreshAt = now
  return { ok: true, contracts: state.contracts }
}

export function fulfillContract(state, contractId, now = Date.now()) {
  maintainContracts(state, now)
  const index = state.contracts.findIndex((contract) => contract.id === contractId)
  if (index < 0) return { ok: false, reason: 'missing' }
  const contract = state.contracts[index]
  if (contract.expiresAt <= now) return { ok: false, reason: 'expired' }
  if (state.warehouse[contract.resource] + EPS < contract.amount) {
    return { ok: false, reason: 'warehouse', resource: contract.resource, missing: contract.amount - state.warehouse[contract.resource] }
  }
  state.warehouse[contract.resource] -= contract.amount
  state.credits += contract.credits
  state.data += contract.data
  state.stats.contractsDone += 1
  state.stats.creditsEarned += contract.credits
  state.contracts[index] = makeContract(state, now, index)
  return { ok: true, contract }
}

export function sellResource(state, resource) {
  if (!SELL_PRICE[resource]) return { ok: false, reason: 'invalid' }
  const amount = state.warehouse[resource]
  if (amount <= EPS) return { ok: false, reason: 'empty' }
  const credits = Math.floor(amount * SELL_PRICE[resource])
  state.warehouse[resource] = 0
  state.credits += credits
  state.stats.soldCredits += credits
  state.stats.creditsEarned += credits
  return { ok: true, amount, credits }
}

// ---------------------------------------------------------------- 离线结算

export function offlineCapSeconds(state) {
  return derived(state).offlineHours * 3600
}

export function settleOffline(state, now = Date.now()) {
  const last = state.lastSettledAt
  if (!finite(last)) {
    state.lastSettledAt = now
    return { kind: 'reset' }
  }
  const delta = now - last
  if (delta < -OFFLINE.rollbackToleranceMs) {
    // 系统时间回退：不发放收益，只校准计时基准，保留提示给 UI。
    state.lastSettledAt = now
    state.pendingOffline = null
    state.clockRollbackAt = now
    return { kind: 'rollback', delta }
  }

  const capSeconds = offlineCapSeconds(state)
  const elapsed = Math.max(0, delta) / 1000
  const simulated = Math.min(elapsed, capSeconds)
  const result = simulate(state, simulated, { offline: elapsed >= OFFLINE.reportThresholdMs / 1000 })
  state.lastSettledAt = now

  if (elapsed < OFFLINE.reportThresholdMs / 1000) {
    return { kind: 'short', seconds: elapsed, ...result }
  }

  const report = {
    id: `off-${now}-${Math.floor(simulated)}`,
    at: now,
    seconds: simulated,
    capped: elapsed > capSeconds,
    capSeconds,
    produced: result.produced,
    collected: result.collected,
    wasted: result.wasted,
  }
  state.pendingOffline = report
  return { kind: 'offline', report, ...result }
}

export function offlineClaimReward(state) {
  const d = derived(state)
  return {
    credits: OFFLINE.claimCreditsBase + OFFLINE.claimCreditsPerZone * d.zonesUnlocked,
    data: OFFLINE.claimData,
  }
}

export function claimOffline(state, reportId, now = Date.now()) {
  const report = state.pendingOffline
  if (!report) return { ok: false, reason: 'none' }
  if (report.id !== reportId) return { ok: false, reason: 'stale' }
  if (state.claimedOfflineIds.includes(reportId)) {
    state.pendingOffline = null
    return { ok: false, reason: 'claimed' }
  }
  const reward = offlineClaimReward(state)
  state.credits += reward.credits
  state.data += reward.data
  state.stats.offlineClaims += 1
  state.stats.creditsEarned += reward.credits
  state.claimedOfflineIds.push(reportId)
  if (state.claimedOfflineIds.length > OFFLINE.maxClaimedIds) state.claimedOfflineIds.shift()
  state.pendingOffline = null
  void now
  return { ok: true, reward }
}

export function dismissOffline(state, reportId) {
  if (!state.pendingOffline || state.pendingOffline.id !== reportId) return false
  state.pendingOffline = null
  return true
}

// ---------------------------------------------------------------- 存档校验

export function parseState(raw) {
  if (raw === undefined || raw === null) return { ok: false, reason: 'missing' }
  if (typeof raw !== 'object') return { ok: false, reason: 'invalid' }
  if (raw.version !== APP_VERSION) return { ok: false, reason: 'version', version: raw.version }

  const numericFields = ['credits', 'data', 'warehouseLevel', 'droneLevel', 'contractSeq']
  for (const field of numericFields) {
    if (!finite(raw[field]) || raw[field] < 0) return { ok: false, reason: 'invalid', field }
  }
  if (!finite(raw.createdAt) || !finite(raw.lastSettledAt)) return { ok: false, reason: 'invalid', field: 'time' }
  if (!raw.warehouse || !finite(raw.warehouse.ore) || !finite(raw.warehouse.alloy) || !finite(raw.warehouse.core)) {
    return { ok: false, reason: 'invalid', field: 'warehouse' }
  }
  if (!Array.isArray(raw.sites) || raw.sites.length !== ZONES.length) return { ok: false, reason: 'invalid', field: 'sites' }
  for (const site of raw.sites) {
    if (!site || typeof site.id !== 'string' || typeof site.unlocked !== 'boolean' || !finite(site.level) || !finite(site.buffer)) {
      return { ok: false, reason: 'invalid', field: 'sites' }
    }
  }
  if (!raw.refinery || !finite(raw.refinery.level) || !finite(raw.refinery.out)) {
    return { ok: false, reason: 'invalid', field: 'refinery' }
  }
  if (!raw.assembler || !finite(raw.assembler.level) || !finite(raw.assembler.out)) {
    return { ok: false, reason: 'invalid', field: 'assembler' }
  }
  if (!raw.stats || !finite(raw.stats.oreMined) || !finite(raw.stats.contractsDone)) {
    return { ok: false, reason: 'invalid', field: 'stats' }
  }
  if (!Array.isArray(raw.contracts)) return { ok: false, reason: 'invalid', field: 'contracts' }
  for (const contract of raw.contracts) {
    if (!contract || typeof contract.id !== 'string' || !['ore', 'alloy', 'core'].includes(contract.resource) ||
        !finite(contract.amount) || !finite(contract.credits) || !finite(contract.data) ||
        !finite(contract.expiresAt) || !finite(contract.createdAt)) {
      return { ok: false, reason: 'invalid', field: 'contracts' }
    }
  }
  if (raw.pendingOffline !== null && raw.pendingOffline !== undefined) {
    const report = raw.pendingOffline
    if (typeof report !== 'object' || typeof report.id !== 'string' || !finite(report.seconds) ||
        !report.produced || !finite(report.produced.ore) || !finite(report.produced.alloy) || !finite(report.produced.core)) {
      return { ok: false, reason: 'invalid', field: 'pendingOffline' }
    }
  }
  if (!Array.isArray(raw.claimedOfflineIds)) return { ok: false, reason: 'invalid', field: 'claimedOfflineIds' }
  if (!raw.claimedOfflineIds.every((id) => typeof id === 'string')) {
    return { ok: false, reason: 'invalid', field: 'claimedOfflineIds' }
  }
  if (!raw.research || typeof raw.research !== 'object') return { ok: false, reason: 'invalid', field: 'research' }
  if (!raw.milestones || typeof raw.milestones !== 'object') return { ok: false, reason: 'invalid', field: 'milestones' }

  return { ok: true, state: raw }
}

// 诊断辅助：当前仓容与产线理论产出，供 UI 透明展示。
export function economySummary(state) {
  const d = derived(state)
  return {
    oreRate: d.rates.ore,
    alloyRate: d.rates.alloy,
    coreRate: d.rates.core,
    oreCap: d.warehouse.caps.ore,
    alloyCap: d.warehouse.caps.alloy,
    coreCap: d.warehouse.caps.core,
    siteRates: d.sites.map((site) => site.rate),
    siteCaps: d.sites.map((site) => site.cap),
    refineryThroughput: d.refinery.throughput,
    refineryRatio: d.refinery.ratio,
    refineryCap: d.refinery.cap,
    assemblerThroughput: d.assembler.throughput,
    assemblerRatio: d.assembler.alloyPerCore,
    assemblerCap: d.assembler.cap,
    offlineHours: d.offlineHours,
    slots: d.slots,
  }
}
