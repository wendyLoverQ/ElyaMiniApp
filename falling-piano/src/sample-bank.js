const MANIFEST_URL = './audio/samples.json';
const KINDS = ['attack', 'hammer', 'resonance-soft', 'resonance-loud', 'resonance-extra', 'pedal-down', 'pedal-up'];
const RESONANCES = new Set(['resonance-soft', 'resonance-loud', 'resonance-extra']);

/**
 * Lazy, context-injected sampler. Call init() before synchronous selection/pinning.
 * maxBytes budgets idle PCM only; acquired, window and voice pins are independent.
 * load() returns a buffer even when it is too large to stay in the idle cache.
 * Use acquire() (or retain() before load()) when cache residency is required.
 */
export class SampleBank {
  constructor({fetchImpl = globalThis.fetch, maxBytes = 192 * 1024 * 1024, concurrency = 4} = {}) {
    if (typeof fetchImpl !== 'function') throw new TypeError('SampleBank requires a fetch function');
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 0) throw new RangeError('maxBytes must be a nonnegative safe integer');
    if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new RangeError('concurrency must be a positive integer');
    this._fetch = fetchImpl.bind(globalThis);
    this.maxBytes = maxBytes;
    this.concurrency = concurrency;
    this.manifest = null;
    this.samples = Object.freeze([]);
    this.byKind = new Map();
    this.byId = new Map();
    this.context = null;
    this._attacks = new Map();
    this._cache = new Map(); // Insertion order is least to most recently used.
    this._decodedBytes = 0;
    this._pending = new Map();
    this._queue = [];
    this._running = 0;
    this._window = new Set();
    this._voicePins = new Map();
    this._leasePins = new Map();
    this._initPromise = null;
    this._initJob = null;
    this._disposed = false;
    this._disposeError = new Error('SampleBank is disposed');
    this._disposeError.name = 'AbortError';
  }

  get decodedBytes() { return this._decodedBytes; }

  /** Fetches and validates metadata only. Successful initialization is shared forever; failures can retry. */
  init() {
    if (this._disposed) return Promise.reject(this._disposeError);
    if (this._initPromise) return this._initPromise;
    const job = deferred();
    job.controller = new AbortController();
    this._initJob = job;
    this._initPromise = job.promise;
    this._initialize(job);
    return job.promise;
  }

  async _initialize(job) {
    try {
      const response = await this._fetch(MANIFEST_URL, {signal: job.controller.signal});
      this._assertOpen();
      checkResponse(response, MANIFEST_URL);
      const raw = await response.json();
      this._assertOpen();
      const {manifest, byKind, byId, attacks} = validateManifest(raw);
      this.manifest = manifest;
      this.samples = manifest.samples;
      this.byKind = byKind;
      this.byId = byId;
      this._attacks = attacks;
      job.resolve(this);
    } catch (error) {
      if (this._initPromise === job.promise) this._initPromise = null;
      job.reject(error);
    } finally {
      if (this._initJob === job) this._initJob = null;
    }
  }

  /** The caller owns the context, including resume/close. Buffers can be reused with another context. */
  attachContext(context) {
    this._assertOpen();
    if (!context || typeof context.decodeAudioData !== 'function' || context.state === 'closed') {
      throw new TypeError('attachContext requires an open context with decodeAudioData');
    }
    this.context = context;
    return this;
  }

  select(pitch, velocity) {
    this._assertReady();
    checkPitch(pitch);
    const level = midiVelocity(velocity);
    const zone = this.manifest.velocityLayers.find(item => level >= item.low && level <= item.high);
    return nearest(this._attacks.get(zone.layer), pitch);
  }

  assetsForNote(pitch, velocity) {
    const attack = this.select(pitch, velocity);
    const assets = [attack, this.byKind.get('hammer')[pitch - 21]];
    if (pitch <= 88) {
      const kind = midiVelocity(velocity) <= 44 ? 'resonance-soft' : 'resonance-loud';
      assets.push(nearest(this.byKind.get(kind), pitch), nearest(this.byKind.get('resonance-extra'), pitch));
    }
    const level = midiVelocity(velocity);
    const zone = this.manifest.velocityLayers.find(item => item.layer === attack.layer);
    const adjacent = level < zone.low + 7 && zone.low > 1 ? zone.low - 1
      : level > zone.high - 7 && zone.high < 127 ? zone.high + 1 : null;
    if (adjacent !== null) assets.push(this.select(pitch, adjacent));
    return assets;
  }

  get(id) {
    const entry = this._cache.get(id);
    if (!entry) return undefined;
    this._cache.delete(id);
    this._cache.set(id, entry);
    return entry.buffer;
  }

  has(id) { return this._cache.has(id); }

  /** Unknown descriptors are rejected; caller-supplied file fields never override the manifest. */
  load(idOrDescriptor) {
    if (this._disposed) return Promise.reject(this._disposeError);
    if (!this.manifest) return this.init().then(() => this.load(idOrDescriptor));
    let descriptor;
    try {
      descriptor = this._descriptor(idOrDescriptor);
      const cached = this.get(descriptor.id);
      if (cached) return Promise.resolve(cached);
      const pending = this._pending.get(descriptor.id);
      if (pending) return pending.promise;
      if (!this.context) throw new Error('Call attachContext() before loading samples');
    } catch (error) {
      return Promise.reject(error);
    }
    const job = {...deferred(), descriptor, context: this.context};
    this._pending.set(descriptor.id, job);
    this._queue.push(job);
    this._pump();
    return job.promise;
  }

  /**
   * Resolves a Map of unique IDs to buffers, transiently pinned until the batch settles.
   * onProgress(completed, total, descriptor?) fires initially (0, total), then per unique ID.
   * Returned buffers remain usable even if releasing the batch evicts their cache entries.
   */
  async ensure(descriptors, {onProgress} = {}) {
    const acquired = await this._acquire(descriptors, onProgress);
    acquired.release();
    return acquired.buffers;
  }

  /** Pins the whole batch before any load, including entries already cached. */
  acquire(descriptors) { return this._acquire(descriptors); }

  async _acquire(descriptors, onProgress) {
    if (onProgress !== undefined && typeof onProgress !== 'function') throw new TypeError('onProgress must be a function');
    this._assertOpen();
    if (!this.manifest) await this.init();
    this._assertReady();
    const unique = new Map();
    for (const value of iterable(descriptors, 'descriptors')) {
      const descriptor = this._descriptor(value);
      unique.set(descriptor.id, descriptor);
    }
    const entries = [...unique.values()];
    for (const {id} of entries) increment(this._leasePins, id);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      for (const {id} of entries) decrement(this._leasePins, id);
      this._evict();
    };
    let completed = 0;
    let finished = false;
    try {
      onProgress?.(0, entries.length);
      const pairs = await Promise.all(entries.map(async descriptor => {
        const buffer = await this.load(descriptor);
        if (!finished) onProgress?.(++completed, entries.length, descriptor);
        return [descriptor.id, buffer];
      }));
      this._assertOpen();
      finished = true;
      return {buffers: new Map(pairs), release};
    } catch (error) {
      finished = true;
      release();
      throw error;
    }
  }

  /** Replaces lookahead pins atomically; does not initiate loading. */
  setWindow(ids) {
    this._assertReady();
    const next = new Set();
    for (const id of iterable(ids, 'window IDs')) {
      if (typeof id !== 'string') throw new TypeError('Window pins require sample IDs');
      next.add(this._descriptor(id).id);
    }
    this._window = next;
    this._evict();
    return this;
  }

  retain(id) {
    this._assertReady();
    if (typeof id !== 'string') throw new TypeError('Voice pins require a sample ID');
    increment(this._voicePins, this._descriptor(id).id);
    return this;
  }

  /** Extra releases and late voice callbacks after disposal are harmless. */
  release(id) {
    if (this._disposed) return;
    if (!validId(id)) throw new TypeError('Invalid sample ID');
    decrement(this._voicePins, id);
    this._evict();
  }

  _descriptor(value) {
    const id = typeof value === 'string' ? value : isRecord(value) ? value.id : undefined;
    if (!validId(id)) throw new TypeError('Invalid sample ID');
    const descriptor = this.byId.get(id);
    if (!descriptor) throw new RangeError(`Unknown sample ID: ${id}`);
    return descriptor;
  }

  _pump() {
    while (!this._disposed && this._running < this.concurrency && this._queue.length) {
      const job = this._queue.shift();
      job.controller = new AbortController();
      this._running++;
      this._run(job);
    }
  }

  async _run(job) {
    const {descriptor, context} = job;
    try {
      const response = await this._fetch(descriptor.file, {signal: job.controller.signal});
      this._assertOpen();
      checkResponse(response, descriptor.file);
      const data = await response.arrayBuffer();
      this._assertOpen();
      const buffer = await context.decodeAudioData(data);
      this._assertOpen(); // decodeAudioData itself cannot be aborted.
      const bytes = pcmBytes(buffer);
      this._cache.set(descriptor.id, {buffer, bytes});
      this._decodedBytes += bytes;
      this._evict();
      job.resolve(buffer);
    } catch (error) {
      job.reject(error);
    } finally {
      if (this._pending.get(descriptor.id) === job) this._pending.delete(descriptor.id);
      this._running--;
      this._pump();
    }
  }

  _isPinned(id) {
    return this._window.has(id) || this._voicePins.has(id) || this._leasePins.has(id);
  }

  _evict() {
    let idleBytes = 0;
    for (const [id, entry] of this._cache) if (!this._isPinned(id)) idleBytes += entry.bytes;
    for (const [id, entry] of this._cache) {
      if (idleBytes <= this.maxBytes) break;
      if (this._isPinned(id)) continue;
      this._cache.delete(id);
      this._decodedBytes -= entry.bytes;
      idleBytes -= entry.bytes;
    }
  }

  _assertOpen() {
    if (this._disposed) throw this._disposeError;
  }

  _assertReady() {
    this._assertOpen();
    if (!this.manifest) throw new Error('Call init() before selecting or pinning samples');
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    if (this._initJob) {
      this._initJob.reject(this._disposeError);
      this._initJob.controller.abort(this._disposeError);
    }
    for (const job of this._pending.values()) {
      job.reject(this._disposeError);
      job.controller?.abort(this._disposeError);
    }
    this._pending.clear();
    this._queue.length = 0;
    this._cache.clear();
    this._decodedBytes = 0;
    this._window.clear();
    this._voicePins.clear();
    this._leasePins.clear();
    this.context = null;
  }
}

