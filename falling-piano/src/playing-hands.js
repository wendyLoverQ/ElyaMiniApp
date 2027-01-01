import {glove} from './glove-art.js';

// Codex / GPT-6 / 模型 ID 无法确认。把预备、触键和回弹分开，并让手腕随黑键前移。
const rest=[-2.18,-1.14,-.29,.59,1.48];
const reach=[69,32,22,29,47];
const limit=(n,a,b)=>Math.max(a,Math.min(n,b));
const mix=(a,b,t)=>a+(b-a)*t;

function pose(x) {
  return {x, lift:0, fingers:rest.map((offset,i)=>({offset,y:reach[i],pitch:null,press:0}))};
}

function aim(hand,side,notes,amount) {
  const ordered=notes.sort((a,b)=>Math.max(0,a.delay)-Math.max(0,b.delay)||side*(b.x-a.x));
  const anchor=ordered[0];
  const targets=[];
  for(const n of ordered) {
    if(n.delay>Math.max(0,anchor.delay)+.05||targets.some(t=>t.pitch===n.pitch))continue;
    if(targets.every(t=>Math.abs(t.x-n.x)<=6.9))targets.push(n);
    if(targets.length===5)break;
  }
  targets.sort((a,b)=>side*(a.x-b.x));
  const center=targets.length?(targets[0].x+targets.at(-1).x)/2:hand.x;
  const next=ordered.find(n=>n.delay>.05);
  const lead=next?limit(next.x-center,-2,2)*.22:0;
  const slack=targets.length?Math.max(.15,1.6-Math.abs(targets.at(-1).x-targets[0].x)/2):0;
  const goal=limit(hand.x,center+lead-slack,center+lead+slack);
  hand.x=mix(hand.x,goal,amount);
  if(anchor?.delay<=0)hand.x=limit(hand.x,center-slack-.32,center+slack+.32);
  return targets;
}

function articulate(hand,side,targets,amount) {
  const slots=Array(5).fill(null);
  let best=Infinity;
  for(let mask=1;mask<32;mask++) {
    let cost=0,k=0;
    const chosen=[];
    for(let i=0;i<5;i++) {
      if(!(mask&(1<<i)))continue;
      const n=targets[k++];
      if(!n)break;
      const delta=side*(n.x-hand.x)-rest[i];
      cost+=delta*delta+(n.black&&i===0?2.2:0)-(hand.fingers[i].pitch===n.pitch?.85:0);
      chosen.push(i);
    }
    if(k!==targets.length||cost>=best)continue;
    best=cost;slots.fill(null);
    chosen.forEach((i,index)=>{slots[i]=targets[index];});
  }
  const offsets=slots.map((n,i)=>n?side*(n.x-hand.x):rest[i]);
  for(let i=1;i<5;i++)if(!slots[i])offsets[i]=Math.max(offsets[i],offsets[i-1]+.65);
  for(let i=3;i>=0;i--)if(!slots[i])offsets[i]=Math.min(offsets[i],offsets[i+1]-.65);
  const forward=slots.some(n=>n?.black);
  const pressure=Math.max(0,...targets.map(n=>n.delay<=0?Math.exp(n.delay*17)*n.velocity/127:0));
  hand.lift=mix(hand.lift,(forward?-10:0)+pressure*3,amount);
  const positions=[];
  hand.fingers.forEach((f,i)=>{
    const n=slots[i],down=n&&n.delay<=0;
    const strike=down?Math.exp(n.delay*22)*n.velocity/127:0;
    const neighbor=[slots[i-1],slots[i+1]].some(note=>note?.delay<=0);
    const hover=reach[i]+hand.lift+(neighbor?3:0);
    const contact=(n?.black?15:38)+[29,5,0,5,14][i];
    const y=n?(down?contact+strike*4:mix(hover,contact-10,limit(1-n.delay/.19,0,1))):hover;
    f.offset=mix(f.offset,limit(offsets[i],-3.9,3.9),down?1:amount);
    f.y=mix(f.y,y,down?1:amount);
    f.press=mix(f.press,down?1:0,down?1:amount);
    f.pitch=n?.pitch;
    positions.push(f.offset);
  });
  for(let i=1;i<5;i++)if(!slots[i])positions[i]=Math.max(positions[i],positions[i-1]+.58);
  for(let i=3;i>=0;i--)if(!slots[i])positions[i]=Math.min(positions[i],positions[i+1]-.58);
  hand.fingers.forEach((f,i)=>{f.offset=positions[i];});
}

export class PlayingHands {
  constructor(canvas,keyboard) {
    this.canvas=canvas;this.keyboard=keyboard;this.ctx=canvas.getContext('2d');
    this.mode='white';this.reset();
  }
  reset() {
    this.hands=null;if(!this.canvas.hidden)this.canvas.hidden=true;
  }
  draw(events,seconds,speed,now,enabled,reduced) {
    const c=this.ctx,w=this.keyboard.element.clientWidth,h=this.keyboard.element.offsetHeight;
    if(!w||!h||this.mode==='off'){this.reset();return;}
    const count=this.keyboard.range===88?52:36,u=w/count,dpr=Math.min(devicePixelRatio,2);
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(this.canvas.width!==width||this.canvas.height!==height) {
      this.canvas.width=width;this.canvas.height=height;this.canvas.style.height=h+'px';this.hands=null;
    }
    if(this.canvas.hidden)this.canvas.hidden=false;
    c.setTransform(width/w,0,0,height/100,0,0);c.clearRect(0,0,w,100);
    let groups=[[],[]];
    for(const e of events) {
      if(e.keyEnd<=seconds||e.start>seconds+.19*speed)continue;
      const key=this.keyboard.keys.get(e.pitch);
      groups[e.register].push({pitch:e.pitch,x:(key.left+key.width/2)*count,black:key.black,
        velocity:e.velocity,delay:(e.start-seconds)/speed});
    }
    if(groups[0].length&&groups[1].length&&Math.min(...groups[0].map(n=>n.x))>Math.max(...groups[1].map(n=>n.x)))groups.reverse();
    const amount=!this.hands||reduced?1:1-Math.exp(-Math.max(0,now-this.last)*19);
    this.last=now;
    this.hands??=[pose(count/2-5),pose(count/2+5)];
    const [left,right]=this.hands;
    const targets=this.hands.map((hand,i)=>aim(hand,i?1:-1,groups[i],amount));
    if(enabled[0]&&enabled[1]&&right.x-left.x<3.7) {
      const mid=targets[0].length&&!targets[1].length?left.x+1.85:
        targets[1].length&&!targets[0].length?right.x-1.85:(left.x+right.x)/2;
      left.x=mid-1.85;right.x=mid+1.85;
    }
    this.hands.forEach((hand,i)=>{
      if(!enabled[i])return;
      const side=i?1:-1;
      hand.x=limit(hand.x,1.6,count-1.6);
      articulate(hand,side,targets[i].filter(n=>Math.abs(n.x-hand.x)<=3.9),amount);
      glove(c,hand,side,u,this.mode==='black',h);
    });
  }
}
