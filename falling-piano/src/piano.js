import {SampleBank} from './sample-bank.js';
import {timelineFor} from './timeline.js';

const MAX_VOICES=128;
const LOOKAHEAD_SECONDS=3;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const db=value=>10**(value/20);
function firstAfter(values,point) {
  let low=0,high=values.length;
  while(low<high){const mid=(low+high)>>>1;if(values[mid]<=point)low=mid+1;else high=mid;}
  return low;
}

export class Piano {
  constructor() {
    this.bank=new SampleBank();this.context=null;this.voices=new Set();
    this.volume=.7;this.reverb=.2;this.pedalDown=false;this.pedalSerial=0;
    this.disposed=false;this.pedalPinned=false;this.windowKey=null;this.windowLoading=null;
    this.indices=new WeakMap();this.onProgress=()=>{};
  }
  get ready() {return Boolean(this.context&&this.bank.manifest);}
  preload() {return this.bank.init();}

  async prepare(onProgress=()=>{}) {
    if(this.disposed)throw new Error('PIANO_DISPOSED');
    this.onProgress=onProgress;
    if(!this.context) {
      const ctx=this.context=new AudioContext({latencyHint:'interactive'});
      this.bank.attachContext(ctx);
      this.input=ctx.createGain();this.dry=ctx.createGain();this.wet=ctx.createGain();this.master=ctx.createGain();
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-3;limiter.knee.value=3;limiter.ratio.value=12;
      limiter.attack.value=.009;limiter.release.value=.18;
      const room=ctx.createConvolver(),length=Math.floor(ctx.sampleRate*1.5);
      const impulse=ctx.createBuffer(2,length,ctx.sampleRate);
      let seed=731;
      for(let channel=0;channel<2;channel++) {
        const data=impulse.getChannelData(channel);
        for(let i=0;i<length;i++) {
          seed=(seed*16807)%2147483647;
          data[i]=(seed/1073741824-1)*Math.pow(1-i/length,3.4);
        }
      }
      room.buffer=impulse;
      const body=ctx.createBiquadFilter(),presence=ctx.createBiquadFilter();
      body.type='peaking';body.frequency.value=320;body.Q.value=.85;body.gain.value=-2;
      presence.type='highshelf';presence.frequency.value=2800;presence.gain.value=2.5;
      this.input.connect(body).connect(presence).connect(this.dry).connect(limiter);
      this.input.connect(room).connect(this.wet).connect(limiter);
      limiter.connect(this.master).connect(ctx.destination);
      this.setVolume(this.volume);this.setReverb(this.reverb);
    }
    // Resume is requested by the actual play/key handler, not by asset preload.
    await this.context.resume();
    await this.bank.init();
    const pedals=this.pedalSamples();
    if(!this.pedalPinned) {
      pedals.forEach(sample=>this.bank.retain(sample.id));this.pedalPinned=true;
    }
    await this.bank.ensure(pedals,{onProgress});
  }
  pedalSamples() {
    return [...(this.bank.byKind.get('pedal-down')||[]),...(this.bank.byKind.get('pedal-up')||[])];
  }
  async prepareNote(pitch,velocity) {
    if(!this.ready||this.context.state!=='running')await this.prepare();
    return this.bank.acquire(this.bank.assetsForNote(pitch,velocity));
  }
  setVolume(value) {
    this.volume=clamp(value,0,1);
    if(this.master)this.master.gain.setTargetAtTime(this.volume,this.context.currentTime,.015);
  }
  setReverb(value) {
    this.reverb=clamp(value,0,.6);
    if(this.wet) {
      this.wet.gain.setTargetAtTime(this.reverb*.34,this.context.currentTime,.025);
      this.dry.gain.setTargetAtTime(1-this.reverb*.12,this.context.currentTime,.025);
    }
  }

