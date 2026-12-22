// Static and simulated checks for Bloom Match.
// Authored with TRAE / DeepSeek / DeepSeek-V4.1-Flash.

import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  SPECIAL,
  applyClear,
  applyGravity,
  createRun,
  findGroups,
  findHint,
  goalsMet,
  planGroups,
  planSpecialSwap,
  reshuffle,
  specialSwapKind,
  swapTiles,
} from '../engine.mjs';
import { LEVELS, LEVEL_COUNT, coversFor, mossCellCount } from '../levels.mjs';
import { catalogs } from '../i18n.mjs';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));

// ---------------------------------------------------------------- manifest
assert.equal(manifest.type, 'web-pet');
assert.equal(manifest.entry, 'index.html');
assert.equal(manifest.storageScope, 'instance');
assert.deepEqual(manifest.permissions, []);
assert(manifest.width >= 32 && manifest.width <= 4096);
assert(manifest.height >= 32 && manifest.height <= 4096);
const { viewport, visualScale } = manifest.presentation;
assert.equal(viewport.preferredWidth, manifest.width);
assert.equal(viewport.preferredHeight, manifest.height);
assert.equal(viewport.minWidth, viewport.preferredWidth);
assert.equal(viewport.maxWidth, viewport.preferredWidth);
assert.equal(viewport.minHeight, viewport.preferredHeight);
assert.equal(viewport.maxHeight, viewport.preferredHeight);
assert.equal(visualScale.owner, 'host');
assert(visualScale.min <= visualScale.default && visualScale.default <= visualScale.max);
for (const setting of manifest.settings) {
  assert(/^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/.test(setting.key));
  assert(['boolean', 'text', 'select', 'range'].includes(setting.type));
  assert(setting.label && typeof setting.label === 'object');
  for (const [locale, text] of Object.entries(setting.label)) {
    assert(catalogs[locale] || locale === 'zh-TW' || locale === 'zh-CN' || locale === 'en', locale);
    assert(text.length > 0 && text.length <= 120, `${setting.key}:${locale}`);
  }
}
assert(manifest.operationGuide.length >= 1 && manifest.operationGuide.length <= 16);
for (const guide of manifest.operationGuide) {
  for (const [locale, text] of Object.entries(guide)) {
    assert(['zh-CN', 'zh-TW', 'en'].includes(locale), locale);
    assert(text.length > 0 && text.length <= 160, `${locale}:${text.length}`);
  }
}
for (const path of [manifest.entry, manifest.preview, 'styles.css', 'app.mjs', 'engine.mjs', 'levels.mjs', 'art.mjs', 'i18n.mjs', 'audio.mjs', 'elya-mini-app.d.ts']) {
  assert(!path.includes('..') && !path.startsWith('/'), path);
  assert((await stat(new URL(path, root))).size > 0, path);
}
const preview = await readFile(new URL(manifest.preview, root));
assert(preview.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'preview is not a PNG');
const previewWidth = preview.readUInt32BE(16), previewHeight = preview.readUInt32BE(20);
assert(previewWidth >= manifest.width && previewHeight >= manifest.height, 'preview too small');
assert(Math.abs(previewWidth / previewHeight - manifest.width / manifest.height) < 0.01, 'preview aspect mismatch');
const html = await readFile(new URL(manifest.entry, root), 'utf8');
for (const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) await stat(new URL(match[1], root));

