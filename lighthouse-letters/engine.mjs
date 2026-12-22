// 《灯塔来信》剧情状态机：条件、效果、行动刻、结局路由。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import {
  NODES,
  ROUTES,
  START_NODE,
  TOTAL_TICKS,
  HUB_ACTIONS,
  LETTER_MAP,
  ITEM_MAP,
  ENDING_MAP,
} from './story.mjs';

const SAVE_VERSION = 1;

export function createState(now = Date.now()) {
  return {
    version: SAVE_VERSION,
    nodeId: START_NODE,
    ticks: 0,
    flags: {},
    items: {},
    trust: { shenwu: 0, chen: 0, ache: 0 },
    letters: [],
    history: [],
    applied: {},
    endingId: null,
    startedAt: now,
    updatedAt: now,
  };
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

// 存档恢复只接受结构正确的快照，不做旧版本猜测；损坏时明确失败而非静默重置。
export function normalizeState(value) {
  if (!value || typeof value !== 'object') return null;
  if (value.version !== SAVE_VERSION) return null;
  if (typeof value.nodeId !== 'string' || !NODES[value.nodeId]) return null;
  if (!value.flags || !value.items || !value.trust) return null;
  const state = createState(value.startedAt || Date.now());
  state.nodeId = value.nodeId;
  state.ticks = Number.isFinite(value.ticks) ? value.ticks : 0;
  state.flags = { ...value.flags };
  state.items = { ...value.items };
  state.trust = {
    shenwu: Number.isFinite(value.trust.shenwu) ? value.trust.shenwu : 0,
    chen: Number.isFinite(value.trust.chen) ? value.trust.chen : 0,
    ache: Number.isFinite(value.trust.ache) ? value.trust.ache : 0,
  };
  state.letters = Array.isArray(value.letters) ? value.letters.filter((id) => LETTER_MAP[id]) : [];
  state.history = Array.isArray(value.history) ? value.history : [];
  state.applied = value.applied && typeof value.applied === 'object' ? { ...value.applied } : {};
  state.endingId = typeof value.endingId === 'string' && ENDING_MAP[value.endingId] ? value.endingId : null;
  state.updatedAt = value.updatedAt || Date.now();
  return state;
}

export function conditionMet(condition, state) {
  if (!condition || typeof condition !== 'object') return true;
  if (Array.isArray(condition.all)) return condition.all.every((item) => conditionMet(item, state));
  if (Array.isArray(condition.any)) return condition.any.some((item) => conditionMet(item, state));
  if (condition.item) return Boolean(state.items[condition.item]);
  if (condition.flag) {
    const actual = state.flags[condition.flag];
    if (condition.value === undefined) return Boolean(actual);
    return actual === condition.value;
  }
  if (condition.trust) return (state.trust[condition.trust] || 0) >= (condition.min ?? 1);
  if (condition.letters !== undefined) return state.letters.length >= condition.letters;
  return true;
}

function pushNotice(notices, notice) {
  if (notice && !notices.some((item) => item.key === notice.key)) notices.push(notice);
}

// 效果只应用一次：以节点或选项为键去重，避免读档、回看或重复进入时叠加信任与物品。
function applyEffect(state, effect, key, notices) {
  if (!effect) return;
  if (!state.applied[key]) state.applied[key] = {};
  const applied = state.applied[key];
  if (applied.done) return;
  applied.done = true;
  for (const [flag, value] of Object.entries(effect.set || {})) state.flags[flag] = value;
  for (const item of effect.give || []) {
    if (ITEM_MAP[item]) state.items[item] = true;
  }
  for (const [who, delta] of Object.entries(effect.trust || {})) {
    state.trust[who] = (state.trust[who] || 0) + delta;
  }
  if (effect.letter && LETTER_MAP[effect.letter] && !state.letters.includes(effect.letter)) {
    state.letters.push(effect.letter);
    pushNotice(notices, { key: `letter:${effect.letter}`, kind: 'letter', text: `收到${LETTER_MAP[effect.letter].no}信` });
  }
  for (const item of effect.give || []) {
    if (ITEM_MAP[item]) pushNotice(notices, { key: `item:${item}`, kind: 'item', text: `得到「${ITEM_MAP[item].name}」` });
  }
  for (const [who, delta] of Object.entries(effect.trust || {})) {
    if (delta > 0) pushNotice(notices, { key: `trust:${who}:${state.trust[who]}`, kind: 'trust', text: `${whoLabel(who)}更信任你了` });
  }
  for (const [flag, value] of Object.entries(effect.set || {})) {
    if (value === true && FLAG_LABELS[flag]) pushNotice(notices, { key: `flag:${flag}`, kind: 'flag', text: FLAG_LABELS[flag] });
  }
}

export const FLAG_LABELS = {
  lampReady: '转机可以转了',
  lampLit: '主灯亮着',
  ferryWarned: '潮汐号收到了警告',
  truthPublic: '一九九八年的真相被摊开了',
  villagersWarned: '西街的人已经上高地',
  know1998: '你知道了白鹭号那一夜',
  canWriteBack: '你手里的信足够了',
  promisedAche: '你答应了阿澈',
  mechanismStrained: '转机的主轴被扳弯了',
  shenwuHelped: '沈雾帮你修好了转机',
  warnPrecise: '浮标的位置报得很准',
};

export function whoLabel(who) {
  if (who === 'shenwu') return '沈雾';
  if (who === 'chen') return '陈望';
  if (who === 'ache') return '阿澈';
  return who;
}

export function isNodeDone(state, nodeId) {
  return Boolean(state.applied[`node:${nodeId}`]?.visited);
}

// 解析节点内容：基础段落 + 命中的第一个分支段落与分支效果。
export function resolveNode(state, nodeId) {
  const node = NODES[nodeId];
  if (!node) throw new Error(`未知剧情节点：${nodeId}`);
  const notices = [];
  const lines = [...(node.lines || [])];
  let letterId = node.letter || null;
  let branch = null;

  applyEffect(state, { set: node.set, give: node.give, trust: node.trust, letter: node.letter }, `node:${nodeId}:base`, notices);

  for (let index = 0; index < (node.branches || []).length; index += 1) {
    const candidate = node.branches[index];
    if (conditionMet(candidate.when, state)) {
      branch = candidate;
      lines.push(...(candidate.lines || []));
      if (candidate.letter) letterId = candidate.letter;
      applyEffect(
        state,
        { set: candidate.set, give: candidate.give, trust: candidate.trust, letter: candidate.letter },
        `node:${nodeId}:branch:${index}`,
        notices,
      );
      break;
    }
  }

  return { node, lines, letterId, branch, notices };
}

export function enterNode(state, nodeId, choiceText = '', now = Date.now()) {
  const node = NODES[nodeId];
  if (!node) throw new Error(`未知剧情节点：${nodeId}`);
  state.nodeId = nodeId;
  state.updatedAt = now;

  if (node.endingId) {
    state.endingId = node.endingId;
    state.flags[`ending:${node.endingId}`] = true;
  }

  const result = resolveNode(state, nodeId);
  const free = Boolean(result.branch && result.branch.free);
  if (node.cost && !free) state.ticks = Math.min(TOTAL_TICKS, state.ticks + node.cost);

  state.history.push({
    nodeId,
    title: node.title,
    chapter: node.chapter,
    choice: choiceText,
    at: now,
    endingId: node.endingId || null,
    lines: result.lines,
    letterId: result.letterId || null,
  });
  if (state.history.length > 40) state.history = state.history.slice(-40);
  state.applied[`node:${nodeId}`] = { ...(state.applied[`node:${nodeId}`] || {}), visited: true };
  return result;
}

export function choiceStatus(choice, state) {
  if (state.ticks >= TOTAL_TICKS && choice.to && NODES[choice.to]?.cost) {
    return { available: false, reason: '四刻已经用尽' };
  }
  if (choice.need && !conditionMet(choice.need, state)) {
    return { available: false, reason: choice.lock || '条件不足' };
  }
  return { available: true, reason: '' };
}

export function choose(state, choiceIndex, now = Date.now()) {
  const node = NODES[state.nodeId];
  const choice = node.choices[choiceIndex];
  if (!choice) throw new Error('选项不存在');
  const status = choiceStatus(choice, state);
  if (!status.available) throw new Error(status.reason || '选项不可用');

  const notices = [];
  applyEffect(
    state,
    { set: choice.set, give: choice.give, trust: choice.trust },
    `choice:${state.nodeId}:${choiceIndex}`,
    notices,
  );

  let target = choice.to;
  if (choice.route) {
    const resolver = ROUTES[choice.route];
    target = resolver(state);
    if (!NODES[target]) throw new Error(`结局路由失败：${choice.route}`);
  }
  const result = enterNode(state, target, choice.text, now);
  state.updatedAt = now;
  return { ...result, notices: [...notices, ...result.notices] };
}

export function availableHubActions(state) {
  const outOfTime = state.ticks >= TOTAL_TICKS;
  return HUB_ACTIONS.map((action) => {
    const node = NODES[action.to];
    const done = isNodeDone(state, action.to);
    const need = node.need;
    const locked = need ? !conditionMet(need, state) : false;
    let status = 'available';
    let reason = '';
    if (done) {
      status = 'done';
      reason = '已经做过';
    } else if (locked) {
      status = 'locked';
      reason = node.lock || '条件不足';
    } else if (outOfTime) {
      status = 'locked';
      reason = '四刻已经用尽';
    }
    return { ...action, status, reason, nodeName: node.title };
  });
}

export const HUB_INFO = { TOTAL_TICKS };

export function currentChapter(state) {
  return NODES[state.nodeId]?.chapter || 'prologue';
}

export function lettersRead(state) {
  return state.letters.length;
}

export function progressSummary(state) {
  const totalNodes = Object.keys(NODES).filter((id) => !NODES[id].endingId).length;
  const seen = new Set(state.history.map((entry) => entry.nodeId));
  return { seen: seen.size, total: totalNodes, ticks: state.ticks, totalTicks: TOTAL_TICKS };
}
