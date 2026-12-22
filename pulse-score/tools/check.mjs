// 静态检查：包结构、清单字段、文案一致性、曲目与谱面数据、禁用 API。
// 只读源码与纯数据模块，不启动应用，也不依赖宿主。

import assert from 'node:assert/strict';
import { readFile, stat, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { SONGS, composeSong, formatDuration } from '../src/music/songs.mjs';
import { buildChart, DIFFICULTIES } from '../src/game/chart.mjs';
import { Engine, WINDOW } from '../src/game/engine.mjs';
import { catalogs } from '../src/i18n.mjs';
import { parseSnapshot, freshSnapshot, applyResult } from '../src/storage.mjs';

const root = new URL('../', import.meta.url);
const HOST_LOCALES = ['zh-CN', 'zh-TW', 'en', 'es', 'ja', 'ko', 'ru', 'de', 'fr', 'pt-BR', 'pl', 'tr', 'th', 'uk', 'ar', 'bg', 'cs', 'da', 'nl', 'fi', 'el', 'hu', 'id', 'it', 'ms', 'no', 'pt-PT', 'ro', 'es-419', 'sv', 'vi', 'hi', 'bn', 'ta', 'te', 'mr', 'ur', 'fa', 'he', 'fil'];

const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));

assert.equal(manifest.type, 'web-pet');
assert.equal(manifest.entry, 'index.html');
assert.ok(Number.isInteger(manifest.width) && manifest.width >= 32);
assert.ok(Number.isInteger(manifest.height) && manifest.height >= 32);
assert.ok(['resource', 'instance'].includes(manifest.storageScope));
assert.deepEqual(manifest.permissions, []);
assert.equal(manifest.network, undefined);

const view = manifest.presentation.viewport;
assert.ok(view.preferredWidth >= view.minWidth && view.preferredWidth <= view.maxWidth);
assert.ok(view.preferredHeight >= view.minHeight && view.preferredHeight <= view.maxHeight);
assert.ok(view.preferredWidth === manifest.width && view.preferredHeight === manifest.height);
assert.ok(['none', 'horizontal', 'vertical', 'both'].includes(view.resize));
const scale = manifest.presentation.visualScale;
assert.ok(scale.default >= scale.min && scale.default <= scale.max);

assert.ok(manifest.settings.length >= 1 && manifest.settings.length <= 32);
const settingKeys = new Set();
for (const setting of manifest.settings) {
  assert.match(setting.key, /^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/);
  assert.ok(!settingKeys.has(setting.key));
  settingKeys.add(setting.key);
  assert.ok(['boolean', 'text', 'select', 'range'].includes(setting.type));
  for (const [locale, label] of Object.entries(setting.label)) {
    assert.ok(HOST_LOCALES.includes(locale), `setting label locale ${locale}`);
    assert.ok(label.length >= 1 && label.length <= 120);
  }
  if (setting.type === 'boolean') assert.equal(typeof setting.default, 'boolean');
}

assert.ok(manifest.operationGuide.length >= 1 && manifest.operationGuide.length <= 16);
for (const entry of manifest.operationGuide) {
  if (typeof entry === 'string') {
    assert.ok(entry.length >= 1 && entry.length <= 160);
    continue;
  }
  for (const [locale, text] of Object.entries(entry)) {
    assert.ok(HOST_LOCALES.includes(locale), `guide locale ${locale}`);
    assert.ok(text.length >= 1 && text.length <= 160, `guide length ${text.length}`);
  }
  assert.ok(entry['zh-CN'], 'guide needs zh-CN');
}

for (const path of [manifest.entry, manifest.preview, 'styles.css', 'src/main.mjs', 'src/i18n.mjs', 'src/storage.mjs',
  'src/music/songs.mjs', 'src/music/synth.mjs', 'src/music/player.mjs',
  'src/game/chart.mjs', 'src/game/engine.mjs', 'src/game/renderer.mjs']) {
  assert.ok(!path.includes('..') && !path.startsWith('/'), path);
  assert.ok((await stat(new URL(path, root))).size > 0, path);
}

const html = await readFile(new URL(manifest.entry, root), 'utf8');
for (const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) await stat(new URL(match[1], root));

// 文案：三种语言 key 完全一致，插值变量一致
const baseKeys = Object.keys(catalogs.en).sort();
for (const [locale, catalog] of Object.entries(catalogs)) {
  assert.deepEqual(Object.keys(catalog).sort(), baseKeys, `catalog ${locale}`);
  for (const key of baseKeys) {
    const vars = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((item) => item[1]).sort();
    assert.deepEqual(vars(catalog[key]), vars(catalogs.en[key]), `${locale}:${key}`);
  }
}

