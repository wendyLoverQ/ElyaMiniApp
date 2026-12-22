// 静态自检：manifest 约束、资源完整性、文案键与插值、关卡可解性与难度、禁用 API。
// 用法：node tools/check.mjs   编写：TRAE / DeepSeek / DeepSeek-V4.1-Flash

import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chapters, levels, totalLevels } from '../levels.mjs';
import {
  analyze, armCount, hintFor, isRotatable, normalizeLevel, starsFor, startRotations, levelMechanics,
} from '../engine.mjs';
import { catalogs } from '../i18n.mjs';

const root = new URL('../', import.meta.url);
const read = (name) => readFile(new URL(name, root), 'utf8');
const exists = async (name) => (await stat(new URL(name, root))).size > 0;

const manifest = JSON.parse(await read('manifest.json'));

/* ------------------------------------------------------------ manifest */

assert.equal(manifest.type, 'web-pet');
assert.equal(typeof manifest.title, 'string');
assert.equal(manifest.entry, 'index.html');
assert.ok(manifest.entry.endsWith('.html') && !manifest.entry.startsWith('/') && !manifest.entry.includes('..'));
assert.ok(Number.isInteger(manifest.width) && manifest.width >= 32 && manifest.width <= 4096);
assert.ok(Number.isInteger(manifest.height) && manifest.height >= 32 && manifest.height <= 4096);
assert.ok(['resource', 'instance'].includes(manifest.storageScope));
assert.deepEqual(manifest.permissions, []);
assert.ok(/\.(png|jpg|jpeg|webp|gif|bmp)$/i.test(manifest.preview));

const { viewport, visualScale } = manifest.presentation;
assert.ok(viewport.preferredWidth >= 32 && viewport.preferredHeight >= 32);
assert.ok(viewport.minWidth >= 32 && viewport.maxWidth <= 4096);
assert.ok(['none', 'both'].includes(viewport.resize));
assert.ok(['free', 'preserve'].includes(viewport.aspectRatio));
assert.ok(['none', 'host', 'app'].includes(visualScale.owner));
assert.ok(visualScale.min <= visualScale.default && visualScale.default <= visualScale.max);
assert.ok(visualScale.gestures.every((gesture) => ['scale-wheel', 'scale-hold'].includes(gesture)));

const locales = ['zh-CN', 'zh-TW', 'en', 'es', 'ja', 'ko', 'ru', 'de', 'fr', 'pt-BR', 'pl', 'tr', 'th', 'uk', 'ar', 'bg', 'cs', 'da', 'nl', 'fi', 'el', 'hu', 'id', 'it', 'ms', 'no', 'pt-PT', 'ro', 'es-419', 'sv', 'vi', 'hi', 'bn', 'ta', 'te', 'mr', 'ur', 'fa', 'he', 'fil'];
const settingKeys = new Set();
for (const setting of manifest.settings) {
  assert.match(setting.key, /^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/);
  assert.ok(!settingKeys.has(setting.key), `duplicate setting ${setting.key}`);
  settingKeys.add(setting.key);
  const labels = typeof setting.label === 'string' ? [setting.label] : Object.values(setting.label);
  assert.ok(labels.length >= 1 && labels.every((text) => text.length >= 1 && text.length <= 120));
  if (typeof setting.label === 'object') assert.ok(Object.keys(setting.label).every((locale) => locales.includes(locale)));
  assert.ok(['boolean', 'text', 'select', 'range'].includes(setting.type));
}
const contrast = manifest.settings.find((setting) => setting.key === 'contrast');
assert.ok(contrast.options.some((option) => option.value === contrast.default));

assert.ok(Array.isArray(manifest.operationGuide));
assert.ok(manifest.operationGuide.length >= 1 && manifest.operationGuide.length <= 16);
for (const entry of manifest.operationGuide) {
  const texts = typeof entry === 'string' ? [entry] : Object.values(entry);
  assert.ok(texts.every((text) => typeof text === 'string' && text.length >= 1 && text.length <= 160));
  if (typeof entry === 'object') assert.ok(Object.keys(entry).every((locale) => locales.includes(locale)));
}

/* ------------------------------------------------------------ 资源 */

const assets = [
  manifest.entry, manifest.preview, 'styles.css', 'app.mjs', 'engine.mjs', 'i18n.mjs',
  'storage.mjs', 'levels.mjs', 'elya-mini-app.d.ts', 'README.md',
];
for (const asset of assets) {
  assert.ok(!asset.includes('..') && !asset.startsWith('/'), asset);
  assert.ok(await exists(asset), `missing ${asset}`);
}

const html = await read('index.html');
for (const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) {
  assert.ok(await exists(match[1]), `missing ${match[1]}`);
}
assert.ok(html.includes('data-elya-hit="drag"'));
assert.ok(html.includes('data-elya-hit="interactive"'));

const preview = await readFile(new URL(manifest.preview, root));
assert.equal(preview.subarray(1, 4).toString('ascii'), 'PNG');
const previewWidth = preview.readUInt32BE(16);
const previewHeight = preview.readUInt32BE(20);
assert.ok(previewWidth >= 320 && previewHeight >= 320);

/* ------------------------------------------------------------ 文案 */

