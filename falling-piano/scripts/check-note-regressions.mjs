import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Waterfall} from '../src/visuals.js';
import {Transport} from '../src/engine.js';
import {NoteRenderer} from '../src/note-renderer.js';
import {keyboardLayout} from '../src/zenith-textured.js';
import {keyEndBeat,hiddenNoteCount} from '../src/note-events.js';
import {Timeline} from '../src/timeline.js';

const json=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);
globalThis.devicePixelRatio=1;
function view(range=88) {
  const keys=keyboardLayout(range);
  const canvas={clientWidth:1100,clientHeight:480,addEventListener(){},removeEventListener(){}};
  const waterfall=new Waterfall(canvas,{element:{offsetTop:360},keys},error=>{throw error;},()=>{});
  let frame;
  waterfall.renderer={reset(){},draw(value){frame=value;}};
  return {waterfall,keys,frame:()=>frame};
}
const base={bpm:120,meter:[4,4],key:'C',durationBeats:12};

// Source key releases, rather than quantized notation or pedal releases.
const liangzhu=await json('../scores/liangzhu.json');
const audit=await json('../sources/liangzhu-import.json');
assert.equal(liangzhu.keyDurations.length,liangzhu.notes.length);
let extended=0;
for(const [id,raw] of audit.notes.entries()) {
  close(liangzhu.keyDurations[id],(raw.endTick-raw.startTick)/480);
  assert.ok(liangzhu.keyDurations[id]>0);
  assert.ok(liangzhu.keyDurations[id]<=liangzhu.notes[id][1]+1e-6);
  if(raw.soundingEndTick>raw.endTick)extended++;
}
assert.equal(extended,181);
const example=audit.notes.findIndex(n=>n.soundingEndTick-n.endTick>3000);
assert.ok(example>=0);
const note=liangzhu.notes[example],keyEnd=keyEndBeat(liangzhu,example);
const afterRelease=(keyEnd+note[0]+note[1])/2;
const pedal=view();
let active=pedal.waterfall.draw(liangzhu,note[0]+.01,[true,true],{playing:true,now:1});
assert.ok(active.has(note[2]));
pedal.waterfall.draw(liangzhu,afterRelease,[true,true],{playing:true,now:2});
const tail=pedal.frame().notes.find(n=>n.id===example);
assert.ok(tail&&tail.keyEnd<pedal.frame().seconds&&tail.end>pedal.frame().seconds);
const isolated={...base,notes:[[0,8,60,90,1]],keyDurations:[1]};
active=pedal.waterfall.draw(isolated,2,[true,true],{playing:true,now:3});
assert.equal(active.has(60),false,'pedal sound must not hold the key highlight');
assert.equal(pedal.frame().impacts.has(60),false);
assert.equal(pedal.frame().notes[0].end,4,'sounding tail is retained');
assert.equal(pedal.frame().notes[0].keyEnd,.5);
assert.equal(keyEndBeat({...base,notes:[[1,2,60,90,1]],notationNotes:[[0,1]]},0),3,
  'approximate notation must not substitute for physical key release');

// Renderer encodes key release inside one continuous outline; the shader shades the pedal tail.
const canvas={width:1100,height:480,addEventListener(){},removeEventListener(){}};
const renderer=new NoteRenderer(canvas,()=>{},()=>{});
let vertices;
renderer.ready=true;
renderer.gl=new Proxy({bufferData(_target,value){vertices=value;}},{get:(object,key)=>object[key]??(()=>{})});
renderer.draw({notes:[{start:0,keyEnd:1,end:4,pitch:60}],keys:keyboardLayout(88),
  seconds:.5,keyboardHeight:.25,screenSeconds:3,width:1100,height:480,particles:[],impacts:new Map()});
const styles=[];
for(let i=0;i<vertices.length;i+=8)if(vertices[i+6]===0)styles.push(vertices[i+7]);
assert.equal(styles.length,6,'one continuous six-vertex note, rather than separate key and pedal bars');
assert.ok(styles.every(fraction=>Math.abs(fraction-.25)<1e-6),'key release is a shading boundary inside the same outline');

