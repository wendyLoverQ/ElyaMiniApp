// 星旅卡牌 · 战斗引擎（纯逻辑，无 DOM）。
// ATB 行动条、元素克制、前后排、护盾/灼烧/再生/减速/眩晕/沉默、角色被动与主动星辉技。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import {
  CHARACTER_MAP, ENEMIES, STAGE_MAP, elementBeats, enemyStats, statAt,
} from './data.mjs';

const GAUGE_RATE = 0.55;        // 每点速度每秒积累的行动条
const ENERGY_ON_ACT = 22;       // 我方行动获得能量
const ENERGY_ON_HIT = 8;        // 我方受击获得能量
const ENEMY_ENERGY_ON_ACT = 18;
const ENEMY_ENERGY_ON_HIT = 6;
const CRIT_DAMAGE = 1.5;
const LOG_LIMIT = 160;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function hasStatus(unit, kind) {
  return unit.statuses.some((s) => s.kind === kind && s.turns > 0);
}

function statusValue(unit, kind) {
  let value = 0;
  for (const status of unit.statuses) {
    if (status.kind === kind) value = Math.max(value, status.value ?? 0);
  }
  return value;
}

function effectiveSpd(unit) {
  const slow = statusValue(unit, 'slow');
  const up = statusValue(unit, 'spdUp');
  return unit.spd * clamp(1 - slow + up, 0.35, 2.2) * (1 + (unit.spdBonus ?? 0));
}

function effectiveAtk(unit) {
  return unit.atk * (1 + (unit.atkBonus ?? 0));
}

function effectiveDef(unit) {
  let def = unit.def;
  if (unit.charId === 'tiezhi' && unit.hp < unit.maxHp * 0.5) def *= 1.3;
  return def;
}

function makeUnit(side, index, data) {
  return {
    uid: `${side === 'ally' ? 'a' : 'e'}${index}`,
    side,
    index,
    charId: data.charId ?? data.enemyId,
    enemyId: data.enemyId ?? null,
    name: data.name,
    element: data.element,
    role: data.role,
    row: data.row,
    boss: Boolean(data.boss),
    level: data.level,
    maxHp: data.hp,
    hp: data.hp,
    atk: data.atk,
    def: data.def,
    spd: data.spd,
    crit: data.crit,
    gauge: 0,
    energy: side === 'ally' ? 30 : 0,
    statuses: [],
    shields: [],
    alive: true,
    atkBonus: 0,
    spdBonus: 0,
    stacks: {},
    flags: {},
    totalDamage: 0,
    totalHeal: 0,
    taken: 0,
  };
}

export function allyUnit(entry, index) {
  const character = CHARACTER_MAP[entry.id];
  const stats = statAt(character, entry.level, entry.ascension ?? 0);
  const crit = stats.crit + (character.skills.passive.id === 'darkblade' ? 0.18 : 0);
  return makeUnit('ally', index, {
    charId: character.id,
    name: character.name,
    element: character.element,
    role: character.role,
    row: entry.row,
    level: entry.level,
    hp: stats.hp,
    atk: stats.atk,
    def: stats.def,
    spd: stats.spd,
    crit,
  });
}

export function enemyUnit(entry, index) {
  const template = ENEMIES[entry.enemy];
  const stats = enemyStats(entry.enemy, entry.level);
  const row = template.boss || index < 2 ? 'front' : 'back';
  return makeUnit('enemy', index, {
    enemyId: template.id,
    name: template.name,
    element: template.element,
    role: template.role,
    row,
    boss: Boolean(template.boss),
    level: entry.level,
    hp: stats.hp,
    atk: stats.atk,
    def: stats.def,
    spd: stats.spd,
    crit: stats.crit,
  });
}

export function createBattle({ team, stageIndex, seed = Date.now(), autoUltimate = false }) {
  const stage = STAGE_MAP[stageIndex];
  if (!stage) throw new Error('UNKNOWN_STAGE');
  const allies = team.map((entry, index) => allyUnit(entry, index));
  const enemies = stage.enemies.map((entry, index) => enemyUnit(entry, index));
  return {
    stageIndex,
    stage,
    seed,
    rng: mulberry32(seed),
    allies,
    enemies,
    units: [...allies, ...enemies],
    time: 0,
    actions: 0,
    turn: 0,
    log: [],
    logSeq: 0,
    result: null,
    enraged: new Set(),
    autoUltimate,
    started: false,
  };
}