const baseKeys = Object.keys(catalogs.en).sort();
assert.ok(baseKeys.length > 40);
for (const [locale, catalog] of Object.entries(catalogs)) {
  assert.deepEqual(Object.keys(catalog).sort(), baseKeys, locale);
  for (const key of baseKeys) {
    assert.ok(typeof catalog[key] === 'string' && catalog[key].length > 0, `${locale}:${key}`);
    assert.deepEqual(
      [...catalog[key].matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(),
      [...catalogs.en[key].matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort(),
      `${locale}:${key} placeholders`,
    );
  }
}

/* ------------------------------------------------------------ 关卡 */

assert.ok(totalLevels >= 30, `expected at least 30 levels, got ${totalLevels}`);
assert.equal(levels.length, totalLevels);
assert.deepEqual(levels.map((level) => level.id), Array.from({ length: totalLevels }, (_, index) => index + 1));
assert.equal(new Set(chapters.map((chapter) => chapter.id)).size, chapters.length);
for (const chapter of chapters) {
  assert.ok(chapter.name['zh-CN'] && chapter.name.en && chapter.note['zh-CN'] && chapter.note.en);
  assert.ok(levels.some((level) => level.chapter === chapter.id), `chapter ${chapter.id} empty`);
}

let previousPar = 0;
let previousSize = 0;
const report = [];
for (const raw of levels) {
  const level = normalizeLevel(raw);
  assert.equal(level.cells.length, level.size * level.size);
  assert.ok(level.size >= 4 && level.size <= 7);
  assert.ok(level.sinks.length >= 1 && level.sinks.length <= 4);
  assert.ok(level.sinks.includes(level.source) === false);
  assert.ok(level.cells.every((cell) => (cell.arms & ~15) === 0 && cell.fixed <= 1 && cell.startRotation <= 3));

  const start = startRotations(level);
  const design = analyze(level, level.cells.map(() => 0));
  const initial = analyze(level, start);
  assert.ok(design.solved, `level ${level.id} design must solve`);
  assert.equal(design.leaks.length, 0);
  assert.equal(design.sinks.filter((sink) => sink.lit).length, level.sinks.length);
  assert.ok(!initial.solved, `level ${level.id} must not start solved`);
  assert.ok(initial.leaks.length <= 4);
  assert.ok(hintFor(level, start), `level ${level.id} needs a hint`);

  let par = 0;
  for (let index = 0; index < level.cells.length; index++) {
    const cell = level.cells[index];
    if (cell.arms === 0) continue;
    if (index === level.source) {
      assert.equal(armCount(cell.arms), 1);
      assert.equal(cell.startRotation, 0, 'source starts aimed at the designed route');
      continue;
    }
    if (level.sinks.includes(index)) {
      assert.equal(armCount(cell.arms), 1);
    } else {
      assert.ok(armCount(cell.arms) >= 2 && armCount(cell.arms) <= 3, `level ${level.id} cell ${index}`);
    }
    if (!cell.fixed) {
      par += Math.min(cell.startRotation, 4 - cell.startRotation);
    }
  }
  assert.equal(par, level.par, `level ${level.id} par`);
  assert.equal(starsFor(level, level.par, 0), 3);
  assert.ok(par >= 2);
  assert.ok(par >= previousPar, `par must not decrease at level ${level.id}`);
  previousPar = par;
  assert.ok(level.size >= previousSize, `grid must not shrink at level ${level.id}`);
  previousSize = level.size;

  const mechanics = levelMechanics(level);
  if (level.sinks.length > 1) assert.ok(mechanics.branch, `level ${level.id} needs a branch piece`);
  for (const index of level.sinks) {
    assert.equal(armCount(level.cells[index].arms), 1);
  }
  const rotatable = level.cells.filter((cell, index) => cell.arms !== 0 && cell.fixed === 0 && index !== level.source);
  assert.ok(rotatable.length >= 3);
  assert.ok(isRotatable(level, level.source));

  report.push({
    id: level.id, size: level.size, sinks: level.sinks.length,
    pieces: level.cells.filter((cell) => cell.arms !== 0).length,
    fixed: level.cells.filter((cell) => cell.fixed === 1).length,
    par, startLit: initial.litCount, startLeaks: initial.leaks.length,
  });
}

/* ------------------------------------------------------------ 运行时代码约束 */

for (const file of ['app.mjs', 'storage.mjs', 'engine.mjs', 'i18n.mjs', 'levels.mjs']) {
  const text = await read(file);
  assert.ok(!/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/.test(text), `${file} must not use browser storage`);
  assert.ok(!/\bfetch\s*\(|\bXMLHttpRequest\b/.test(text), `${file} must not fetch`);
  assert.ok(!/window\.parent|\belectron\b|\brequire\s*\(/.test(text), `${file} must not touch host internals`);
}
const storageText = await read('storage.mjs');
assert.ok(storageText.includes('host.storage.get') && storageText.includes('host.storage.set'));

const appText = await read('app.mjs');
assert.ok(appText.includes('whenReady'));
assert.ok(appText.includes('onLocaleChange'));
assert.ok(appText.includes('aria-busy'));
assert.ok(appText.includes('storage.memoryOnly'));

/* ------------------------------------------------------------ 输出 */

console.log(JSON.stringify({
  directory: fileURLToPath(root),
  manifest: { width: manifest.width, height: manifest.height, storageScope: manifest.storageScope, permissions: manifest.permissions.length },
  preview: { width: previewWidth, height: previewHeight, bytes: preview.length },
  locales: Object.keys(catalogs),
  localeKeys: baseKeys.length,
  levels: report.length,
  chapters: chapters.length,
  par: report.map((row) => row.par),
  fixed: report.reduce((sum, row) => sum + row.fixed, 0),
  designSolvable: true,
  startsUnsolved: true,
  checks: 'passed',
}, null, 2));
