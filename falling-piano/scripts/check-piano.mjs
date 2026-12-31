import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Piano,Transport} from '../src/engine.js';
const manifest=JSON.parse(await readFile(new URL('../audio/samples.json',import.meta.url),'utf8'));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

function instrument() {
  const sources=[],pins=new Map();
  const parameter=()=>({value:1,events:[],setValueAtTime(value,time){this.events.push(['set',value,time]);},
    linearRampToValueAtTime(value,time){this.events.push(['ramp',value,time]);},
    exponentialRampToValueAtTime(value,time){this.events.push(['exp',value,time]);},
    setTargetAtTime(){},cancelAndHoldAtTime(time){this.events.push(['hold',time]);},cancelScheduledValues(){}});
  const context={currentTime:10,state:'running',createGain:()=>({gain:parameter(),connect(node){return node;},disconnect(){}}),
    createBufferSource(){
      const source={playbackRate:{value:1},stops:[],started:false,ended:false,
        connect(node){return node;},disconnect(){},
        start(time,offset=0){this.when=time;this.offset=offset;this.started=true;},
        stop(time){this.stops.push(time);}};
      sources.push(source);return source;
    },
    advance(time){
      this.currentTime=time;
      for(const source of sources) {
        const natural=source.started?source.when+(source.buffer.duration-source.offset)/source.playbackRate.value:Infinity;
        const end=Math.min(natural,source.stops.at(-1)??Infinity);
        if(!source.ended&&end<=time){source.ended=true;source.onended?.();}
      }
    },close(){this.state='closed';return Promise.resolve();}};
  const byKind=new Map();
  for(const sample of manifest.samples){if(!byKind.has(sample.kind))byKind.set(sample.kind,[]);byKind.get(sample.kind).push(sample);}
  const buffers=new Map(manifest.samples.map(sample=>[sample.id,{id:sample.id,duration:sample.kind==='attack'?12:.3}]));
  const nearest=(kind,pitch)=>byKind.get(kind)?.reduce((a,b)=>Math.abs(a.pitch-pitch)<=Math.abs(b.pitch-pitch)?a:b);
  const bank={manifest,byKind,attachContext(){},init:async()=>manifest,
    select(pitch,velocity){const zone=manifest.velocityLayers.find(zone=>velocity>=zone.low&&velocity<=zone.high);
      return byKind.get('attack').filter(sample=>sample.layer===zone.layer).reduce((a,b)=>Math.abs(a.pitch-pitch)<=Math.abs(b.pitch-pitch)?a:b);},
    assetsForNote(pitch,velocity){return [this.select(pitch,velocity),nearest('hammer',pitch),
      ...(pitch<=88?[nearest(velocity<=44?'resonance-soft':'resonance-loud',pitch),nearest('resonance-extra',pitch)]:[])];},
    get:id=>buffers.get(id),has:id=>buffers.has(id),ensure:async()=>{},setWindow(){},
    retain(id){pins.set(id,(pins.get(id)||0)+1);},release(id){assert.ok(pins.get(id)>0,id);pins.set(id,pins.get(id)-1);},
    async acquire(samples){samples.forEach(sample=>this.retain(sample.id));let released=false;
      return {buffers:new Map(samples.map(sample=>[sample.id,buffers.get(sample.id)])),release:()=>{
        if(released)return;released=true;samples.forEach(sample=>this.release(sample.id));}};},dispose(){}};
  const piano=new Piano();piano.bank=bank;piano.context=context;piano.input={};piano.master={};
  return {piano,context,sources,pins};
}

// Song selection must also work before the bank or AudioContext is initialized.
{
  const piano=new Piano(),transport=new Transport(piano,()=>{});
  transport.setSong({bpm:120,meter:[4,4],key:'C',durationBeats:2,notes:[[0,1,60,90,1]]});
  assert.equal(transport.position,0);assert.equal(piano.context,null);piano.dispose();
}

// Different velocities select different actual recordings, not just gain changes.
{
  const {piano,context}=instrument();
  const soft=piano.play(60,30),strong=piano.play(60,110);
  assert.equal(soft.main.sample.layer,2);assert.equal(strong.main.sample.layer,14);
  assert.notEqual(soft.main.buffer.id,strong.main.buffer.id);
  close(soft.main.rate,2**((soft.main.sample.tuneCents/100)/12));
  piano.keyUp(soft);close(soft.releaseAt,context.currentTime);
  close(soft.main.source.stops.at(-1),context.currentTime+1.01);
  const high=piano.play(100,90);piano.keyUp(high);
  close(high.main.source.stops.at(-1),context.currentTime+4.01);
  piano.stop();context.advance(30);
}