function unitById(state, uid) {
  return state.units.find((u) => u.uid === uid) ?? null;
}

function label(unit) {
  return unit.side === 'ally' ? unit.name : unit.name;
}

function pushLog(state, kind, text, extra = {}) {
  const entry = { id: ++state.logSeq, turn: state.turn, kind, text, ...extra };
  state.log.push(entry);
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
  return entry;
}

function logEvent(state, events, kind, text, extra = {}) {
  const entry = pushLog(state, kind, text, extra);
  events.push({ type: 'log', entry });
}

function gainEnergy(state, unit, amount, events) {
  if (!unit.alive || amount === 0) return;
  const before = unit.energy;
  unit.energy = clamp(unit.energy + amount, 0, 100);
  if (unit.energy !== before) events.push({ type: 'energy', uid: unit.uid, value: unit.energy });
}

function livingAllies(state) {
  return state.allies.filter((u) => u.alive);
}

function livingEnemies(state) {
  return state.enemies.filter((u) => u.alive);
}

function sideOf(state, unit) {
  return unit.side === 'ally' ? state.allies : state.enemies;
}

function opposing(state, unit) {
  return unit.side === 'ally' ? state.enemies : state.allies;
}

function weightedTarget(state, candidates) {
  const taunts = candidates.filter((u) => hasStatus(u, 'taunt'));
  const pool = taunts.length > 0 ? taunts : candidates;
  let total = 0;
  for (const unit of pool) total += unit.row === 'front' ? 3 : 1.2;
  let roll = state.rng() * total;
  for (const unit of pool) {
    roll -= unit.row === 'front' ? 3 : 1.2;
    if (roll <= 0) return unit;
  }
  return pool[pool.length - 1];
}

function lowestAlly(state, unit, count = 1) {
  return sideOf(state, unit)
    .filter((u) => u.alive)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
    .slice(0, count);
}

function addShield(state, unit, value, turns, events, source = null) {
  if (!unit.alive || value <= 0) return;
  unit.shields.push({ value: Math.round(value), turns, source });
  events.push({ type: 'shield', uid: unit.uid, amount: Math.round(value), turns });
}

function healUnit(state, source, target, raw, events, options = {}) {
  if (!target.alive || raw <= 0) return 0;
  const missing = target.maxHp - target.hp;
  const healed = Math.min(missing, Math.round(raw));
  target.hp += healed;
  source.totalHeal += healed;
  events.push({ type: 'heal', uid: source.uid, targetUid: target.uid, amount: healed, crit: false });
  logEvent(state, events, 'heal', `${label(source)} 为 ${label(target)} 回复 ${healed} 生命`);
  const overflow = Math.round(raw) - healed;
  if (overflow > 0 && source.charId === 'langes' && !options.noOverflow) {
    const shield = Math.round(overflow * 0.3);
    if (shield > 0) {
      addShield(state, target, shield, 2, events, 'tideoverflow');
      logEvent(state, events, 'shield', `潮声不息：溢出的治疗化为 ${shield} 点护盾`);
    }
  }
  return healed;
}

function applyStatus(state, events, source, target, effect, opts = {}) {
  if (!target.alive) return;
  if (effect.kind === 'shieldSelfTeam') {
    addShield(state, target, effectiveAtk(source) * (effect.ratio ?? 0.25), effect.turns ?? 2, events, source.charId);
    logEvent(state, events, 'shield', `${label(target)} 获得 ${Math.round(effectiveAtk(source) * (effect.ratio ?? 0.25))} 点护盾`);
    return;
  }
  let turns = effect.turns ?? 1;
  if (opts.extraIfSlowed && hasStatus(target, 'slow')) turns += opts.extraIfSlowed;
  if (effect.chance != null && state.rng() > effect.chance) {
    const miss = { type: 'resist', targetUid: target.uid, kind: effect.kind };
    events.push(miss);
    return;
  }
  if (effect.kind === 'stun' && target.boss && (target.flags.stunResist ?? 0) < 1) {
    // Boss 每场首次眩晕时长减半但不完全免疫，保留控制价值。
    target.flags.stunResist = (target.flags.stunResist ?? 0) + 1;
    turns = Math.max(1, Math.ceil(turns / 2));
  }
  target.statuses.push({
    kind: effect.kind,
    turns,
    value: effect.value ?? 0,
    ratio: effect.ratio ?? 0,
    sourceAtk: Math.round(effectiveAtk(source)),
    sourceUid: source.uid,
  });
  events.push({ type: 'status', targetUid: target.uid, kind: effect.kind, turns, value: effect.value ?? 0 });
  const names = { burn: '灼烧', regen: '再生', slow: '减速', stun: '眩晕', silence: '沉默', reflect: '反伤', dmgReduce: '减伤', spdUp: '加速', taunt: '嘲讽' };
  logEvent(state, events, 'status', `${label(target)} 陷入「${names[effect.kind] ?? effect.kind}」（${turns} 回合）`);
  if (effect.kind === 'silence' && source.charId === 'fusha') {
    for (const ally of livingAllies(state)) gainEnergy(state, ally, 8, events);
    logEvent(state, events, 'passive', '禁言：我方全体获得 8 点星辉能量');
  }
}

