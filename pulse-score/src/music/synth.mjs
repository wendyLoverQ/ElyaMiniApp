// 本地合成器：把曲目事件渲染成一段完整音频。所有声音都来自振荡器与噪声，
// 不使用任何外部采样、录音或网络资源。

const noiseCache = new WeakMap();
let noiseCounter = 0;

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function noiseBuffer(ctx) {
  let buffer = noiseCache.get(ctx);
  if (buffer) return buffer;
  const length = Math.floor(ctx.sampleRate * 1.2);
  buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < length; i += 1) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  noiseCache.set(ctx, buffer);
  return buffer;
}

function noiseSource(ctx, when, duration) {
  const source = ctx.createBufferSource();
  const buffer = noiseBuffer(ctx);
  source.buffer = buffer;
  const maxOffset = Math.max(0, buffer.duration - duration - 0.05);
  const offset = maxOffset > 0 ? ((noiseCounter += 0.37) * 0.113) % maxOffset : 0;
  source.start(when, offset, duration + 0.02);
  return source;
}

const DRUM_LEVEL = { kick: 0.9, snare: 0.52, hat: 0.15, openhat: 0.13, clap: 0.34, rim: 0.2, crash: 0.22 };

function scheduleKick(ctx, out, time, peak) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, time);
  osc.frequency.exponentialRampToValueAtTime(46, time + 0.13);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(peak, time + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.34);
  osc.connect(amp).connect(out);
  osc.start(time);
  osc.stop(time + 0.36);

  const click = ctx.createOscillator();
  click.type = 'triangle';
  click.frequency.setValueAtTime(340, time);
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(peak * 0.22, time);
  clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.026);
  click.connect(clickGain).connect(out);
  click.start(time);
  click.stop(time + 0.03);
}

function scheduleSnare(ctx, out, time, peak) {
  const src = noiseSource(ctx, time, 0.22);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1850;
  band.Q.value = 0.9;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(peak, time + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.19);
  src.connect(band).connect(amp).connect(out);

  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(196, time);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(peak * 0.5, time);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
  body.connect(bodyGain).connect(out);
  body.start(time);
  body.stop(time + 0.1);
}

function scheduleHat(ctx, out, time, peak, open) {
  const decay = open ? 0.26 : 0.048;
  const src = noiseSource(ctx, time, decay + 0.05);
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = open ? 6800 : 7600;
  high.Q.value = 0.7;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(peak, time + 0.002);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  src.connect(high).connect(amp).connect(out);
}

function scheduleClap(ctx, out, time, peak) {
  for (let i = 0; i < 3; i += 1) {
    const at = time + i * 0.012;
    const src = noiseSource(ctx, at, 0.16);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1350;
    band.Q.value = 1.1;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(peak * (i === 2 ? 0.9 : 0.55), at + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + (i === 2 ? 0.14 : 0.045));
    src.connect(band).connect(amp).connect(out);
  }
}

function scheduleRim(ctx, out, time, peak) {
  const src = noiseSource(ctx, time, 0.05);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2400;
  band.Q.value = 5;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(peak, time + 0.002);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  src.connect(band).connect(amp).connect(out);
}

function scheduleCrash(ctx, out, time, peak) {
  const src = noiseSource(ctx, time, 1.1);
  const high = ctx.createBiquadFilter();
  high.type = 'highpass';
  high.frequency.value = 4200;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(peak, time + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + 1.05);
  src.connect(high).connect(amp).connect(out);
}

function scheduleBass(ctx, out, time, dur, midi, peak) {
  const freq = midiToFreq(midi);
  const end = time + dur;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 6;
  filter.frequency.setValueAtTime(Math.min(1400, freq * 6), time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 2.4), end);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.exponentialRampToValueAtTime(peak, time + 0.008);
  amp.gain.setValueAtTime(peak, Math.max(time + 0.008, end - 0.04));
  amp.gain.exponentialRampToValueAtTime(0.0001, end + 0.09);
  filter.connect(amp).connect(out);

  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.value = freq;
  saw.connect(filter);
  saw.start(time);
  saw.stop(end + 0.11);

  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.value = freq / 2;
  const subGain = ctx.createGain();
  subGain.gain.value = 0.55;
  sub.connect(subGain).connect(filter);
  sub.start(time);
  sub.stop(end + 0.11);
}

