import {buildScore,spelling,numbered,signatureAccidental,TICKS} from './score-model.js';
import {timelineFor} from './timeline.js';
import {keyEndBeat} from './note-events.js';

const COLORS=['#426a7b','#886b43'];
const ROW_HEIGHT=300;

// TRAE / GPT-6 / 模型 ID 无法确认: all bars have scrollable placeholders. Only
// visible systems are engraved, so opening a complete score does not stall audio.
export class ScoreView {
  constructor(paper,staff,numbers,cursor,onError) {
    Object.assign(this,{paper,staff,numbers,cursor,onError});
    this.mode='staff';this.width=0;this.song=null;this.invalid=true;
    this.rows=new Map();this.activeRow=-1;this.manualUntil=0;
    paper.addEventListener('scroll',()=>this.renderVisible());
    for(const event of ['wheel','touchstart','pointerdown'])paper.addEventListener(event,()=>{
      this.manualUntil=performance.now()+5000;
    },{passive:true});
  }

  setSong(song) {this.song=song;this.model=buildScore(song);this.invalid=true;this.activeRow=-1;}
  setMode(mode) {this.mode=mode;this.invalid=true;}
  get rowCount() {return Math.ceil(this.model.barCount/2);}
  geometry(bar) {
    const half=(this.width-40)/2,first=bar%2===0;
    const x=20+(bar%2)*half;
    const measure=this.model.bars[bar],previous=this.model.bars[bar-1];
    const changed=previous&&(measure.key!==previous.key||measure.meter.join('/')!==previous.meter.join('/'));
    return {x,width:half,left:x+(first?110:changed?85:22),right:x+half-22};
  }
  beatAt(clientX,clientY) {
    const bounds=this.paper.getBoundingClientRect();
    const x=clientX-bounds.left+this.paper.scrollLeft;
    const row=Math.max(0,Math.min(this.rowCount-1,Math.floor((clientY-bounds.top+this.paper.scrollTop)/ROW_HEIGHT)));
    const bar=Math.min(this.model.barCount-1,row*2+(x>=this.width/2?1:0));
    const g=this.geometry(bar);
    const measure=this.model.bars[bar];
    const beat=(measure.start+Math.max(0,Math.min(1,(x-g.left)/(g.right-g.left)))*(measure.end-measure.start))/TICKS-this.song.scoreOffsetBeats;
    return Math.max(0,Math.min(this.song.durationBeats,beat));
  }

  update(beat,force=false) {
    if(!this.song||this.mode==='hidden'||this.paper.clientWidth===0)return;
    const width=Math.max(900,this.paper.clientWidth-14);
    if(this.invalid||this.width!==width){this.width=width;this.draw();force=true;}
    const written=beat+this.song.scoreOffsetBeats;
    const bar=timelineFor(this.song).barIndex(beat),measure=this.model.bars[bar];
    const row=Math.floor(bar/2),g=this.geometry(bar);
    this.cursor.style.left=`${g.left+(written*TICKS-measure.start)/(measure.end-measure.start)*(g.right-g.left)}px`;
    this.cursor.style.top=`${row*ROW_HEIGHT+20}px`;
    this.cursor.style.height=`${ROW_HEIGHT-35}px`;
    if(force||row!==this.activeRow&&performance.now()>this.manualUntil) {
      this.paper.scrollTop=row*ROW_HEIGHT;
    }
    this.activeRow=row;
    this.renderVisible();
    for(const item of this.rows.values())for(const group of item.groups||[]) {
      const active=group.ids.some(id=>beat>=this.song.notes[id][0]&&beat<keyEndBeat(this.song,id));
      group.node?.setAttribute('opacity',active?'1':'0.7');
    }
  }

  draw() {
    this.invalid=false;this.rows.clear();
    this.staff.replaceChildren();this.numbers.replaceChildren();
    this.staff.style.display=this.mode==='staff'?'block':'none';
    this.numbers.style.display=this.mode==='numbers'?'block':'none';
    this.paper.querySelector('#score-error').hidden=true;
    const root=this.mode==='staff'?this.staff:this.numbers;
    root.style.width=`${this.width}px`;
    for(let row=0;row<this.rowCount;row++) {
      const element=document.createElement('div');
      element.className='score-system';element.style.height=`${ROW_HEIGHT}px`;
      root.append(element);this.rows.set(row,{element,drawn:false});
    }
    this.paper.querySelector('#score-content').style.width=`${this.width}px`;
  }

  renderVisible() {
    if(this.mode==='hidden'||!this.rows.size)return;
    const first=Math.max(0,Math.floor(this.paper.scrollTop/ROW_HEIGHT)-1);
    const last=Math.min(this.rowCount-1,Math.ceil((this.paper.scrollTop+this.paper.clientHeight)/ROW_HEIGHT)+1);
    for(let row=first;row<=last;row++) {
      const item=this.rows.get(row);
      if(item.drawn)continue;
      item.drawn=true;
      try {
        if(this.mode==='staff')this.drawStaff(row,item);else this.drawNumbers(row,item);
      } catch(error) {
        this.paper.querySelector('#score-error').hidden=false;this.onError(error);
      }
    }
  }

