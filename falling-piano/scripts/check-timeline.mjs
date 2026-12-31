// TRAE / GPT-6 / 模型 ID 无法确认: pure clock/scheduling checks, no app or audio device.
import assert from 'node:assert/strict';
import {Transport} from '../src/engine.js';
import {Timeline} from '../src/timeline.js';
const song={bpm:120,meter:[4,4],key:'G',scoreOffsetBeats:0,durationBeats:12,
  tempoMap:[[0,120],[4,60],[8,180]],meterMap:[[0,4,4],[4,2,4],[6,3,4]],
  notes:[[3,3,60,90,1],[7,2,48,80,0]]};
const clock=new Timeline(song);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
close(clock.seconds(4),2);close(clock.seconds(8),6);close(clock.duration,22/3);
close(clock.beat(2.5),4.5);close(clock.beat(6.5),9.5);
assert.deepEqual(clock.bars.map(b=>[b.start,b.end]),[[0,4],[4,6],[6,9],[9,12]]);
const pickup=new Timeline({...song,barMap:[[0,2],[2,4],[6,4],[10,2]]});
assert.deepEqual(pickup.bars.map(b=>[b.start,b.end]),[[0,2],[2,6],[6,10],[10,12]]);
assert.equal(pickup.barIndex(2),1);
const played=[],clicks=[];
const piano={context:{currentTime:10},play:(...args)=>played.push(args),stop:()=>{},click:(...args)=>clicks.push(args)};
let transport;
transport=new Transport(piano,()=>assert.ok(transport.timeline,'notify only after song clock exists'));
transport.setSong(song);
let segment=transport.segment(3,10);
transport.scheduleNote(song.notes[0],segment,10,false);
assert.equal(played.at(-1)[0],60);close(played.at(-1)[2],10);close(played.at(-1)[3],2.5);
transport.playing=true;transport.segments=[segment];piano.context.currentTime=11;
close(transport.getBeat(),4.5);
transport.pause();close(transport.position,4.5);
transport.speed=.5;segment=transport.segment(3,10);
transport.scheduleNote(song.notes[0],segment,10,false);close(played.at(-1)[3],5);
transport.speed=1;transport.loop={enabled:true,a:3,b:4};segment=transport.segment(3,10);
transport.scheduleNote(song.notes[0],segment,10,false);close(played.at(-1)[3],.5);
transport.loop={enabled:true,a:7,b:9};transport.playing=true;
transport.segments=[transport.segment(7,10)];piano.context.currentTime=11.28;transport.pump();
assert.equal(transport.segments.length,2);close(transport.segments[1].time,34/3);
piano.context.currentTime=100;transport.pump();
assert.ok(transport.segments[0].beat>=7&&transport.segments[0].beat<9);
assert.ok(played.every(call=>call[3]>0));transport.pause();
console.log('PASS: tempo crossings, song initialization, seeking clock, speed, loop clipping and stalled-loop recovery.');