function scheduleLead(ctx, out, time, dur, midi, peak) {
  const freq = midiToFreq(midi);
  const end = time + dur;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(5200, time);
  filter.frequency.exponentialRampToValueAtTime(2100, time + Math.min(0.25, dur));

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(peak, time + 0.012);
  amp.gain.linearRampToValueAtTime(peak * 0.72, time + 0.13);
  amp.gain.setValueAtTime(peak * 0.72, Math.max(time + 0.13, end - 0.02));
  amp.gain.exponentialRampToValueAtTime(0.0001, end + 0.16);
  filter.connect(amp).connect(out);

  for (const detune of [-6, 6]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    osc.detune.value = detune;
    osc.connect(filter);
    osc.start(time);
    osc.stop(end + 0.18);
  }
}

function schedulePluck(ctx, out, time, dur, midi, peak) {
  const freq = midiToFreq(midi);
  const end = time + Math.max(0.12, dur);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(4600, time);
  filter.frequency.exponentialRampToValueAtTime(900, time + 0.14);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(peak, time + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);
  filter.connect(amp).connect(out);

  const triangle = ctx.createOscillator();
  triangle.type = 'triangle';
  triangle.frequency.value = freq;
  triangle.connect(filter);
  triangle.start(time);
  triangle.stop(end + 0.14);

  const saw = ctx.createOscillator();
  saw.type = 'sawtooth';
  saw.frequency.value = freq;
  const sawGain = ctx.createGain();
  sawGain.gain.value = 0.35;
  saw.connect(sawGain).connect(filter);
  saw.start(time);
  saw.stop(end + 0.14);
}

function scheduleBell(ctx, out, time, dur, midi, peak) {
  const freq = midiToFreq(midi);
  const end = time + Math.max(0.4, dur + 0.3);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(peak, time + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  amp.connect(out);

  for (const [ratio, level] of [[1, 1], [2.01, 0.28], [3.02, 0.1]]) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const gain = ctx.createGain();
    gain.gain.value = level;
    osc.connect(gain).connect(amp);
    osc.start(time);
    osc.stop(end + 0.02);
  }
}

function schedulePad(ctx, out, time, dur, midis, peak) {
  const end = time + dur;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.7;
  filter.frequency.setValueAtTime(700, time);
  filter.frequency.linearRampToValueAtTime(1600, time + Math.min(0.7, dur * 0.5));

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(peak, time + 0.38);
  amp.gain.setValueAtTime(peak, Math.max(time + 0.38, end - 0.2));
  amp.gain.linearRampToValueAtTime(0.0001, end + 0.55);
  filter.connect(amp).connect(out);

  for (const midi of midis) {
    for (const detune of [-8, 8]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = midiToFreq(midi);
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start(time);
      osc.stop(end + 0.6);
    }
  }
}

function scheduleStab(ctx, out, time, dur, midis, peak) {
  const end = time + dur;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 2.2;
  filter.frequency.setValueAtTime(3200, time);
  filter.frequency.exponentialRampToValueAtTime(900, time + 0.2);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(peak, time + 0.006);
  amp.gain.linearRampToValueAtTime(peak * 0.4, time + 0.15);
  amp.gain.exponentialRampToValueAtTime(0.0001, end + 0.16);
  filter.connect(amp).connect(out);

  for (const midi of midis) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = midiToFreq(midi);
    osc.connect(filter);
    osc.start(time);
    osc.stop(end + 0.18);
  }
}

function scheduleRhodes(ctx, out, time, dur, midis, peak) {
  const end = time + dur;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(peak, time + 0.01);
  amp.gain.linearRampToValueAtTime(peak * 0.4, time + 0.55);
  amp.gain.setValueAtTime(peak * 0.34, Math.max(time + 0.55, end - 0.1));
  amp.gain.linearRampToValueAtTime(0.0001, end + 0.5);
  amp.connect(out);

  for (const midi of midis) {
    const fundamental = ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.value = midiToFreq(midi);
    fundamental.connect(amp);
    fundamental.start(time);
    fundamental.stop(end + 0.52);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = midiToFreq(midi) * 2;
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.14;
    overtone.connect(overtoneGain).connect(amp);
    overtone.start(time);
    overtone.stop(end + 0.52);
  }
}