  drawStaff(row,item) {
    const V=window.Vex.Flow;
    const renderer=new V.Renderer(item.element,V.Renderer.Backends.SVG);
    renderer.resize(this.width,ROW_HEIGHT);
    const ctx=renderer.getContext();
    ctx.setFillStyle('#555d58').setStrokeStyle('#868b83');
    const rendered=new Map();
    item.groups=[];
    const octaves=[0,1].map(hand=>{
      const start=this.model.bars[row*2].start,end=this.model.bars[Math.min(row*2+1,this.model.barCount-1)].end;
      const pitches=this.model.notes.filter(n=>n.hand===hand&&n.start<end&&n.end>start).map(n=>n.pitch);
      return pitches.length&&Math.max(...pitches)>(hand?88:76)?12:0;
    });
    for(let bar=row*2;bar<Math.min(row*2+2,this.model.barCount);bar++) {
      const g=this.geometry(bar),first=bar%2===0;
      const measure=this.model.bars[bar],previous=this.model.bars[bar-1];
      const staves=[new V.Stave(g.x,160,g.width),new V.Stave(g.x,35,g.width)];
      for(const hand of [1,0]) {
        const stave=staves[hand];
        if(first) {
          stave.addClef(hand?'treble':'bass','default',octaves[hand]?'8va':undefined).addKeySignature(measure.key);
        }
        if(!first&&previous?.key!==measure.key)stave.addKeySignature(measure.key,previous?.key);
        if(!previous||previous.meter.join('/')!==measure.meter.join('/'))stave.addTimeSignature(measure.meter.join('/'));
        if(bar===this.model.barCount-1)stave.setEndBarType(V.Barline.type.END);
        stave.setContext(ctx).draw();
      }
      if(first)new V.StaveConnector(staves[1],staves[0]).setType('brace').setContext(ctx).draw();
      new V.StaveConnector(staves[1],staves[0]).setType('singleLeft').setContext(ctx).draw();
      ctx.setFont('Arial',11,'').setFillStyle('#81877f');ctx.fillText(String(bar+1),g.x+8,23);
      for(const hand of [1,0]) {
        const stave=staves[hand],clef=hand?'treble':'bass';
        const accidentals=new Map(),voices=this.model.hands[hand][bar];
        const entries=voices.flat().sort((a,b)=>a.start-b.start||a.voice-b.voice);
        const byVoice=new Map();
        for(const token of entries) {
          const rest=token.ids.length===0;
          const names=token.pitches.map(p=>spelling(p-octaves[hand],measure.key));
          const keys=rest?[hand?(token.voice%2?'f/4':'b/4'):(token.voice%2?'b/2':'d/3')]:names.map(n=>`${n.name}/${n.octave}`);
          const direction=voices.length>1?(token.voice%2===0?1:-1):(hand?1:-1);
          const note=new V.StaveNote({clef,keys,duration:token.duration+(rest?'r':''),stem_direction:direction});
          for(let i=0;i<names.length;i++) {
            const n=names[i],key=n.letter+n.octave;
            const signature=signatureAccidental(n.letter,measure.key);
            const previous=accidentals.has(key)?accidentals.get(key):signature;
            if(previous!==n.accidental)note.addModifier(new V.Accidental(n.accidental||'n'),i);
            accidentals.set(key,n.accidental);
          }
          if(token.dotted)V.Dot.buildAndAttach([note],{all:true});
          note.setStave(stave).setContext(ctx);
          note.addToModifierContext(new V.ModifierContext());
          const tick=new V.TickContext().addTickable(note).preFormat().setX(0);
          let x=g.left+(token.start-measure.start)/(measure.end-measure.start)*(g.right-g.left);
          if(rest&&token.duration==='w')x=(g.left+g.right)/2;
          tick.setX(x-note.getAbsoluteX());
          note.setStyle({fillStyle:rest?'#91988f':COLORS[hand],strokeStyle:COLORS[hand]});
          const entry={token,note,direction};
          if(!byVoice.has(token.voice))byVoice.set(token.voice,[]);
          byVoice.get(token.voice).push(entry);
          token.ids.forEach((id,index)=>{
            if(!rendered.has(id))rendered.set(id,[]);
            rendered.get(id).push({note,index,start:token.start,end:token.end});
          });
        }
        const beams=[],tuplets=[];
        for(const entries of byVoice.values()) {
          for(let i=0;i<entries.length;) {
            const entry=entries[i];
            if(!entry.token.triplet){i++;continue;}
            const batch=[entry];
            while(batch.length<3&&entries[i+batch.length]?.token.triplet&&
              entries[i+batch.length].token.duration===entry.token.duration&&
              batch.at(-1).token.end===entries[i+batch.length].token.start)batch.push(entries[i+batch.length]);
            tuplets.push(new V.Tuplet(batch.map(n=>n.note),{num_notes:3,notes_occupied:2,bracketed:true}));
            i+=batch.length;
          }
          let batch=[];
          const flush=()=>{if(batch.length>1)beams.push(new V.Beam(batch.map(n=>n.note)));batch=[];};
          for(const entry of entries) {
            const short=Number(entry.token.duration)>=8&&entry.token.ids.length;
            if(!short||batch.length&&Math.floor(batch[0].token.start/TICKS)!==Math.floor(entry.token.start/TICKS))flush();
            if(short)batch.push(entry);
          }
          flush();
        }
        for(const entries of byVoice.values())for(const {token,note} of entries) {
          const node=ctx.openGroup('score-note');note.draw();ctx.closeGroup();
          item.groups.push({ids:token.ids,node});
        }
        for(const beam of beams)beam.setContext(ctx).draw();
        for(const tuplet of tuplets)tuplet.setContext(ctx).draw();
      }
    }
    for(const [id,segments] of rendered) {
      const original=this.model.notes[id];
      const tie=(a,b)=>new V.StaveTie({first_note:a?.note,last_note:b?.note,first_indices:[a?.index??b.index],last_indices:[b?.index??a.index]}).setContext(ctx).draw();
      segments.sort((a,b)=>a.start-b.start);
      if(segments[0].start>original.start)tie(null,segments[0]);
      for(let i=1;i<segments.length;i++)tie(segments[i-1],segments[i]);
      if(segments.at(-1).end<original.end)tie(segments.at(-1),null);
    }
  }

