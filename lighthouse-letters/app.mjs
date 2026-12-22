// 《灯塔来信》界面控制器：标题页、阅读、枢纽、日志、存读档、图鉴与设置。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import {
  CHAPTER_MAP,
  ENDING_MAP,
  ENDINGS,
  LETTER_MAP,
  NODES,
  START_NODE,
  TOTAL_TICKS,
  validateStory,
} from './story.mjs';
import {
  availableHubActions,
  choose,
  cloneState,
  conditionMet,
  createState,
  enterNode,
  normalizeState,
  resolveNode,
} from './engine.mjs';
import {
  KEYS,
  MANUAL_SLOTS,
  clearAll,
  readJson,
  storageAvailable,
  writeJson,
} from './storage.mjs';

const $ = (id) => document.getElementById(id);

const dom = {
  app: $('app'),
  screenTitle: $('screen-title'),
  screenReader: $('screen-reader'),
  titleMenu: $('title-menu'),
  titleFoot: $('title-foot'),
  chapterLabel: $('chapter-label'),
  chapterDate: $('chapter-date'),
  progressFill: $('chapter-progress-fill'),
  story: $('story'),
  choices: $('choices'),
  page: $('page'),
  saveState: $('save-state'),
  btnLog: $('btn-log'),
  btnSave: $('btn-save'),
  btnCodex: $('btn-codex'),
  btnSettings: $('btn-settings'),
  btnTitle: $('btn-title'),
  veil: $('veil'),
  panel: $('panel'),
  panelTitle: $('panel-title'),
  panelBody: $('panel-body'),
  panelClose: $('panel-close'),
  fade: $('fade'),
  toast: $('toast'),
};

const SPEED = { slow: 46, normal: 26, fast: 13, instant: 0 };
const SIZE = { small: '15.5px', medium: '16.5px', large: '18px' };
const DEFAULT_SETTINGS = { speed: 'normal', size: 'medium', reduceMotion: false };
const CHAPTER_ORDER = ['prologue', 'ch1', 'ch2', 'ch3', 'finale'];

let state = null;
let meta = { endings: {}, runs: 0 };
let settings = { ...DEFAULT_SETTINGS };
let autoSnapshot = null;
let storageFault = null;
let busy = false;
let typing = null;
let toastTimer = 0;
let settingsBaseline = null;
let hadLocalSettings = false;
let currentView = null;
let bound = false;
let panelMode = null;
let confirmClear = false;

// 输入防护：区分“滚动/拖动”与真正的点击；选项出现后短暂锁定，避免同一次连点误选。
const DRAG_SLOP = 8;
let choicesReadyAt = 0;
const pendingSlots = new Set();

function armChoices(delay = 320) {
  choicesReadyAt = performance.now() + delay;
}

function actionAllowed() {
  return !busy && performance.now() >= choicesReadyAt;
}

/* ---------------- 基础工具 ---------------- */

function endOf(selector, parent = document) {
  return parent.querySelector(selector);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function toast(message, fault = false) {
  dom.toast.textContent = message;
  dom.toast.classList.toggle('fault', Boolean(fault));
  dom.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.hidden = true;
  }, 3600);
}

function setSaveState(text, fault = false) {
  dom.saveState.textContent = text;
  dom.saveState.classList.toggle('fault', fault);
}

function formatTime(timestamp) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function fadeOutDuration() {
  return settings.reduceMotion ? 130 : 380;
}

// DOM 结构变化后请求宿主按当前可见内容重新收集命中区域，避免旧按钮残留或新按钮点不到。
function invalidateRegions() {
  const pet = window.elyaPet;
  if (pet && typeof pet.invalidateInteractionSurface === 'function') pet.invalidateInteractionSurface();
}

/* ---------------- 设置 ---------------- */

function applySettingsToDom() {
  document.documentElement.style.setProperty('--reading-size', SIZE[settings.size] || SIZE.medium);
  dom.app.classList.toggle('reduce-motion', Boolean(settings.reduceMotion));
}

async function loadSettings() {
  const result = await readJson(KEYS.settings);
  if (result.status === 'error') {
    storageFault = result.error;
    return;
  }
  if (result.status === 'ok' && result.value && typeof result.value === 'object') {
    hadLocalSettings = true;
    const value = result.value;
    settings = {
      speed: SPEED[value.speed] !== undefined ? value.speed : DEFAULT_SETTINGS.speed,
      size: SIZE[value.size] ? value.size : DEFAULT_SETTINGS.size,
      reduceMotion: Boolean(value.reduceMotion),
    };
  }
  applySettingsToDom();
}

async function saveSettings() {
  const result = await writeJson(KEYS.settings, settings);
  if (!result.ok) toast(result.error.text, true);
}

/* ---------------- 图鉴数据 ---------------- */

async function loadMeta() {
  const result = await readJson(KEYS.meta);
  if (result.status === 'error') {
    storageFault = result.error;
    return;
  }
  if (result.status === 'ok' && result.value && typeof result.value === 'object') {
    meta = {
      endings: result.value.endings && typeof result.value.endings === 'object' ? result.value.endings : {},
      runs: Number.isFinite(result.value.runs) ? result.value.runs : 0,
    };
  }
}

async function recordEnding(endingId) {
  const now = Date.now();
  const record = meta.endings[endingId] || { count: 0, firstAt: now };
  record.count += 1;
  record.lastAt = now;
  meta.endings[endingId] = record;
  meta.runs += 1;
  const result = await writeJson(KEYS.meta, meta);
  if (!result.ok) toast(`结局图鉴无法写入：${result.error.text}`, true);
}

function unlockedCount() {
  return ENDINGS.filter((ending) => meta.endings[ending.id]).length;
}

