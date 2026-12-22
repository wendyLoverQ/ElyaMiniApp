// 云岛跃迁 · 必要静态门禁：清单、资源、本地化、关卡可达性与物理回归
// 作者：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { LEVELS, LEVEL_COUNT } from '../levels.mjs';
import { catalogs } from '../i18n.mjs';
import { auditLevels } from './level-audit.mjs';
import { createWorld, createRun, step, queueJump, PHYS, TILE } from '../engine.mjs';
import { emptySave, normalizeSave, completeLevel, unlockedCount, totalStars } from '../state.mjs';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
const manifest = JSON.parse(await read('manifest.json'));
const html = await read('index.html');
const appSource = await read('app.mjs');

assert.equal(manifest.type, 'web-pet');
assert.ok(Number.isInteger(manifest.width) && manifest.width >= 32 && manifest.width <= 4096);
assert.ok(Number.isInteger(manifest.height) && manifest.height >= 32 && manifest.height <= 4096);
assert.match(manifest.entry, /\.html$/i);
assert.match(manifest.preview, /\.png$/i);
assert.equal(manifest.storageScope, 'instance');
assert.deepEqual(manifest.permissions, []);
assert.equal(manifest.presentation.viewport.preferredWidth, manifest.width);
assert.equal(manifest.presentation.viewport.preferredHeight, manifest.height);
assert.equal(manifest.presentation.viewport.minWidth, manifest.width);
assert.equal(manifest.presentation.viewport.maxWidth, manifest.width);
assert.equal(manifest.presentation.viewport.minHeight, manifest.height);
assert.equal(manifest.presentation.viewport.maxHeight, manifest.height);
assert.equal(manifest.presentation.viewport.resize, 'none');
assert.equal(manifest.presentation.viewport.aspectRatio, 'preserve');
assert.equal(manifest.presentation.visualScale.owner, 'host');
assert.ok(manifest.presentation.visualScale.min < manifest.presentation.visualScale.default);
assert.ok(manifest.presentation.visualScale.max > manifest.presentation.visualScale.default);
assert.deepEqual(manifest.presentation.visualScale.gestures, ['scale-wheel']);

const files = [
  manifest.entry,
  manifest.preview,
  'styles.css',
  'app.mjs',
  'engine.mjs',
  'render.mjs',
  'levels.mjs',
  'state.mjs',
  'storage.mjs',
  'i18n.mjs',
  'elya-mini-app.d.ts',
  'README.md',
];
for (const path of files) {
  assert(!path.includes('..') && !path.startsWith('/'), path);
  assert((await stat(new URL(path, root))).size > 0, path);
}
for (const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
  await stat(new URL(match[1], root));
}
for (const match of appSource.matchAll(/from '\.\/([^']+)'/g)) {
  await stat(new URL(match[1], root));
}

const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
for (const match of appSource.matchAll(/\$\('([^']+)'\)/g)) {
  assert(ids.has(match[1]), `missing element id: ${match[1]}`);
}

