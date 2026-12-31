// TRAE / GPT-6 / 模型 ID 无法确认: offline geometry/effect-clock checks; no app launch.
import assert from 'node:assert/strict';
import {Waterfall} from '../src/visuals.js';
import {keyboardLayout} from '../src/zenith-textured.js';
import {noteBounds,appendSprite,NeonEffects,MAX_SPARKS} from '../src/neon-effects.js';

const close=(a,b,message)=>assert.ok(Math.abs(a-b)<1e-10,message);
for(const range of [88,61]) {
  const keys=keyboardLayout(range),list=[...keys.values()];
  assert.equal(keys.size,range);
  close(list[0].left,0);close(list.at(-1).left+list.at(-1).width,1);
  const unit=keys.get(60).width;
  close(keys.get(61).width,unit*.6,'black width comes from Pack');
  close(keys.get(61).left,keys.get(62).left-unit*.39,'C-sharp two-key offset');
  close(keys.get(63).left,keys.get(64).left-unit*.21,'D-sharp two-key offset');
  close(keys.get(66).left,keys.get(67).left-unit*.45,'F-sharp three-key offset');
  close(keys.get(68).left,keys.get(69).left-unit*.3,'G-sharp middle offset');
  close(keys.get(70).left,keys.get(71).left-unit*.15,'A-sharp three-key offset');
}
const keys=keyboardLayout(88),key=keys.get(60);
const geometry={seconds:1,keyboardHeight:.25,screenSeconds:3,width:1100,height:480,baseline:120};
const bounds=noteBounds({start:2,end:4},key,geometry);
close(bounds.cy-bounds.halfHeight,240,'note onset follows score seconds');
close(bounds.cy+bounds.halfHeight,480,'note release follows score seconds');
close(bounds.cx,(key.left+key.width/2)*1100,'note is centered on its real key');
const short=noteBounds({start:2,end:2.002},key,geometry);
close(short.halfHeight*2,.24,'tiny notes retain their actual duration');
const long=noteBounds({start:-10,end:20},key,geometry);
assert.ok(long.cy-long.halfHeight<0&&long.cy+long.halfHeight>480,'offscreen tails preserve cap positions before clipping');
const vertices=[];appendSprite(vertices,long,geometry);
assert.equal(vertices.length,48,'six interleaved vertices per sprite');
assert.equal(vertices[1],120,'sprite clips at keyboard');
assert.equal(vertices[3],120-long.cy,'clipping does not invent a cap at the keyboard');
assert.ok(vertices.every(Number.isFinite));

const event={id:1,start:0,end:.025,pitch:60,velocity:96};
const input={seconds:0,playing:true,speed:1,now:0,events:[event],keys};
const effects=new NeonEffects(),same=new NeonEffects();
assert.ok(effects.sample(input).particles.length>0,'a real attack emits sparks');
same.sample(input);
effects.sample({...input,seconds:.04});
const released=effects.sample({...input,seconds:.08});
assert.equal(released.impacts.size,0,'released key has no held glow');
assert.ok(released.particles.length>0,'very short notes leave a brief spark trail');
assert.deepEqual(released,same.sample({...input,seconds:.08}),'emission does not depend on frame rate');
assert.equal(effects.sample({...input,seconds:.01}).particles.length,0,'backward seek discards old sparks');
assert.equal(effects.sample({...input,seconds:.08,playing:false}).particles.length,0,'pause clears automatic sparks');
effects.reset();assert.equal(effects.sample({...input,reducedMotion:true}).particles.length,0,'reduced motion disables particles');
effects.manualDown('key',60,96,1);
assert.ok(effects.sample({...input,playing:false,now:1}).impacts.has(60),'manual strike works while paused');
effects.manualUp('key',1.05);
const manualRelease=effects.sample({...input,playing:false,now:1.1});
assert.equal(manualRelease.impacts.size,0);
assert.ok(manualRelease.particles.length>0,'manual release lets existing sparks fade');
effects.sample({...input,playing:false,now:2.2});
assert.equal(effects.animating,false,'released manual effects stop requesting frames');
effects.reset();effects.sample({...input,events:[]});
const dense=Array.from({length:200},(_,id)=>({...event,id,end:2}));
effects.sample({...input,seconds:.4,events:dense});
assert.ok(effects.sample({...input,seconds:.8,events:dense}).particles.length<=MAX_SPARKS,'dense scores keep effects bounded');

globalThis.devicePixelRatio=1;
const canvas={clientWidth:1100,clientHeight:480,addEventListener(){},removeEventListener(){}};
const keyboard={element:{offsetTop:360},keys};
const waterfall=new Waterfall(canvas,keyboard,error=>{throw error;},()=>{});
let frame,resets=0;
waterfall.renderer={reset(){resets++;},draw(value){frame=value;}};
const song={bpm:120,meter:[4,4],key:'C',durationBeats:16,notes:[
  [0,4,60,90,1],[.5,1,61,90,1],[1,1,60,90,1],[2,1,48,90,0]
]};
waterfall.draw(song,0,[true,true]);
assert.equal(frame.keyboardHeight,.25);assert.equal(frame.screenSeconds,3);
assert.equal(frame.notes.at(-1).pitch,61,'black notes render above whites');
assert.equal(frame.notes.at(-1).start,.25);assert.equal(frame.notes.at(-1).end,.75);
assert.equal(frame.keys,keys,'notes and buttons share hit geometry');
waterfall.draw(song,1,[true,true]);
assert.equal(frame.notes.filter(note=>note.pitch===60).length,2,'overlapping attacks retain individual lengths');
waterfall.draw(song,2,[false,true]);
assert.ok(frame.notes.every(note=>note.register===1),'muted hand has no visible notes');
assert.equal(frame.notes.length,1,'released notes disappear while the held note remains');
waterfall.reset();assert.ok(resets>=2,'pause/seek reset clears the renderer');
waterfall.draw(song,0,[true,true]);
assert.equal(frame.seconds,0,'backward seek has no stale effect clock');
waterfall.draw(song,6,[true,true]);
assert.equal(frame.notes.length,0,'all released notes leave the frame');
canvas.clientHeight=0;const before=resets;
waterfall.draw(song,0,[true,true]);assert.equal(resets,before+1,'hidden view clears');
console.log('PASS: shared key offsets, hollow-note bounds, audio timing, deterministic bounded sparks, pause/seek/manual cleanup, reduced motion and hand muting');