/* ---------------- 自动存档 ---------------- */

let autoSaveTimer = 0;

async function runAutoSave() {
  if (!state) return;
  if (state.endingId) return;
  setSaveState('正在保存…');
  const snapshot = cloneState(state);
  const result = await writeJson(KEYS.auto, snapshot);
  if (result.ok) {
    autoSnapshot = snapshot;
    setSaveState(`已自动保存 · ${formatTime(Date.now())}`);
  } else {
    setSaveState(`保存失败：${result.error.code}`, true);
    toast(result.error.text, true);
  }
}

function scheduleAutoSave(immediate = false) {
  clearTimeout(autoSaveTimer);
  if (!state || state.endingId) return;
  if (immediate) {
    void runAutoSave();
    return;
  }
  autoSaveTimer = setTimeout(() => void runAutoSave(), 260);
}

// 失焦或隐藏前把待写入的进度落盘，避免刚做完选择就被切走。
function flushAutoSave() {
  if (!state || state.endingId) return;
  if (!autoSaveTimer) return;
  clearTimeout(autoSaveTimer);
  autoSaveTimer = 0;
  void runAutoSave();
}

/* ---------------- 屏幕切换 ---------------- */

function showTitle() {
  stopTyping();
  clearTimeout(autoSaveTimer);
  autoSaveTimer = 0;
  dom.screenReader.hidden = true;
  dom.screenTitle.hidden = false;
  closePanel();
  renderTitle();
  invalidateRegions();
}

function showReader() {
  dom.screenTitle.hidden = true;
  dom.screenReader.hidden = false;
  invalidateRegions();
}

async function transition(work) {
  busy = true;
  dom.fade.classList.add('on');
  await sleep(fadeOutDuration());
  try {
    await work();
  } finally {
    dom.fade.classList.remove('on');
    busy = false;
  }
}

/* ---------------- 标题页 ---------------- */

function renderTitle() {
  dom.titleMenu.innerHTML = '';
  if (storageFault) dom.titleMenu.appendChild(faultBanner(storageFault.text, retryBoot));

  const canContinue = Boolean(autoSnapshot);
  const continueButton = el('button', 'title-button primary');
  continueButton.type = 'button';
  continueButton.appendChild(document.createTextNode('继续上一局'));
  const continueHint = el('small', '', canContinue ? `${CHAPTER_MAP[currentChapterOf(autoSnapshot)]?.title || ''} · 自动存档` : '还没有可以继续的存档');
  continueButton.appendChild(continueHint);
  continueButton.disabled = !canContinue;
  continueButton.addEventListener('click', () => {
    if (!autoSnapshot) return;
    void resumeSnapshot(autoSnapshot);
  });
  dom.titleMenu.appendChild(continueButton);

  const newButton = el('button', 'title-button', '新的旅程');
  newButton.type = 'button';
  newButton.addEventListener('click', () => void startNewRun());
  dom.titleMenu.appendChild(newButton);

  const codexButton = el('button', 'title-button', '结局图鉴');
  codexButton.type = 'button';
  codexButton.appendChild(el('small', '', `已解锁 ${unlockedCount()} / ${ENDINGS.length}`));
  codexButton.addEventListener('click', () => openPanel('codex'));
  dom.titleMenu.appendChild(codexButton);

  const settingsButton = el('button', 'title-button', '阅读设置');
  settingsButton.type = 'button';
  settingsButton.addEventListener('click', () => openPanel('settings'));
  dom.titleMenu.appendChild(settingsButton);

  dom.titleFoot.textContent = storageAvailable() ? '七封信 · 三条路 · 七个结局' : '宿主存储不可用：本局无法保存';
}

function currentChapterOf(snapshot) {
  if (!snapshot) return 'prologue';
  return NODES[snapshot.nodeId]?.chapter || 'prologue';
}

function faultBanner(text, retry) {
  const box = el('div', 'fault-banner', text);
  const button = el('button', '', '重试');
  button.type = 'button';
  button.addEventListener('click', () => void retry());
  box.appendChild(button);
  return box;
}

async function retryBoot() {
  storageFault = null;
  await loadSettings();
  await loadMeta();
  const auto = await readJson(KEYS.auto);
  if (auto.status === 'ok' && auto.value != null) autoSnapshot = normalizeState(auto.value);
  if (auto.status === 'error') storageFault = auto.error;
  if (dom.screenReader.hidden) renderTitle();
  else await renderCurrentNode({});
}

async function startNewRun() {
  state = createState();
  autoSnapshot = null;
  currentView = null;
  enterNode(state, START_NODE, '开始');
  showReader();
  await renderCurrentNode({ fresh: true });
  scheduleAutoSave(true);
}

async function resumeSnapshot(snapshot) {
  const restored = normalizeState(snapshot);
  if (!restored) {
    toast('这个存档无法读取：内容结构不完整。', true);
    return;
  }
  state = restored;
  currentView = null;
  showReader();
  await renderCurrentNode({ fresh: true, restored: true });
}

/* ---------------- 渲染节点 ---------------- */

function stopTyping() {
  if (typing && typeof typing.stop === 'function') typing.stop();
  typing = null;
}

function chapterHeader(node) {
  const chapter = CHAPTER_MAP[node.chapter];
  dom.chapterLabel.textContent = chapter ? `${chapter.label} · ${chapter.title}` : '';
  dom.chapterDate.textContent = node.chapter === 'finale' ? '之后' : (chapter?.date || '');
  const order = CHAPTER_ORDER.indexOf(node.chapter);
  const ratio = order < 0 ? 1 : (order + 1) / CHAPTER_ORDER.length;
  dom.progressFill.style.width = `${Math.round(ratio * 100)}%`;
}