  drawNumbers(row,item) {
    const canvas=document.createElement('canvas');item.element.append(canvas);
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=this.width*dpr;canvas.height=ROW_HEIGHT*dpr;
    canvas.style.width=`${this.width}px`;canvas.style.height=`${ROW_HEIGHT}px`;
    const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);
    ctx.fillStyle='#70786e';ctx.font='11px sans-serif';
    for(let bar=row*2;bar<Math.min(row*2+2,this.model.barCount);bar++) {
      const g=this.geometry(bar);
      const measure=this.model.bars[bar];
      ctx.fillText(`1 = ${measure.key.replace('b','♭').replace('#','♯')}   ${measure.meter.join('/')}`,g.x,20);
      ctx.strokeStyle='#a6aea2';ctx.beginPath();ctx.moveTo(g.x,36);ctx.lineTo(g.x,280);ctx.moveTo(g.x+g.width,36);ctx.lineTo(g.x+g.width,280);ctx.stroke();
      ctx.fillStyle='#70786e';ctx.font='11px sans-serif';ctx.fillText(String(bar+1),g.x+8,36);
      for(const hand of [1,0])for(const voice of this.model.hands[hand][bar])for(const token of voice) {
        const x=g.left+(token.start-measure.start)/(measure.end-measure.start)*(g.right-g.left);
        const base=(hand?112:251)+token.voice*18;
        const pitches=token.pitches.length?token.pitches:[null];
        ctx.textAlign='center';
        pitches.forEach((pitch,i)=>{
          const n=pitch===null?{text:'0',octave:0}:numbered(pitch,measure.key);
          const y=base-i*24;
          ctx.fillStyle=COLORS[hand];ctx.font='600 15px Georgia,serif';ctx.fillText(n.text,x,y);
          for(let dot=0;dot<Math.abs(n.octave);dot++) {
            ctx.beginPath();ctx.arc(x,n.octave>0?y-17-dot*4:y+5+dot*4,1.2,0,Math.PI*2);ctx.fill();
          }
          const lines=Math.max(0,Math.log2(Number(token.duration)||1)-2);
          ctx.strokeStyle=COLORS[hand];
          for(let line=0;line<lines;line++){ctx.beginPath();ctx.moveTo(x-6,y+10+line*3);ctx.lineTo(x+6,y+10+line*3);ctx.stroke();}
          if(token.dotted){ctx.beginPath();ctx.arc(x+10,y-5,1.2,0,Math.PI*2);ctx.fill();}
          if(['h','w'].includes(token.duration))ctx.fillText('—',x+23,y);
          if(token.triplet){ctx.font='10px sans-serif';ctx.fillText('3',x,y-25);}
          if(pitch!==null&&token.start>this.model.notes[token.ids[i]].start) {
            ctx.beginPath();ctx.moveTo(x-15,y-15);ctx.quadraticCurveTo(x-8,y-22,x,y-15);ctx.stroke();
          }
        });
      }
    }
    ctx.textAlign='start';
  }
}
