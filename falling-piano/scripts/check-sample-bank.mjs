import assert from 'node:assert/strict';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {SampleBank} from '../src/sample-bank.js';

// Entirely synthetic: no packaged assets, network, DOM or AudioContext constructor.
const MANIFEST_URL = './audio/samples.json';
const PCM_BYTES = 8 * 2 * 4;
const KINDS = ['attack', 'hammer', 'resonance-soft', 'resonance-loud', 'resonance-extra', 'pedal-down', 'pedal-up'];

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}

function fixture() {
  // Deliberately nonuniform source zones, including the wide first and last layers.
  const highs = [26, 87, 127];
  const velocityLayers = highs.map((high, i) => ({layer: i + 1, low: i ? highs[i - 1] + 1 : 1, high}));
  const samples = [];
  const add = (id, kind, fields = {}) => samples.push({id, kind, ...fields,
    file: `audio/salamander/${id.replaceAll(':', '-')}.mp3`});
  for (let layer = 1; layer <= 3; layer++) {
    for (let pitch = 21; pitch <= 108; pitch += 3) {
      add(`attack:${layer}:${pitch}`, 'attack', {pitch, layer, level: 1, gainDb: -3, rtDecay: 6, velocityTrack: 100,
        tuneCents: 0.5, releaseSeconds: 3, sourceTrimFrames: 1500});
    }
  }
  for (let pitch = 21; pitch <= 108; pitch++) add(`hammer:${pitch}`, 'hammer', {pitch});
  for (const kind of ['resonance-soft', 'resonance-loud', 'resonance-extra']) {
    for (let pitch = 21; pitch <= 87; pitch += 3) add(`${kind}:${pitch}`, kind, {pitch});
  }
  for (const kind of ['pedal-down', 'pedal-up']) {
    for (let variant = 1; variant <= 2; variant++) add(`${kind}:${variant}`, kind, {variant});
  }
  return {version: 3, velocityLayers, samples};
}

function bufferFor(id, length = 8, numberOfChannels = 2) {
  // duration is intentionally unrelated to the footprint calculation.
  return {id, length, numberOfChannels, duration: 999};
}

function responseFor(descriptor) {
  return {ok: true, arrayBuffer: async () => new TextEncoder().encode(descriptor.id).buffer};
}

function rig({manifest = fixture(), maxBytes = 192 * 1024 * 1024, concurrency = 4, fetchSample, decode} = {}) {
  const requests = [], decodes = [];
  const byFile = new Map(manifest.samples.map(item => [item.file, item]));
  let closes = 0;
  const context = {
    state: 'running',
    async decodeAudioData(data) {
      const id = new TextDecoder().decode(data);
      decodes.push(id);
      return decode ? decode(id) : bufferFor(id);
    },
    close() { closes++; },
  };
  const fetchImpl = async (url, {signal}) => {
    requests.push({url, signal});
    assert.ok(signal instanceof AbortSignal);
    if (url === MANIFEST_URL) return {ok: true, json: async () => manifest};
    const descriptor = byFile.get(url);
    assert.ok(descriptor, `unexpected asset URL: ${url}`);
    return fetchSample ? fetchSample(descriptor, signal) : responseFor(descriptor);
  };
  const bank = new SampleBank({fetchImpl, maxBytes, concurrency});
  return {bank, manifest, context, requests, decodes, closes: () => closes,
    assetRequests: () => requests.filter(item => item.url !== MANIFEST_URL)};
}

async function ready(options) {
  const value = rig(options);
  await value.bank.init();
  value.bank.attachContext(value.context);
  return value;
}