function letterCard(letterId) {
  const letter = LETTER_MAP[letterId];
  if (!letter) return null;
  const card = el('div', 'letter');
  const head = el('div', 'letter-head');
  head.appendChild(el('span', 'letter-no', letter.no));
  head.appendChild(el('span', 'letter-stamp', letter.stamp));
  card.appendChild(head);
  const body = el('div', 'letter-body');
  for (const line of letter.body) body.appendChild(el('p', '', line));
  card.appendChild(body);
  return card;
}

function noticeRow(notices) {
  if (!notices || notices.length === 0) return null;
  const row = el('div', 'notice-row');
  for (const notice of notices) {
    row.appendChild(el('span', `chip ${notice.kind}`, notice.text));
  }
  return row;
}

async function renderCurrentNode({ fresh = false, restored = false } = {}) {
  stopTyping();
  const node = NODES[state.nodeId];
  if (!node) {
    toast(`剧情节点缺失：${state.nodeId}`, true);
    return;
  }
  // 进入节点时已经解析过内容与效果；这里复用那份结果，保证“得到物品/信任变化”的提示不会丢失。
  const result = currentView && currentView.nodeId === state.nodeId ? currentView.result : null;
  const view = result || (() => {
    const resolved = resolveNode(state, state.nodeId);
    return resolved;
  })();
  chapterHeader(node);
  dom.app.dataset.lamp = state.flags.lampLit ? 'lit' : 'dark';
  dom.story.innerHTML = '';
  dom.choices.innerHTML = '';
  dom.page.scrollTop = 0;

  if (node.endingId) {
    renderEnding(node);
    return;
  }

  const head = el('div', 'node-head');
  if (node.scene) head.appendChild(el('span', 'scene-tag', node.scene));
  dom.story.appendChild(head);
  dom.story.appendChild(el('h2', 'node-title', node.title));

  const paragraphs = [];
  const letterNode = view.letterId ? letterCard(view.letterId) : null;

  for (const [index, line] of view.lines.entries()) {
    const paragraph = el('p', 'para');
    paragraph.dataset.index = String(index);
    dom.story.appendChild(paragraph);
    paragraphs.push({ node: paragraph, text: line });
    if (index === 0 && letterNode) dom.story.appendChild(letterNode);
  }
  if (letterNode && view.lines.length === 0) dom.story.appendChild(letterNode);

  const notices = noticeRow(view.notices);
  if (notices) dom.story.appendChild(notices);

  const hint = el('p', 'tap-hint', '点击文字，直接显示全文');
  dom.story.appendChild(hint);

  if (restored) toast('已读取存档，继续这一段。');
  if (fresh) dom.page.scrollTop = 0;

  await playParagraphs(paragraphs, hint);
  hint.classList.add('gone');
  await showChoices(node, view);
}

function playParagraphs(paragraphs, hint) {
  stopTyping();
  const speed = SPEED[settings.speed] ?? SPEED.normal;
  if (speed === 0 || settings.reduceMotion) {
    for (const item of paragraphs) {
      item.node.textContent = item.text;
      item.node.classList.add('reveal');
    }
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let cancelled = false;
    let current = 0;
    let timer = 0;
    let interval = 0;

    const finishAll = () => {
      cancelled = true;
      clearTimeout(timer);
      clearInterval(interval);
      for (const item of paragraphs) {
        item.node.textContent = item.text;
        item.node.classList.add('reveal');
        item.node.classList.remove('typing');
      }
      const caret = endOf('.caret');
      if (caret) caret.remove();
      typing = null;
      resolve();
    };

    const typeNext = () => {
      if (cancelled) return;
      if (current >= paragraphs.length) {
        typing = null;
        resolve();
        return;
      }
      const item = paragraphs[current];
      item.node.classList.add('reveal', 'typing');
      const text = item.text;
      let index = 0;
      const caret = el('span', 'caret');
      item.node.textContent = '';
      item.node.appendChild(caret);
      interval = setInterval(() => {
        if (cancelled) {
          clearInterval(interval);
          return;
        }
        index += 1;
        caret.remove();
        item.node.textContent = text.slice(0, index);
        item.node.appendChild(caret);
        if (index >= text.length) {
          clearInterval(interval);
          caret.remove();
          item.node.classList.remove('typing');
          current += 1;
          timer = setTimeout(typeNext, 120);
        }
      }, speed);
    };

    typing = { stop: finishAll };
    typeNext();
  });
}

function choiceButton(choice, index, status, onPick) {
  const button = el('button', `choice${status.available ? '' : ' locked'}`);
  button.type = 'button';
  button.appendChild(el('span', 'choice-index', numberWord(index)));
  const body = el('span', 'choice-body');
  body.appendChild(document.createTextNode(choice.text));
  if (choice.note && status.available) body.appendChild(el('span', 'choice-note', choice.note));
  if (!status.available) body.appendChild(el('span', 'choice-lock', status.reason));
  button.appendChild(body);
  if (status.available) {
    button.addEventListener('click', () => {
      if (!actionAllowed()) return;
      onPick(button);
    });
  } else {
    button.disabled = true;
  }
  return button;
}

function numberWord(index) {
  const words = ['一', '二', '三', '四', '五', '六'];
  return words[index] || String(index + 1);
}

