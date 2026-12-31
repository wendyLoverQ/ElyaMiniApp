// TRAE / GPT-6 / 模型 ID 无法确认: procedural visuals for the selected hollow-neon
// reference. Audio seconds own automatic effects; manual effects use RAF time.
export const SPARK_LIFETIME=1.05;
export const MAX_SPARKS=1600;
const SPARK_RATE=34;
const fract=value=>value-Math.floor(value);
const random=seed=>fract(Math.sin(seed*127.1+311.7)*43758.5453);
export const strikeColor='rgb(220 105 255)';

export function noteBounds(note,key,{seconds,keyboardHeight,screenSeconds,width,height}) {
  const baseline=keyboardHeight*height,pixelsPerSecond=(height-baseline)/screenSeconds;
  const gap=Math.min(1.6,key.width*width*.12);
  const bottom=baseline+(note.start-seconds)*pixelsPerSecond;
  const top=baseline+(note.end-seconds)*pixelsPerSecond;
  return {cx:(key.left+key.width/2)*width,cy:(top+bottom)/2,
    halfWidth:(key.width*width-gap)/2,halfHeight:(top-bottom)/2};
}

// TRAE / GPT-6 / 模型 ID 无法确认: clip the quad, not the note bounds; long notes
// retain offscreen end caps and never gain a false cap at the keyboard edge.
export function appendSprite(vertices,{cx,cy,halfWidth,halfHeight,padding=14,kind=0,opacity=1,heldFraction},frame) {
  const left=Math.max(0,cx-halfWidth-padding),right=Math.min(frame.width,cx+halfWidth+padding);
  const bottom=Math.max(frame.baseline,cy-halfHeight-padding),top=Math.min(frame.height,cy+halfHeight+padding);
  if(right<=left||top<=bottom||halfWidth<=0||halfHeight<=0)return;
  for(const [x,y] of [[left,bottom],[right,bottom],[left,top],[left,top],[right,bottom],[right,top]])
    vertices.push(x,y,x-cx,y-cy,halfWidth,halfHeight,kind,kind===0&&heldFraction!==undefined?heldFraction:opacity);
}

export class NeonEffects {
  constructor() {this.manual=new Map();this.epoch=null;this.lastSeconds=null;this.playing=false;this.serial=0;}
  resetAutomatic() {this.epoch=null;this.lastSeconds=null;this.playing=false;}
  reset() {this.resetAutomatic();this.manual.clear();}
  clearManual() {this.manual.clear();}
  get animating() {return this.manual.size>0;}
  manualDown(id,pitch,velocity,now) {
    this.manual.set(id,{pitch,velocity,start:now,end:Infinity,seed:++this.serial*97});
  }
  manualUp(id,now) {const press=this.manual.get(id);if(press)press.end=now;}
  sample({seconds,playing,speed,now,events,keys,reducedMotion=false}) {
    if(this.epoch===null||!playing||!this.playing||
      this.lastSeconds!==null&&(seconds<this.lastSeconds-1e-6||seconds-this.lastSeconds>.5*speed))this.epoch=seconds;
    this.lastSeconds=seconds;this.playing=playing;
    const particles=[],impacts=new Map();
    const impact=(pitch,velocity,age)=>{
      const strength=(.55+velocity/127*.45)*(reducedMotion?.75:.65+.35*Math.exp(-age*12));
      impacts.set(pitch,Math.max(impacts.get(pitch)||0,strength));
    };
    const emit=(pitch,velocity,start,end,point,epoch,seed)=>{
      if(reducedMotion||particles.length>=MAX_SPARKS)return;
      const first=Math.max(0,Math.ceil((Math.max(epoch,point-SPARK_LIFETIME)-start)*SPARK_RATE-1e-7));
      const last=Math.floor((Math.min(point,end-1e-7)-start)*SPARK_RATE+1e-7);
      for(let index=last;index>=first&&particles.length<MAX_SPARKS;index--) {
        const birth=start+index/SPARK_RATE,age=point-birth;
        if(age<0||age>SPARK_LIFETIME)continue;
        const count=index===0?6:1;
        for(let spark=0;spark<count&&particles.length<MAX_SPARKS;spark++) {
          const id=seed+index*13+spark*117,r=random(id),phase=random(id+1)*Math.PI*2;
          const life=SPARK_LIFETIME*(.65+random(id+2)*.35);
          if(age>=life)continue;
          const curl=Math.sin(age*7+phase)-Math.sin(phase);
          const drift=(random(id+3)-.5)*26*age+curl*(3+age*13);
          particles.push({pitch,offset:(r-.5)*.5,dx:drift,
            rise:age*(68+random(id+4)*64)-age*age*19,
            radius:.45+random(id+5)*.7,
            opacity:(1-age/life)**1.6*(.5+velocity/254)});
        }
      }
    };
    if(playing)for(const event of events) {
      if(!keys.has(event.pitch)||event.start>seconds)continue;
      const age=(seconds-event.start)/speed,keyEnd=event.keyEnd??event.end;
      if(keyEnd>seconds)impact(event.pitch,event.velocity,age);
      emit(event.pitch,event.velocity,event.start/speed,keyEnd/speed,seconds/speed,this.epoch/speed,event.id*53);
    }
    for(const [id,press] of this.manual) {
      if(now-press.end>=SPARK_LIFETIME){this.manual.delete(id);continue;}
      if(!keys.has(press.pitch))continue;
      if(now<press.end)impact(press.pitch,press.velocity,now-press.start);
      emit(press.pitch,press.velocity,press.start,press.end,now,press.start,press.seed);
    }
    return {particles,impacts};
  }
}
