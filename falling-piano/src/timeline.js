// TRAE / GPT-6 / 模型 ID 无法确认: quarter beats and recording seconds share
// one piecewise tempo map for audio, navigation, engraving and falling notes.
const timelines=new WeakMap();
function segmentAt(items,value,field) {
  let lo=0,hi=items.length;
  while(lo<hi){const mid=(lo+hi)>>>1;if(items[mid][field]<=value)lo=mid+1;else hi=mid;}
  return items[Math.max(0,lo-1)];
}
export class Timeline {
  constructor(song) {
    this.song=song;
    this.tempos=[];
    for(const [beat,bpm] of song.tempoMap||[[0,song.bpm]]) {
      const last=this.tempos.at(-1);
      const seconds=last?last.seconds+(beat-last.beat)*60/last.bpm:0;
      this.tempos.push({beat,bpm,seconds});
    }
    this.duration=this.seconds(song.durationBeats);
    const meters=(song.meterMap||[[0,...song.meter]]).map(([beat,n,d])=>({beat,n,d}));
    const keys=(song.keyMap||[[0,song.key]]).map(([beat,key])=>({beat,key}));
    this.bars=[];
    const offset=song.scoreOffsetBeats||0;
    if(song.barMap) {
      for(const [start,length] of song.barMap) {
        const meter=segmentAt(meters,start-offset,'beat');
        this.bars.push({start,end:start+length,length,meter:[meter.n,meter.d],key:segmentAt(keys,start-offset,'beat').key});
      }
      return;
    }
    for(let start=0;start<(song.notationDurationBeats||song.durationBeats)+offset-1e-7;) {
      const writtenBeat=start-offset;
      const meter=segmentAt(meters,writtenBeat,'beat');
      const next=meters.find(m=>m.beat>writtenBeat+1e-7);
      const end=Math.min(start+meter.n*4/meter.d,next?next.beat+offset:Infinity);
      this.bars.push({start,end,length:end-start,meter:[meter.n,meter.d],key:segmentAt(keys,writtenBeat,'beat').key});
      start=end;
    }
  }
  seconds(beat) {const s=segmentAt(this.tempos,beat,'beat');return s.seconds+(beat-s.beat)*60/s.bpm;}
  beat(seconds) {const s=segmentAt(this.tempos,seconds,'seconds');return s.beat+(seconds-s.seconds)*s.bpm/60;}
  bpmAt(beat) {return segmentAt(this.tempos,beat,'beat').bpm;}
  barIndex(beat) {
    const written=beat+(this.song.scoreOffsetBeats||0);
    return this.bars.indexOf(segmentAt(this.bars,written,'start'));
  }
}
export function timelineFor(song) {
  if(!timelines.has(song))timelines.set(song,new Timeline(song));
  return timelines.get(song);
}
