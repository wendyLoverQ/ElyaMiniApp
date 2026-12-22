// 星湾咖啡馆 · 必要静态检查与模拟自测。不启动浏览器、不访问网络。
// 编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  SCENE, STATIONS, RECIPES, GUESTS, SEATS, DECOR, SEAT_UPGRADES, UPGRADES,
  START_COINS, DAILY_GIFT, GOAL_GUESTS, GOAL_REWARD, MAX_SEATS, MAX_LEVEL,
  recipeById, decorById, recipesOf,
} from '../data.mjs';
import {
  SAVE_KEY, createState, hydrate, serialize, localDate, isYesterday, spawnGuest, startJob,
  advance, serveCustomer, setPaused, stationJob, jobForCustomer, buyUpgrade, buyDecor, buySeat,
  claimGoal, levelOf, isUnlocked,
} from '../sim.mjs';
import { catalogs } from '../i18n.mjs';
import { sceneSvg } from '../scene.mjs';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
const html = await readFile(new URL('index.html', root), 'utf8');
const css = await readFile(new URL('styles.css', root), 'utf8');
const appSource = await readFile(new URL('app.mjs', root), 'utf8');

// ---------- 包与 manifest ----------
assert.equal(manifest.type, 'web-pet');
assert.equal(manifest.storageScope, 'resource');
assert.deepEqual(manifest.permissions, []);
assert.equal(manifest.entry, 'index.html');
assert.equal(manifest.preview, 'preview.png');
assert.ok(manifest.width === 940 && manifest.height === 734);
assert.equal(manifest.presentation.viewport.resize, 'none');
assert.equal(manifest.presentation.viewport.preferredWidth, 940);
assert.deepEqual(manifest.presentation.visualScale.gestures, ['scale-wheel']);
for (const path of ['index.html', 'preview.png', 'styles.css', 'app.mjs', 'data.mjs', 'sim.mjs', 'scene.mjs', 'i18n.mjs', 'elya-mini-app.d.ts', 'README.md']) {
  assert.ok(!path.includes('..') && !path.startsWith('/'), path);
  assert.ok((await stat(new URL(path, root))).size > 0, path);
}
for (const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
  assert.ok((await stat(new URL(match[1], root))).size > 0, match[1]);
}
assert.ok(manifest.operationGuide.length >= 5 && manifest.operationGuide.length <= 16);
for (const entry of manifest.operationGuide) {
  assert.ok(entry['zh-CN'] && entry.en, 'guide localized');
  assert.ok(entry['zh-CN'].length <= 160 && entry.en.length <= 160);
}
assert.equal(manifest.settings.length, 2);
for (const setting of manifest.settings) {
  assert.match(setting.key, /^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/);
  assert.equal(setting.type, 'boolean');
  assert.equal(typeof setting.default, 'boolean');
  assert.ok(setting.label['zh-CN'] && setting.label.en);
}

// ---------- 数据完整性 ----------
assert.ok(RECIPES.length >= 8, 'at least 8 recipes');
assert.equal(new Set(RECIPES.map(recipe => recipe.id)).size, RECIPES.length);
for (const station of STATIONS) {
  const recipes = recipesOf(station.id);
  assert.ok(recipes.length >= 2, `${station.id} recipes`);
  assert.ok(recipes.some(recipe => recipe.level === 1), `${station.id} has a starter`);
  assert.ok(recipes.every(recipe => recipe.price > 0 && recipe.seconds > 0));
  assert.ok(recipes.every(recipe => recipe.level >= 1 && recipe.level <= MAX_LEVEL));
  assert.ok(UPGRADES[station.id]?.length === MAX_LEVEL - 1);
  assert.ok(UPGRADES[station.id].every(entry => entry.cost > 0));
}
assert.equal(new Set(GUESTS.map(guest => guest.id)).size, GUESTS.length);
assert.ok(GUESTS.every(guest => guest.favorite.length === 2 && guest.patience >= 90));
assert.equal(SEATS.length, MAX_SEATS);
assert.equal(SEAT_UPGRADES.length, MAX_SEATS - 2);
assert.deepEqual(SEAT_UPGRADES.map(entry => entry.seats), [3, 4]);
assert.equal(DECOR.length, 4);
assert.ok(DECOR.every(item => decorById.has(item.id) && item.cost > 0));

