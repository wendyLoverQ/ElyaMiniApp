import {timelineFor} from './timeline.js';
// TRAE / GPT-6 / 模型 ID 无法确认: Web Audio sample instrument, no song recording.
export class Piano {
  constructor() {
    this.context = null;
    this.buffers = [];
    this.voices = new Set();
    this.volume = 0.7;
    this.reverb = 0.2;
    this.loading = null;
    this.files = null;
  }

  preload() {
    if (!this.files) {
      this.files = fetch('./audio/samples.json').then(checkResponse).then(r => r.json()).then(async entries => {
        const files = [];
        // TRAE / GPT-6 / 模型 ID 无法确认: bound concurrent asset reads to four.
        let cursor = 0;
        await Promise.all(Array.from({length:4}, async () => {
          while (cursor < entries.length) {
            const item = entries[cursor++];
            const response = await fetch(item.file).then(checkResponse);
            files.push({...item, data:await response.arrayBuffer()});
          }
        }));
        return files;
      });
      // TRAE / GPT-6 / 模型 ID 无法确认: handle early rejection; prepare reports it.
      this.files.catch(() => {});
    }
    return this.files;
  }

  async prepare(onProgress = () => {}) {
    if (!this.context) {
      this.context = new AudioContext({latencyHint:'interactive'});
      const ctx = this.context;
      this.input = ctx.createGain();
      this.dry = ctx.createGain();
      this.wet = ctx.createGain();
      this.master = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.003;
      compressor.release.value = 0.2;
      const room = ctx.createConvolver();
      const length = Math.floor(ctx.sampleRate * 1.5);
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
      let seed = 731;
      for (let channel = 0; channel < 2; channel++) {
        const data = impulse.getChannelData(channel);
        for (let i = 0; i < length; i++) {
          seed = (seed * 16807) % 2147483647;
          data[i] = (seed / 1073741824 - 1) * Math.pow(1 - i / length, 3.4);
        }
      }
      room.buffer = impulse;
      this.input.connect(this.dry).connect(compressor);
      this.input.connect(room).connect(this.wet).connect(compressor);
      compressor.connect(this.master).connect(ctx.destination);
      this.setVolume(this.volume);
      this.setReverb(this.reverb);
    }
    // TRAE / GPT-6 / 模型 ID 无法确认: resume inside the trusted input handler.
    await this.context.resume();
    if (this.buffers.length) return;
    if (!this.loading) {
      this.loading = this.preload().then(async files => {
        const decoded = [];
        for (const file of files) {
          const buffer = await this.context.decodeAudioData(file.data.slice(0));
          decoded.push({pitch:file.pitch, buffer});
          onProgress(decoded.length, files.length);
        }
        this.buffers = decoded.sort((a,b) => a.pitch-b.pitch);
        this.files = null;
      }).catch(error => {
        this.loading = null;
        this.files = null;
        throw error;
      });
    }
    await this.loading;
  }