function rollStatusEffects(state, events, source, targets, effects = [], opts = {}) {
  for (const target of targets) {
    for (const effect of effects) {
      applyStatus(state, events, source, target, effect, { extraIfSlowed: effect.extraIfSlowed });
    }
  }
}

function removeShield(state, unit, index, events) {
  const shield = unit.shields[index];
  if (!shield) return;
  unit.shields.splice(index, 1);
  if (shield.source === 'yanshu' && unit.charId === 'yanshu' && unit.alive) {
    const heal = Math.round(unit.maxHp * 0.05);
    unit.hp = Math.min(unit.maxHp, unit.hp + heal);
    events.push({ type: 'heal', uid: unit.uid, targetUid: unit.uid, amount: heal, passive: true });
    logEvent(state, events, 'passive', `厚皮：护盾破裂，${label(unit)} 回复 ${heal} 生命`);
  }
}

function absorbShield(state, unit, amount, events) {
  let remaining = amount;
  let absorbed = 0;
  for (let i = unit.shields.length - 1; i >= 0 && remaining > 0; i -= 1) {
    const shield = unit.shields[i];
    const used = Math.min(shield.value, remaining);
    shield.value -= used;
    remaining -= used;
    absorbed += used;
    if (shield.value <= 0) removeShield(state, unit, i, events);
  }
  if (absorbed > 0) events.push({ type: 'absorb', targetUid: unit.uid, amount: Math.round(absorbed) });
  return { absorbed, remaining };
}

function maybeDeath(state, unit, events) {
  if (unit.hp > 0 || !unit.alive) return;
  unit.hp = 0;
  unit.alive = false;
  unit.statuses = [];
  unit.shields = [];
  events.push({ type: 'death', uid: unit.uid });
  logEvent(state, events, 'death', `${label(unit)} 倒下了`);
}

function checkPassiveLowHp(state, events) {
  const tailuo = state.allies.find((u) => u.charId === 'tailuo' && u.alive);
  if (!tailuo || tailuo.flags.springUsed) return;
  const low = livingAllies(state).filter((u) => u.hp / u.maxHp < 0.3);
  if (low.length === 0) return;
  const target = low.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
  tailuo.flags.springUsed = true;
  healUnit(state, tailuo, target, effectiveAtk(tailuo) * 0.7, events, { noOverflow: true });
  logEvent(state, events, 'passive', '回春：苔萝的药雾在危急时刻绽放');
}

function attackMultiplier(state, attacker, target, skill) {
  let multiplier = 1;
  if (attacker.side === 'ally' && attacker.row === 'back') multiplier *= 1.08;
  if (target.side === 'ally' && target.row === 'front') multiplier *= 0.92;
  let element = null;
  if (elementBeats(attacker.element, target.element)) {
    multiplier *= 1.25;
    element = 'advantage';
  } else if (elementBeats(target.element, attacker.element)) {
    multiplier *= 0.88;
    element = 'weak';
  }
  if (hasStatus(target, 'slow') && (attacker.charId === 'lanyu' || attacker.charId === 'moshen')) {
    multiplier *= attacker.charId === 'lanyu' ? 1.25 : 1.15;
  }
  if (hasStatus(target, 'burn') && attacker.charId === 'chiyuan') multiplier *= 1.18;
  return { multiplier, element };
}