async function selectionAndInitialization() {
  const manifest = fixture();
  manifest.samples.reverse();
  manifest.velocityLayers.reverse();
  const value = rig({manifest});
  const {bank} = value;
  assert.equal(bank.decodedBytes, 0);
  assert.equal(bank.get('attack:1:21'), undefined);
  assert.equal(bank.has('attack:1:21'), false);
  assert.throws(() => bank.select(60, 90), /init/);
  assert.throws(() => bank.setWindow([]), /init/);
  const initialization = bank.init();
  assert.equal(bank.init(), initialization);
  assert.equal(await initialization, bank);
  assert.equal(bank.init(), initialization);
  assert.equal(value.requests.length, 1, 'metadata is fetched once');
  assert.equal(value.assetRequests().length, 0, 'init must remain lazy');
  assert.equal(value.decodes.length, 0);
  assert.equal(bank.manifest.version, 3);
  assert.equal(bank.samples.length, 251);
  assert.equal(bank.byId.size, 251);
  assert.deepEqual([...bank.byKind.keys()], KINDS);
  assert.ok(Object.isFrozen(bank.samples));
  assert.ok(Object.isFrozen(bank.manifest.velocityLayers));
  for (let pitch = 21; pitch <= 108; pitch++) {
    for (let velocity = 1; velocity <= 127; velocity++) {
      const zone = manifest.velocityLayers.find(item => item.low <= velocity && velocity <= item.high);
      const root = 21 + 3 * Math.round((pitch - 21) / 3);
      const attack = bank.select(pitch, velocity);
      assert.equal(attack.kind, 'attack');
      assert.equal(attack.pitch, root, `root at ${pitch}/${velocity}`);
      assert.equal(attack.layer, zone.layer, `source zone at ${pitch}/${velocity}`);
      assert.equal(attack, bank.byId.get(attack.id));
      assert.equal(attack.gainDb, -3);
      assert.equal(attack.rtDecay, 6);
      assert.equal(attack.velocityTrack, 100);
      assert.equal(attack.tuneCents, 0.5);
      assert.equal(attack.releaseSeconds, 3);
      assert.equal(attack.sourceTrimFrames, 1500);
      const assets = bank.assetsForNote(pitch, velocity);
      assert.equal(assets[0], attack);
      assert.equal(assets[1].kind, 'hammer');
      assert.equal(assets[1].pitch, pitch);
      const blend = (zone.low > 1 && velocity-zone.low < 7) || (zone.high < 127 && zone.high-velocity < 7);
      assert.equal(assets.length, (pitch <= 88 ? 4 : 2) + Number(blend));
      if (pitch <= 88) {
        assert.equal(assets[2].kind, velocity <= 44 ? 'resonance-soft' : 'resonance-loud');
        assert.equal(assets[2].pitch, Math.min(87, root));
        assert.equal(assets[3].kind, 'resonance-extra');
        assert.equal(assets[3].pitch, Math.min(87, root));
      }
    }
  }
  assert.equal(bank.select(21, -100).layer, 1);
  assert.equal(bank.select(108, 1000).layer, 3);
  assert.equal(bank.select(60, 26.49).layer, 1);
  assert.equal(bank.select(60, 26.5).layer, 2);
  for (const pitch of [20, 109, 60.5, NaN, '60']) assert.throws(() => bank.select(pitch, 90), /Pitch/);
  for (const velocity of [NaN, Infinity, -Infinity, '90', undefined]) assert.throws(() => bank.select(60, velocity), /Velocity/);
  const descriptor = bank.select(60, 90);
  await assert.rejects(bank.load(descriptor), /attachContext/);
  assert.equal(value.assetRequests().length, 0);
  assert.equal(bank.attachContext(value.context), bank);
  const buffer = await bank.load({...descriptor, file: 'https://invalid.example/not-used.mp3'});
  assert.equal(buffer.id, descriptor.id, 'loads always resolve the canonical manifest descriptor');
  assert.equal(value.assetRequests()[0].url, descriptor.file);
  assert.equal(bank.get(descriptor.id), buffer);
  const calls = value.requests.length;
  await assert.rejects(bank.load('unknown-id'), /Unknown sample ID/);
  await assert.rejects(bank.load('../invalid'), /Invalid sample ID/);
  await assert.rejects(bank.load({}), /Invalid sample ID/);
  await assert.rejects(bank.ensure([descriptor, 'unknown-id']), /Unknown sample ID/);
  assert.equal(value.requests.length, calls, 'invalid batches have no partial loading side effects');
  assert.throws(() => bank.attachContext({}), /decodeAudioData/);
  assert.throws(() => bank.attachContext({...value.context, state: 'closed'}), /open context/);
  bank.dispose();
  assert.equal(value.closes(), 0, 'context lifetime belongs to the caller');
}