  setVolume(value) {
    this.volume = value;
    if (this.master) this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.015);
  }

  setReverb(value) {
    this.reverb = value;
    if (this.wet) {
      this.wet.gain.setTargetAtTime(value * 0.8, this.context.currentTime, 0.025);
      this.dry.gain.setTargetAtTime(1 - value * 0.2, this.context.currentTime, 0.025);
    }
  }

  play(pitch, velocity = 90, when = this.context.currentTime, duration = null, group = 'manual', elapsed = 0) {
    if (!this.buffers.length || this.context.state !== 'running') return null;
    // TRAE / GPT-6 / 模型 ID 无法确认: bound polyphony, preserving new notes.
    if (this.voices.size >= 160) this.stopVoice(this.voices.values().next().value, this.context.currentTime);
    const sample = this.buffers.reduce((a,b) => Math.abs(a.pitch-pitch) <= Math.abs(b.pitch-pitch) ? a : b);
    const ctx = this.context;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = sample.buffer;
    source.playbackRate.value = 2 ** ((pitch - sample.pitch) / 12);
    const offset = elapsed * source.playbackRate.value;
    if (offset >= sample.buffer.duration) return null;
    const level = 0.45 * (velocity / 127) ** 1.5;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.005);
    source.connect(gain).connect(this.input);
    const voice = {source, gain, group, level, when, stopped:false};
    this.voices.add(voice);
    source.onended = () => {
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(when, offset);
    if (duration !== null) this.release(voice, when + Math.max(0.015, duration));
    return voice;
  }

  release(voice, when = this.context.currentTime, tail = 0.24) {
    if (!voice || voice.stopped) return;
    const param = voice.gain.gain;
    param.cancelAndHoldAtTime(when);
    param.linearRampToValueAtTime(0, when + tail);
    voice.source.stop(when + tail + 0.01);
  }

  stopVoice(voice, when) {
    if (!voice || voice.stopped) return;
    voice.stopped = true;
    voice.gain.gain.cancelScheduledValues(when);
    if (voice.when > when) {
      voice.gain.gain.setValueAtTime(0, when);
      voice.source.stop(when);
    } else {
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, when);
      voice.gain.gain.linearRampToValueAtTime(0, when + 0.015);
      voice.source.stop(when + 0.02);
    }
  }

  stop(group) {
    if (!this.context) return;
    for (const voice of this.voices) if (!group || voice.group === group) this.stopVoice(voice, this.context.currentTime);
  }

  click(when, accent) {
    const ctx = this.context;
    const source = ctx.createOscillator();
    const gain = ctx.createGain();
    source.frequency.value = accent ? 1320 : 880;
    gain.gain.setValueAtTime(0.10, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.035);
    source.connect(gain).connect(this.master);
    const voice = {source, gain, group:'auto', level:0.1, when, stopped:false};
    this.voices.add(voice);
    source.onended = () => {this.voices.delete(voice); source.disconnect(); gain.disconnect();};
    source.start(when);
    source.stop(when + 0.04);
  }

  dispose() {
    this.stop();
    return this.context?.close();
  }
}

function checkResponse(response) {
  if (!response.ok) throw new Error(`ASSET_READ_FAILED:${response.status}`);
  return response;
}

export function lowerBound(notes, beat) {
  let low=0, high=notes.length;
  while (low < high) {
    const mid=(low+high)>>>1;
    if (notes[mid][0] < beat) low=mid+1; else high=mid;
  }
  return low;
}

// TRAE / GPT-6 / 模型 ID 无法确认: the audio clock owns time; rAF only observes.
// Small scheduled segments allow exact loop boundaries without whole-song baking.
export class Transport {
  constructor(piano, onChange) {
    this.piano = piano;
    this.onChange = onChange;
    this.playing = false;
    this.position = 0;
    this.speed = 1;
    this.enabled = [true, true];
    this.metronome = false;
    this.loop = {enabled:false, a:0, b:16};
    this.segments = [];
    this.timer = null;
  }

  get end() {return this.loop.enabled ? this.loop.b : this.song.durationBeats;}
  span(a,b) {return (this.timeline.seconds(b)-this.timeline.seconds(a))/this.speed;}
  beatAfter(beat,seconds) {return this.timeline.beat(this.timeline.seconds(beat)+seconds*this.speed);}

  setSong(song) {
    this.pause(false);
    this.song = song;
    this.timeline = timelineFor(song);
    this.position = 0;
    this.loop = {enabled:false, a:0, b:Math.min(16,song.durationBeats)};
    this.onChange?.();
  }

  segment(beat, time) {
    return {beat, time, end:this.end, endTime:time+this.span(beat,this.end),
      cursor:lowerBound(this.song.notes, beat), click:Math.ceil(beat), carried:false};
  }

  play() {
    if (this.playing) return;
    if (this.position >= this.end || (this.loop.enabled && this.position < this.loop.a)) this.position = this.loop.enabled ? this.loop.a : 0;
    this.playing = true;
    this.segments = [this.segment(this.position, this.piano.context.currentTime + 0.035)];
    this.pump();
    this.timer = setInterval(() => this.pump(), 25);
    this.onChange();
  }