const catalog = catalogs['zh-CN'];
const english = catalogs.en;
const keys = Object.keys(catalog).sort();
assert.deepEqual(Object.keys(english).sort(), keys, 'catalog key mismatch');
for (const key of keys) {
  assert.equal(typeof catalog[key], 'string');
  assert.ok(catalog[key].length > 0, key);
  const zhVars = [...catalog[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  const enVars = [...english[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
  assert.deepEqual(enVars, zhVars, `placeholder mismatch: ${key}`);
}
for (const match of html.matchAll(/data-text="([^"]+)"/g)) {
  assert(keys.includes(match[1]), `missing text key: ${match[1]}`);
}
for (const match of html.matchAll(/data-label="([^"]+)"/g)) {
  assert(keys.includes(match[1]), `missing label key: ${match[1]}`);
}
const iconBlock = appSource.slice(appSource.indexOf('const icons = {'), appSource.indexOf('};', appSource.indexOf('const icons = {')));
const iconKeys = new Set([...iconBlock.matchAll(/^\s{2}(\w+):/gm)].map(match => match[1]));
for (const match of html.matchAll(/data-icon="([^"]+)"/g)) {
  assert(iconKeys.has(match[1]), `missing icon: ${match[1]}`);
}
for (const key of ['restart', 'pause', 'back', 'left', 'right']) assert(iconKeys.has(key), key);

// 命中区：只允许 drag / interactive，显式手势是完整允许列表，业务按钮不得参与宿主拖动。
const hostGestures = new Set(['move', 'scale-wheel', 'scale-hold']);
let dragRegions = 0;
let interactiveRegions = 0;
for (const match of html.matchAll(/<[^>]*data-elya-hit="([^"]+)"[^>]*>/g)) {
  const kind = match[1];
  assert(kind === 'drag' || kind === 'interactive', `invalid data-elya-hit: ${kind}`);
  const gestures = match[0].match(/data-elya-host-gestures="([^"]*)"/);
  const list = gestures ? gestures[1].trim().split(/\s+/).filter(Boolean) : [];
  assert(list.every(gesture => hostGestures.has(gesture)), `unsupported host gesture: ${list.join(' ')}`);
  if (kind === 'drag') {
    dragRegions++;
    assert(list.length === 0 || list.includes('move'), 'drag region with an explicit list must allow move');
  } else {
    interactiveRegions++;
    assert(!list.includes('move'), 'interactive region must not allow host move');
  }
}
assert(dragRegions >= 1 && interactiveRegions >= 3, 'interaction surface is incomplete');
for (const match of html.matchAll(/<button[^>]*>/g)) {
  assert(!/data-elya-host-gestures/.test(match[0]), 'business button must not declare host gestures');
}
assert(/<canvas[^>]*data-elya-hit="interactive"/.test(html), 'game canvas must be interactive');
for (const match of html.matchAll(/<[^>]*data-elya-hit="[^"]+"[^>]*>/g)) {
  assert(!/aria-hidden="true"/.test(match[0]), 'hit region must not be aria-hidden');
}
// 宿主会沿祖先链检查 pointer-events；不要再把弹层包进 pointer-events:none 的容器。
assert(!/class="screens"/.test(html), 'screens must not be nested in a pointer-events:none wrapper');
assert(!/\.screens\b[^}]*pointer-events:\s*none/s.test(await readFile(new URL('styles.css', root), 'utf8')), 'screens wrapper must not disable pointer events');
for (const match of html.matchAll(/<div[^>]*data-elya-hit="drag"[^>]*>([\s\S]*?)<\/div>/g)) {
  assert(!/<button/.test(match[1]), 'drag region must not contain business buttons');
}

const settingKeys = new Set();
assert.ok(Array.isArray(manifest.settings) && manifest.settings.length <= 32);
for (const setting of manifest.settings) {
  assert.match(setting.key, /^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/);
  assert(!settingKeys.has(setting.key), `duplicate setting key ${setting.key}`);
  settingKeys.add(setting.key);
  assert.equal(setting.type, 'boolean');
  for (const locale of ['zh-CN', 'zh-TW', 'en']) {
    assert.ok(setting.label[locale] && setting.label[locale].length <= 120, `${setting.key}:${locale}`);
  }
}
for (const key of ['sound', 'reducedMotion', 'screenButtons']) assert(settingKeys.has(key), key);
assert.ok(Array.isArray(manifest.operationGuide) && manifest.operationGuide.length >= 1 && manifest.operationGuide.length <= 16);
for (const entry of manifest.operationGuide) {
  for (const locale of ['zh-CN', 'zh-TW', 'en']) {
    assert.ok(typeof entry[locale] === 'string' && entry[locale].length > 0 && entry[locale].length <= 160, `guide:${locale}`);
  }
}

