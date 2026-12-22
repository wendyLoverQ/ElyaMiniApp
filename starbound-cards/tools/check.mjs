// 星旅卡牌 · 静态检查：清单、资源、数据完整性、美术生成与战斗冒烟。
// 运行：node tools/check.mjs
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ASCENSIONS, CHARACTERS, CHARACTER_MAP, CHAPTERS, ELEMENTS, ENEMIES, RARITIES,
  RECRUIT, STAGES, STARTER_IDS, STORY, levelCost, poolByRarity, stageRewards,
  stageStory, stageEpilogue, storyFor,
} from '../data.mjs';
import { castUltimate, createBattle, tick } from '../battle.mjs';
import { portraitSvg, enemySvg, sigilSvg, stageSigil, fxSvg } from '../art.mjs';
import { createDefaultSave, validateSave } from '../save.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const checks = [];

function check(name, condition, detail = '') {
  checks.push({ name, ok: Boolean(condition), detail });
  if (!condition) problems.push(`${name}${detail ? `：${detail}` : ''}`);
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

// 1. 必要文件
for (const rel of ['index.html', 'styles.css', 'app.mjs', 'data.mjs', 'battle.mjs', 'art.mjs', 'save.mjs', 'manifest.json', 'preview.png', 'README.md']) {
  check(`文件存在 ${rel}`, exists(rel));
}

// 2. 清单
let manifest = null;
try {
  manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
} catch (error) {
  check('manifest.json 可解析', false, error.message);
}
if (manifest) {
  check('manifest 类型为 web-pet', manifest.type === 'web-pet');
  check('manifest 入口存在', manifest.entry === 'index.html' && exists(manifest.entry));
  check('manifest 预览存在', manifest.preview === 'preview.png' && exists(manifest.preview));
  check('manifest 尺寸在协议范围', Number.isInteger(manifest.width) && Number.isInteger(manifest.height) && manifest.width >= 32 && manifest.height >= 32);
  check('manifest 作用域合法', ['resource', 'instance'].includes(manifest.storageScope));
  check('manifest 不申请多余权限', Array.isArray(manifest.permissions) && manifest.permissions.length === 0);
  check('manifest 视口与尺寸一致', manifest.presentation?.viewport?.preferredWidth === manifest.width && manifest.presentation?.viewport?.preferredHeight === manifest.height);
  const guide = manifest.operationGuide ?? [];
  check('操作指南 4–6 条', guide.length >= 4 && guide.length <= 6, `实际 ${guide.length}`);
  check('操作指南含中英双语', guide.every((item) => typeof item['zh-CN'] === 'string' && typeof item.en === 'string'));
  const settingKeys = (manifest.settings ?? []).map((item) => item.key);
  check('设置键与界面一致', ['battleSpeed', 'autoUltimate', 'showDamageNumbers', 'reduceMotion'].every((key) => settingKeys.includes(key)), settingKeys.join(','));
}

// 3. 数据完整性
check('角色数量不少于 12', CHARACTERS.length >= 12, `${CHARACTERS.length} 名`);
const ids = new Set();
for (const character of CHARACTERS) {
  check(`角色 id 唯一 ${character.id}`, !ids.has(character.id));
  ids.add(character.id);
  check(`角色元素合法 ${character.id}`, Boolean(ELEMENTS[character.element]));
  check(`角色定位合法 ${character.id}`, ['damage', 'heal', 'tank', 'control'].includes(character.role));
  check(`角色稀有度合法 ${character.id}`, Boolean(RARITIES[character.rarity]));
  check(`角色技能完整 ${character.id}`, Boolean(character.skills?.normal?.name && character.skills?.ult?.name && character.skills?.passive?.name));
  check(`角色美术参数完整 ${character.id}`, Boolean(character.art?.hair && character.art?.outfit && character.art?.eye));
}
check('初始三人组存在', STARTER_IDS.every((id) => CHARACTER_MAP[id]));
for (const rarity of Object.keys(RARITIES)) {
  check(`招募池非空 ${rarity}`, poolByRarity(rarity).length > 0);
}
check('招募概率合计 100', Object.values(RECRUIT.rates).reduce((sum, value) => sum + value, 0) === 100);
check('关卡数量不少于 15', STAGES.length >= 15, `${STAGES.length} 关`);
check('关卡编号连续', STAGES.every((stage, index) => stage.index === index + 1));
check('章节覆盖全部关卡', STAGES.every((stage) => CHAPTERS.some((chapter) => chapter.id === stage.chapter)));
for (const stage of STAGES) {
  check(`关卡敌人存在 #${stage.index}`, stage.enemies.length === 3 && stage.enemies.every((entry) => ENEMIES[entry.enemy]));
}
check('首领关卡为 3 场', STAGES.filter((stage) => stage.boss).length === 3);
check('存在最终首领', ENEMIES[STAGES[STAGES.length - 1].enemies[0].enemy]?.boss === true);
for (const [key, story] of Object.entries(STORY)) {
  check(`剧情结构完整 ${key}`, story.lines.length >= 3 && story.lines.every((line) => line.who && line.text));
  check(`剧情说话人有立绘 ${key}`, story.lines.every((line) => CHARACTERS.some((c) => c.name === line.who) || Object.values(ENEMIES).some((e) => e.name === line.who || e.name.endsWith(line.who))));
}
for (const stage of STAGES) {
  for (const key of [stageStory(stage.index), stageEpilogue(stage.index)]) {
    if (key) check(`剧情引用存在 ${key}`, Boolean(storyFor(key)));
  }
}
check('升级曲线单调', Array.from({ length: 59 }, (_, i) => levelCost(i + 1) > levelCost(i)).every(Boolean));
check('突破上限递增', ASCENSIONS[0].levelCap < ASCENSIONS[1].levelCap && ASCENSIONS[1].levelCap < ASCENSIONS[2].levelCap);
check('重复挑战仍有资源产出', STAGES.every((stage) => {
  const reward = stageRewards(stage.index, false);
  return reward.sand > 0 && reward.luster > 0;
}));

// 4. 存档默认值
const defaultSave = createDefaultSave();
const validation = validateSave(defaultSave);
check('默认存档通过校验', validation.ok, validation.problems.join(','));
check('默认队伍为初始三人组', defaultSave.team.length === 3 && defaultSave.team.every((slot) => STARTER_IDS.includes(slot.id)));
check('默认资源足够首次招募', defaultSave.currencies.sand >= RECRUIT.costSingle);

// 5. 美术生成（同时覆盖全部角色与敌人分支）
for (const character of CHARACTERS) {
  const svg = portraitSvg(character);
  check(`卡面可生成 ${character.id}`, svg.startsWith('<svg') && svg.endsWith('</svg>') && svg.length > 1200);
}
for (const enemy of Object.values(ENEMIES)) {
  const svg = enemySvg(enemy);
  check(`敌人徽记可生成 ${enemy.id}`, svg.startsWith('<svg') && svg.endsWith('</svg>'));
}
for (const element of Object.keys(ELEMENTS)) {
  check(`元素纹章可生成 ${element}`, sigilSvg(element).includes('<svg'));
}
check('关卡地标可生成', stageSigil(1, 'glow', false).includes('<svg'));
check('技能特效可生成', ['slash', 'solarlance', 'tidecho', 'starbloom', 'mirrorwall'].every((fx) => fxSvg(fx, '#fff').includes('<svg')));

// 6. 战斗冒烟
function makeTeam(level, ascension) {
  return STARTER_IDS.map((id, index) => ({ id, row: index === 2 ? 'back' : 'front', level, ascension }));
}

function runBattle(team, stageIndex, seed) {
  const battle = createBattle({ team, stageIndex, seed });
  let guard = 0;
  while (!battle.result && guard < 6000) {
    guard += 1;
    for (const ally of battle.allies) {
      if (ally.alive && ally.energy >= 100) castUltimate(battle, ally.uid);
    }
    tick(battle, 0.25);
    if (battle.actions > 400) break;
  }
  return battle;
}

let stageOneWins = 0;
for (let seed = 1; seed <= 5; seed += 1) {
  const battle = runBattle(makeTeam(1, 0), 1, seed * 977);
  if (battle.result?.win) stageOneWins += 1;
}
check('初始阵容可通关第 1 关', stageOneWins >= 4, `${stageOneWins}/5 胜`);

let finalWins = 0;
for (let seed = 1; seed <= 3; seed += 1) {
  const battle = runBattle(makeTeam(60, 2), 18, seed * 1319);
  if (battle.result?.win) finalWins += 1;
}
check('满级阵容可挑战最终首领', finalWins >= 2, `${finalWins}/3 胜`);

// 7. 代码卫生
const jsFiles = ['app.mjs', 'data.mjs', 'battle.mjs', 'art.mjs', 'save.mjs', 'tools/simulate.mjs'].filter(exists);
for (const rel of jsFiles) {
  const rawCode = fs.readFileSync(path.join(root, rel), 'utf8');
  const code = rawCode.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, '');
  check(`未使用 localStorage ${rel}`, !/\blocalStorage\s*[.[]/.test(code));
  check(`未直接访问网络 ${rel}`, !/fetch\s*\(|XMLHttpRequest|https?:\/\//.test(code));
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
check('index.html 引用本地样式与入口', html.includes('styles.css') && html.includes('app.mjs'));
check('index.html 区分拖动与交互区', html.includes('data-elya-hit="drag"') && html.includes('data-elya-hit="interactive"'));
const appCode = fs.readFileSync(path.join(root, 'app.mjs'), 'utf8');
for (const key of ['battleSpeed', 'autoUltimate', 'showDamageNumbers', 'reduceMotion']) {
  check(`界面使用设置 ${key}`, appCode.includes(`hostSettings.${key}`));
}
check('界面通过 window.elyaPet.storage 存档', !/storage\s*:\s*\{/.test(appCode) && fs.readFileSync(path.join(root, 'save.mjs'), 'utf8').includes('window.elyaPet?.storage'));

// 8. 点击、拖动与命中区域
const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const gestureMatch = /data-elya-host-gestures="([^"]*)"/.exec(html);
check('拖动区手势为完整允许列表且保留 move', Boolean(gestureMatch) && gestureMatch[1].split(',').map((item) => item.trim()).includes('move') && !gestureMatch[1].includes('scale-wheel'), gestureMatch?.[1] ?? 'missing');
check('弹层背景使用独立关闭动作', appCode.includes('data-action="backdrop"') && !/modal-backdrop" data-action="close"/.test(appCode));
check('全局点击入口唯一', (appCode.match(/addEventListener\('click'/g) ?? []).length === 1);
check('未自定义指针拖动或私有坐标', !/pointerdown|pointermove|pointerup|pointercancel|lostpointercapture|setPointerCapture|screenX|screenY/.test(appCode));
check('DOM 模式只失效命中面', appCode.includes('invalidateInteractionSurface') && !appCode.includes('setInteractionSurface'));
check('视口与滚动变化后重新收集命中面', appCode.includes("addEventListener('resize', scheduleSurface)") && appCode.includes("addEventListener('scroll'") && appCode.includes('function scheduleSurface'));
check('弹层切换有双击保护', appCode.includes('ui.modalAt') && appCode.includes('ui.screenAt') && appCode.includes('now - ui.modalAt < 350'));
check('弹层打开时禁用宿主拖动区', appCode.includes("topbar.setAttribute('data-elya-hit'") && appCode.includes("removeAttribute('data-elya-host-gestures')"));
check('招募与养成有防连点', appCode.includes('ui.recruitAt') && appCode.includes('now - ui.recruitAt < 600') && appCode.includes('ui.growthAt'));
check('隐藏或失焦暂停战斗', appCode.includes('visibilitychange') && appCode.includes("addEventListener('blur'") && appCode.includes('pauseBattle'));
check('触控操作无延迟且不外溢滚动', css.includes('touch-action: manipulation') && css.includes('overscroll-behavior: contain'));

// 结果
const failed = checks.filter((item) => !item.ok);
for (const item of checks) {
  if (!item.ok) console.log(`FAIL ${item.name}${item.detail ? ` · ${item.detail}` : ''}`);
}
console.log(`\n${checks.length - failed.length}/${checks.length} 项通过`);
if (failed.length > 0) process.exitCode = 1;