async function showChoices(node, result) {
  const container = dom.choices;
  container.innerHTML = '';

  if (node.kind === 'hub') {
    renderHub(container);
    return;
  }

  const buttons = [];
  for (const [index, choice] of (node.choices || []).entries()) {
    const status = choiceStatusFor(choice);
    const button = choiceButton(choice, index, status, (picked) => void pickChoice(index, picked));
    container.appendChild(button);
    buttons.push(button);
  }

  for (const [index, button] of buttons.entries()) {
    await sleep(settings.reduceMotion ? 10 : 55 * index);
    button.classList.add('reveal');
  }
  armChoices();
  invalidateRegions();
  if (!settings.reduceMotion) {
    container.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function choiceStatusFor(choice) {
  if (choice.need && !conditionMet(choice.need, state)) return { available: false, reason: choice.lock || '条件不足' };
  return { available: true, reason: '' };
}

async function pickChoice(index, button) {
  if (!actionAllowed()) return;
  button.classList.add('picked');
  await transition(async () => {
    try {
      const result = choose(state, index);
      await afterNodeEnter(result);
    } catch (error) {
      button.classList.remove('picked');
      toast(error.message || '选项无法执行', true);
    }
  });
}

async function afterNodeEnter(result) {
  currentView = { nodeId: state.nodeId, result };
  if (result.node.endingId) {
    await recordEnding(result.node.endingId);
    await clearAutoSave();
  } else {
    scheduleAutoSave(true);
  }
  await renderCurrentNode({ fresh: true });
}

async function clearAutoSave() {
  const result = await writeJson(KEYS.auto, null);
  if (!result.ok) {
    toast(`自动存档无法清除：${result.error.text}`, true);
  }
  autoSnapshot = null;
}

/* ---------------- 行动枢纽 ---------------- */

function renderHub(container) {
  const actions = availableHubActions(state);
  const remaining = TOTAL_TICKS - state.ticks;

  const head = el('div', 'hub-head');
  head.appendChild(el('span', 'hub-label', `剩余 ${remaining} 刻`));
  const ticks = el('div', 'ticks');
  for (let index = 0; index < TOTAL_TICKS; index += 1) {
    ticks.appendChild(el('span', `tick${index < remaining ? '' : ' used'}`));
  }
  head.appendChild(ticks);
  container.appendChild(head);

  const status = el('div', 'hub-status');
  status.appendChild(el('span', `chip ${state.flags.lampReady ? 'flag' : ''}`, state.flags.lampLit ? '灯已亮' : state.flags.lampReady ? '转机已修好' : '转机卡死'));
  status.appendChild(el('span', `chip ${state.flags.ferryWarned ? 'flag' : ''}`, state.flags.ferryWarned ? '潮汐号已知浮标偏移' : '潮汐号还不知道'));
  status.appendChild(el('span', `chip ${state.flags.truthPublic ? 'trust' : ''}`, state.flags.truthPublic ? '真相已摊开' : '真相还锁着'));
  status.appendChild(el('span', 'chip item', `沈雾信任 ${state.trust.shenwu}`));
  container.appendChild(status);

  container.appendChild(el('p', 'hub-note', '每一刻只能做一件事。做过的事不会再回来。'));

  const groups = [
    { id: '灯', label: '灯 · 让海上的人看见岸' },
    { id: '真相', label: '真相 · 让一九九八年见一次光' },
    { id: '撤离', label: '撤离 · 让岛上的人先上岸' },
  ];

  const list = [];
  for (const group of groups) {
    const groupBox = el('div', 'action-group');
    const groupHead = el('div', 'action-group-head');
    groupHead.appendChild(el('span', '', group.label));
    groupHead.appendChild(el('span', 'rule'));
    groupBox.appendChild(groupHead);
    for (const action of actions.filter((item) => item.group === group.id)) {
      const disabled = action.status !== 'available';
      const button = el('button', `choice action-card ${action.status === 'done' ? 'done' : ''}${disabled ? ' locked' : ''}`);
      button.type = 'button';
      button.appendChild(el('span', 'choice-index', action.group));
      const body = el('span', 'choice-body');
      body.appendChild(el('span', 'tag', action.label));
      body.appendChild(el('span', 'choice-note', action.desc));
      if (action.status === 'locked') body.appendChild(el('span', 'choice-lock', action.reason));
      button.appendChild(body);
      if (!disabled) {
        button.addEventListener('click', () => {
          if (!actionAllowed()) return;
          void performAction(action, button);
        });
      } else {
        button.disabled = true;
      }
      groupBox.appendChild(button);
      list.push(button);
    }
    container.appendChild(groupBox);
  }

  const proceed = el('button', 'title-button', remaining > 0 ? `还剩 ${remaining} 刻，不能上楼` : '上楼去灯室');
  proceed.type = 'button';
  proceed.disabled = remaining > 0;
  if (remaining > 0) proceed.classList.add('locked');
  proceed.addEventListener('click', () => {
    if (remaining > 0 || !actionAllowed()) return;
    void transition(async () => {
      try {
        const result = enterNode(state, 'f1', '上楼');
        await afterNodeEnter(result);
      } catch (error) {
        toast(error.message || '无法进入终章', true);
      }
    });
  });
  container.appendChild(proceed);

  void (async () => {
    for (const button of list) {
      await sleep(settings.reduceMotion ? 8 : 40);
      button.classList.add('reveal');
    }
    proceed.classList.add('reveal');
    armChoices(360);
    invalidateRegions();
    if (!settings.reduceMotion) head.scrollIntoView({ block: 'start', behavior: 'smooth' });
  })();
}

async function performAction(action, button) {
  if (!actionAllowed() || action.status !== 'available') return;
  button.classList.add('picked');
  await transition(async () => {
    try {
      const result = enterNode(state, action.to, action.label);
      await afterNodeEnter(result);
    } catch (error) {
      button.classList.remove('picked');
      toast(error.message || '这一步无法执行', true);
    }
  });
}

/* ---------------- 结局 ---------------- */

function renderEnding(node) {
  const ending = ENDING_MAP[node.endingId];
  dom.app.dataset.lamp = state.flags.lampLit ? 'lit' : 'dark';

  const hero = el('div', 'ending-hero');
  hero.appendChild(el('span', 'ending-no', `结局 ${ending.no}`));
  hero.appendChild(el('h2', 'ending-title', ending.title));
  hero.appendChild(el('p', 'ending-epigraph', ending.epigraph));

  const badges = el('div', 'ending-badges');
  badges.appendChild(el('span', `badge ${state.flags.lampLit ? 'on' : ''}`, state.flags.lampLit ? '灯亮着' : '灯是暗的'));
  badges.appendChild(el('span', `badge ${state.flags.ferryWarned ? 'on' : ''}`, state.flags.ferryWarned ? '潮汐号收到警告' : '没有警告'));
  badges.appendChild(el('span', `badge ${state.flags.truthPublic ? 'on' : ''}`, state.flags.truthPublic ? '真相公开' : '真相沉默'));
  badges.appendChild(el('span', `badge ${state.flags.villagersWarned ? 'on' : ''}`, state.flags.villagersWarned ? '西街已撤离' : '西街未动'));
  badges.appendChild(el('span', 'badge on', `沈雾信任 ${state.trust.shenwu}`));
  hero.appendChild(badges);

  dom.story.innerHTML = '';
  dom.story.appendChild(hero);

  for (const line of node.lines || []) dom.story.appendChild(el('p', 'para reveal', line));

  if (node.epilogue) {
    dom.story.appendChild(el('h2', 'node-title', '之后'));
    for (const line of node.epilogue) dom.story.appendChild(el('p', 'para reveal', line));
  }

  dom.choices.innerHTML = '';
  const actions = el('div', 'ending-actions');
  const again = el('button', 'title-button primary', '重新开始');
  again.type = 'button';
  again.addEventListener('click', () => {
    if (!actionAllowed()) return;
    void startNewRun();
  });
  const codex = el('button', 'title-button', '结局图鉴');
  codex.type = 'button';
  codex.addEventListener('click', () => {
    if (!actionAllowed()) return;
    openPanel('codex');
  });
  const home = el('button', 'title-button', '回到标题');
  home.type = 'button';
  home.addEventListener('click', () => {
    if (!actionAllowed()) return;
    showTitle();
  });
  actions.append(again, codex, home);
  dom.choices.appendChild(actions);
  armChoices(400);
  invalidateRegions();

  setSaveState('本局已抵达结局');
  chapterHeader(node);
}

/* ---------------- 面板 ---------------- */

function openPanel(mode) {
  if (busy) return;
  stopTyping();
  panelMode = mode;
  confirmClear = false;
  dom.veil.hidden = false;
  dom.panel.hidden = false;
  renderPanel();
  invalidateRegions();
}

function closePanel() {
  dom.panel.hidden = true;
  dom.veil.hidden = true;
  panelMode = null;
  invalidateRegions();
}

function renderPanel() {
  dom.panelBody.innerHTML = '';
  if (panelMode === 'log') renderLogPanel();
  else if (panelMode === 'save') renderSavePanel();
  else if (panelMode === 'codex') renderCodexPanel();
  else if (panelMode === 'settings') renderSettingsPanel();
  invalidateRegions();
}

function renderLogPanel() {
  dom.panelTitle.textContent = '日志';
  if (state) {
    const chapter = CHAPTER_MAP[NODES[state.nodeId]?.chapter || 'prologue'];
    dom.panelBody.appendChild(el('p', 'panel-note', `进度：${chapter ? `${chapter.label} · ${chapter.title}` : '—'}　已用 ${state.ticks} / ${TOTAL_TICKS} 刻　信封 ${state.letters.length} / 7`));
  }
  const tabs = el('div', 'log-tabs');
  const storyTab = el('button', 'tab active', '剧情回看');
  storyTab.type = 'button';
  const letterTab = el('button', 'tab', `信件 ${state ? state.letters.length : 0}`);
  letterTab.type = 'button';
  tabs.append(storyTab, letterTab);
  dom.panelBody.appendChild(tabs);

  const content = el('div');
  dom.panelBody.appendChild(content);

  const paintStory = () => {
    storyTab.classList.add('active');
    letterTab.classList.remove('active');
    content.innerHTML = '';
    if (!state || state.history.length === 0) {
      content.appendChild(el('p', 'empty', '这一局还没有留下痕迹。'));
      invalidateRegions();
      return;
    }
    for (const entry of [...state.history].reverse()) {
      const button = el('button', 'log-entry');
      button.type = 'button';
      const chapter = CHAPTER_MAP[entry.chapter];
      button.appendChild(el('span', 'log-chapter', chapter ? `${chapter.label} · ${chapter.title}` : ''));
      button.appendChild(el('span', 'log-title', entry.title));
      if (entry.choice) button.appendChild(el('span', 'log-choice', `你的选择：${entry.choice}`));
      button.addEventListener('click', () => {
        content.innerHTML = '';
        const view = el('div', 'log-read');
        view.appendChild(el('h3', '', `${entry.title}${entry.endingId ? ` · 结局` : ''}`));
        for (const line of entry.lines || []) view.appendChild(el('p', '', line));
        if (entry.letterId && LETTER_MAP[entry.letterId]) {
          const letter = LETTER_MAP[entry.letterId];
          view.appendChild(el('h3', '', letter.no));
          for (const line of letter.body) view.appendChild(el('p', '', line));
        }
        const back = el('button', 'slot-btn subtle', '返回列表');
        back.type = 'button';
        back.addEventListener('click', paintStory);
        view.appendChild(back);
        content.appendChild(view);
        invalidateRegions();
      });
      content.appendChild(button);
    }
    invalidateRegions();
  };

  const paintLetters = () => {
    letterTab.classList.add('active');
    storyTab.classList.remove('active');
    content.innerHTML = '';
    if (!state || state.letters.length === 0) {
      content.appendChild(el('p', 'empty', '还没有收到信。'));
      invalidateRegions();
      return;
    }
    for (const id of state.letters) {
      const letter = LETTER_MAP[id];
      const box = el('div', 'log-read');
      box.appendChild(el('h3', '', `${letter.no} · ${letter.stamp}`));
      for (const line of letter.body) box.appendChild(el('p', '', line));
      content.appendChild(box);
    }
    invalidateRegions();
  };

  storyTab.addEventListener('click', paintStory);
  letterTab.addEventListener('click', paintLetters);
  paintStory();
}

function renderSavePanel() {
  dom.panelTitle.textContent = '存档';
  dom.panelBody.appendChild(el('p', 'panel-note', '每一章开始与每次选择后都会自动保存。手动存档只记录当前这一刻。'));
  if (storageFault) dom.panelBody.appendChild(faultBanner(storageFault.text, retryBoot));

  const autoBox = el('div', 'slot');
  const autoHead = el('div', 'slot-head');
  autoHead.appendChild(el('span', 'slot-name', '自动存档'));
  autoHead.appendChild(el('span', 'slot-time', autoSnapshot ? formatTime(autoSnapshot.updatedAt) : '空'));
  autoBox.appendChild(autoHead);
  autoBox.appendChild(el('p', 'slot-desc', autoSnapshot ? `${CHAPTER_MAP[currentChapterOf(autoSnapshot)]?.title || ''} · ${NODES[autoSnapshot.nodeId]?.title || ''}` : '开始新旅程后自动生成。'));
  const autoActions = el('div', 'slot-actions');
  const loadAuto = el('button', 'slot-btn', '读取');
  loadAuto.type = 'button';
  loadAuto.disabled = !autoSnapshot;
  loadAuto.addEventListener('click', () => {
    if (!autoSnapshot || busy) return;
    closePanel();
    void resumeSnapshot(autoSnapshot);
  });
  autoActions.appendChild(loadAuto);
  autoBox.appendChild(autoActions);
  dom.panelBody.appendChild(autoBox);

  const host = el('div');
  dom.panelBody.appendChild(host);

  for (let index = 1; index <= MANUAL_SLOTS; index += 1) {
    const box = el('div', 'slot');
    const head = el('div', 'slot-head');
    head.appendChild(el('span', 'slot-name', `存档位 ${index}`));
    const timeLabel = el('span', 'slot-time', '读取中…');
    head.appendChild(timeLabel);
    box.appendChild(head);
    const desc = el('p', 'slot-desc', '');
    box.appendChild(desc);
    const actions = el('div', 'slot-actions');
    const saveButton = el('button', 'slot-btn', '保存到此');
    saveButton.type = 'button';
    const loadButton = el('button', 'slot-btn', '读取');
    loadButton.type = 'button';
    loadButton.disabled = true;
    const deleteButton = el('button', 'slot-btn danger', '删除');
    deleteButton.type = 'button';
    deleteButton.disabled = true;
    actions.append(saveButton, loadButton, deleteButton);
    box.appendChild(actions);
    host.appendChild(box);

    let slotSnapshot = null;

    // 同一格的保存、读取、删除互斥：请求未完成前禁用整组按钮，避免连点产生重复写入或半写状态。
    const runSlot = async (task) => {
      if (pendingSlots.has(index)) return;
      pendingSlots.add(index);
      saveButton.disabled = true;
      loadButton.disabled = true;
      deleteButton.disabled = true;
      try {
        await task();
      } finally {
        pendingSlots.delete(index);
        paintSlot();
      }
    };

    saveButton.addEventListener('click', () => {
      if (!state) {
        toast('还没有可以保存的进度。', true);
        return;
      }
      if (busy) return;
      void runSlot(async () => {
        const snapshot = cloneState(state);
        const result = await writeJson(KEYS.slot(index), snapshot);
        if (!result.ok) {
          toast(result.error.text, true);
          return;
        }
        slotSnapshot = snapshot;
        toast(`已保存到存档位 ${index}。`);
      });
    });

    loadButton.addEventListener('click', () => {
      if (!slotSnapshot) return;
      if (busy) return;
      void runSlot(async () => {
        closePanel();
        await resumeSnapshot(slotSnapshot);
      });
    });

    deleteButton.addEventListener('click', () => {
      if (!slotSnapshot) return;
      if (busy) return;
      void runSlot(async () => {
        const result = await writeJson(KEYS.slot(index), null);
        if (!result.ok) {
          toast(result.error.text, true);
          return;
        }
        slotSnapshot = null;
        toast(`存档位 ${index} 已清空。`);
      });
    });

    const paintSlot = () => {
      const locked = pendingSlots.has(index);
      timeLabel.textContent = slotSnapshot ? formatTime(slotSnapshot.updatedAt) : '空';
      desc.textContent = slotSnapshot
        ? `${CHAPTER_MAP[currentChapterOf(slotSnapshot)]?.title || ''} · ${NODES[slotSnapshot.nodeId]?.title || ''}${slotSnapshot.endingId ? '（结局）' : ''}`
        : '还没有保存过。';
      saveButton.disabled = locked || !state;
      loadButton.disabled = locked || !slotSnapshot;
      deleteButton.disabled = locked || !slotSnapshot;
    };

    void (async () => {
      const result = await readJson(KEYS.slot(index));
      if (result.status === 'error') {
        timeLabel.textContent = '读取失败';
        desc.textContent = result.error.text;
        return;
      }
      if (result.status === 'ok' && result.value != null) {
        const snapshot = normalizeState(result.value);
        if (!snapshot) {
          timeLabel.textContent = '无法识别';
          desc.textContent = '这一格的存档结构不完整，不能读取。';
          return;
        }
        slotSnapshot = snapshot;
      }
      paintSlot();
    })();
  }
}

function renderCodexPanel() {
  dom.panelTitle.textContent = '结局图鉴';
  dom.panelBody.appendChild(el('p', 'codex-progress', `已解锁 ${unlockedCount()} / ${ENDINGS.length} · 每一次抵达结局都会记录在这里`));
  const grid = el('div', 'codex-grid');
  for (const ending of ENDINGS) {
    const record = meta.endings[ending.id];
    const card = el('div', `codex-card ${record ? 'unlocked' : 'locked'}`);
    card.appendChild(el('span', 'no', `结局 ${ending.no}`));
    if (record) card.appendChild(el('span', 'stamp', `第 ${record.count} 次`));
    card.appendChild(el('h3', '', record ? ending.title : '未抵达'));
    card.appendChild(el('p', '', record ? ending.epigraph : ending.hint));
    grid.appendChild(card);
  }
  dom.panelBody.appendChild(grid);
}

function renderSettingsPanel() {
  dom.panelTitle.textContent = '阅读设置';

  const speedRow = el('div', 'settings-row');
  const speedLabel = el('div', 'settings-label');
  speedLabel.appendChild(el('span', '', '文字速度'));
  speedLabel.appendChild(el('span', '', settings.speed === 'instant' ? '直接显示全文' : ''));
  speedRow.appendChild(speedLabel);
  const speedSeg = el('div', 'seg');
  for (const [value, label] of [['slow', '慢'], ['normal', '正常'], ['fast', '快'], ['instant', '直接显示']]) {
    const button = el('button', settings.speed === value ? 'active' : '', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      settings.speed = value;
      applySettingsToDom();
      void saveSettings();
      renderPanel();
    });
    speedSeg.appendChild(button);
  }
  speedRow.appendChild(speedSeg);
  dom.panelBody.appendChild(speedRow);

  const sizeRow = el('div', 'settings-row');
  const sizeLabel = el('div', 'settings-label');
  sizeLabel.appendChild(el('span', '', '正文字号'));
  sizeRow.appendChild(sizeLabel);
  const sizeSeg = el('div', 'seg');
  for (const [value, label] of [['small', '小'], ['medium', '中'], ['large', '大']]) {
    const button = el('button', settings.size === value ? 'active' : '', label);
    button.type = 'button';
    button.addEventListener('click', () => {
      settings.size = value;
      applySettingsToDom();
      void saveSettings();
      renderPanel();
    });
    sizeSeg.appendChild(button);
  }
  sizeRow.appendChild(sizeSeg);
  dom.panelBody.appendChild(sizeRow);

  const motionRow = el('div', 'switch-row');
  motionRow.appendChild(el('span', '', '减少动效'));
  const motionSwitch = el('button', `switch${settings.reduceMotion ? ' on' : ''}`);
  motionSwitch.type = 'button';
  motionSwitch.setAttribute('aria-pressed', String(settings.reduceMotion));
  motionSwitch.addEventListener('click', () => {
    settings.reduceMotion = !settings.reduceMotion;
    applySettingsToDom();
    void saveSettings();
    renderPanel();
  });
  motionRow.appendChild(motionSwitch);
  dom.panelBody.appendChild(motionRow);

  dom.panelBody.appendChild(el('p', 'panel-note', '文字速度、字号与动效只影响阅读界面，不会改变故事内容。资源详情中的设置会覆盖这里的同名项。'));

  const danger = el('div', 'settings-danger');
  danger.appendChild(el('p', 'panel-note', '清除数据会删除本机全部存档、结局图鉴与阅读设置，且无法恢复。'));
  const clearButton = el('button', 'slot-btn danger', confirmClear ? '再点一次确认清除' : '清除全部数据');
  clearButton.type = 'button';
  clearButton.addEventListener('click', async () => {
    if (!confirmClear) {
      confirmClear = true;
      renderPanel();
      return;
    }
    const result = await clearAll();
    if (!result.ok) {
      toast(result.error.text, true);
      return;
    }
    autoSnapshot = null;
    meta = { endings: {}, runs: 0 };
    settings = { ...DEFAULT_SETTINGS };
    applySettingsToDom();
    closePanel();
    showTitle();
    toast('数据已清除。');
  });
  danger.appendChild(clearButton);
  dom.panelBody.appendChild(danger);
}

/* ---------------- 宿主设置同步 ---------------- */

function hostSettingsToPatch(snapshot) {
  const patch = {};
  if (!snapshot) return patch;
  if (typeof snapshot.typingSpeed === 'string' && SPEED[snapshot.typingSpeed] !== undefined) patch.speed = snapshot.typingSpeed;
  if (typeof snapshot.textSize === 'string' && SIZE[snapshot.textSize]) patch.size = snapshot.textSize;
  if (typeof snapshot.reduceMotion === 'boolean') patch.reduceMotion = snapshot.reduceMotion;
  return patch;
}

function bindHostSettings() {
  const pet = window.elyaPet;
  if (!pet || typeof pet.onSettingsChange !== 'function') return;
  pet.onSettingsChange((snapshot) => {
    const patch = hostSettingsToPatch(snapshot);
    if (!settingsBaseline) {
      settingsBaseline = { ...patch };
      // 首次快照只作为基线；本地没有保存过偏好时才采用宿主设置，避免每次启动覆盖应用内选择。
      if (!hadLocalSettings) {
        settings = { ...settings, ...patch };
        applySettingsToDom();
        void saveSettings();
      }
      return;
    }
    const changed = Object.keys(patch).filter((key) => patch[key] !== settingsBaseline[key]);
    if (changed.length === 0) return;
    settingsBaseline = { ...settingsBaseline, ...patch };
    for (const key of changed) settings[key] = patch[key];
    applySettingsToDom();
    void saveSettings();
  });
}

/* ---------------- 绑定与启动 ---------------- */

function bindUi() {
  if (bound) return;
  bound = true;
  dom.btnLog.addEventListener('click', () => {
    if (!state) return;
    openPanel('log');
  });
  dom.btnSave.addEventListener('click', () => {
    if (!state) return;
    openPanel('save');
  });
  dom.btnCodex.addEventListener('click', () => openPanel('codex'));
  dom.btnSettings.addEventListener('click', () => openPanel('settings'));
  dom.btnTitle.addEventListener('click', () => {
    if (busy) return;
    if (!state || state.endingId) {
      showTitle();
      return;
    }
    showTitle();
    toast('进度已留在自动存档里。');
  });
  dom.panelClose.addEventListener('click', closePanel);
  dom.veil.addEventListener('click', (event) => {
    // 只有真正点在遮罩本身时才关闭，避免在面板里拖选、松手落到遮罩造成误关。
    if (event.target === dom.veil) closePanel();
  });

  bindPointerGuard();
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!dom.panel.hidden) closePanel();
      return;
    }
    if (event.key === ' ') {
      // 空格只用于跳过打字；阻止宿主默认行为，避免同时激活已聚焦按钮。
      if (typing) {
        event.preventDefault();
        typing.stop();
      }
      return;
    }
    if (event.key === 'Enter' && typing) {
      event.preventDefault();
      typing.stop();
    }
  });

  bindLifecycle();
}