function dealDamage(state, events, attacker, target, raw, options = {}) {
  if (!target.alive) return 0;
  let damage = raw * (1 - statusValue(target, 'dmgReduce'));
  if (target.charId === 'yanshu') damage *= 0.88;
  const pity = state.rng() * 0.1 + 0.95;
  damage *= pity;
  damage = Math.max(1, Math.round(damage));
  const absorbed = absorbShield(state, target, damage, events);
  const hpDamage = Math.max(0, Math.round(absorbed.remaining));
  if (hpDamage > 0) {
    target.hp -= hpDamage;
    target.taken += hpDamage;
    attacker.totalDamage += hpDamage;
  }
  const crit = Boolean(options.crit);
  events.push({
    type: 'damage', uid: attacker.uid, targetUid: target.uid, amount: hpDamage,
    absorbed: Math.round(absorbed.absorbed), crit, element: options.element ?? null, skill: options.skill ?? '',
  });
  logEvent(state, events, 'damage',
    `${label(attacker)} 命中 ${label(target)}，造成 ${hpDamage} 伤害${crit ? '（暴击）' : ''}${options.element === 'advantage' ? '（克制）' : options.element === 'weak' ? '（被克制）' : ''}`,
    { amount: hpDamage, crit, element: options.element ?? null });

  if (hpDamage > 0) {
    if (hasStatus(target, 'reflect') && attacker.alive && attacker.uid !== target.uid) {
      const back = Math.round(hpDamage * statusValue(target, 'reflect'));
      if (back > 0) {
        attacker.hp -= back;
        events.push({ type: 'damage', uid: target.uid, targetUid: attacker.uid, amount: back, crit: false, element: null, reflected: true });
        logEvent(state, events, 'damage', `反伤：${label(target)} 将 ${back} 伤害弹回 ${label(attacker)}`, { amount: back });
        maybeDeath(state, attacker, events);
      }
    }
    if (target.side === 'ally') {
      gainEnergy(state, target, ENERGY_ON_HIT, events);
    } else {
      gainEnergy(state, target, ENEMY_ENERGY_ON_HIT, events);
    }
  }

  maybeDeath(state, target, events);
  if (target.side === 'ally') checkPassiveLowHp(state, events);
  return hpDamage;
}

function addAtkBonus(unit, value) {
  unit.atkBonus += value;
}

function rollCrit(state, attacker, target, skill) {
  if (skill?.guaranteedCritVsSlower && target.spd < attacker.spd) return true;
  return state.rng() < attacker.crit;
}

function applyTargets(state, unit, skill) {
  const opponents = unit.side === 'ally' ? livingEnemies(state) : livingAllies(state);
  const own = unit.side === 'ally' ? livingAllies(state) : livingEnemies(state);
  switch (skill.target) {
    case 'enemy': {
      const primary = weightedTarget(state, opponents);
      return { kind: 'damage', targets: primary ? [primary] : [] };
    }
    case 'enemy-row': {
      const primary = weightedTarget(state, opponents);
      if (!primary) return { kind: 'damage', targets: [] };
      return { kind: 'damage', targets: opponents.filter((u) => u.row === primary.row) };
    }
    case 'enemy-all':
      return { kind: 'damage', targets: opponents };
    case 'ally-lowest':
      return { kind: 'support', targets: own.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 1) };
    case 'ally-two':
      return { kind: 'support', targets: own.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, 2) };
    case 'ally-all':
      return { kind: 'support', targets: own };
    case 'self':
      return { kind: 'support', targets: [unit] };
    default:
      return { kind: 'damage', targets: [] };
  }
}