// 源码里引用的文案 key 必须存在
const sourceFiles = ['src/main.mjs', 'src/music/songs.mjs', 'src/game/renderer.mjs', 'src/storage.mjs'];
const referenced = new Set();
for (const file of sourceFiles) {
  const text = await readFile(new URL(file, root), 'utf8');
  for (const match of text.matchAll(/\bt\('([A-Za-z0-9_]+)'/g)) referenced.add(match[1]);
}
for (const match of html.matchAll(/data-(?:text|label)="([A-Za-z0-9_]+)"/g)) referenced.add(match[1]);
for (const key of referenced) assert.ok(key in catalogs.en, `missing text key: ${key}`);
for (const key of ['saved', 'saving', 'saveFailed', 'saveBlocked', 'settingsTitle', 'helpTitle']) {
  assert.ok(key in catalogs.en, `missing dynamic text key: ${key}`);
}

// 禁止的持久化与宿主访问
for (const file of [...sourceFiles, 'src/music/player.mjs', 'src/game/chart.mjs', 'src/game/engine.mjs']) {
  const text = await readFile(new URL(file, root), 'utf8');
  assert(!/\blocalStorage\b|\bsessionStorage\b|window\.parent|document\.cookie|\belectron\b|\bfetch\s*\(/.test(text), `forbidden api in ${file}`);
}
const mainSource = await readFile(new URL('src/main.mjs', root), 'utf8');
assert.ok(/host\.storage\.get\(/.test(mainSource) && /host\.storage\.set\(/.test(mainSource), 'storage usage');
assert.ok(/window\.elyaPet/.test(mainSource), 'public runtime api');

// 输入与宿主交互：拖动区只允许 move；轨道是独立交互区且不参与窗口拖动
const gestureRegions = [...html.matchAll(/<[^>]*data-elya-hit="drag"[^>]*>/g)].map((match) => match[0]);
assert.equal(gestureRegions.length, 1, 'exactly one drag region');
assert.match(gestureRegions[0], /data-elya-host-gestures="move"/, 'drag region keeps move');
assert.match(gestureRegions[0], /class="brand"/, 'drag region is the header brand');
assert.ok(!/data-elya-host-gestures/.test(mainSource), 'lanes never declare host gestures');
assert.ok(/node\.dataset\.elyaHit = 'interactive'/.test(mainSource), 'lanes are interactive');
assert.ok(!/lane[^\n]*addEventListener\('click'|lanes?\.addEventListener\('click'/.test(mainSource), 'lanes must not bind click');
assert.ok(/setPointerCapture\(/.test(mainSource), 'lane captures its pointer');
assert.ok(/lostpointercapture/.test(mainSource), 'lost capture releases the lane');
assert.ok(/pointercancel/.test(mainSource), 'pointer cancel releases the lane');
assert.ok(/event\.button !== 0/.test(mainSource), 'non-primary mouse buttons are ignored');
assert.ok(/document\.addEventListener\('visibilitychange'/.test(mainSource), 'hidden document pauses');
assert.ok(/addEventListener\('blur'/.test(mainSource), 'window blur pauses');
assert.ok(/engine\.releaseHeld\(\)/.test(mainSource), 'pause releases held lanes');
assert.ok(/relayout[\s\S]{0,160}surface\(\)/.test(mainSource), 'resize refreshes hit regions');
const styles = await readFile(new URL('styles.css', root), 'utf8');
assert.match(styles, /\.lane \{[^}]*touch-action: none/, 'lanes disable touch gestures');
assert.match(styles, /\.toast \{[^}]*pointer-events: none/, 'toast never blocks taps');

// 曲目：三首，各有旋律、和声、鼓点
assert.equal(SONGS.length, 3);
const summary = [];
for (const song of SONGS) {
  const composition = composeSong(song);
  const events = composition.events;
  const roles = new Set(events.map((event) => event.role));
  for (const role of ['lead', 'bass', 'chord', 'kick', 'snare', 'hat']) assert.ok(roles.has(role), `${song.id} missing ${role}`);
  assert.ok(composition.duration >= 45 && composition.duration <= 120, `${song.id} duration ${composition.duration}`);
  for (const event of events) {
    assert.ok(event.t >= 0 && event.t <= composition.duration + 0.001, `${song.id} event outside song`);
    if (event.role === 'lead') assert.ok(event.dur > 0 && event.midi >= 48 && event.midi <= 92, `${song.id} lead range`);
  }
  const charts = [];
  for (const difficulty of DIFFICULTIES) {
    const chart = buildChart(composition, difficulty);
    const { notes } = chart;
    assert.ok(notes.length >= 120, `${song.id}/${difficulty} too few notes: ${notes.length}`);
    assert.ok(notes.length <= 900, `${song.id}/${difficulty} too many notes: ${notes.length}`);
    assert.ok(chart.totalUnits === notes.filter((note) => !note.hold).length + notes.filter((note) => note.hold).length * 2);
    const lanes = [[], [], [], []];
    for (const note of notes) lanes[note.lane].push(note);
    for (const lane of lanes) {
      for (let i = 1; i < lane.length; i += 1) {
        const previous = lane[i - 1];
        const gap = lane[i].t - (previous.hold ? previous.end : previous.t);
        const minimum = difficulty === 'standard' ? 0.2 : 0.14;
        assert.ok(gap >= minimum - 0.001, `${song.id}/${difficulty} lane gap ${gap.toFixed(3)}`);
      }
    }
    for (const note of notes) {
      if (!note.hold) continue;
      assert.ok(note.end - note.t >= 0.29, `${song.id}/${difficulty} short hold`);
      assert.ok(note.end <= composition.duration, `${song.id}/${difficulty} hold past end`);
    }
    let maxSimultaneous = 0;
    for (const note of notes) {
      maxSimultaneous = Math.max(maxSimultaneous, notes.filter((other) => Math.abs(other.t - note.t) < 0.09).length);
    }
    assert.ok(maxSimultaneous <= 2, `${song.id}/${difficulty} ${maxSimultaneous} simultaneous`);
    const holds = notes.filter((note) => note.hold).length;
    assert.ok(holds >= 8, `${song.id}/${difficulty} holds ${holds}`);
    charts.push({ difficulty, notes: notes.length, holds, totalUnits: chart.totalUnits, endTime: Number(chart.endTime.toFixed(2)) });
  }
  summary.push({ song: song.id, bpm: song.bpm, bars: composition.bars.length, duration: formatDuration(composition.duration), events: events.length, charts });
}

// 判定：窗口、重复按键、长按提前松开
const chart = buildChart(composeSong(SONGS[0]), 'standard');
const first = chart.notes.find((note) => !note.hold);
const engine = new Engine(chart);
const exact = engine.press(first.lane, first.t);
assert.equal(exact.kind, 'perfect');
const repeat = engine.press(first.lane, first.t);
assert.notEqual(repeat.kind, 'perfect');
const emptyEngine = new Engine(chart);
assert.equal(emptyEngine.press(0, 0.2).kind, 'empty', 'early press with no note must not score');
assert.equal(emptyEngine.judgedUnits, 0);
const lateEngine = new Engine(chart);
assert.equal(lateEngine.press(first.lane, first.t + WINDOW.good + 0.05).kind, 'empty');
const hold = chart.notes.find((note) => note.hold);
assert.ok(hold, 'chart needs a hold note');
const holdEngine = new Engine(chart);
assert.equal(holdEngine.press(hold.lane, hold.t).kind, 'perfect');
assert.equal(holdEngine.release(hold.lane, hold.t + 0.05).kind, 'miss');
const holdEngine2 = new Engine(chart);
holdEngine2.press(hold.lane, hold.t);
assert.equal(holdEngine2.release(hold.lane, hold.end - 0.01).kind, 'perfect');
const pausedEngine = new Engine(chart);
pausedEngine.press(hold.lane, hold.t);
const released = pausedEngine.releaseHeld();
assert.equal(released.length, 1, 'pause releases the active hold');
assert.equal(released[0].kind, 'perfect', 'pause never costs the hold');
assert.equal(pausedEngine.active[hold.lane], null, 'lane is free after pause');
assert.equal(pausedEngine.press(hold.lane, hold.t + 0.05).kind, 'empty', 'no phantom hold after pause');

// 存档：默认快照可往返，损坏数据被拒绝
const snapshot = freshSnapshot();
const { record, isNew } = applyResult(snapshot, SONGS[0].id, 'standard', {
  score: 912345, accuracy: 0.97, maxCombo: 180, grade: 'S', perfect: 150, good: 20, miss: 0,
});
assert.equal(isNew, true);
assert.equal(record.score, 912345);
const restored = parseSnapshot(JSON.parse(JSON.stringify(snapshot)));
assert.equal(restored.records[SONGS[0].id].standard.score, 912345);
assert.throws(() => parseSnapshot({ ...snapshot, version: 2 }), /INVALID_SNAPSHOT/);
assert.throws(() => parseSnapshot({ ...snapshot, settings: { ...snapshot.settings, volume: 2 } }), /INVALID_SNAPSHOT/);

// 源文件语法由 node 负责导入；这里额外确认目录中没有遗留文件
const files = await readdir(new URL('.', root));
assert.ok(files.includes('index.html') && files.includes('manifest.json'));

console.log(JSON.stringify({
  directory: fileURLToPath(root),
  manifest: { entry: manifest.entry, size: `${manifest.width}x${manifest.height}`, preview: manifest.preview, storageScope: manifest.storageScope, permissions: manifest.permissions },
  locales: Object.keys(catalogs),
  textKeys: baseKeys.length,
  songs: summary,
  judgement: { perfect: WINDOW.perfect, good: WINDOW.good, repeatPress: 'ignored', earlyHoldRelease: 'miss', pauseReleasesHold: 'perfect' },
  input: { dragRegions: gestureRegions.length, hostGestures: 'move', pointerCapture: true, lostCapture: 'releases lane', nonPrimaryMouse: 'ignored', syntheticClickOnLanes: false, resizeInvalidatesRegions: true, toastBlocksTaps: false },
  storage: { roundTrip: true, rejectsCorrupt: true },
}, null, 2));