async function validation() {
  assert.throws(() => new SampleBank({fetchImpl: null}), /fetch/);
  const unusedFetch = async () => { throw new Error('unexpected fetch'); };
  for (const maxBytes of [-1, NaN, Infinity, 0.5]) assert.throws(() => new SampleBank({fetchImpl: unusedFetch, maxBytes}), /maxBytes/);
  for (const concurrency of [0, -1, NaN, Infinity, 1.5]) assert.throws(() => new SampleBank({fetchImpl: unusedFetch, concurrency}), /concurrency/);
  const first = (m, patch) => ({...m, samples: m.samples.map((item, i) => i === 0 ? {...item, ...patch} : item)});
  const zones = (m, patch) => ({...m, velocityLayers: m.velocityLayers.map((item, i) => i === 0 ? {...item, ...patch} : item)});
  const cases = [
    ['legacy array', m => m.samples],
    ['old version', m => ({...m, version: 1})],
    ['missing zones', m => ({...m, velocityLayers: undefined})],
    ['one layer', m => ({...m, velocityLayers: [{layer: 1, low: 1, high: 127}]})],
    ['gap', m => zones(m, {high: 25})],
    ['overlap', m => zones(m, {high: 27})],
    ['duplicate layer', m => zones(m, {layer: 2})],
    ['zero velocity', m => zones(m, {low: 0})],
    ['fractional velocity', m => zones(m, {low: 1.5})],
    ['invalid layer', m => zones(m, {layer: 17})],
    ['short final zone', m => ({...m, velocityLayers: m.velocityLayers.map((z, i) => i === 2 ? {...z, high: 126} : z)})],
    ['missing samples', m => ({...m, samples: undefined})],
    ['null descriptor', m => ({...m, samples: [null, ...m.samples.slice(1)]})],
    ['missing ID', m => first(m, {id: undefined})],
    ['numeric ID', m => first(m, {id: 1})],
    ['unsafe ID', m => first(m, {id: '../attack'})],
    ['whitespace ID', m => first(m, {id: 'attack 1'})],
    ['control character ID', m => first(m, {id: 'attack\n'})],
    ['long ID', m => first(m, {id: 'a'.repeat(129)})],
    ['duplicate ID', m => first(m, {id: m.samples[1].id})],
    ['unknown kind', m => first(m, {kind: 'old-piano'})],
    ['missing attack layer', m => first(m, {layer: undefined})],
    ['invalid attack layer', m => first(m, {layer: 17})],
    ['wrong attack grid', m => first(m, {pitch: 22})],
    ['duplicate root', m => ({...m, samples: m.samples.map((item, i) => i === 1 ? {...item, pitch: 21} : item)})],
    ['non-finite gain', m => first(m, {gainDb: Infinity})],
    ['string decay', m => first(m, {rtDecay: '6'})],
    ['null velocityTrack', m => first(m, {velocityTrack: null})],
    ['NaN tuning', m => first(m, {tuneCents: NaN})],
    ['pedal pitch', m => ({...m, samples: m.samples.map(item => item.kind === 'pedal-up' ? {...item, pitch: 60} : item)})],
    ['out-of-range hammer', m => ({...m, samples: m.samples.map(item => item.id === 'hammer:21' ? {...item, pitch: 20} : item)})],
    ['out-of-range resonance', m => ({...m, samples: m.samples.map(item => item.id === 'resonance-soft:21' ? {...item, pitch: 90} : item)})],
  ];
  for (const kind of KINDS) {
    cases.push([`missing ${kind}`, m => {
      const index = m.samples.findIndex(item => item.kind === kind);
      return {...m, samples: m.samples.filter((_, i) => i !== index)};
    }]);
  }
  for (const path of [undefined, '', '/audio/salamander/a.mp3', '//host/a.mp3', 'https://host/a.mp3',
    'file:///audio/salamander/a.mp3', 'audio/a.mp3', 'audio/salamander/../a.mp3', 'audio/salamander/./a.mp3',
    'audio/salamander/%2e%2e/a.mp3', 'audio/salamander/a%2f.mp3', 'audio\\salamander\\a.mp3',
    'audio/salamander/a.mp3?q=1', 'audio/salamander/a.mp3#hash', 'audio/salamander/a.mp3\n',
    'audio/salamander/sub\n/a.mp3', 'audio/salamander/a.wav', 'audio/salamander//a.mp3']) {
    cases.push([`unsafe path ${path}`, m => first(m, {file: path})]);
  }
  for (const [name, mutate] of cases) {
    let fetches = 0;
    const manifest = mutate(fixture());
    const bank = new SampleBank({fetchImpl: async url => {
      fetches++;
      assert.equal(url, MANIFEST_URL);
      return {ok: true, json: async () => manifest};
    }});
    await assert.rejects(bank.init(), /Invalid sample manifest/, name);
    assert.equal(bank.manifest, null, name);
    assert.equal(bank.samples.length, 0, name);
    assert.equal(bank.byId.size, 0, name);
    assert.equal(fetches, 1, name);
    bank.dispose();
  }
  const local = fixture();
  local.samples[0].file = './audio/salamander/subfolder/A0v1.mp3';
  const valid = rig({manifest: local});
  await valid.bank.init();
  valid.bank.dispose();
}