  songIndex(song) {
    if(!this.indices.has(song)) {
      const timeline=timelineFor(song),ends=[];let furthest=0;
      const events=song.notes.map(note=>{
        const start=timeline.seconds(note[0]),end=timeline.seconds(note[0]+note[1]);
        ends.push(furthest=Math.max(furthest,end));return {start,end,note};
      });
      this.indices.set(song,{timeline,events,ends});
    }
    return this.indices.get(song);
  }
  playbackSamples(song,beat,speed,loop,enabled,ahead=LOOKAHEAD_SECONDS) {
    const {timeline,events,ends}=this.songIndex(song),seconds=timeline.seconds(beat);
    const assets=new Map(),ranges=[];
    const a=loop?.enabled?timeline.seconds(loop.a):NaN,b=loop?.enabled?timeline.seconds(loop.b):NaN;
    if(Number.isFinite(a)&&Number.isFinite(b)&&b>a&&seconds>=a&&seconds<=b) {
      ranges.push([seconds,Math.min(b,seconds+ahead*speed)]);
      if(seconds+ahead*speed>b)ranges.push([a,Math.min(b,a+seconds+ahead*speed-b)]);
    } else ranges.push([seconds,Math.min(timeline.duration,seconds+ahead*speed)]);
    for(const [from,to] of ranges) {
      for(let i=firstAfter(ends,from);i<events.length&&events[i].start<to;i++) {
        const event=events[i],note=event.note;
        if(event.end<=from||!enabled[note[4]])continue;
        for(const sample of this.bank.assetsForNote(note[2],note[3]))assets.set(sample.id,sample);
      }
    }
    return [...assets.values()];
  }
  async preparePlayback(song,beat,speed,loop,enabled) {
    if(!this.ready||this.context.state!=='running')await this.prepare(this.onProgress);
    const samples=this.playbackSamples(song,beat,speed,loop,enabled);
    this.windowKey=samples.map(sample=>sample.id).sort().join('|');
    this.bank.setWindow(samples.map(sample=>sample.id));
    await this.bank.ensure(samples,{onProgress:this.onProgress});
  }
  prefetch(song,beat,speed,loop,enabled) {
    if(!this.ready)return;
    const samples=this.playbackSamples(song,beat,speed,loop,enabled);
    const key=samples.map(sample=>sample.id).sort().join('|');
    if(key===this.windowKey)return;
    this.windowKey=key;this.bank.setWindow(samples.map(sample=>sample.id));
    this.windowLoading=this.bank.ensure(samples).catch(()=>{
      // A foreground preparation reports failures; the scheduler pauses instead of dropping notes.
      if(this.windowKey===key)this.windowKey=null;
    });
  }
  playbackReady(song,beat,speed,loop,enabled) {
    return this.playbackSamples(song,beat,speed,loop,enabled,.18).every(sample=>this.bank.has(sample.id));
  }
  endPlayback() {this.windowKey=null;if(this.bank.manifest&&!this.disposed)this.bank.setWindow([]);}

