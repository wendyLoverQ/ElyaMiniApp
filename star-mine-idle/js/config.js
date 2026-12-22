// 星矿挂机 · 数值配置
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
// 这里只放可计算的数值与稳定 ID；所有可见文案在 js/i18n.js 中按语言维护。

export const APP_VERSION = 1
export const SAVE_KEY = 'star-mine-idle/state'
export const SIM_STEP_SECONDS = 1
export const OFFLINE_LOGISTICS_SECONDS = 45
export const HARD_OFFLINE_HOURS = 8

export const RESOURCE_IDS = ['ore', 'alloy', 'core']

// 出售单价：订单价格在此基础上加价，出售是清空库存的兜底通道。
export const SELL_PRICE = { ore: 1.1, alloy: 5.5, core: 32 }

export const START = {
  credits: 90,
  data: 0,
  ore: 0,
  alloy: 0,
  core: 0,
  siteBuffer: 6,
}

// 矿区：深层矿区产量更高，但解锁和升级更贵；所有矿区共用同一条熔炼 / 装配产线。
export const ZONES = [
  { id: 'z1', mult: 1, costFactor: 1, unlock: { credits: 0, data: 0 } },
  { id: 'z2', mult: 2.6, costFactor: 1.8, unlock: { credits: 650, data: 3 } },
  { id: 'z3', mult: 7, costFactor: 3.2, unlock: { credits: 4200, data: 12 } },
  { id: 'z4', mult: 18, costFactor: 5.6, unlock: { credits: 24000, data: 40 } },
  { id: 'z5', mult: 46, costFactor: 9.8, unlock: { credits: 150000, data: 120 } },
]

export const SITE = {
  baseRate: 1.6,
  levelRate: 0.32,
  bufferBase: 30,
  bufferPerLevel: 18,
  maxLevel: 20,
  costBase: 18,
  costGrowth: 1.62,
}

export const REFINERY = {
  baseThroughput: 1.2,
  levelThroughput: 0.45,
  baseOut: 20,
  perLevelOut: 6,
  orePerAlloy: 4,
  maxLevel: 20,
  costBase: 45,
  costGrowth: 1.58,
}

export const ASSEMBLER = {
  buildCost: 150,
  baseThroughput: 0.25,
  levelThroughput: 0.4,
  alloyPerCore: 5,
  baseOut: 8,
  perLevelOut: 4,
  maxLevel: 20,
  costBase: 85,
  costGrowth: 1.6,
}

export const WAREHOUSE = {
  base: { ore: 200, alloy: 80, core: 20 },
  perLevel: { ore: 160, alloy: 70, core: 18 },
  maxLevel: 15,
  costBase: 70,
  costGrowth: 1.72,
}

export const DRONE = {
  baseInterval: 9,
  intervalPerLevel: 0.4,
  minInterval: 2.5,
  maxLevel: 10,
  costBase: 180,
  costGrowth: 1.9,
}

// 研究：消耗研究数据，提供永久加成；前置研究未完成时不可购买。
export const RESEARCH = [
  { id: 'drillBit', cost: 2, requires: [], effect: { ore: 1.2 } },
  { id: 'hotFurnace', cost: 3, requires: [], effect: { alloy: 1.25 } },
  { id: 'railArm', cost: 4, requires: [], effect: { core: 1.25 } },
  { id: 'modularStore', cost: 3, requires: [], effect: { caps: 1.5 } },
  { id: 'droneLogistics', cost: 6, requires: [], effect: { drone: true } },
  { id: 'sleep1', cost: 5, requires: [], effect: { offlineHours: 6 } },
  { id: 'sleep2', cost: 9, requires: ['sleep1'], effect: { offlineHours: 8 } },
  { id: 'refinePlus', cost: 8, requires: ['hotFurnace'], effect: { orePerAlloy: 3.2 } },
  { id: 'contractNet', cost: 7, requires: ['railArm'], effect: { contract: 1.25, slots: 3 } },
  { id: 'coreLattice', cost: 12, requires: ['railArm'], effect: { core: 1.4 } },
]

// 里程碑：目标取自真实统计，领取后永久生效。
export const MILESTONES = [
  { id: 'firstOre', goal: { stat: 'oreMined', value: 100 }, reward: { credits: 60, data: 1 }, bonus: { ore: 1.05 } },
  { id: 'firstAlloy', goal: { stat: 'alloyMade', value: 50 }, reward: { credits: 140, data: 2 }, bonus: { alloy: 1.05 } },
  { id: 'firstCore', goal: { stat: 'coresMade', value: 1 }, reward: { credits: 220, data: 2 }, bonus: { core: 1.1 } },
  { id: 'orders5', goal: { stat: 'contractsDone', value: 5 }, reward: { credits: 400, data: 2 }, bonus: { contract: 1.1 } },
  { id: 'zones2', goal: { stat: 'zonesUnlocked', value: 2 }, reward: { credits: 600, data: 3 }, bonus: { ore: 1.1, alloy: 1.1, core: 1.1 } },
  { id: 'ore10k', goal: { stat: 'oreMined', value: 10000 }, reward: { credits: 2500, data: 5 }, bonus: { ore: 1.15 } },
  { id: 'alloy1000', goal: { stat: 'alloyMade', value: 1000 }, reward: { credits: 5000, data: 6 }, bonus: { caps: 1.1 } },
  { id: 'core100', goal: { stat: 'coresMade', value: 100 }, reward: { credits: 12000, data: 8 }, bonus: { core: 1.2 } },
  { id: 'orders30', goal: { stat: 'contractsDone', value: 30 }, reward: { credits: 20000, data: 10 }, bonus: { contract: 1.25 } },
  { id: 'ore1m', goal: { stat: 'oreMined', value: 1000000 }, reward: { credits: 120000, data: 30 }, bonus: { ore: 1.5, alloy: 1.5, core: 1.5 } },
]

export const CONTRACT = {
  baseSlots: 2,
  premium: 1.45,
  expiryMs: 10 * 60 * 1000,
  refreshCooldownMs: 90 * 1000,
  baseCredits: 6,
  creditsPerZone: 4,
  amounts: { ore: 18, alloy: 7, core: 2 },
  dataReward: { ore: 1, alloy: 1, core: 2 },
}

export const OFFLINE = {
  reportThresholdMs: 60 * 1000,
  rollbackToleranceMs: 3000,
  claimCreditsBase: 20,
  claimCreditsPerZone: 8,
  claimData: 1,
  maxClaimedIds: 30,
}

export const MILESTONE_BONUS_KEYS = ['ore', 'alloy', 'core', 'caps', 'contract']
