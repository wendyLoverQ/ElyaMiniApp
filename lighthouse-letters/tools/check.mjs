// 静态自检：manifest 结构、资源路径、剧情引用、七结局可达性、HTML 元素 id 覆盖。
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CHAPTERS,
  ENDINGS,
  HUB_ACTIONS,
  LETTERS,
  NODES,
  ROUTES,
  TOTAL_TICKS,
  validateStory,
} from '../story.mjs';
import {
  availableHubActions,
  choose,
  cloneState,
  conditionMet,
  createState,
  enterNode,
} from '../engine.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const notes = [];

function fail(message) {
  problems.push(message);
}

/* ---------------- manifest ---------------- */
const manifestPath = join(root, 'manifest.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

if (manifest.type !== 'web-pet') fail('manifest.type 必须是 web-pet');
if (!Number.isInteger(manifest.width) || manifest.width < 32 || manifest.width > 4096) fail('manifest.width 非法');
if (!Number.isInteger(manifest.height) || manifest.height < 32 || manifest.height > 4096) fail('manifest.height 非法');
if (!['resource', 'instance'].includes(manifest.storageScope)) fail('manifest.storageScope 非法');
for (const file of [manifest.entry, manifest.preview]) {
  if (!file) {
    fail('manifest 缺少 entry/preview');
    continue;
  }
  if (file.startsWith('/') || file.includes('..')) fail(`manifest 路径不能是绝对路径或包含 ..：${file}`);
  if (!existsSync(join(root, file))) fail(`manifest 引用的文件不存在：${file}`);
}

const presentation = manifest.presentation || {};
const viewport = presentation.viewport || {};
const scale = presentation.visualScale || {};
const viewportKeys = ['preferredWidth', 'preferredHeight', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight'];
for (const key of viewportKeys) {
  if (!Number.isInteger(viewport[key])) fail(`presentation.viewport.${key} 必须是整数`);
}
if (viewport.minWidth > viewport.preferredWidth || viewport.preferredWidth > viewport.maxWidth) fail('viewport 宽度区间不包含首选值');
if (viewport.minHeight > viewport.preferredHeight || viewport.preferredHeight > viewport.maxHeight) fail('viewport 高度区间不包含首选值');
if (viewport.preferredWidth !== manifest.width || viewport.preferredHeight !== manifest.height) fail('viewport 首选尺寸与 manifest 宽高不一致');
if (!['none', 'horizontal', 'vertical', 'both'].includes(viewport.resize)) fail('viewport.resize 非法');
if (!['free', 'preserve'].includes(viewport.aspectRatio)) fail('viewport.aspectRatio 非法');
if (!['host', 'none'].includes(scale.owner)) fail('visualScale.owner 非法');
if (scale.min < 0.1 || scale.max > 16 || scale.min > scale.default || scale.default > scale.max) fail('visualScale 区间非法');
if (scale.owner === 'none' && (scale.default !== 1 || scale.min !== 1 || scale.max !== 1 || (scale.gestures || []).length)) {
  fail('visualScale.owner 为 none 时不能缩放');
}
for (const gesture of scale.gestures || []) if (!['scale-wheel', 'scale-hold'].includes(gesture)) fail(`未知缩放手势：${gesture}`);

if (manifest.permissions && manifest.permissions.length > 0) {
  const allowed = ['clipboardWrite', 'hostActions', 'hostPlacement', 'instanceEvents', 'networkAccess', 'displayInputControl'];
  for (const permission of manifest.permissions) if (!allowed.includes(permission)) fail(`未知权限：${permission}`);
}
if (manifest.network && !(manifest.permissions || []).includes('networkAccess')) fail('声明了 network 却没有 networkAccess 权限');

const LOCALES = ['zh-CN', 'zh-TW', 'en', 'es', 'ja', 'ko', 'ru', 'de', 'fr', 'pt-BR', 'pl', 'tr', 'th', 'uk', 'ar', 'bg', 'cs', 'da', 'nl', 'fi', 'el', 'hu', 'id', 'it', 'ms', 'no', 'pt-PT', 'ro', 'es-419', 'sv', 'vi', 'hi', 'bn', 'ta', 'te', 'mr', 'ur', 'fa', 'he', 'fil'];

function checkLocalizedText(value, field, maxLength) {
  if (typeof value === 'string') {
    if (value.length < 1 || value.length > maxLength) fail(`${field} 长度越界`);
    return;
  }
  if (!value || typeof value !== 'object') {
    fail(`${field} 必须是字符串或语言映射`);
    return;
  }
  const keys = Object.keys(value);
  if (keys.length === 0) fail(`${field} 语言映射为空`);
  for (const key of keys) {
    if (!LOCALES.includes(key)) fail(`${field} 含未知语言：${key}`);
    if (typeof value[key] !== 'string' || value[key].length < 1 || value[key].length > maxLength) fail(`${field}.${key} 长度越界`);
  }
}

const guides = manifest.operationGuide || [];
if (guides.length < 1 || guides.length > 16) fail('operationGuide 必须是 1–16 条');
guides.forEach((entry, index) => checkLocalizedText(entry, `operationGuide[${index}]`, 160));

const settingKeys = new Set();
for (const [index, setting] of (manifest.settings || []).entries()) {
  const field = `settings[${index}]`;
  if (!/^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/.test(setting.key)) fail(`${field}.key 非法`);
  if (settingKeys.has(setting.key)) fail(`${field}.key 重复`);
  settingKeys.add(setting.key);
  checkLocalizedText(setting.label, `${field}.label`, 120);
  if (setting.type === 'select') {
    const values = (setting.options || []).map((option) => option.value);
    if (!values.includes(setting.default)) fail(`${field}.default 不在 options 中`);
    setting.options.forEach((option, optionIndex) => checkLocalizedText(option.label, `${field}.options[${optionIndex}].label`, 120));
  }
  if (setting.type === 'boolean' && typeof setting.default !== 'boolean') fail(`${field}.default 必须是布尔`);
}
for (const key of ['typingSpeed', 'textSize', 'reduceMotion']) {
  if (!settingKeys.has(key)) fail(`缺少设置项 ${key}`);
}

/* ---------------- 资源与代码 ---------------- */
for (const file of ['index.html', 'styles.css', 'app.mjs', 'engine.mjs', 'storage.mjs', 'story.mjs']) {
  if (!existsSync(join(root, file))) fail(`缺少文件 ${file}`);
}
if (existsSync(join(root, 'preview.png')) && statSync(join(root, 'preview.png')).size < 8000) fail('preview.png 过小，可能不是真实预览图');

const html = readFileSync(join(root, 'index.html'), 'utf8');
const appSource = readFileSync(join(root, 'app.mjs'), 'utf8');
const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]));
for (const match of appSource.matchAll(/\$\('([^']+)'\)/g)) {
  if (!ids.has(match[1])) fail(`app.mjs 引用了 index.html 中不存在的元素 #${match[1]}`);
}
if (/localStorage|sessionStorage/.test(appSource + readFileSync(join(root, 'storage.mjs'), 'utf8'))) {
  fail('禁止使用 localStorage/sessionStorage 作为持久化');
}