  makeVoice(samples,{pitch,velocity,when,group,elapsed=0,automatic=false,gain=1}) {
    if(this.voices.size>=MAX_VOICES) {
      const voices=[...this.voices],now=this.context.currentTime;
      const victim=voices.find(voice=>voice.effect)||voices.find(voice=>voice.releaseAt!==null&&voice.releaseAt<=now)||voices[0];
      this.stopVoice(victim,now);
    }
    const voice={pitch,velocity,gain,when,group,elapsed,components:new Set(),pins:samples.map(sample=>sample.id),
      samples,keyReleased:automatic,keyOffAt:null,releaseAt:null,stopped:false,cleaned:false};
    voice.pins.forEach(id=>this.bank.retain(id));this.voices.add(voice);return voice;
  }
  component(voice,sample,buffer,when,level,elapsed=0) {
    if(!buffer)throw new Error('SAMPLE_NOT_READY:'+sample.id);
    const rate=sample.pitch===undefined?1:2**((voice.pitch-sample.pitch+(sample.tuneCents||0)/100)/12);
    const offset=Math.max(0,elapsed*rate);
    if(offset>=buffer.duration)return null;
    const ctx=this.context,source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;source.playbackRate.value=rate;
    gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(level,when+.002);
    source.connect(gain).connect(this.input);
    const component={source,gain,sample,buffer,rate,offset,when,ended:false};
    voice.components.add(component);
    source.onended=()=>{
      component.ended=true;voice.components.delete(component);source.disconnect();gain.disconnect();this.cleanup(voice);
    };
    try {source.start(when,offset);} catch(error) {
      voice.components.delete(component);source.disconnect();gain.disconnect();throw error;
    }
    return component;
  }
  cleanup(voice) {
    if(voice.cleaned||voice.components.size||!voice.keyReleased&&!voice.stopped)return;
    voice.cleaned=true;voice.pins.forEach(id=>this.bank.release(id));this.voices.delete(voice);
  }
  play(pitch,velocity=90,when=this.context?.currentTime,duration=null,group='manual',elapsed=0,options={}) {
    if(!this.ready||this.context.state!=='running'||this.disposed)return null;
    velocity=clamp(Math.round(velocity),1,127);
    const gain=options.gain??1;
    if(!Number.isFinite(gain)||gain<0||gain>1)throw new Error('INVALID_NOTE_GAIN');
    if(gain===0)return null;
    const samples=this.bank.assetsForNote(pitch,velocity);
    const attacks=samples.filter(item=>item.kind==='attack');
    const zone=this.bank.manifest.velocityLayers.find(zone=>zone.layer===attacks[0].layer);
    const distance=Math.min(velocity-zone.low,zone.high-velocity);
    const angle=attacks.length===2?(7-distance)*Math.PI/30:0;
    const level=.78*(velocity/127)**1.35*gain;
    const voice=this.makeVoice(samples,{pitch,velocity,gain,when,group,elapsed,automatic:duration!==null});
    try {
      voice.attacks=[];
      for(const [index,sample] of attacks.entries()) {
        const buffer=options.prepared?.buffers.get(sample.id)||this.bank.get(sample.id);
        const weight=index===0?Math.cos(angle):Math.sin(angle);
        const part=this.component(voice,sample,buffer,when,level*weight*sample.level,elapsed);
        if(part)voice.attacks.push(part);
      }
      voice.main=voice.attacks[0];
      if(!voice.main) {voice.stopped=true;this.cleanup(voice);return null;}
      if(duration!==null) {
        const keyDuration=options.keyDuration??duration;
        if(keyDuration>0)this.releaseComponents(voice,when+keyDuration,options.prepared);
        this.releaseMain(voice,when+Math.max(.015,duration));
      }
      return voice;
    } catch(error) {this.stopVoice(voice,this.context.currentTime);throw error;}
  }
  releaseComponents(voice,when,prepared) {
    if(voice.keyOffAt!==null||voice.stopped)return;
    voice.keyOffAt=when;
    const held=Math.max(0,when-voice.when+voice.elapsed);
    for(const sample of voice.samples) {
      if(sample.kind==='attack')continue;
      const buffer=prepared?.buffers.get(sample.id)||this.bank.get(sample.id);
      const level=.65*voice.gain*db(sample.gainDb||0)*(voice.velocity/127)**(sample.velocityTrack??1)*db(-(sample.rtDecay||0)*held);
      this.component(voice,sample,buffer,when,level);
    }
  }
  releaseMain(voice,when,tail) {
    if(voice.stopped)return;
    voice.releaseAt=when;
    for(const part of voice.attacks) {
      if(part.ended)continue;
      const duration=tail??part.sample.releaseSeconds;
      part.gain.gain.cancelAndHoldAtTime(when);
      part.gain.gain.linearRampToValueAtTime(0,when+duration);
      part.source.stop(when+duration+.01);
    }
  }
  keyUp(voice,when=this.context?.currentTime) {
    if(!voice||voice.stopped||voice.keyReleased)return;
    voice.keyReleased=true;this.releaseComponents(voice,when);
    if(!this.pedalDown)this.releaseMain(voice,when);
    this.cleanup(voice);
  }
  release(voice,when=this.context?.currentTime,tail) {
    if(!voice||voice.stopped)return;
    voice.keyReleased=true;this.releaseComponents(voice,when);this.releaseMain(voice,when,tail);this.cleanup(voice);
  }
  setPedal(on,{silent=false}={}) {
    on=Boolean(on);if(on===this.pedalDown)return;
    this.pedalDown=on;
    if(!this.context)return;
    const now=this.context.currentTime;
    for(const voice of this.voices) {
      if(voice.group!=='manual'||voice.effect||voice.stopped||!voice.keyReleased||!voice.attacks.some(part=>!part.ended))continue;
      if(!on&&voice.releaseAt===null)this.releaseMain(voice,now);
      else if(on&&voice.releaseAt!==null&&now-voice.releaseAt>=0&&now-voice.releaseAt<.12) {
        for(const part of voice.attacks) {
          if(part.ended)continue;
          part.gain.gain.cancelAndHoldAtTime(now);
          part.source.stop(part.when+(part.buffer.duration-part.offset)/part.rate+.01);
        }
        voice.releaseAt=null;
      }
    }
    if(!silent&&this.ready&&this.context.state==='running')this.pedalSound(on,now);
  }
  pedalSound(down,when=this.context.currentTime,group='manual') {
    const samples=this.bank.byKind.get(down?'pedal-down':'pedal-up')||[];
    const sample=samples[this.pedalSerial++%samples.length],buffer=sample&&this.bank.get(sample.id);
    if(!buffer)return;
    const voice=this.makeVoice([sample],{pitch:60,velocity:127,when,group,automatic:true});voice.effect=true;
    try {voice.main=this.component(voice,sample,buffer,when,.65*db(sample.gainDb));}
    catch(error){this.stopVoice(voice,this.context.currentTime);throw error;}
  }
  stopVoice(voice,when=this.context.currentTime) {
    if(!voice||voice.stopped)return;
    voice.stopped=true;this.voices.delete(voice);
    for(const component of voice.components) {
      if(component.ended)continue;
      if(component.when>when) {
        component.gain.gain.cancelScheduledValues(when);component.gain.gain.setValueAtTime(0,when);component.source.stop(when);
      } else {
        component.gain.gain.cancelAndHoldAtTime(when);component.gain.gain.linearRampToValueAtTime(0,when+.015);component.source.stop(when+.02);
      }
    }
    this.cleanup(voice);
  }
  stop(group) {
    if(!this.context)return;
    for(const voice of [...this.voices])if(!group||voice.group===group)this.stopVoice(voice,this.context.currentTime);
  }
  click(when,accent) {
    const ctx=this.context,source=ctx.createOscillator(),gain=ctx.createGain();
    const voice=this.makeVoice([],{pitch:60,velocity:90,when,group:'auto',automatic:true});
    source.frequency.value=accent?1320:880;gain.gain.setValueAtTime(.08,when);
    gain.gain.exponentialRampToValueAtTime(.0001,when+.035);source.connect(gain).connect(this.master);
    const component={source,gain,when,ended:false};voice.components.add(component);
    source.onended=()=>{component.ended=true;voice.components.delete(component);source.disconnect();gain.disconnect();this.cleanup(voice);};
    source.start(when);source.stop(when+.04);
  }
  dispose() {
    this.disposed=true;this.stop();this.bank.dispose();return this.context?.close();
  }
}