// 阅读区的指针守卫：
// 1) 记录按下点，抬起后位移超过阈值视为滚动/选择文字，不触发选项；
// 2) 点击正文只跳过打字，不会顺带触发尚未出现的选项；
// 3) pointercancel / lostpointercapture 立即复位，避免残留状态吞掉后续点击。
// 通用的“按下-抬起”守卫：移动超过阈值（滚动、拖选）就吞掉这次点击。
// 阅读区用它区分“滚动正文”和“点击正文”，面板滚动区用它避免滚动日志时误开条目。
function attachTapGuard(surface, onTap) {
  let pressedAt = null;
  let movedPress = false;

  surface.addEventListener('pointerdown', (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    pressedAt = { x: event.clientX, y: event.clientY };
    movedPress = false;
  });
  surface.addEventListener('pointerup', (event) => {
    if (!pressedAt) return;
    movedPress = Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > DRAG_SLOP;
    pressedAt = null;
  });
  const clearPress = () => {
    pressedAt = null;
    movedPress = false;
  };
  surface.addEventListener('pointercancel', clearPress);
  surface.addEventListener('lostpointercapture', clearPress);
  window.addEventListener('blur', clearPress);

  surface.addEventListener(
    'click',
    (event) => {
      if (movedPress) {
        movedPress = false;
        event.stopPropagation();
        event.preventDefault();
        return;
      }
      if (onTap) onTap(event);
    },
    true,
  );
}