function executeSkill(state, actor, skill, events, kind = 'normal') {
  const plan = applyTargets(state, actor, skill);
  events.push({
    type: 'cast', uid: actor.uid, skill: skill.name, ult: kind === 'ult',
    fx: skill.fx ?? 'slash', targets: plan.targets.map((t) => t.uid),
  });
  logEvent(state, events, kind === 'ult' ? 'ult' : 'action',
    `${label(actor)} 施放「${skill.name}」`);

  if (plan.kind === 'support' && plan.targets.length === 0) {
    logEvent(state, events, 'system', '没有可以支援的目标');
    return;
  }

  if (skill.healRatio) {
    for (const target of plan.targets) {
      healUnit(state, actor, target, effectiveAtk(actor) * skill.healRatio, events);
    }
  }
  if (skill.cleanse) {
    for (const target of plan.targets) {
      let removed = 0;
      for (let i = target.statuses.length - 1; i >= 0 && removed < skill.cleanse; i -= 1) {
        if (['burn', 'slow', 'stun', 'silence'].includes(target.statuses[i].kind)) {
          target.statuses.splice(i, 1);
          removed += 1;
        }
      }
      if (removed > 0) {
        events.push({ type: 'cleanse', targetUid: target.uid, count: removed });
        logEvent(state, events, 'status', `春生之息：${label(target)} 被清除 ${removed} 个减益`);
      }
    }
  }
  if (skill.shieldRatio) {
    for (const target of plan.targets) {
      addShield(state, target, effectiveAtk(actor) * skill.shieldRatio, 2, events, actor.charId);
      logEvent(state, events, 'shield', `${label(target)} 获得 ${Math.round(effectiveAtk(actor) * skill.shieldRatio)} 点护盾`);
    }
  }
  if (skill.selfShield) {
    addShield(state, actor, effectiveAtk(actor) * skill.selfShield, 2, events, actor.charId);
    logEvent(state, events, 'shield', `${label(actor)} 获得 ${Math.round(effectiveAtk(actor) * skill.selfShield)} 点护盾`);
  }
  if (skill.taunt) {
    actor.statuses.push({ kind: 'taunt', turns: skill.taunt, value: 0 });
    events.push({ type: 'status', targetUid: actor.uid, kind: 'taunt', turns: skill.taunt, value: 0 });
    logEvent(state, events, 'status', `${label(actor)} 吸引了敌方的攻击（${skill.taunt} 回合）`);
  }

  if (plan.kind === 'damage' && skill.ratio) {
    const hits = Math.max(1, skill.hits ?? 1);
    for (const target of plan.targets) {
      if (!target.alive) continue;
      const { multiplier, element } = attackMultiplier(state, actor, target, skill);
      let totalRatio = skill.ratio;
      if (skill.executeBonus && target.hp / target.maxHp < 0.4) totalRatio *= 1 + skill.executeBonus;
      const crit = rollCrit(state, actor, target, skill);
      const critMult = crit ? CRIT_DAMAGE : 1;
      for (let hit = 0; hit < hits; hit += 1) {
        if (!target.alive) break;
        const raw = effectiveAtk(actor) * (totalRatio / hits) * multiplier * critMult;
        dealDamage(state, events, actor, target, raw, { crit, element, skill: skill.name });
        if (crit) events.push({ type: 'crit', uid: actor.uid, targetUid: target.uid });
        if (crit && actor.charId === 'xingyu' && actor.alive) {
          const heal = Math.round(actor.maxHp * 0.06);
          actor.hp = Math.min(actor.maxHp, actor.hp + heal);
          events.push({ type: 'heal', uid: actor.uid, targetUid: actor.uid, amount: heal, passive: true });
          logEvent(state, events, 'passive', `星吮：星语回复 ${heal} 生命`);
        }
      }
      if (skill.effects) rollStatusEffects(state, events, actor, [target], skill.effects);
      if (actor.charId === 'shuangjian' && kind === 'normal' && target.alive && state.rng() < 0.25) {
        applyStatus(state, events, actor, target, { kind: 'stun', turns: 1 });
      }
      if (target.side === 'enemy' && target.boss && target.alive) {
        const template = ENEMIES[target.enemyId];
        if (template?.enrage && !state.enraged.has(target.uid) && target.hp / target.maxHp <= template.enrage.at) {
          state.enraged.add(target.uid);
          target.atkBonus += template.enrage.atk ?? 0;
          target.spdBonus += template.enrage.spd ?? 0;
          events.push({ type: 'enrage', uid: target.uid, text: template.enrage.text });
          logEvent(state, events, 'system', template.enrage.text);
        }
      }
    }
  }
  if (plan.kind === 'support' && skill.effects) {
    rollStatusEffects(state, events, actor, plan.targets, skill.effects);
  }
  if (skill.effects && skill.target === 'enemy-all' && plan.kind === 'damage') {
    // 群体技能的效果已在逐目标处理时应用，避免重复。
  }
  if (actor.charId === 'bailu' && kind === 'normal' && actor.alive) {
    const [lowest] = lowestAlly(state, actor, 1);
    if (lowest) {
      healUnit(state, actor, lowest, effectiveAtk(actor) * 0.25, events, { noOverflow: true });
      logEvent(state, events, 'passive', '余羽：白鹭为队友拂去伤痛');
    }
  }
}