// At B the next visible onset is exactly the next audio onset at A.
const loopSong={...base,notes:[[4,1,60,90,1],[9,1,62,90,1]]};
for(const speed of [.25,1,1.5]) {
  const played=[],piano={context:{currentTime:10},play:(...args)=>played.push(args),stop(){},click(){}};
  const transport=new Transport(piano,()=>{});
  transport.setSong(loopSong);transport.speed=speed;
  transport.loop={enabled:true,a:4,b:8};transport.playing=true;
  transport.segments=[transport.segment(7,10)];
  piano.context.currentTime=10+.5/speed-.02;
  transport.pump();
  const preview=view();
  preview.waterfall.draw(loopSong,transport.getBeat(),[true,true],
    {playing:true,speed,now:piano.context.currentTime,loop:transport.loop});
  const frame=preview.frame();
  assert.deepEqual(played.map(call=>call[0]),[60]);
  assert.ok(frame.notes.length>0&&frame.notes.every(n=>n.pitch===60),'exclude all notes beyond B');
  close((frame.notes[0].start-frame.seconds)/speed,played[0][2]-piano.context.currentTime);
  piano.context.currentTime=transport.segments[1].time+.01;
  transport.pump();
  active=preview.waterfall.draw(loopSong,transport.getBeat(),[true,true],
    {playing:true,speed,now:piano.context.currentTime,loop:transport.loop});
  assert.ok(active.has(60),'wrapped key keeps its correct highlight');
  transport.pause();
}

// Short loops repeat as often as necessary; notes crossing A/B are clipped.
const shortSong={...base,notes:[[3,4,48,80,0],[4,3,60,90,1],[5,1,62,90,1]],keyDurations:[.5,3,1]};
const short=view();
short.waterfall.draw(shortSong,4.9,[true,true],{playing:true,now:1,loop:{enabled:true,a:4,b:5}});
const repeats=short.frame().notes.filter(n=>n.pitch===60);
assert.ok(repeats.length>=6);
assert.ok(short.frame().notes.every(n=>n.pitch!==62));
for(const event of short.frame().notes) {
  close(event.end-event.start,.5);
  if(event.pitch===48)close(event.keyEnd,event.start);
}
assert.equal(short.frame().impacts.has(48),false,'a carried pedal tail is not a held key');
short.waterfall.draw(shortSong,4.9,[false,true],{playing:true,now:1.1,loop:{enabled:true,a:4,b:5}});
assert.ok(short.frame().notes.every(n=>n.register===1));
const changing={...loopSong,tempoMap:[[0,120],[6,60]]};
const changingClock=new Timeline(changing),changingView=view();
changingView.waterfall.draw(changing,7.9,[true,true],{playing:true,now:2,loop:{enabled:true,a:4,b:8}});
close(changingView.frame().notes[0].start,changingClock.seconds(8));

// Transport reset never releases a separately held manual key.
const manual=view();
manual.waterfall.effects.manualDown('KeyA',60,96,1);
for(const speed of [.25,1,1.5]) {
  manual.waterfall.reset();
  active=manual.waterfall.draw(loopSong,6,[true,true],{playing:false,speed,now:1.1});
  assert.ok(active.has(60));
  assert.ok(manual.frame().impacts.has(60));
}
manual.waterfall.effects.manualUp('KeyA',1.2);
active=manual.waterfall.draw(loopSong,6,[true,true],{playing:false,now:1.3});
assert.equal(active.has(60),false);
assert.ok(manual.frame().particles.length>0);
manual.waterfall.effects.manualDown('KeyA',60,96,1.4);
manual.waterfall.clearManual();
active=manual.waterfall.draw(loopSong,6,[true,true],{playing:false,now:1.5});
assert.equal(active.has(60),false,'explicit blur/hide/song-switch cleanup still clears held input');

// Warnings follow the actual visible range, enabled hands and loop section.
const komm=await json('../scores/komm.json');
assert.equal(hiddenNoteCount(komm,keyboardLayout(61),[true,true]),1063);
assert.equal(hiddenNoteCount(komm,keyboardLayout(88),[true,true]),0);
assert.equal(hiddenNoteCount(komm,keyboardLayout(61),[false,false]),0);
const rangeSong={...base,notes:[[0,2,24,90,0],[4,2,100,90,1],[5,1,60,90,1]]};
assert.equal(hiddenNoteCount(rangeSong,keyboardLayout(61),[true,true]),2);
assert.equal(hiddenNoteCount(rangeSong,keyboardLayout(61),[true,true],{enabled:true,a:4,b:8}),1);
assert.equal(hiddenNoteCount(rangeSong,keyboardLayout(61),[true,false],{enabled:true,a:4,b:8}),0);
console.log('PASS: original key releases, faint pedal tails, loop preview/audio parity, short/tempo-changing loops, held manual effects and range warnings.');