async function initializationRetry() {
  const manifest = fixture();
  let attempts = 0;
  const bank = new SampleBank({fetchImpl: async url => {
    assert.equal(url, MANIFEST_URL);
    attempts++;
    if (attempts === 1) return {ok: false, status: 503};
    if (attempts === 2) return {ok: true, json: async () => { throw new Error('broken JSON'); }};
    return {ok: true, json: async () => attempts === 3 ? manifest.samples : manifest};
  }});
  for (const message of [/503/, /broken JSON/, /Invalid sample manifest/]) {
    const promise = bank.init();
    assert.equal(bank.init(), promise);
    await assert.rejects(promise, message);
    assert.equal(bank.manifest, null);
  }
  await bank.init();
  await bank.init();
  assert.equal(attempts, 4);
  bank.dispose();

  const automatic = rig();
  automatic.bank.attachContext(automatic.context);
  const id = automatic.manifest.samples[0].id;
  const [one, two] = await Promise.all([automatic.bank.load(id), automatic.bank.load(id)]);
  assert.equal(one, two);
  assert.equal(automatic.requests.length, 2, 'load auto-initializes once and deduplicates its asset');
  assert.equal(automatic.decodes.length, 1);
  automatic.bank.dispose();
}

async function cacheAndPins() {
  const value = await ready({maxBytes: PCM_BYTES * 2});
  const {bank} = value;
  const [a, b, c] = bank.samples;
  const first = await bank.load(a);
  await bank.load(b);
  assert.equal(bank.get(a.id), first); // a is now more recent than b.
  assert.equal(bank.has(b.id), true); // has must not change LRU order.
  await bank.load(c);
  assert.equal(bank.has(a.id), true);
  assert.equal(bank.has(b.id), false);
  assert.equal(bank.has(c.id), true);
  assert.equal(bank.decodedBytes, PCM_BYTES * 2);
  assert.equal(await bank.load(a), first);
  assert.equal(value.decodes.length, 3);
  await bank.load(b);
  assert.equal(bank.has(c.id), false, 'cache-hit load refreshes recency');
  bank.dispose();
  assert.equal(bank.decodedBytes, 0);

  const oversized = await ready({maxBytes: 1});
  const returned = await oversized.bank.load(oversized.bank.samples[0]);
  assert.ok(returned);
  assert.equal(oversized.bank.decodedBytes, 0, 'oversized unpinned buffers can be returned without caching');
  oversized.bank.dispose();

  const footprint = await ready({maxBytes: 156, decode: id => bufferFor(id, 13, 3)});
  await footprint.bank.load(footprint.bank.samples[0]);
  assert.equal(footprint.bank.decodedBytes, 13 * 3 * 4);
  footprint.bank.dispose();

  const pinned = await ready({maxBytes: 0});
  const [x, y] = pinned.bank.samples;
  const held = await pinned.bank.acquire([x, y, x.id]);
  assert.deepEqual([...held.buffers.keys()], [x.id, y.id]);
  assert.equal(pinned.bank.decodedBytes, 2 * PCM_BYTES, 'batch pins may exceed the idle budget');
  assert.equal(pinned.assetRequests().length, 2);
  pinned.bank.release(x.id);
  assert.equal(pinned.bank.has(x.id), true, 'voice release cannot release an acquisition');
  const overlapping = await pinned.bank.acquire([x.id]);
  pinned.bank.setWindow(new Set([y.id]));
  pinned.bank.retain(x.id).retain(x.id);
  held.release();
  held.release();
  overlapping.release();
  assert.equal(pinned.bank.has(x.id), true);
  assert.equal(pinned.bank.has(y.id), true);
  pinned.bank.release(x.id);
  assert.equal(pinned.bank.has(x.id), true, 'each active voice has its own reference');
  pinned.bank.release(x.id);
  pinned.bank.release(x.id);
  assert.equal(pinned.bank.has(x.id), false);
  pinned.bank.release(y.id);
  assert.equal(pinned.bank.has(y.id), true, 'voice release cannot release a window pin');
  pinned.bank.setWindow([]);
  assert.equal(pinned.bank.decodedBytes, 0);
  const liveAtDispose = await pinned.bank.acquire([y]);
  pinned.bank.dispose();
  liveAtDispose.release();
  liveAtDispose.release();
  held.release();
  overlapping.release();
  pinned.bank.release(y.id);
  assert.equal(pinned.bank.decodedBytes, 0);

  const idleBudget = await ready({maxBytes: PCM_BYTES});
  const [p, q, r] = idleBudget.bank.samples;
  idleBudget.bank.retain(p.id);
  await idleBudget.bank.load(p);
  await idleBudget.bank.load(q);
  assert.equal(idleBudget.bank.decodedBytes, 2 * PCM_BYTES, 'pinned bytes do not consume the idle allowance');
  await idleBudget.bank.load(r);
  assert.equal(idleBudget.bank.has(p.id), true);
  assert.equal(idleBudget.bank.has(q.id), false);
  assert.equal(idleBudget.bank.has(r.id), true);
  idleBudget.bank.release(p.id);
  assert.equal(idleBudget.bank.has(p.id), false);
  assert.equal(idleBudget.bank.decodedBytes, PCM_BYTES);
  idleBudget.bank.dispose();
}