function validateManifest(raw) {
  const require = (condition, message) => {
    if (!condition) throw new TypeError(`Invalid sample manifest: ${message}`);
  };
  require(isRecord(raw) && raw.version === 3, 'expected version 3 object');
  require(Array.isArray(raw.velocityLayers) && raw.velocityLayers.length === 3, 'expected 3 velocity layers');
  const layers = raw.velocityLayers.map(zone => {
    require(isRecord(zone) && Number.isInteger(zone.layer) && zone.layer >= 1 && zone.layer <= 3
      && Number.isInteger(zone.low) && Number.isInteger(zone.high)
      && zone.low >= 1 && zone.high <= 127 && zone.low <= zone.high, 'invalid velocity zone');
    return Object.freeze({...zone});
  }).sort((a, b) => a.low - b.low);
  let low = 1;
  const layerIds = new Set();
  for (const zone of layers) {
    require(zone.low === low && !layerIds.has(zone.layer), 'velocity zones must partition 1..127');
    layerIds.add(zone.layer);
    low = zone.high + 1;
  }
  require(low === 128, 'velocity zones must end at 127');
  require(Array.isArray(raw.samples), 'samples must be an array');
  const byId = new Map();
  const byKind = new Map(KINDS.map(kind => [kind, []]));
  const positions = new Set();
  const samples = raw.samples.map(item => {
    require(isRecord(item), 'invalid descriptor');
    require(validId(item.id) && !byId.has(item.id), 'invalid or duplicate sample ID');
    require(byKind.has(item.kind), `unknown kind for ${item.id}`);
    require(localAssetPath(item.file), `unsafe asset path for ${item.id}`);
    for (const field of ['gainDb', 'rtDecay', 'velocityTrack', 'tuneCents']) {
      require(item[field] === undefined || Number.isFinite(item[field]), `invalid ${field} for ${item.id}`);
    }
    require(item.layer === undefined || (Number.isInteger(item.layer) && layerIds.has(item.layer)), `invalid layer for ${item.id}`);
    if (item.kind === 'attack') {
      require(Number.isFinite(item.level) && item.level > 0, 'invalid attack level');
      require(layerIds.has(item.layer) && onGrid(item.pitch, 108), `invalid attack root/layer for ${item.id}`);
    } else if (item.kind === 'hammer') {
      require(Number.isInteger(item.pitch) && item.pitch >= 21 && item.pitch <= 108, `invalid hammer pitch for ${item.id}`);
    } else if (RESONANCES.has(item.kind)) {
      require(onGrid(item.pitch, 87), `invalid resonance root for ${item.id}`);
    } else {
      require(item.pitch === undefined, `pedal sample must not have a pitch: ${item.id}`);
    }
    if (item.pitch !== undefined) {
      const position = `${item.kind}:${item.kind === 'attack' ? item.layer : ''}:${item.pitch}`;
      require(!positions.has(position), `duplicate root for ${item.id}`);
      positions.add(position);
    }
    const descriptor = Object.freeze({...item});
    byId.set(descriptor.id, descriptor);
    byKind.get(descriptor.kind).push(descriptor);
    return descriptor;
  });
  const counts = {attack: 90, hammer: 88, 'resonance-soft': 23, 'resonance-loud': 23, 'resonance-extra': 23, 'pedal-down': 2, 'pedal-up': 2};
  for (const [kind, entries] of byKind) {
    require(entries.length === counts[kind], `incomplete ${kind} bank (expected ${counts[kind]})`);
    entries.sort((a, b) => (a.pitch ?? 0) - (b.pitch ?? 0) || (a.layer ?? 0) - (b.layer ?? 0) || a.id.localeCompare(b.id));
    Object.freeze(entries);
  }
  const attacks = new Map(layers.map(zone => [zone.layer, Object.freeze(byKind.get('attack').filter(item => item.layer === zone.layer))]));
  const manifest = Object.freeze({...raw, velocityLayers: Object.freeze(layers), samples: Object.freeze(samples)});
  return {manifest, byId, byKind, attacks};
}