// ---------- 文案 ----------
const keys = Object.keys(catalogs.en).sort();
assert.deepEqual(Object.keys(catalogs['zh-CN']).sort(), keys);
for (const key of keys) {
  for (const locale of Object.keys(catalogs)) {
    assert.ok(typeof catalogs[locale][key] === 'string' && catalogs[locale][key].length > 0, `${locale}:${key}`);
    assert.deepEqual(
      [...catalogs[locale][key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort(),
      [...catalogs.en[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort(),
      `${locale}:${key}`,
    );
  }
}
for (const recipe of RECIPES) assert.ok(catalogs.en[`recipe_${recipe.id}`] && catalogs['zh-CN'][`recipe_${recipe.id}`]);
for (const station of STATIONS) assert.ok(catalogs.en[`station_${station.id}`]);
for (const guest of GUESTS) assert.ok(catalogs.en[`guest_${guest.id}`]);
for (const item of DECOR) assert.ok(catalogs.en[`decor_${item.id}`]);
for (const match of html.matchAll(/data-text="([^"]+)"/g)) assert.ok(catalogs.en[match[1]], match[1]);
for (const match of appSource.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) assert.ok(catalogs.en[match[1]], match[1]);
assert.equal(catalogs['zh-CN'].soundError.length > 0, true);

// ---------- 场景与交互标记 ----------
assert.equal((sceneSvg.match(/class="seat seat-/g) || []).length, SEATS.length);
for (const item of DECOR) assert.ok(sceneSvg.includes(`decor decor-${item.id}`), item.id);
assert.ok(html.includes('data-elya-hit="drag"'));
assert.ok(html.includes('data-elya-host-gestures="move scale-wheel"'));
assert.ok(html.includes('data-elya-hit="interactive"'));
const dragTags = [...html.matchAll(/<[^>]*data-elya-hit="drag"[^>]*>/g)].map(match => match[0]);
assert.equal(dragTags.length, 1, 'only the brand may drag the host window');
assert.ok(dragTags[0].includes('data-elya-host-gestures="move scale-wheel"'));
const gestureTags = [...html.matchAll(/<[^>]*data-elya-host-gestures="([^"]*)"[^>]*>/g)]
  .map(match => ({ tag: match[0], raw: match[1], gestures: match[1].trim() === '' ? [] : match[1].trim().split(/\s+/) }));
for (const entry of gestureTags) {
  assert.ok(!entry.raw.includes(','), `host gestures must be whitespace-separated: ${entry.raw}`);
  assert.ok(entry.gestures.every(gesture => ['move', 'scale-wheel', 'scale-hold'].includes(gesture)), entry.tag);
  if (entry.gestures.includes('move')) assert.ok(entry.tag.includes('class="brand"'), 'move only on the brand');
}
const sceneTag = html.match(/<section class="scene"[^>]*>/)?.[0] ?? '';
assert.ok(sceneTag.includes('data-elya-hit="interactive"'));
assert.ok(sceneTag.includes('data-elya-host-gestures="scale-wheel"'));
assert.ok(!sceneTag.includes('move'), 'scene must not move the host window');
assert.match(html, /id="shade"[^>]*data-elya-hit="interactive"/);
assert.match(html, /id="read-error"[^>]*data-elya-hit="interactive"/);
assert.match(html, /id="loading"[^>]*data-elya-hit="interactive"/);
assert.ok(css.includes('.shade {') && css.includes('.shade[hidden]'));
const bubbleRule = css.match(/\.guest-bubble\s*\{[^}]*\}/)?.[0] ?? '';
assert.ok(bubbleRule && !bubbleRule.includes('pointer-events'), 'order bubble stays clickable');
assert.match(appSource, /now - lastPurchaseAt < 700/);
assert.match(appSource, /dx \* dx \+ dy \* dy > 49/);
assert.ok(appSource.includes("addEventListener('pointercancel'"));
assert.ok(appSource.includes("addEventListener('lostpointercapture'"));
assert.ok(appSource.includes("addEventListener('blur'"));
assert.ok(appSource.includes('invalidateInteractionSurface'));
assert.ok(appSource.includes("dialog.addEventListener('toggle', updateShade)"));
assert.ok(appSource.includes('}, true);'), 'goal popover outside click is captured');
assert.ok(!/function purchase\(kind, id\) \{\s*if \(!state \|\| state\.paused\)/.test(appSource));
assert.ok(!/function claimDailyGoal\(\) \{\s*if \(!state \|\| state\.paused\)/.test(appSource));
for (const file of ['app.mjs', 'sim.mjs', 'data.mjs', 'scene.mjs', 'i18n.mjs']) {
  const source = await readFile(new URL(file, root), 'utf8');
  assert.ok(!/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|window\.parent|window\.top\b|\bfetch\s*\(|XMLHttpRequest|document\.cookie|electron/i.test(source), file);
}
assert.ok(!/https?:\/\//.test(appSource + css + html));
assert.ok(!/url\((?!data:)/.test(css));
assert.ok(appSource.includes('host.storage.get') && appSource.includes('host.storage.set'));

// ---------- 模拟自测 ----------
const t0 = Date.now();
let state = createState(t0);
assert.equal(state.coins, START_COINS);
assert.equal(state.seats, 2);
assert.equal(state.daily.goal, GOAL_GUESTS);
assert.equal(state.daily.reward, GOAL_REWARD);
assert.ok(START_COINS > 0 && DAILY_GIFT > 0);
const starters = RECIPES.filter(recipe => recipe.level === 1);
assert.ok(starters.length >= 4);
state.arrivalMs = 120000;

const first = spawnGuest(state, t0, () => 0.2);
assert.ok(first && first.price > 0 && first.patienceMs > 0);
assert.equal(first.seat, 0);
const second = spawnGuest(state, t0, () => 0.7);
assert.ok(second && second.seat === 1);
assert.equal(spawnGuest(state, t0, () => 0.4), null, 'seats are limited');
first.recipeId = 'americano'; first.price = 11;
second.recipeId = 'croissant'; second.price = 13;

const start = startJob(state, first.id, t0);
assert.ok(start.job && start.job.remainingMs > 0);
assert.equal(startJob(state, second.id, t0).error, undefined);
assert.equal(startJob(state, first.id, t0).error, 'already');
const patienceBefore = first.patienceMs;
advance(state, t0 + 3000, 3000);
assert.equal(first.patienceMs, patienceBefore, 'brewing keeps patience');
assert.ok(start.job.remainingMs > 0);

const secondJob = jobForCustomer(state, second.id);
advance(state, t0 + 20000, 17000);
assert.equal(start.job.remainingMs, 0);
assert.equal(secondJob.remainingMs, 0);

const coinsBefore = state.coins;
const served = serveCustomer(state, first.id, t0 + 20000);
assert.ok(served.total === served.price + served.tip);
assert.equal(state.coins, coinsBefore + served.total);
assert.equal(state.daily.served, 1);
assert.equal(state.totals.served, 1);
assert.equal(jobForCustomer(state, first.id), null);
assert.equal(serveCustomer(state, first.id, t0 + 20000).error, 'no-customer');

// 耐心耗尽：不扣金币、可理解地离开
state = createState(t0);
state.arrivalMs = 120000;
const lonely = spawnGuest(state, t0, () => 0.1);
const lonelyCoins = state.coins;
advance(state, t0 + 400_000, 400_000);
assert.equal(state.customers.includes(lonely), false);
assert.ok(state.totals.missed >= 1);
assert.equal(state.coins, lonelyCoins);

// 暂停冻结制作与耐心
state = createState(t0);
state.arrivalMs = 120000;
const pauser = spawnGuest(state, t0, () => 0.3);
pauser.recipeId = 'seasalt'; pauser.price = 14;
const pausedJob = startJob(state, pauser.id, t0).job;
const pausedPatience = pauser.patienceMs;
setPaused(state, true, t0 + 1000);
advance(state, t0 + 60_000, 59_000);
assert.equal(pausedJob.remainingMs, 5000);
assert.equal(pauser.patienceMs, pausedPatience);
setPaused(state, false, t0 + 60_000);
advance(state, t0 + 70_000, 10_000);
assert.equal(pausedJob.remainingMs, 0);
assert.ok(pauser.patienceMs < pausedPatience);

// 关窗恢复：制作按真实时间完成，客人耐心保留
state = createState(t0);
state.arrivalMs = 120000;
const sleeper = spawnGuest(state, t0, () => 0.5);
const sleeperJob = startJob(state, sleeper.id, t0).job;
state.customers[0].patienceMs = 70_000;
const snapshot = serialize(state, t0);
const restored = hydrate(snapshot, t0 + 120_000);
assert.ok(restored);
assert.equal(restored.state.customers[0].patienceMs, 70_000, 'patience freezes while closed');
assert.equal(jobForCustomer(restored.state, sleeper.id).remainingMs, 0, 'brew completes offline');
assert.ok(restored.report.ready >= 1);

// 暂停关窗：制作保持剩余时间
setPaused(state, true, t0 + 1000);
const pausedSnapshot = serialize(state, t0 + 1000);
const pausedRestore = hydrate(pausedSnapshot, t0 + 120_000);
assert.ok(pausedRestore);
assert.equal(jobForCustomer(pausedRestore.state, sleeper.id).remainingMs, sleeperJob.durationMs - 1000);
assert.equal(pausedRestore.state.paused, true);

// 损坏的存档必须被拒绝，而不是静默丢弃
assert.equal(hydrate({ ...snapshot, schema: 'other' }, t0), null);
assert.equal(hydrate({ ...snapshot, seats: 9 }, t0), null);
assert.equal(hydrate({ ...snapshot, customers: [{ ...snapshot.customers[0], guestId: 'ghost' }] }, t0), null);
assert.equal(hydrate({ ...snapshot, coins: -1 }, t0), null);

// 购买、余额与上限
state = createState(t0);
state.coins = 0;
assert.equal(buyUpgrade(state, 'espresso').error, 'coins');
assert.equal(state.coins, 0);
state.coins = 5000;
for (let level = 1; level < MAX_LEVEL; level += 1) assert.ok(buyUpgrade(state, 'espresso').level === level + 1);
assert.equal(buyUpgrade(state, 'espresso').error, 'max-level');
assert.equal(state.coins > 0, true);
assert.equal(buyDecor(state, 'lights').item.id, 'lights');
assert.equal(buyDecor(state, 'lights').error, 'owned');
assert.equal(buySeat(state).seats, 3);
assert.equal(buySeat(state).seats, 4);
assert.equal(buySeat(state).error, 'max-seats');
assert.ok(levelOf(state, 'espresso') === MAX_LEVEL && isUnlocked(state, recipeById.get('macchiato')));

// 每日目标与开门礼
state = createState(t0);
state.arrivalMs = 120000;
for (let index = 0; index < GOAL_GUESTS; index += 1) {
  assert.ok(state.customers.length < state.seats);
  const guest = spawnGuest(state, t0 + index, () => 0.3);
  assert.ok(guest);
  const job = startJob(state, guest.id, t0 + index).job;
  assert.ok(job);
  advance(state, t0 + index + job.durationMs + 1, job.durationMs + 1);
  const result = serveCustomer(state, guest.id, t0 + index + job.durationMs + 2);
  assert.ok(result.total > 0);
}
assert.equal(state.daily.served, GOAL_GUESTS);
const claimCoins = state.coins;
const claimed = claimGoal(state, t0);
assert.equal(claimed.reward, GOAL_REWARD);
assert.equal(state.coins, claimCoins + GOAL_REWARD);
assert.equal(claimGoal(state, t0).error, 'claimed');

const yesterday = localDate(t0 - 86_400_000);
const today = localDate(t0);
const dayState = createState(t0 - 86_400_000);
dayState.giftDate = yesterday;
dayState.daily.date = yesterday;
dayState.streak = { days: 4, lastDate: yesterday };
const daySnapshot = serialize(dayState, t0 - 86_400_000 + 5000);
const dayRestore = hydrate(daySnapshot, t0);
assert.ok(dayRestore.report.newDay);
assert.equal(dayRestore.report.gift, DAILY_GIFT);
assert.equal(dayRestore.state.coins, START_COINS + DAILY_GIFT);
assert.equal(dayRestore.state.streak.days, 5);
assert.equal(dayRestore.state.daily.date, today);
assert.equal(isYesterday(yesterday, today), true);
assert.equal(isYesterday('2000-01-01', today), false);
assert.equal(SAVE_KEY, 'starbay-cafe.save.v1');

// 初始资金与收入不构成死局：原料免费、售价为正、每日有赠送
assert.ok(START_COINS >= 0 && starters.every(recipe => recipe.price > 0));
assert.ok(RECIPES.every(recipe => !('cost' in recipe)));
assert.ok(DAILY_GIFT > 0);
assert.ok(UPGRADES.espresso[0].cost <= START_COINS + DAILY_GIFT + starters[0].price * 6);

const payload = {
  directory: fileURLToPath(root),
  recipes: RECIPES.length,
  stations: STATIONS.length,
  guests: GUESTS.length,
  decor: DECOR.length,
  seats: MAX_SEATS,
  locales: Object.keys(catalogs),
  localeKeys: keys.length,
  checks: ['manifest', 'assets', 'i18n-parity', 'data', 'timing', 'pause', 'offline-restore', 'invalid-save', 'economy', 'goal', 'daily-rollover'],
  network: 'none',
  permissions: [],
};
console.log(JSON.stringify(payload, null, 2));