/* ---------------- 剧情 ---------------- */
for (const problem of validateStory()) fail(problem);

const storyNodeCount = Object.values(NODES).filter((node) => !node.endingId).length;
notes.push(`剧情节点（不含结局）：${storyNodeCount}`);
notes.push(`结局：${ENDINGS.length}，信件：${LETTERS.length}，章节：${CHAPTERS.length}，枢纽行动：${HUB_ACTIONS.length}`);

/* ---------------- 全路径模拟 ---------------- */

const PROLOGUE_PATHS = [
  ['p1:1', 'p2:0', 'p3:0', 'p3_force:0', 'p4:0', 'p5:0', 'p6:0', 'c1b:1', 'c3:0', 'c4:0', 'c5:0', 'c6:0'],
  ['p1:0', 'p2:1', 'p2b:0', 'p3:1', 'p4:1', 'p5:1', 'p6:2', 'c1b:0', 'c3:1', 'c4:1', 'c5:1', 'c6:0'],
  ['p1:0', 'p2:0', 'p3:1', 'p4:0', 'p5:0', 'p6:2', 'c1b:1', 'c3:1', 'c4:0', 'c5:0', 'c6:0'],
];

function permutations(items, length) {
  const out = [];
  const walk = (prefix, rest) => {
    if (prefix.length === length) {
      out.push(prefix);
      return;
    }
    for (const item of rest) walk([...prefix, item], rest.filter((value) => value !== item));
  };
  walk([], items);
  return out;
}