function tickStartEffects(state, unit, events) {
  const burns = unit.statuses.filter((s) => s.kind === 'burn');
  for (const burn of burns) {
    if (!unit.alive) break;
    const damage = Math.max(1, Math.round(burn.sourceAtk * (burn.ratio || 0.3)));
    unit.hp -= damage;
    unit.taken += damage;
    events.push({ type: 'damage', uid: burn.sourceUid, targetUid: unit.uid, amount: damage, crit: false, element: null, status: 'burn' });
    logEvent(state, events, 'damage', `${label(unit)} 受到 ${damage} 点灼烧伤害`, { amount: damage });
    maybeDeath(state, unit, events);
  }
  const regens = unit.statuses.filter((s) => s.kind === 'regen');
  for (const regen of regens) {
    if (!unit.alive) break;
    const heal = Math.round(regen.sourceAtk * (regen.ratio || 0.4));
    const actual = Math.min(heal, unit.maxHp - unit.hp);
    unit.hp += actual;
    events.push({ type: 'heal', uid: regen.sourceUid, targetUid: unit.uid, amount: actual, status: 'regen' });
    logEvent(state, events, 'heal', `${label(unit)} 的再生回复 ${actual} 生命`);
  }
  const [lowest] = lowestAlly(state, unit, 1);
  if (unit.charId === 'tinglan' && lowest && unit.alive) {
    addShield(state, lowest, effectiveAtk(unit) * 0.35, 2, events, 'tinglan');
    logEvent(state, events, 'passive', `潮护：水镜为 ${label(lowest)} 覆上一层薄潮`);
  }
}

function endTurnStatuses(unit) {
  for (const status of unit.statuses) status.turns -= 1;
  unit.statuses = unit.statuses.filter((s) => s.turns > 0);
  for (const shield of unit.shields) shield.turns -= 1;
  unit.shields = unit.shields.filter((s) => s.turns > 0);
}

function chooseEnemySkill(state, unit) {
  const template = ENEMIES[unit.enemyId];
  if (!template) return { skill: { name: '攻击', mode: 'attack', target: 'enemy', ratio: 1, fx: 'slash' }, ult: false };
  const canUlt = unit.energy >= 100 && !hasStatus(unit, 'silence') && !hasStatus(unit, 'stun');
  if (canUlt && state.rng() < 0.82) {
    unit.energy = 0;
    return { skill: template.ult, ult: true };
  }
  return { skill: template.normal, ult: false };
}

function performEnemyAction(state, unit, events) {
  const choice = chooseEnemySkill(state, unit);
  const skill = choice.skill;
  if (skill.mode === 'heal') {
    const allies = livingEnemies(state);
    const low = allies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (low && low.hp / low.maxHp < 0.92) {
      executeSkill(state, unit, skill, events, choice.ult ? 'ult' : 'normal');
    } else {
      executeSkill(state, unit, { ...skill, mode: 'attack', target: 'enemy', ratio: 0.9, healRatio: 0 }, events, 'normal');
    }
    return;
  }
  if (skill.mode === 'shield') {
    const needsShield = livingEnemies(state).some((u) => u.hp / u.maxHp < 0.8) || choice.ult;
    if (!needsShield) {
      executeSkill(state, unit, { ...skill, mode: 'attack', target: 'enemy', ratio: 0.9, shieldRatio: 0 }, events, 'normal');
      return;
    }
  }
  executeSkill(state, unit, skill, events, choice.ult ? 'ult' : 'normal');
}

function performAllyAction(state, unit, events) {
  const character = CHARACTER_MAP[unit.charId];
  const skill = character.skills.normal;
  if (skill.mode === 'heal') {
    const [lowest] = lowestAlly(state, unit, 1);
    if (lowest && lowest.hp / lowest.maxHp < 0.98) {
      executeSkill(state, unit, skill, events, 'normal');
      return;
    }
    executeSkill(state, unit, { ...skill, mode: 'attack', target: 'enemy', ratio: 0.85, healRatio: 0 }, events, 'normal');
    return;
  }
  executeSkill(state, unit, skill, events, 'normal');
}

