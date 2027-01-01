import {timelineFor} from './timeline.js';
import {keyEndBeat} from './note-events.js';
import {NoteRenderer} from './note-renderer.js';
import {isBlack,keyboardLayout} from './zenith-textured.js';
import {NeonEffects,SPARK_LIFETIME,strikeColor} from './neon-effects.js';
export const NOTE_NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const BINDINGS=['KeyA','KeyW','KeyS','KeyE','KeyD','KeyF','KeyT','KeyG','KeyY','KeyH','KeyU','KeyJ','KeyK','KeyO','KeyL','KeyP','Semicolon'];
export {isBlack};
export const noteName=p=>NOTE_NAMES[p%12]+(Math.floor(p/12)-1);

export class KeyboardView {
  constructor(element) {this.element=element;this.keys=new Map();this.range=88;this.base=60;}
  build(range=88,base=60,showNames=true) {
    this.range=range;this.base=base;this.keys.clear();this.element.replaceChildren();
    for(const [p,geometry] of keyboardLayout(range)) {
      const {black}=geometry,width=geometry.width*100,left=geometry.left*100;
      const key=document.createElement('button');
      key.type='button';key.className=`piano-key ${black?'black':'white'}`;
      key.classList.toggle('octave-start',p%12===0);
      key.dataset.pitch=p;key.style.left=`${left}%`;key.style.width=`${width}%`;
      key.setAttribute('aria-label',noteName(p));key.tabIndex=-1;
      const name=document.createElement('span');name.className='key-name';name.textContent=noteName(p);
      const binding=document.createElement('span');binding.className='key-binding';
      const code=BINDINGS[p-base];binding.textContent=code?code==='Semicolon'?';':code.slice(3):'';
      key.append(name,binding);this.element.append(key);
      this.keys.set(p,{element:key,left:left/100,width:width/100,black});
    }
    this.element.classList.toggle('key-names-off',!showNames);
  }
  paint(active) {
    for(const [pitch,key] of this.keys) {
      const color=active.get(pitch);
      const on=Boolean(color);
      if(key.active===on && key.color===color) continue;
      key.active=on;key.color=color;key.element.classList.toggle('active',on);
      key.element.style.setProperty('--note-color',color||'#ffffff');
    }
  }
}

export class Waterfall {
  constructor(canvas,keyboard,onError,onRestore,hands) {
    this.hands=hands;
    this.canvas=canvas;this.keyboard=keyboard;this.width=0;this.height=0;
    this.renderer=new NoteRenderer(canvas,onError,()=>{this.reset();onRestore();});
    this.song=null;this.events=[];this.starts=[];this.ends=[];
    this.effects=new NeonEffects();this.motion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.motionChanged=false;
    this.onMotion=()=>{this.motionChanged=true;};
    this.motion?.addEventListener('change',this.onMotion);
  }
  colorFor() {return strikeColor;}
  prepare() {return this.renderer.prepare();}
  dispose() {this.motion?.removeEventListener('change',this.onMotion);this.effects.reset();this.renderer.dispose();}
  reset() {this.hands?.reset();this.effects.resetAutomatic();this.renderer.reset();}
  clearManual() {this.effects.clearManual();this.renderer.reset();}
  manualDown(id,pitch,velocity) {this.effects.manualDown(id,pitch,velocity,performance.now()/1000);}
  manualUp(id) {this.effects.manualUp(id,performance.now()/1000);}
  get animating() {return this.effects.animating||this.motionChanged;}
  indexSong(song) {
    this.song=song;this.timeline=timelineFor(song);this.starts=[];this.ends=[];
    let furthest=0;
    this.events=song.notes.map(([beat,length,pitch,velocity,register],id)=>{
      const start=this.timeline.seconds(beat),end=this.timeline.seconds(beat+length);
      const keyEnd=this.timeline.seconds(keyEndBeat(song,id));
      this.starts.push(start);this.ends.push(furthest=Math.max(furthest,end));
      return {start,keyEnd,end,pitch,velocity,register,id};
    });
    this.reset();
  }
  firstAfter(values,point) {
    let lo=0,hi=values.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(values[mid]<=point)lo=mid+1;else hi=mid;}
    return lo;
  }
  *eventsBetween(from,to) {
    for(let i=this.firstAfter(this.ends,from);i<this.events.length&&this.events[i].start<to;i++) {
      if(this.events[i].end>from)yield this.events[i];
    }
  }
  *windowEvents(seconds,screenSeconds,speed,loop) {
    const from=seconds-SPARK_LIFETIME*speed,to=seconds+screenSeconds;
    const a=loop?.enabled?this.timeline.seconds(loop.a):NaN;
    const b=loop?.enabled?this.timeline.seconds(loop.b):NaN;
    if(!(Number.isFinite(a)&&Number.isFinite(b)&&b>a&&seconds>=a&&seconds<=b)) {
      yield* this.eventsBetween(from,to);return;
    }
    // Unfold future repetitions onto the current visual timeline. Match the
    // transport's carried notes at A and clipped releases at B, even for
    // loops shorter than the visible window or crossing tempo changes.
    for(let offset=0;a+offset<to;offset+=b-a) {
      const begin=Math.max(a,from-offset),end=Math.min(b,to-offset);
      if(begin>=end)continue;
      for(const event of this.eventsBetween(begin,end))yield {...event,
        start:Math.max(a,event.start)+offset,
        keyEnd:Math.max(a,Math.min(b,event.keyEnd))+offset,
        end:Math.min(b,event.end)+offset};
    }
  }
  draw(song,beat,enabled,{playing=false,speed=1,now=performance.now()/1000,loop}={}) {
    if(song!==this.song)this.indexSong(song);
    const width=this.canvas.clientWidth,height=this.canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio||1,2);
    if(width!==this.width||height!==this.height||dpr!==this.dpr) {
      this.width=width;this.height=height;this.dpr=dpr;
      this.canvas.width=Math.round(width*dpr);this.canvas.height=Math.round(height*dpr);
    }
    if(!width||!height) {this.reset();return new Map();}
    const seconds=this.timeline.seconds(beat);
    const keyboardHeight=Math.max(0,Math.min(1,1-this.keyboard.element.offsetTop/height));
    const screenSeconds=4*(1-keyboardHeight);
    if(!screenSeconds){this.reset();return new Map();}
    const majors=[],minors=[],recent=[],gestures=[];
    const showHands=playing&&this.hands&&this.hands.mode!=='off';
    for(const event of this.windowEvents(seconds,screenSeconds,speed,loop)) {
      if(!this.keyboard.keys.has(event.pitch)||!enabled[event.register])continue;
      if(showHands&&event.keyEnd>seconds&&event.start<=seconds+.19*speed)gestures.push(event);
      if(event.end>seconds)(isBlack(event.pitch)?minors:majors).push(event);
      if(event.start<=seconds&&event.keyEnd>seconds-SPARK_LIFETIME*speed)recent.push(event);
    }
    if(showHands)this.hands.draw(gestures,seconds,speed,now,enabled,this.motion?.matches===true);
    else this.hands?.reset();
    const effects=this.effects.sample({seconds,playing,speed,now,events:recent,keys:this.keyboard.keys,
      reducedMotion:this.motion?.matches===true});
    this.motionChanged=false;
    this.renderer.draw({notes:majors.concat(minors),keys:this.keyboard.keys,
      seconds,keyboardHeight,screenSeconds,width,height,...effects});
    return new Map([...effects.impacts.keys()].map(pitch=>[pitch,this.colorFor(pitch)]));
  }
}
