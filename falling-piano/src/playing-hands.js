// Codex / GPT-6 / 模型 ID 无法确认。以白键宽度为横向单位，按现有落音时间驱动俯视手套。
const rest=[-2.35,-1.05,0,.99,1.91];
const base=[-1.31,-.97,-.22,.53,1.22];
const reach=[58,35,28,33,45];
const limit=(n,a,b)=>Math.max(a,Math.min(n,b));
const mix=(a,b,t)=>a+(b-a)*t;

function pose(x) {
  return {x, fingers:rest.map((offset,i)=>({offset,y:reach[i],pitch:null,press:0}))};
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
  const slack=targets.length?Math.max(.15,1.92-Math.abs(targets.at(-1).x-targets[0].x)/2):0;
  const goal=limit(hand.x,center+lead-slack,center+lead+slack);
  hand.x=mix(hand.x,goal,amount);
  if(anchor?.delay<=0)hand.x=limit(hand.x,center-slack-.32,center+slack+.32);
  return targets;
}

function articulate(hand,side,targets,amount) {
  const slots=Array(5).fill(null);
  let first=0;
  targets.forEach((n,k)=>{
    let best=first,cost=Infinity;
    for(let i=first;i<=5-targets.length+k;i++) {
      const score=Math.abs(side*(n.x-hand.x)-rest[i])+(n.black&&i===0?.8:0)
        -(hand.fingers[i].pitch===n.pitch?1.2:0);
      if(score<cost){cost=score;best=i;}
    }
    slots[best]=n;first=best+1;
  });
  const offsets=slots.map((n,i)=>n?side*(n.x-hand.x):rest[i]);
  for(let i=1;i<5;i++)if(!slots[i])offsets[i]=Math.max(offsets[i],offsets[i-1]+.62);
  for(let i=3;i>=0;i--)if(!slots[i])offsets[i]=Math.min(offsets[i],offsets[i+1]-.62);
  hand.fingers.forEach((f,i)=>{
    const n=slots[i],down=n&&n.delay<=0;
    const strike=down?Math.exp(n.delay*18)*n.velocity/127:0;
    const y=n?(n.black?19:38)+(i===0?12:i===4?6:0)+(down?4+strike*5:-4):reach[i];
    f.offset=mix(f.offset,limit(offsets[i],-3.9,3.9),down?1:amount);
    f.y=mix(f.y,y,down?1:amount);
    f.press=mix(f.press,down?1:0,down?1:amount);
    f.pitch=n?.pitch;
  });
}

function glove(c,hand,side,u,dark) {
  c.save();
  c.translate(hand.x*u,0);
  c.scale(side,1);
  const ink=dark?'#10101c':'#787891',shade=dark?'#252539':'#c1c4db';
  const silk=dark?'#44445e':'#f3f2fc',light=dark?'#8887a9':'#fff';
  const gold=dark?'#e7c083':'#b68451';
  const grad=c.createLinearGradient(-1.8*u,0,1.8*u,0);
  [shade,silk,dark?'#36364e':'#fffefa',silk,shade].forEach((color,i)=>grad.addColorStop(i/4,color));
  c.lineCap='round';c.lineJoin='round';
  function paint(path,fill,stroke=ink,width=.8) {
    if(fill){c.fillStyle=fill;c.fill(path);}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(path);}
  }
  const palm=new Path2D();
  palm.moveTo(-1.12*u,108);
  palm.bezierCurveTo(-.85*u,86,-2.1*u,84,-1.6*u,69);
  palm.quadraticCurveTo(-1.42*u,57,-.28*u,57);
  palm.quadraticCurveTo(1.7*u,57,1.57*u,73);
  palm.bezierCurveTo(1.55*u,86,.95*u,88,1.2*u,108);
  palm.closePath();
  c.shadowColor='#10132b55';c.shadowOffsetY=3;c.shadowBlur=5;
  paint(palm,grad);
  c.shadowColor='transparent';
  for(const i of [0,4,3,1,2]) {
    const f=hand.fingers[i],x=base[i]*u,y=[79,66,64,65,70][i];
    const tip=f.offset*u,w=[.38,.33,.33,.31,.27][i]*u;
    const end=Math.min(f.y,y-6),bend=(tip-x)*.38;
    const finger=new Path2D();
    finger.moveTo(x-w,y);
    finger.bezierCurveTo(x-w+bend,y-9,tip-w*.81,end+10,tip-w*.74,end+4);
    finger.bezierCurveTo(tip-w*.69,end-2,tip+w*.69,end-2,tip+w*.74,end+4);
    finger.bezierCurveTo(tip+w*.79,end+11,x+w+bend,y-9,x+w,y);
    const fabric=c.createLinearGradient(x-w,y,tip+w,end);
    fabric.addColorStop(0,silk);fabric.addColorStop(.52,dark?'#383851':'#e8e9f6');fabric.addColorStop(1,light);
    c.shadowColor='#14142e55';c.shadowBlur=f.press?1:3;c.shadowOffsetY=f.press?1:3;
    paint(finger,fabric);
    c.shadowColor='transparent';
    const seam=new Path2D();
    seam.moveTo(tip-w*.32,end+4);seam.quadraticCurveTo(tip-w*.55,end+9,x+bend-w*.36,y-5);
    paint(seam,null,dark?'#acacd455':'#ffffffce',1.1);
    const fold=new Path2D();
    fold.moveTo(x+bend-w*.55,y-6);fold.quadraticCurveTo(x+bend,y-8,x+bend+w*.4,y-7);
    paint(fold,null,dark?'#17172980':'#9397b477',.7);
  }
  for(const x of [-.65,0,.65]) {
    const p=new Path2D();p.moveTo(x*u,69);p.quadraticCurveTo(x*u*.85,77,x*u*.55,86);
    paint(p,null,dark?'#8884ad66':'#9699bd66',.85);
  }
  const cuff=new Path2D();
  cuff.moveTo(-1.23*u,89);cuff.quadraticCurveTo(0,94,1.27*u,89);
  cuff.lineTo(1.39*u,105);cuff.lineTo(-1.36*u,105);cuff.closePath();paint(cuff,grad);
  for(const y of [91,96]) {
    const edge=new Path2D();edge.moveTo(-1.22*u,y);edge.quadraticCurveTo(0,y+5,1.26*u,y);
    paint(edge,null,gold,.95);
  }
  const gem=new Path2D();gem.moveTo(0,88);gem.lineTo(4,95);gem.lineTo(0,102);gem.lineTo(-4,95);gem.closePath();
  paint(gem,dark?'#a3dfd8':'#4f918f',gold,1.3);
  c.restore();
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
      glove(c,hand,side,u,this.mode==='black');
    });
  }
}