function bindPointerGuard() {
  attachTapGuard(dom.page, (event) => {
    if (!typing) return;
    // 这一次点击只用于“显示全文”，不再落到任何选项或按钮上。
    typing.stop();
    event.stopPropagation();
  });
  attachTapGuard(dom.panelBody, null);
}

// 隐藏、暂停、页面不可见时停止逐字动画并落盘；这些操作只影响表现与存档，不推进剧情。
function bindLifecycle() {
  const cleanup = () => {
    stopTyping();
    clearTimeout(toastTimer);
    dom.toast.hidden = true;
    flushAutoSave();
  };
  const pet = window.elyaPet;
  if (pet && typeof pet.onLifecycle === 'function') {
    pet.onLifecycle((lifecycle) => {
      if (!lifecycle) return;
      if (lifecycle.type === 'hidden' || lifecycle.type === 'paused') cleanup();
    });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cleanup();
  });
  window.addEventListener('blur', () => {
    if (typing) typing.stop();
  });
  if (pet && typeof pet.onDispose === 'function') {
    pet.onDispose(() => {
      stopTyping();
      clearTimeout(autoSaveTimer);
      autoSaveTimer = 0;
      if (!state || state.endingId) return;
      void writeJson(KEYS.auto, cloneState(state));
    });
  }
}

async function boot() {
  const problems = validateStory();
  if (problems.length > 0) console.error('[灯塔来信] 剧情自检未通过', problems);
  bindUi();
  bindHostSettings();
  applySettingsToDom();

  await loadSettings();
  await loadMeta();

  const auto = await readJson(KEYS.auto);
  if (auto.status === 'ok' && auto.value != null) {
    autoSnapshot = normalizeState(auto.value);
    if (!autoSnapshot) toast('自动存档无法识别，已忽略。', true);
  } else if (auto.status === 'error') {
    storageFault = auto.error;
    toast(`自动存档读取失败：${auto.error.code}`, true);
  }

  if (storageFault) setSaveState('存档不可用', true);
  renderTitle();
  if (!storageAvailable()) toast('宿主存储不可用，本局无法保存。', true);
}

window.addEventListener('error', (event) => {
  console.error('[灯塔来信] 运行时错误', event.error || event.message);
});

void boot();