// Channel gain changes loudness, never the recorded touch-velocity layer.
{
  const {piano}=instrument();
  const normal=piano.play(60,96,10,1,'auto',0,{gain:1});
  const quiet=piano.play(60,96,10,1,'auto',0,{gain:.25});
  assert.equal(normal.main.sample.id,quiet.main.sample.id);
  close(quiet.main.gain.gain.events.find(event=>event[0]==='ramp')[1],
    normal.main.gain.gain.events.find(event=>event[0]==='ramp')[1]*.25);
  assert.equal(piano.play(60,96,10,1,'auto',0,{gain:0}),null);
  piano.stop();
}

// Key release noises occur at the physical key release; damped audio may sustain longer.
{
  const {piano}=instrument();
  const voice=piano.play(60,80,10,2,'auto',0,{keyDuration:.5});
  assert.equal(voice.keyOffAt,10.5);
  assert.equal(voice.releaseAt,12);
  const auxiliaries=[...voice.components].filter(component=>component!==voice.main);
  assert.equal(auxiliaries.length,3);
  assert.ok(auxiliaries.every(component=>component.when===10.5));
  const carried=piano.play(60,80,10,1,'auto',2,{keyDuration:0});
  assert.equal(carried.components.size,1,'seeking into a pedal tail invents no key-release noise');
  piano.stop();
}

// Manual sustain and pedal catch use one shared instrument state.
{
  const {piano,context}=instrument();
  piano.setPedal(true);
  const voice=piano.play(60,90);piano.keyUp(voice);
  assert.equal(voice.releaseAt,null);assert.equal(voice.main.source.stops.length,0);
  context.currentTime=10.2;piano.setPedal(false);close(voice.releaseAt,10.2);
  context.currentTime=10.25;piano.setPedal(true);
  assert.equal(voice.releaseAt,null,'quick re-pedaling catches a still-ringing note');
  assert.ok(voice.main.source.stops.at(-1)>20);
  const pedalVoices=[...piano.voices].filter(item=>item.effect);
  assert.equal(pedalVoices.length,3);
  piano.stop('manual');context.advance(30);
  assert.equal(piano.voices.size,0);
}

// Natural completion lets the pre-scheduled release finish; pause still cancels it.
{
  const {piano,context,pins}=instrument();
  const transport=new Transport(piano,()=>{});
  transport.setSong({bpm:120,meter:[4,4],key:'C',durationBeats:2,notes:[[0,2,60,96,1]]});
  try {
    await transport.play();
    const voice=[...piano.voices].find(item=>item.group==='auto');
    const plannedStop=voice.main.source.stops.at(-1),end=transport.segments[0].endTime;
    context.currentTime=end+.015;transport.pump();
    assert.equal(transport.playing,false);assert.equal(transport.position,2);
    assert.equal(voice.main.source.stops.at(-1),plannedStop,'song end preserves the natural release');
    assert.ok(piano.voices.has(voice));
    transport.pause();assert.ok(voice.main.source.stops.at(-1)<plannedStop);
    context.advance(30);assert.ok([...pins.values()].every(count=>count===0));
  } finally {transport.pause();}
}

// Canceling a pending sample preparation never starts playback later.
{
  const {piano}=instrument();let resolve;
  piano.preparePlayback=()=>new Promise(done=>{resolve=done;});
  const transport=new Transport(piano,()=>{});
  transport.setSong({bpm:120,meter:[4,4],key:'C',durationBeats:2,notes:[[0,1,60,96,1]]});
  const pending=transport.play();assert.equal(transport.buffering,true);
  transport.pause();resolve();await pending;
  assert.equal(transport.playing,false);assert.equal(transport.buffering,false);assert.equal(transport.timer,null);
}
{
  const {piano,context}=instrument();
  for(let i=0;i<180;i++)piano.play(60,64);
  assert.equal(piano.voices.size,128,'voice stealing removes the victim immediately');
  piano.stop();context.advance(30);assert.equal(piano.voices.size,0);
}
console.log('PASS: real velocity layers, tuned samples, pitch-dependent release, manual pedal/catch, source key releases, natural endings and loading cancellation.');