  getBeat() {
    if (!this.playing) return this.position;
    const now = this.piano.context.currentTime;
    const current = this.segments.find(s => now < s.endTime) || this.segments.at(-1);
    return Math.min(current.end, this.beatAfter(current.beat,Math.max(0,now-current.time)));
  }

  pause(notify=true) {
    if (this.playing) this.position = this.getBeat();
    this.playing = false;
    clearInterval(this.timer);
    this.timer = null;
    this.piano.stop('auto');
    this.segments = [];
    if(notify)this.onChange?.();
  }

  seek(beat) {
    const playing = this.playing;
    this.pause();
    this.position = Math.max(0, Math.min(this.song.durationBeats, beat));
    if (playing) this.play();
    this.onChange();
  }

  configure(change) {
    const playing = this.playing;
    const beat = this.getBeat();
    this.pause();
    Object.assign(this, change);
    this.position = beat;
    if (playing) this.play();
    this.onChange();
  }

  pump() {
    if (!this.playing) return;
    const now = this.piano.context.currentTime;
    const horizon = now + 0.14;
    let last = this.segments.at(-1);
    // TRAE / GPT-6 / 模型 ID 无法确认: prevent bursts after an event-loop stall.
    if (now > last.endTime && !this.loop.enabled) {
      this.pause(); this.position = this.song.durationBeats; this.onChange(); return;
    }
    const loopSeconds=this.loop.enabled?this.span(this.loop.a,this.loop.b):0;
    if (this.loop.enabled && now-last.endTime > loopSeconds) {
      this.piano.stop('auto');
      const offset = (now-last.endTime) % loopSeconds;
      this.segments = [this.segment(this.beatAfter(this.loop.a,offset), now+0.015)];
      last = this.segments[0];
    }
    while (this.loop.enabled && last.endTime < horizon) {
      last = this.segment(this.loop.a, last.endTime);
      this.segments.push(last);
    }
    for (const segment of this.segments) {
      if (segment.time > horizon || segment.endTime < now) continue;
      if (!segment.carried) {
        segment.carried = true;
        for (let i=0; i<segment.cursor; i++) {
          const note=this.song.notes[i];
          if (note[0]+note[1] > segment.beat) this.scheduleNote(note, segment, now, true);
        }
      }
      const until = Math.min(segment.end, this.beatAfter(segment.beat,horizon-segment.time));
      while (segment.cursor < this.song.notes.length && this.song.notes[segment.cursor][0] < until) {
        this.scheduleNote(this.song.notes[segment.cursor++], segment, now, false);
      }
      while (segment.click < until) {
        const when = segment.time + this.span(segment.beat,segment.click);
        const bar=this.timeline.bars[this.timeline.barIndex(segment.click)];
        if (this.metronome && when >= now) this.piano.click(when, Math.abs(segment.click+(this.song.scoreOffsetBeats||0)-bar.start)<1e-6);
        segment.click++;
      }
    }
    while (this.segments.length > 1 && this.segments[0].endTime <= now) this.segments.shift();
  }

  scheduleNote(note, segment, now, carried) {
    const [start,length,pitch,velocity,hand] = note;
    if (!this.enabled[hand]) return;
    const onset = carried ? segment.beat : start;
    const originalTime = segment.time+this.span(segment.beat,onset);
    // TRAE / GPT-6 / 模型 ID 无法确认: skip expired notes without catch-up chords.
    const endTime = segment.time+this.span(segment.beat,Math.min(start+length,segment.end));
    if (endTime <= now || (!carried && originalTime < now-0.1)) return;
    const when = Math.max(now, originalTime);
    const elapsed = (carried ? this.span(start,segment.beat) : 0) + Math.max(0,now-originalTime);
    this.piano.play(pitch, velocity, when, endTime-when, 'auto', elapsed);
  }
}