function validId(value) {
  return typeof value === 'string' && value.length <= 128 && /^[A-Za-z0-9]/.test(value)
    && !/[^A-Za-z0-9._:-]/.test(value);
}

function localAssetPath(value) {
  if (typeof value !== 'string') return false;
  const path = value.startsWith('./') ? value.slice(2) : value;
  return ((path.startsWith('audio/steinway/') && path.endsWith('.flac'))
    || (path.startsWith('audio/salamander/') && path.endsWith('.mp3')))
    && path.split('/').every(part => /^[A-Za-z0-9_-]/.test(part) && !/[^A-Za-z0-9._-]/.test(part));
}

function onGrid(pitch, high) {
  return Number.isInteger(pitch) && pitch >= 21 && pitch <= high && (pitch - 21) % 3 === 0;
}

function checkPitch(pitch) {
  if (!Number.isInteger(pitch) || pitch < 21 || pitch > 108) throw new RangeError('Pitch must be an integer MIDI key in 21..108');
}

function midiVelocity(velocity) {
  if (!Number.isFinite(velocity)) throw new TypeError('Velocity must be finite');
  return Math.max(1, Math.min(127, Math.round(velocity)));
}

function nearest(entries, pitch) {
  let best = entries[0];
  for (const entry of entries) if (Math.abs(entry.pitch - pitch) < Math.abs(best.pitch - pitch)) best = entry;
  return best;
}

function pcmBytes(buffer) {
  const bytes = buffer?.length * buffer?.numberOfChannels * 4;
  if (!Number.isSafeInteger(buffer?.length) || buffer.length <= 0 || !Number.isSafeInteger(buffer?.numberOfChannels)
    || buffer.numberOfChannels <= 0 || !Number.isSafeInteger(bytes)) throw new TypeError('Invalid decoded AudioBuffer');
  return bytes;
}

function checkResponse(response, file) {
  if (!response?.ok) throw new Error(`Sample fetch failed (${response?.status ?? 'no response'}): ${file}`);
}

function isRecord(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }

function iterable(value, label) {
  if (value == null || typeof value === 'string' || typeof value[Symbol.iterator] !== 'function') {
    throw new TypeError(`${label} must be an iterable, not a single ID`);
  }
  return value;
}

function increment(map, id) { map.set(id, (map.get(id) ?? 0) + 1); }
function decrement(map, id) {
  const count = map.get(id) ?? 0;
  if (count > 1) map.set(id, count - 1);
  else map.delete(id);
}

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}