function resolveTurn(state, unit, events) {
  state.turn += 1;
  state.actions += 1;
  events.push({ type: 'turnStart', uid: unit.uid });
  if (hasStatus(unit, 'stun')) {
    const stun = unit.statuses.find((s) => s.kind === 'stun');
    stun.turns -= 1;
    unit.statuses = unit.statuses.filter((s) => s.turns > 0);
    unit.gauge = 0;
    logEvent(state, events, 'status', `${label(unit)} 被眩晕，无法行动`);
    for (const status of unit.statuses) status.turns -= 1;
    unit.statuses = unit.statuses.filter((s) => s.turns > 0);
    for (const shield of unit.shields) shield.turns -= 1;
    unit.shields = unit.shields.filter((s) => s.turns > 0);
    events.push({ type: 'turnEnd', uid: unit.uid });
    return;
  }
  tickStartEffects(state, unit, events);
  if (!unit.alive) {
    endTurnStatuses(unit);
    return;
  }
  if (unit.side === 'ally') performAllyAction(state, unit, events);
  else performEnemyAction(state, unit, events);
  if (unit.alive) {
    gainEnergy(state, unit, unit.side === 'ally' ? ENERGY_ON_ACT : ENEMY_ENERGY_ON_ACT, events);
  }
  endTurnStatuses(unit);
  events.push({ type: 'turnEnd', uid: unit.uid });
}

function checkResult(state, events) {
  if (state.result) return true;
  if (livingEnemies(state).length === 0) {
    state.result = { win: true, actions: state.actions, time: state.time };
    events.push({ type: 'end', win: true });
    logEvent(state, events, 'system', '战斗胜利');
    return true;
  }
  if (livingAllies(state).length === 0) {
    state.result = { win: false, actions: state.actions, time: state.time };
    events.push({ type: 'end', win: false });
    logEvent(state, events, 'system', '全队失去战斗能力');
    return true;
  }
  return false;
}

export function tick(state, dtSeconds) {
  const events = [];
  if (state.result) return { events, completed: true };
  state.time += dtSeconds;
  for (const unit of state.units) {
    if (!unit.alive) continue;
    unit.gauge = Math.min(200, unit.gauge + effectiveSpd(unit) * GAUGE_RATE * dtSeconds);
  }
  let actor = null;
  for (const unit of state.units) {
    if (!unit.alive || unit.gauge < 100) continue;
    if (!actor || unit.gauge > actor.gauge) actor = unit;
  }
  if (!actor) return { events, completed: false };
  actor.gauge -= 100;
  resolveTurn(state, actor, events);
  checkResult(state, events);
  return { events, completed: Boolean(state.result) };
}

export function castUltimate(state, uid) {
  const events = [];
  if (state.result) return { events, cast: false, reason: 'ended' };
  const unit = unitById(state, uid);
  if (!unit || !unit.alive) return { events, cast: false, reason: 'dead' };
  if (unit.side !== 'ally') return { events, cast: false, reason: 'enemy' };
  if (unit.energy < 100) return { events, cast: false, reason: 'energy' };
  if (hasStatus(unit, 'silence')) return { events, cast: false, reason: 'silence' };
  if (hasStatus(unit, 'stun')) return { events, cast: false, reason: 'stun' };
  const character = CHARACTER_MAP[unit.charId];
  unit.energy = 0;
  events.push({ type: 'energy', uid: unit.uid, value: 0 });
  executeSkill(state, unit, character.skills.ult, events, 'ult');
  checkResult(state, events);
  return { events, cast: true };
}

export function previewOrder(state, count = 4) {
  const projected = state.units
    .filter((u) => u.alive)
    .map((u) => ({
      uid: u.uid, name: u.name, side: u.side, row: u.row, charId: u.charId,
      eta: Math.max(0, (100 - u.gauge) / (effectiveSpd(u) * GAUGE_RATE)),
    }))
    .sort((a, b) => a.eta - b.eta);
  return projected.slice(0, count);
}

export function unitPublicState(unit) {
  return {
    uid: unit.uid, name: unit.name, side: unit.side, row: unit.row, element: unit.element,
    role: unit.role, boss: unit.boss, hp: unit.hp, maxHp: unit.maxHp, energy: unit.energy,
    alive: unit.alive, gauge: unit.gauge, statuses: unit.statuses.map((s) => ({ kind: s.kind, turns: s.turns })),
    shield: unit.shields.reduce((sum, s) => sum + s.value, 0), charId: unit.charId,
  };
}