function runPrologue(path) {
  const state = createState();
  enterNode(state, 'p1', '开始');
  for (const step of path) {
    const [nodeId, index] = step.split(':');
    if (state.nodeId !== nodeId) return null;
    try {
      choose(state, Number(index));
    } catch (error) {
      return null;
    }
  }
  return state;
}

const endingsSeen = new Map();
const actionNames = HUB_ACTIONS.map((action) => action.to);
const sequences = [];
for (let length = 1; length <= TOTAL_TICKS + 1; length += 1) sequences.push(...permutations(actionNames, length));

outer: for (const prologue of PROLOGUE_PATHS) {
  for (const sequence of sequences) {
    const base = runPrologue(prologue);
    if (!base || base.nodeId !== 'hub') continue;
    const state = cloneState(base);
    let blocked = false;
    for (const actionId of sequence) {
      const available = availableHubActions(state).find((action) => action.to === actionId);
      if (!available || available.status !== 'available') {
        blocked = true;
        break;
      }
      enterNode(state, actionId, actionId);
      const node = NODES[state.nodeId];
      const backIndex = node.choices.findIndex((choice) => choice.to === 'hub');
      if (backIndex < 0) {
        blocked = true;
        break;
      }
      choose(state, backIndex);
      if (state.nodeId !== 'hub') {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    if (state.ticks >= TOTAL_TICKS) {
      enterNode(state, 'f1', '上楼');
      choose(state, 0); // 展开第六封信
      if (state.nodeId !== 'f2') continue;
      choose(state, 0); // 下楼面对最后三分钟
      if (state.nodeId !== 'f_final') continue;

      for (const [index, choice] of NODES.f_final.choices.entries()) {
        if (!conditionMet(choice.need, state)) continue;
        const attempt = cloneState(state);
        try {
          choose(attempt, index);
        } catch (error) {
          continue;
        }
        const node = NODES[attempt.nodeId];
        if (!node.endingId) continue;
        const key = node.endingId;
        if (!endingsSeen.has(key)) endingsSeen.set(key, { path: [...prologue, ...sequence, choice.route], shenwu: attempt.trust.shenwu });
      }
    }
    if (endingsSeen.size === ENDINGS.length) break outer;
  }
}

for (const ending of ENDINGS) {
  if (!endingsSeen.has(ending.id)) fail(`模拟未能抵达结局：${ending.title}（${ending.id}）`);
}

// 枚举一次完整的状态路由，确认 lamp 路由不会返回空值。
for (const lampLit of [false, true]) {
  for (const ferryWarned of [false, true]) {
    for (const truthPublic of [false, true]) {
      for (const shenwu of [0, 2, 3]) {
        const id = ROUTES.lamp({ flags: { lampLit, ferryWarned, truthPublic }, trust: { shenwu }, items: {}, letters: [] });
        if (!id || !NODES[id]?.endingId) fail(`路由在 lampLit=${lampLit} warned=${ferryWarned} truth=${truthPublic} 时返回无效结局`);
      }
    }
  }
}

notes.push(`模拟抵达结局：${endingsSeen.size} / ${ENDINGS.length}`);
if (endingsSeen.size === ENDINGS.length) {
  const order = ENDINGS.filter((ending) => endingsSeen.has(ending.id)).map((ending) => `${ending.no}. ${ending.title}`);
  notes.push(`结局清单：${order.join(' · ')}`);
}

/* ---------------- 输出 ---------------- */
console.log('=== 灯塔来信 静态自检 ===');
for (const note of notes) console.log(`· ${note}`);
if (problems.length === 0) {
  console.log('结果：通过');
  process.exit(0);
}
console.log(`结果：${problems.length} 个问题`);
for (const problem of problems) console.log(`✗ ${problem}`);
process.exit(1);