async function windowsAndBatches() {
  const value = await ready({maxBytes: 0});
  const {bank} = value;
  const [a, b, c] = bank.samples;
  bank.setWindow([a.id, b.id, a.id]);
  assert.equal(value.assetRequests().length, 0, 'setting lookahead does not start IO');
  await Promise.all([bank.load(a), bank.load(b)]);
  assert.equal(bank.decodedBytes, 2 * PCM_BYTES);
  assert.throws(() => bank.setWindow([c.id, 'unknown-id']), /Unknown sample ID/);
  assert.equal(bank.has(a.id), true, 'invalid lookahead updates are atomic');
  assert.equal(bank.has(b.id), true);
  assert.throws(() => bank.setWindow(a.id), /iterable/);
  assert.throws(() => bank.retain('unknown-id'), /Unknown sample ID/);
  bank.setWindow([b.id, c.id]);
  assert.equal(bank.has(a.id), false);
  assert.equal(bank.has(b.id), true);
  await bank.load(c);
  bank.setWindow([]);
  assert.equal(bank.decodedBytes, 0);

  const progress = [];
  const buffers = await bank.ensure([a, b.id, a], {onProgress(done, total, descriptor) {
    progress.push([done, total, descriptor?.id]);
    if (done) assert.equal(bank.has(descriptor.id), true, 'batch pins exist before completion callbacks');
    if (done === total) assert.equal(bank.has(a.id) && bank.has(b.id), true);
  }});
  assert.deepEqual(progress, [[0, 2, undefined], [1, 2, a.id], [2, 2, b.id]]);
  assert.deepEqual([...buffers.keys()], [a.id, b.id]);
  assert.equal(bank.decodedBytes, 0, 'ensure releases its transient pins before returning');
  assert.equal(buffers.get(a.id).id, a.id);
  const empty = [];
  assert.equal((await bank.ensure([], {onProgress: (...args) => empty.push(args)})).size, 0);
  assert.deepEqual(empty, [[0, 0]]);
  await assert.rejects(bank.ensure([a], {onProgress: false}), /onProgress/);
  await assert.rejects(bank.acquire(a.id), /iterable/);
  for (const throwAt of [0, 1]) {
    await assert.rejects(bank.ensure([a, b], {onProgress(done) {
      if (done === throwAt) throw new Error('progress failure');
    }}), /progress failure/);
    await nextTurn();
    assert.equal(bank.decodedBytes, 0, 'callback exceptions release every transient pin');
  }
  bank.dispose();

  let failed = false;
  const failing = await ready({maxBytes: 0, concurrency: 1, fetchSample(descriptor) {
    if (descriptor.id === 'attack:1:24' && !failed) {
      failed = true;
      throw new Error('batch asset failure');
    }
    return responseFor(descriptor);
  }});
  const [x, y, z] = failing.bank.samples;
  const survivor = await failing.bank.acquire([x]);
  await assert.rejects(failing.bank.acquire([x, y, z]), /batch asset failure/);
  await nextTurn();
  assert.equal(failing.bank.has(x.id), true, 'failed batch preserves another acquisition');
  assert.equal(failing.bank.has(y.id), false);
  assert.equal(failing.bank.has(z.id), false, 'late sibling completions are unpinned after batch failure');
  assert.equal(failing.bank.decodedBytes, PCM_BYTES);
  survivor.release();
  assert.equal(failing.bank.decodedBytes, 0);
  const retry = await failing.bank.acquire([y]);
  assert.equal(retry.buffers.size, 1);
  retry.release();
  assert.equal(failing.bank.decodedBytes, 0);
  failing.bank.dispose();
}