assert.equal(LEVELS.length, 8);
assert.equal(LEVEL_COUNT, 8);
for (const [index, level] of LEVELS.entries()) {
  assert.equal(level.id, index + 1);
  assert.ok(level.width >= 40 && level.height >= 12);
  assert.ok(level.spawn.x >= 0 && level.spawn.x < level.width);
  assert.ok(level.goal.x >= 0 && level.goal.x < level.width);
  assert.ok(level.name.zh && level.name.en && level.hint.zh && level.hint.en);
  assert.equal(level.wisps.length, 3);
  assert.ok(Number.isFinite(level.par) && level.par > 0);
  for (const [x, y] of level.wisps) assert.ok(x >= 0 && x < level.width && y >= 0 && y < level.height);
}

const audit = auditLevels();
assert.deepEqual(audit.failures, [], 'level audit failed');
for (const report of audit.levels) assert.equal(report.goalReached, true);

// ---------- 物理回归 ----------

const tinyLevel = {
  id: 99,
  slug: 'physics-fixture',
  name: { zh: '测试', en: 'Fixture' },
  hint: { zh: '测试', en: 'Fixture' },
  width: 24,
  height: 12,
  spawn: { x: 2, y: 6 },
  goal: { x: 22, y: 6 },
  par: 30,
  theme: LEVELS[0].theme,
  solids: [[0, 6, 7, 6], [14, 6, 10, 6]],
  ledges: [],
  spikes: [],
  crumbles: [],
  springs: [],
  movers: [],
  saws: [],
  checkpoints: [],
  wisps: [],
};
const tiny = createWorld(tinyLevel);
const stepOnce = (run, input) => step(run, input, PHYS.step);
const idle = { left: false, right: false, jump: true };
const running = { left: false, right: true, jump: true };

{
  const run = createRun(tiny);
  const startFeet = run.player.y + run.player.h;
  queueJump(run);
  let apex = startFeet;
  for (let index = 0; index < 200; index++) {
    stepOnce(run, idle);
    apex = Math.min(apex, run.player.y + run.player.h);
    if (index > 8 && run.player.onGround) break;
  }
  const height = startFeet - apex;
  assert.ok(height > 100 && height < 135, `jump apex ${height}`);
}

{
  const run = createRun(tiny);
  run.player.vx = PHYS.runSpeed;
  queueJump(run);
  const startX = run.player.x;
  let airborne = false;
  for (let index = 0; index < 300; index++) {
    stepOnce(run, running);
    if (!run.player.onGround) airborne = true;
    if (airborne && run.player.onGround) break;
  }
  const distance = run.player.x - startX;
  assert.ok(distance > 170 && distance < 270, `flat jump ${distance}`);
}

{
  const run = createRun(tiny);
  let leftEdge = false;
  for (let index = 0; index < 600; index++) {
    stepOnce(run, running);
    if (!run.player.onGround) { leftEdge = true; break; }
  }
  assert.ok(leftEdge, 'never left the platform');
  for (let index = 0; index < 3; index++) stepOnce(run, running);
  queueJump(run);
  stepOnce(run, idle);
  assert.ok(run.player.vy < -300, `coyote jump vy=${run.player.vy}`);
}

{
  const run = createRun(tiny);
  run.player.onGround = false;
  run.player.y = tinyLevel.spawn.y * TILE - run.player.h - 16;
  run.player.vy = 240;
  run.player.coyote = 0;
  queueJump(run);
  let landed = false;
  for (let index = 0; index < 120; index++) {
    stepOnce(run, idle);
    if (run.player.onGround) { landed = true; break; }
  }
  assert.ok(landed, 'buffer landing failed');
  stepOnce(run, idle);
  stepOnce(run, idle);
  assert.ok(run.player.vy < -300, 'buffered jump was not consumed');
}

{
  const world = createWorld(LEVELS[1]);
  const run = createRun(world);
  const mover = run.movers[0];
  run.player.x = mover.x + 40;
  run.player.y = mover.y - run.player.h;
  run.player.onGround = true;
  run.player.groundMover = mover;
  run.player.groundKind = 'mover';
  run.player.coyote = PHYS.coyote;
  const offset = run.player.x - mover.x;
  for (let index = 0; index < 60; index++) stepOnce(run, { left: false, right: false, jump: false });
  assert.ok(run.player.onGround, 'rider left the mover');
  assert.ok(Math.abs((run.player.x - mover.x) - offset) < 2.5, 'mover did not carry the rider');
}