// ---------------------------------------------------------------- i18n keys
const keys = Object.keys(catalogs.en).sort();
for (const [locale, catalog] of Object.entries(catalogs)) {
  assert.deepEqual(Object.keys(catalog).sort(), keys, locale);
  for (const key of keys) {
    assert(catalog[key].length > 0, `${locale}:${key}`);
    assert.deepEqual(
      [...catalog[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort(),
      [...catalogs.en[key].matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort(),
      `${locale}:${key}`,
    );
  }
}

// ---------------------------------------------------------- referenced keys
const appSource = await readFile(new URL('app.mjs', root), 'utf8');
for (const match of appSource.matchAll(/\bt\('([a-zA-Z0-9_]+)'/g)) {
  assert(keys.includes(match[1]), `missing locale key: ${match[1]}`);
}
for (const match of html.matchAll(/data-(?:text|label)="([a-zA-Z0-9_]+)"/g)) {
  assert(keys.includes(match[1]), `missing markup key: ${match[1]}`);
}
const HOST_GESTURES = new Set(['move', 'scale-wheel', 'scale-hold']);
for (const match of html.matchAll(/data-elya-host-gestures="([^"]*)"/g)) {
  const raw = match[1].trim();
  assert(!raw.includes(','), 'host gestures must be space separated');
  const gestures = raw.split(/\s+/u).filter(Boolean);
  assert(gestures.every(gesture => HOST_GESTURES.has(gesture)), `invalid host gesture: ${raw}`);
  assert(new Set(gestures).size === gestures.length, `duplicate host gesture: ${raw}`);
}

// ------------------------------------------------------------- source hygiene
for (const file of ['app.mjs', 'engine.mjs', 'levels.mjs', 'art.mjs', 'i18n.mjs', 'audio.mjs']) {
  const text = await readFile(new URL(file, root), 'utf8');
  assert(!/\blocalStorage\b|\bsessionStorage\b|window\.parent|\belectron\b|\bfetch\s*\(/.test(text), file);
}
const css = await readFile(new URL('styles.css', root), 'utf8');
assert(!/https?:\/\//.test(css.replace(/url\("data:[^"]+"\)/g, '')), 'css external urls');

// ---------------------------------------------------------------- level data
assert.equal(LEVEL_COUNT, LEVELS.length);
assert(LEVELS.length >= 20);
const ids = new Set();
for (const [index, level] of LEVELS.entries()) {
  assert.equal(level.id, index + 1);
  assert(!ids.has(level.id));
  ids.add(level.id);
  assert(level.moves >= 12 && level.moves <= 60, `moves:${level.id}`);
  assert(level.types >= 4 && level.types <= 6);
  assert(level.collect || level.moss, `goal:${level.id}`);
  for (const goal of level.collect || []) {
    assert(goal.type >= 0 && goal.type < level.types);
    assert(goal.count > 0);
  }
  if (level.moss) {
    assert(level.moss.layer >= 1 && level.moss.layer <= 3);
    assert(mossCellCount(level) > 0);
  }
}

// ------------------------------------------------------------- level solving
function resolveBoard(state) {
  for (let guard = 0; guard < 60; guard++) {
    const groups = findGroups(state);
    if (!groups.length) return guard;
    const plan = planGroups(state, groups, []);
    applyClear(state, plan.cells, plan.spawns);
    applyGravity(state);
  }
  throw new Error('RESOLUTION_DID_NOT_SETTLE');
}

function playLevel(level, seed) {
  const state = createRun(level, seed, coversFor);
  assert.equal(findGroups(state).length, 0, `initial match:${level.id}`);
  assert(findHint(state, level), `initial dead board:${level.id}`);
  let moves = 0;
  let shuffles = 0;
  while (moves < level.moves && !goalsMet(state, level)) {
    let hint = findHint(state, level);
    if (!hint) {
      assert(reshuffle(state), `reshuffle failed:${level.id}`);
      assert(findHint(state), `still dead after reshuffle:${level.id}`);
      shuffles += 1;
      hint = findHint(state, level);
    }
    const a = { ...hint.a }, b = { ...hint.b };
    const tileA = state.board[a.r][a.c];
    const tileB = state.board[b.r][b.c];
    assert(tileA && tileB, 'empty hint cell');
    const kind = specialSwapKind(tileA, tileB);
    swapTiles(state, a, b);
    if (kind) {
      const plan = planSpecialSwap(state, a, b, b.r * state.cols + b.c);
      assert(plan, 'special plan missing');
      applyClear(state, plan.cells, []);
      applyGravity(state);
    } else {
      assert(findGroups(state).length > 0, `hint without match:${level.id}`);
    }
    resolveBoard(state);
    state.movesLeft -= 1;
    moves += 1;
  }
  return {
    levelId: level.id,
    won: goalsMet(state, level),
    moves,
    movesLeft: state.movesLeft,
    shuffles,
    collect: state.collect,
    mossLeft: state.mossTotal - state.mossCleared,
  };
}

const report = [];
let hardFailures = 0;
for (const level of LEVELS) {
  const seeds = [17, 101, 977, 4241, 65537];
  const runs = seeds.map(seed => playLevel(level, seed + level.id * 37));
  const wins = runs.filter(run => run.won).length;
  const bestMoves = Math.min(...runs.map(run => run.moves));
  const avgLeft = runs.filter(run => run.won).reduce((sum, run) => sum + run.movesLeft, 0) / Math.max(1, wins);
  report.push({ level: level.id, wins: `${wins}/${seeds.length}`, bestMoves, avgLeft: Math.round(avgLeft), left: runs.map(run => run.movesLeft) });
  if (wins === 0) hardFailures += 1;
}

// --------------------------------------------------------------- output
const result = {
  directory: fileURLToPath(root),
  manifest: 'valid',
  files: 'present',
  localeKeys: keys.length,
  guideEntries: manifest.operationGuide.length,
  preview: `${previewWidth}x${previewHeight}`,
  levels: LEVEL_COUNT,
  levelsWithoutGreedyWin: hardFailures,
  greedy: report,
};
console.log(JSON.stringify(result, null, 2));
if (hardFailures > 0) process.exitCode = 1;