async function concurrencyAndDedupe() {
  const fetches = [], decodes = [];
  const value = await ready({concurrency: 2,
    fetchSample(descriptor, signal) {
      const gate = deferred();
      fetches.push({descriptor, signal, gate});
      return gate.promise;
    },
    decode(id) {
      const gate = deferred();
      decodes.push({id, gate});
      return gate.promise;
    },
  });
  const {bank} = value;
  const [a, b, c, d] = bank.samples;
  const pa = bank.load(a);
  assert.equal(bank.load(a.id), pa);
  const pb = bank.load(b), pc = bank.load(c), pd = bank.load(d);
  assert.equal(bank.load(c.id), pc, 'queued loads also deduplicate');
  await nextTurn();
  assert.equal(fetches.length, 2);
  assert.equal(decodes.length, 0);
  fetches[0].gate.resolve(responseFor(a));
  await nextTurn();
  assert.equal(decodes.length, 1);
  assert.equal(fetches.length, 2, 'decode holds the same concurrency slot as fetch');
  fetches[1].gate.resolve(responseFor(b));
  await nextTurn();
  assert.equal(decodes.length, 2);
  assert.equal(fetches.length, 2);
  decodes[0].gate.resolve(bufferFor(a.id));
  const ba = await pa;
  await nextTurn();
  assert.equal(fetches.length, 3);
  decodes[1].gate.resolve(bufferFor(b.id));
  await pb;
  await nextTurn();
  assert.equal(fetches.length, 4);
  for (const descriptor of [c, d]) {
    fetches.find(job => job.descriptor.id === descriptor.id).gate.resolve(responseFor(descriptor));
    await nextTurn();
    decodes.find(job => job.id === descriptor.id).gate.resolve(bufferFor(descriptor.id));
  }
  await Promise.all([pc, pd]);
  assert.equal(await bank.load(a), ba);
  assert.equal(value.assetRequests().length, 4);
  assert.equal(value.decodes.length, 4);
  assert.equal(bank.decodedBytes, 4 * PCM_BYTES);
  bank.dispose();
}

async function retryAllFailureStages() {
  let attempts = 0, decodeAttempts = 0;
  const value = await ready({maxBytes: 0, concurrency: 1,
    fetchSample(descriptor) {
      attempts++;
      if (attempts === 1) throw new Error('network failure');
      if (attempts === 2) return {ok: false, status: 404};
      if (attempts === 3) return {ok: true, arrayBuffer: async () => { throw new Error('body failure'); }};
      return responseFor(descriptor);
    },
    decode(id) {
      decodeAttempts++;
      if (decodeAttempts === 1) throw new Error('decode failure');
      if (decodeAttempts === 2) return bufferFor(id, Infinity);
      return bufferFor(id);
    },
  });
  const {bank} = value;
  const a = bank.samples[0];
  bank.retain(a.id);
  for (const pattern of [/network failure/, /404/, /body failure/, /decode failure/, /Invalid decoded AudioBuffer/]) {
    const first = bank.load(a);
    assert.equal(bank.load(a.id), first);
    await assert.rejects(first, pattern);
    assert.equal(bank.has(a.id), false);
    assert.equal(bank.decodedBytes, 0);
  }
  const buffer = await bank.load(a.id);
  assert.equal(bank.get(a.id), buffer);
  assert.equal(attempts, 6);
  assert.equal(decodeAttempts, 3);
  assert.equal(bank.decodedBytes, PCM_BYTES, 'voice pin survives failed loads');
  bank.release(a.id);
  assert.equal(bank.decodedBytes, 0);
  bank.dispose();
}