{
  const run = createRun(tiny);
  run.player.x = 100;
  run.player.y = 6 * TILE - run.player.h - 420;
  run.player.vy = PHYS.fallCap;
  run.player.onGround = false;
  for (let index = 0; index < 240; index++) stepOnce(run, { left: false, right: false, jump: false });
  assert.equal(Math.round(run.player.y + run.player.h), 6 * TILE, 'tunneled through the floor');
}

{
  const world = createWorld(LEVELS[1]);
  const run = createRun(world);
  run.player.x = 30.5 * TILE;
  run.player.y = 7 * TILE + 44 - run.player.h;
  run.player.vy = -700;
  run.player.onGround = false;
  let landed = false;
  for (let index = 0; index < 200; index++) {
    stepOnce(run, { left: false, right: false, jump: false });
    if (run.player.onGround) { landed = true; break; }
  }
  assert.ok(landed, 'one-way landing failed');
  assert.equal(Math.round(run.player.y + run.player.h), 7 * TILE, 'one-way height wrong');
}

{
  const world = createWorld(LEVELS[2]);
  const run = createRun(world);
  const spring = run.springs[0];
  run.player.x = spring.x + spring.w / 2 - run.player.w / 2;
  run.player.y = spring.top - 12 - run.player.h;
  run.player.vy = 240;
  run.player.onGround = false;
  for (let index = 0; index < 20; index++) {
    stepOnce(run, { left: false, right: false, jump: false });
    if (run.player.vy < -800) break;
  }
  assert.ok(run.player.vy < -800, 'spring did not launch');
}

// ---------- 存档 ----------

{
  const save = emptySave();
  assert.equal(unlockedCount(save), 1);
  const outcome = completeLevel(save, LEVELS[0], { ms: 20000, wisps: 3, deaths: 0 });
  assert.equal(outcome.stars, 3);
  assert.equal(totalStars(save), 3);
  assert.equal(unlockedCount(save), 2);
  const roundTrip = normalizeSave(JSON.parse(JSON.stringify(save)));
  assert.deepEqual(roundTrip, save);
  assert.throws(() => normalizeSave({ version: 2, levels: {} }));
  assert.throws(() => normalizeSave({ version: 1, levels: { 1: { stars: 0, bestMs: 1000, bestDeaths: 0, wisps: 0 } } }));
  const partial = emptySave();
  completeLevel(partial, LEVELS[0], { ms: 99000, wisps: 1, deaths: 2 });
  assert.equal(partial.levels[1].stars, 1);
  assert.equal(totalStars(partial), 1);
}

// ---------- 资源与安全 ----------

for (const file of ['app.mjs', 'render.mjs', 'engine.mjs', 'state.mjs', 'storage.mjs', 'i18n.mjs']) {
  const source = await read(file);
  assert(!/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|document\.cookie|window\.parent|window\.top\b|XMLHttpRequest|\bfetch\s*\(/.test(source), file);
}

const preview = await readFile(new URL(manifest.preview, root));
assert.equal(preview.subarray(1, 4).toString('ascii'), 'PNG');
const previewWidth = preview.readUInt32BE(16);
const previewHeight = preview.readUInt32BE(20);
assert.ok(previewWidth >= 400 && previewHeight >= 400, 'preview too small');
assert.ok(preview.length > 20000, 'preview suspiciously small');

console.log(JSON.stringify({
  directory: fileURLToPath(root),
  levels: LEVEL_COUNT,
  goalsReachable: audit.levels.every(report => report.goalReached),
  wispsReachable: audit.levels.every(report => report.wisps === '3/3'),
  physics: audit.physics,
  localeKeys: keys.length,
  settings: [...settingKeys],
  preview: `${previewWidth}x${previewHeight}`,
  permissions: 'none',
  storageScope: manifest.storageScope,
}, null, 2));