function createBuses(ctx) {
  const master = ctx.createGain();
  master.gain.value = 1;
  master.connect(ctx.destination);
  const bus = (pan) => {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(master);
    return panner;
  };
  return {
    master,
    drums: bus(0),
    hats: bus(0.18),
    bass: bus(0),
    chords: bus(-0.14),
    lead: bus(0.03),
    arp: bus(0.32),
  };
}

function busFor(buses, inst) {
  switch (inst) {
    case 'hat':
    case 'openhat':
      return buses.hats;
    case 'bass':
      return buses.bass;
    case 'pad':
    case 'stab':
    case 'rhodes':
      return buses.chords;
    case 'lead':
      return buses.lead;
    case 'pluck':
    case 'bell':
      return buses.arp;
    default:
      return buses.drums;
  }
}

function scheduleEvent(ctx, buses, event) {
  const out = busFor(buses, event.inst);
  const gain = event.gain ?? 1;
  switch (event.inst) {
    case 'kick': scheduleKick(ctx, out, event.t, DRUM_LEVEL.kick * gain); break;
    case 'snare': scheduleSnare(ctx, out, event.t, DRUM_LEVEL.snare * gain); break;
    case 'hat': scheduleHat(ctx, out, event.t, DRUM_LEVEL.hat * gain, false); break;
    case 'openhat': scheduleHat(ctx, out, event.t, DRUM_LEVEL.openhat * gain, true); break;
    case 'clap': scheduleClap(ctx, out, event.t, DRUM_LEVEL.clap * gain); break;
    case 'rim': scheduleRim(ctx, out, event.t, DRUM_LEVEL.rim * gain); break;
    case 'crash': scheduleCrash(ctx, out, event.t, DRUM_LEVEL.crash * gain); break;
    case 'bass': scheduleBass(ctx, out, event.t, event.dur, event.midi, gain); break;
    case 'lead': scheduleLead(ctx, out, event.t, event.dur, event.midi, gain); break;
    case 'pluck': schedulePluck(ctx, out, event.t, event.dur, event.midi, gain); break;
    case 'bell': scheduleBell(ctx, out, event.t, event.dur, event.midi, gain); break;
    case 'pad': schedulePad(ctx, out, event.t, event.dur, event.midis, gain); break;
    case 'stab': scheduleStab(ctx, out, event.t, event.dur, event.midis, gain); break;
    case 'rhodes': scheduleRhodes(ctx, out, event.t, event.dur, event.midis, gain); break;
    default: throw new Error(`UNKNOWN_INSTRUMENT:${event.inst}`);
  }
}

function normalize(buffer, target) {
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) {
      const value = Math.abs(data[i]);
      if (value > peak) peak = value;
    }
  }
  if (peak <= 0.0001) return;
  const scale = Math.min(2.5, target / peak);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i += 1) data[i] *= scale;
  }
}

export async function renderSongAudio(composition, sampleRate = 44100) {
  const tail = 1.6;
  const duration = composition.duration + tail;
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  const buses = createBuses(ctx);
  for (const event of composition.events) scheduleEvent(ctx, buses, event);
  const buffer = await ctx.startRendering();
  normalize(buffer, 0.92);
  return buffer;
}

export async function renderHitSound(kind, sampleRate = 44100) {
  const ctx = new OfflineAudioContext(1, Math.ceil(0.09 * sampleRate), sampleRate);
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(kind === 'perfect' ? 1320 : 990, 0);
  osc.frequency.exponentialRampToValueAtTime(kind === 'perfect' ? 1760 : 1240, 0.03);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, 0);
  gain.gain.exponentialRampToValueAtTime(0.28, 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, 0.08);
  osc.connect(gain).connect(ctx.destination);
  osc.start(0);
  osc.stop(0.085);
  return ctx.startRendering();
}