async function disposeDuringInitialization() {
  for (const phase of ['fetch', 'json']) {
    const gate = deferred();
    const manifest = fixture();
    const requests = [];
    let bodies = 0;
    const bank = new SampleBank({fetchImpl: async (url, {signal}) => {
      requests.push({url, signal});
      if (phase === 'fetch') return gate.promise; // Intentionally ignores abort.
      return {ok: true, json: () => { bodies++; return gate.promise; }};
    }});
    const init = bank.init();
    const load = bank.load(manifest.samples[0].id);
    await nextTurn();
    const rejected = Promise.all([assert.rejects(init, /disposed/), assert.rejects(load, /disposed/)]);
    bank.dispose();
    bank.dispose();
    await rejected; // Must settle even though the fake fetch/body has not.
    assert.equal(requests.length, 1);
    assert.equal(requests[0].signal.aborted, true);
    await assert.rejects(bank.init(), /disposed/);
    await assert.rejects(bank.load(manifest.samples[0]), /disposed/);
    await assert.rejects(bank.ensure([]), /disposed/);
    await assert.rejects(bank.acquire([]), /disposed/);
    assert.throws(() => bank.attachContext({decodeAudioData() {}}), /disposed/);
    assert.throws(() => bank.setWindow([]), /disposed/);
    if (phase === 'fetch') gate.resolve({ok: true, json: async () => { bodies++; return manifest; }});
    else gate.resolve(manifest);
    await nextTurn();
    assert.equal(bodies, phase === 'fetch' ? 0 : 1);
    assert.equal(bank.manifest, null, 'late metadata must not publish after disposal');
    assert.equal(bank.byId.size, 0);
    assert.equal(bank.decodedBytes, 0);
  }
}

async function disposeQueuedAndActive() {
  for (const phase of ['fetch', 'body', 'decode', 'decode-reject']) {
    const gate = deferred();
    const value = await ready({concurrency: 1, maxBytes: 0,
      fetchSample(descriptor) {
        if (phase === 'fetch') return gate.promise;
        if (phase === 'body') return {ok: true, arrayBuffer: () => gate.promise};
        return responseFor(descriptor);
      },
      decode: () => gate.promise,
    });
    const {bank} = value;
    const [a, b, c] = bank.samples;
    bank.setWindow([a.id, b.id, c.id]);
    bank.retain(a.id);
    const loads = [bank.load(a), bank.load(b), bank.load(c)];
    const acquisition = bank.acquire([a, b]);
    await nextTurn();
    assert.equal(value.assetRequests().length, 1);
    assert.equal(value.decodes.length, phase.startsWith('decode') ? 1 : 0);
    const rejected = Promise.all([...loads, acquisition].map(promise => assert.rejects(promise, /disposed/)));
    bank.dispose();
    await rejected; // Queued and active promises settle without waiting for gates.
    assert.equal(value.assetRequests()[0].signal.aborted, true);
    assert.equal(bank.decodedBytes, 0);
    assert.equal(value.closes(), 0);
    if (phase === 'fetch') gate.resolve(responseFor(a));
    else if (phase === 'body') gate.resolve(new TextEncoder().encode(a.id).buffer);
    else if (phase === 'decode') gate.resolve(bufferFor(a.id));
    else gate.reject(new Error('late decode failure'));
    await nextTurn();
    assert.equal(value.assetRequests().length, 1, 'queued work must never start after dispose');
    assert.equal(value.decodes.length, phase.startsWith('decode') ? 1 : 0);
    assert.equal(bank.has(a.id), false);
    assert.equal(bank.get(a.id), undefined);
    assert.equal(bank.decodedBytes, 0, 'late decodes cannot repopulate the cache');
    bank.release(a.id);
    bank.dispose();
    await assert.rejects(bank.load(a), /disposed/);
  }
}

await selectionAndInitialization();
await validation();
await initializationRetry();
await cacheAndPins();
await windowsAndBatches();
await concurrencyAndDedupe();
await retryAllFailureStages();
await disposeDuringInitialization();
await disposeQueuedAndActive();
console.log('PASS: 88-key/source-zone selection, strict v2 metadata, lazy loading, PCM/LRU budgets, independent pins, progress, concurrency, dedupe, retry and disposal.');
