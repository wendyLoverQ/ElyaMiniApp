import {timelineFor} from './timeline.js';
import {keyEndBeat} from './note-events.js';
export {Piano} from './piano.js';

export function lowerBound(notes,beat) {
  let low=0,high=notes.length;
  while(low<high){const mid=(low+high)>>>1;if(notes[mid][0]<beat)low=mid+1;else high=mid;}
  return low;
}

// The audio clock owns time. Sample preparation pauses that clock mapping
// rather than substituting a wrong velocity layer or dropping late notes.
export class Transport {
  constructor(piano,onChange,onError) {
    this.piano=piano;this.onChange=onChange;this.onError=onError;
    this.playing=false;this.buffering=false;this.position=0;this.speed=1;
    this.enabled=[true,true];this.metronome=false;this.loop={enabled:false,a:0,b:16};
    this.segments=[];this.timer=null;this.generation=0;
  }
  get end() {return this.loop.enabled?this.loop.b:this.song.durationBeats;}
  span(a,b) {return (this.timeline.seconds(b)-this.timeline.seconds(a))/this.speed;}
  beatAfter(beat,seconds) {return this.timeline.beat(this.timeline.seconds(beat)+seconds*this.speed);}

  setSong(song) {
    this.pause(false);this.song=song;this.timeline=timelineFor(song);
    this.noteIndices=new Map(song.notes.map((note,index)=>[note,index]));
    this.position=0;this.loop={enabled:false,a:0,b:Math.min(16,song.durationBeats)};
    this.onChange?.();
  }
  segment(beat,time) {
    return {beat,time,end:this.end,endTime:time+this.span(beat,this.end),
      cursor:lowerBound(this.song.notes,beat),click:Math.ceil(beat),carried:false};
  }
  async play() {
    if(this.playing||this.buffering)return;
    const token=++this.generation;
    if(this.position>=this.end||this.loop.enabled&&this.position<this.loop.a)this.position=this.loop.enabled?this.loop.a:0;
    if(this.piano.preparePlayback) {
      this.buffering=true;this.onChange?.();
      try {await this.piano.preparePlayback(this.song,this.position,this.speed,this.loop,this.enabled);}
      catch(error) {
        if(token!==this.generation)return;
        this.buffering=false;this.onChange?.();throw error;
      }
      if(token!==this.generation)return;
      this.buffering=false;
    }
    this.piano.stop('auto');this.playing=true;
    this.segments=[this.segment(this.position,this.piano.context.currentTime+.035)];
    try {this.pump();} catch(error) {this.pause(false);throw error;}
    if(this.playing)this.timer=setInterval(()=>{try {this.pump();}catch(error){this.fail(error);}},25);
    this.onChange?.();
  }
  getBeat() {
    if(!this.playing)return this.position;
    const now=this.piano.context.currentTime;
    const current=this.segments.find(segment=>now<segment.endTime)||this.segments.at(-1);
    return Math.min(current.end,this.beatAfter(current.beat,Math.max(0,now-current.time)));
  }
  pause(notify=true) {
    if(this.playing)this.position=this.getBeat();
    this.generation++;this.playing=false;this.buffering=false;
    clearInterval(this.timer);this.timer=null;this.piano.stop('auto');this.segments=[];
    this.piano.endPlayback?.();if(notify)this.onChange?.();
  }
  finish() {
    this.generation++;this.position=this.song.durationBeats;this.playing=false;this.buffering=false;
    clearInterval(this.timer);this.timer=null;this.segments=[];this.piano.endPlayback?.();
    // Every queued note already has a natural release. Keep those releases
    // and resonance samples alive; explicit pause/seek still cancels them.
    this.onChange?.();
  }
  fail(error) {this.pause();this.onError?.(error);}
  seek(beat) {
    const resume=this.playing||this.buffering;
    this.pause();this.position=Math.max(0,Math.min(this.song.durationBeats,beat));
    if(resume)void this.play().catch(error=>this.fail(error));
    this.onChange?.();
  }
  configure(change) {
    const resume=this.playing||this.buffering,beat=this.getBeat();
    this.pause();Object.assign(this,change);this.position=beat;
    if(resume)void this.play().catch(error=>this.fail(error));
    this.onChange?.();
  }
  pump() {
    if(!this.playing)return;
    const now=this.piano.context.currentTime,horizon=now+.14;
    let last=this.segments.at(-1);
    if(now>last.endTime&&!this.loop.enabled){this.finish();return;}
    const loopSeconds=this.loop.enabled?this.span(this.loop.a,this.loop.b):0;
    if(this.loop.enabled&&now-last.endTime>loopSeconds) {
      this.piano.stop('auto');
      const offset=(now-last.endTime)%loopSeconds;
      this.segments=[this.segment(this.beatAfter(this.loop.a,offset),now+.015)];last=this.segments[0];
    }
    while(this.loop.enabled&&last.endTime<horizon) {
      last=this.segment(this.loop.a,last.endTime);this.segments.push(last);
    }
    const beat=this.getBeat();
    this.piano.prefetch?.(this.song,beat,this.speed,this.loop,this.enabled);
    if(this.piano.playbackReady&&!this.piano.playbackReady(this.song,beat,this.speed,this.loop,this.enabled)) {
      this.pause(false);void this.play().catch(error=>this.fail(error));return;
    }
    for(const segment of this.segments) {
      if(segment.time>horizon||segment.endTime<now)continue;
      if(!segment.carried) {
        segment.carried=true;
        for(let i=0;i<segment.cursor;i++) {
          const note=this.song.notes[i];
          if(note[0]+note[1]>segment.beat)this.scheduleNote(note,segment,now,true);
        }
      }
      const until=Math.min(segment.end,this.beatAfter(segment.beat,horizon-segment.time));
      while(segment.cursor<this.song.notes.length&&this.song.notes[segment.cursor][0]<until)
        this.scheduleNote(this.song.notes[segment.cursor++],segment,now,false);
      while(segment.click<until) {
        const when=segment.time+this.span(segment.beat,segment.click);
        const bar=this.timeline.bars[this.timeline.barIndex(segment.click)];
        if(this.metronome&&when>=now)this.piano.click(when,Math.abs(segment.click+(this.song.scoreOffsetBeats||0)-bar.start)<1e-6);
        segment.click++;
      }
    }
    while(this.segments.length>1&&this.segments[0].endTime<=now)this.segments.shift();
  }
  scheduleNote(note,segment,now,carried) {
    const [start,length,pitch,velocity,hand]=note;
    if(!this.enabled[hand])return;
    const onset=carried?segment.beat:start;
    const originalTime=segment.time+this.span(segment.beat,onset);
    const endTime=segment.time+this.span(segment.beat,Math.min(start+length,segment.end));
    if(endTime<=now||!carried&&originalTime<now-.1)return;
    const when=Math.max(now,originalTime);
    const elapsed=(carried?this.span(start,segment.beat):0)+Math.max(0,now-originalTime);
    const index=this.noteIndices?.get(note);
    const keyEnd=index===undefined?start+length:keyEndBeat(this.song,index);
    const keyTime=segment.time+this.span(segment.beat,Math.min(keyEnd,segment.end));
    this.piano.play(pitch,velocity,when,endTime-when,'auto',elapsed,
      {keyDuration:Math.max(0,keyTime-when),gain:this.song.noteGains?.[index]??1});
  }
}
