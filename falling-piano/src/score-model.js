import {timelineFor} from './timeline.js';
// TRAE / GPT-6 / 模型 ID 无法确认: engraving uses a separate quantized timeline;
// source events (including rolled chords) remain unchanged for audio playback.
export const TICKS=24, BAR=96;
const VALUES=[
  [96,'w'],[72,'h',true],[48,'h'],[36,'q',true],[24,'q'],[18,'8',true],
  [16,'q',false,true],[12,'8'],[9,'16',true],[8,'8',false,true],
  [6,'16'],[4,'16',false,true],[3,'32'],[2,'32',false,true],[1,'64',false,true]
];
const FLATS=['c','db','d','eb','e','f','gb','g','ab','a','bb','b'];
const SHARPS=['c','c#','d','d#','e','f','f#','g','g#','a','a#','b'];
const NUMBERS=['1','♯1','2','♭3','3','4','♯4','5','♭6','6','♭7','7'];
const KEY_FIFTHS={Cb:-7,Gb:-6,Db:-5,Ab:-4,Eb:-3,Bb:-2,F:-1,C:0,G:1,D:2,A:3,E:4,B:5,'F#':6,'C#':7,
  Abm:-7,Ebm:-6,Bbm:-5,Fm:-4,Cm:-3,Gm:-2,Dm:-1,Am:0,Em:1,Bm:2,'F#m':3,'C#m':4,'G#m':5,'D#m':6,'A#m':7};
const KEY_TONICS={C:60,Db:61,D:62,Eb:63,E:64,F:65,'F#':66,Gb:66,G:67,Ab:68,A:69,Bb:70,B:71,Cb:71,'C#':61,
  Cm:60,'C#m':61,Dm:62,'D#m':63,Ebm:63,Em:64,Fm:65,'F#m':66,Gm:67,'G#m':68,Abm:68,Am:69,'A#m':70,Bbm:70,Bm:71};
export function signatureAccidental(letter,key) {
  const fifths=KEY_FIFTHS[key]??0;
  return (fifths<0?'beadgcf':'fcgdaeb').slice(0,Math.abs(fifths)).includes(letter)?(fifths<0?'b':'#'):'';
}

export function spelling(pitch,key) {
  const name=((KEY_FIFTHS[key]??0)<0?FLATS:SHARPS)[pitch%12];
  return {name,letter:name[0],accidental:name.slice(1),octave:Math.floor(pitch/12)-1};
}
export function numbered(pitch,key) {
  const tonic=KEY_TONICS[key]??60;
  const relative=pitch-tonic;
  return {text:NUMBERS[(relative%12+12)%12],octave:Math.floor(relative/12)};
}

function snap(beat) {
  const straight=Math.round(beat*8)*3;
  const triplet=Math.round(beat*6)*4;
  return Math.abs(straight-beat*TICKS)<=Math.abs(triplet-beat*TICKS)+0.08?straight:triplet;
}

function tokens(start,end,group,bar) {
  const result=[];
  while(start<end) {
    const [length,duration,dotted=false,triplet=false]=VALUES.find(([length])=>length<=end-start);
    result.push({...group,start,end:start+length,duration,dotted,triplet,bar});
    start+=length;
  }
  return result;
}

export function buildScore(song) {
  const notes=song.notes.map(([beat,length,pitch,,hand],id)=>{
    [beat,length]=song.notationNotes?.[id]||[beat,length];
    const start=snap(beat+song.scoreOffsetBeats);
    const end=Math.max(start+3,Math.min(song.notationDurationBeats?Math.round(song.notationDurationBeats*TICKS):Infinity,
      snap(beat+length+song.scoreOffsetBeats+song.notationReleaseBeats)));
    return {id,start,end,pitch,hand};
  });
  const bars=timelineFor(song).bars.map(b=>({...b,start:Math.round(b.start*TICKS),end:Math.round(b.end*TICKS)}));
  const barCount=bars.length;
  const hands=[[],[]];
  for(const hand of [0,1]) {
    const chords=new Map();
    for(const note of notes.filter(n=>n.hand===hand)) {
      const key=`${note.start}:${note.end}`;
      if(!chords.has(key))chords.set(key,{start:note.start,end:note.end,hand,ids:[],pitches:[]});
      const chord=chords.get(key);chord.ids.push(note.id);chord.pitches.push(note.pitch);
    }
    const voices=[];
    for(const chord of [...chords.values()].sort((a,b)=>a.start-b.start||b.end-a.end)) {
      let voice=voices.find(v=>v.at(-1).end<=chord.start);
      if(!voice){voice=[];voices.push(voice);}
      voice.push(chord);
    }
    for(let bar=0;bar<barCount;bar++) {
      const {start,end}=bars[bar];
      const active=voices.map((voice,index)=>({index,groups:voice.filter(g=>g.start<end&&g.end>start)})).filter(v=>v.groups.length);
      if(!active.length)active.push({index:0,groups:[]});
      hands[hand].push(active.map(({index,groups})=>{
        let position=start;
        const result=[];
        const rest={hand,voice:index,ids:[],pitches:[]};
        for(const group of groups) {
          const a=Math.max(start,group.start),b=Math.min(end,group.end);
          result.push(...tokens(position,a,rest,bar));
          result.push(...tokens(a,b,{...group,voice:index},bar));
          position=b;
        }
        result.push(...tokens(position,end,rest,bar));
        return result;
      }));
    }
  }
  return {notes,hands,barCount,bars};
}
