// Codex / GPT-6 / 模型 ID 无法确认。轮廓以右手为原型，镜像为左手，指尖单独跟随琴键。
const pearl={
  ink:'#69566d',edge:'#93819e',deep:'#9588ac',shadow:'#c3bddc',mid:'#e7e4f5',
  silk:'#fffbff',shine:'#fff',thread:'#af7952',ribbon:'#644468',light:'#ab7695',stone:'#e391ac'
};
const midnight={
  ink:'#140f25',edge:'#31243e',deep:'#1e192f',shadow:'#2c2843',mid:'#433d5c',
  silk:'#625a7e',shine:'#b8aed6',thread:'#edc78d',ribbon:'#752746',light:'#d66b84',stone:'#ffb2bb'
};
const shape=s=>new Path2D(s);
const wrist=shape('M-17 121 Q-18 141 -24 180 L26 180 Q18 146 18 121Z');
const band=shape('M-21 124 Q-5 132 20 124 L22 135 Q3 146 -23 135Z');
const trim=shape('M-23 133 Q-32 139 -26 144 Q-23 148 -19 145 Q-17 153 -10 149 Q-6 157 0 151 Q6 156 10 149 Q17 153 19 145 Q27 149 28 142 L22 133 Q0 142 -23 133Z');
const loop=shape('M0 137 C8 133 18 126 22 129 Q26 135 22 143 Q16 146 0 137Z');
const ribbon=shape('M1 137 Q12 141 20 156 L13 153 L10 158 Q7 146 1 137Z');
const charm=shape('M0 130 Q3 134 6 137 Q2 141 0 145 Q-2 141 -6 137Z');
const facets=shape('M-1 133 L3 137 L0 142 L-3 137Z');
const embroidery=shape('M0 126 C-2 118 -9 115 -12 116 Q-10 121 -4 121 M0 126 Q3 116 11 114 Q11 119 5 120 M0 120 Q-5 114 0 107 Q5 114 0 120Z');
const glint=shape('M0 -4 Q.4 -.4 3 0 Q.4 .4 0 4 Q-.4 .4 -3 0 Q-.4 -.4 0 -4');
const fold=shape('M-21 105 Q-14 116 -4 119 Q-14 118 -18 115 M19 110 Q10 118 7 118 Q12 118 17 116 M-14 125 Q-8 123 -2 125 Q-8 122 -14 125');
const backLight=shape('M-18 82 Q-15 90 -10 91 Q-6 92 -4 80 Q-4 92 1 96 Q-7 95 -10 108 Q-10 98 -18 82');
const knuckles=[[-19,77],[-6,73],[7,76],[19,84]];
const widths=[5.8,5.9,5.45,4.65];

function paint(c,path,fill,line,width=1) {
  if(fill){c.fillStyle=fill;c.fill(path);}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(path);}
}

function digit(path,root,tip,r,bend,press) {
  const [x,y]=root,[tx,ty]=tip;
  const dx=tx-x,dy=ty-y;
  const a=x+dx*.45+bend,b=y+dy*.48-press*2;
  const d=x+dx*.84+bend*.55,e=y+dy*.82;
  const t=r*.69;
  path.bezierCurveTo(x-r,y-5,a-r*.87,b+5,a-r*.93,b);
  path.bezierCurveTo(a-r,b-3,d-t,e+3,d-t,e);
  path.quadraticCurveTo(tx-t,ty+3,tx-t*.65,ty+1);
  path.bezierCurveTo(tx-t*.25,ty-1,tx+t*.68,ty-.4,tx+t*.88,ty+2.7);
  path.quadraticCurveTo(tx+t,ty+5,d+t,e+1);
  path.bezierCurveTo(d+t,e+4,a+r*.85,b-4,a+r*.9,b);
  path.quadraticCurveTo(x+r*.92,y-5,x+r,y);
  return {x,y,tx,ty,a,b,d,e,r,t};
}

export function glove(c,hand,side,u,dark,h) {
  const p=dark?midnight:pearl;
  const unit=Math.min(u/20,h/105);
  const fingers=hand.fingers;
  const lift=hand.lift;
  c.save();
  c.translate(hand.x*u,lift/1.6);
  c.scale(side*unit,1/1.6);
  c.lineCap='round';c.lineJoin='round';
  const tips=fingers.map(f=>[f.offset*u/unit,f.y-lift]);
  const [thumbX,thumbY]=tips[0];
  const path=new Path2D();
  path.moveTo(-17,137);
  path.bezierCurveTo(-15,118,-25,112,-29,103);
  path.bezierCurveTo(-32,96,thumbX-4,thumbY+15,thumbX-5,thumbY+7);
  path.bezierCurveTo(thumbX-6,thumbY,thumbX+1,thumbY-3,thumbX+4,thumbY+3);
  path.bezierCurveTo(thumbX+8,thumbY+11,-31,92,-27,91);
  path.quadraticCurveTo(-24,89,-24.8,77);
  const joints=[];
  for(let j=0;j<4;j++) {
    const [x,y]=knuckles[j],r=widths[j],f=fingers[j+1];
    if(j)path.quadraticCurveTo(x-r-.7,y+4,x-r,y);
    joints.push(digit(path,[x,y],tips[j+1],r,[-1.5,-.7,.85,1.7][j]*(1.4-f.press*.6),f.press));
  }
  path.bezierCurveTo(25,93,25,101,21,110);
  path.quadraticCurveTo(16,122,18,137);
  path.closePath();
  const skin=c.createLinearGradient(-22,0,24,0);
  skin.addColorStop(0,'#cf8795');skin.addColorStop(.25,'#f6bcb9');
  skin.addColorStop(.67,'#ffe3d2');skin.addColorStop(1,'#e3a1a8');
  paint(c,wrist,skin,'#9f6275',1.1);
  const fabric=c.createLinearGradient(-27,85,25,75);
  for(const [at,tone] of [[0,p.shadow],[.22,p.mid],[.52,p.silk],[.82,p.mid],[1,p.shadow]])fabric.addColorStop(at,tone);
  c.shadowColor='#1c103f60';c.shadowBlur=4;c.shadowOffsetY=3;
  paint(c,path,fabric,p.ink,1.35);
  c.shadowColor='transparent';
  c.save();c.clip(path);
  paint(c,shape('M-30 85 Q-28 105 -10 115 L-11 119 Q0 127 20 119 L23 135 L-27 138Z'),p.shadow);
  paint(c,shape('M24 77 Q21 102 13 110 Q16 109 17 109 L13 118 L30 109Z'),p.shadow);
  paint(c,fold,p.deep);
  paint(c,backLight,p.shine+'45');
  const thumb=new Path2D();
  thumb.moveTo(thumbX-5,thumbY+1);thumb.quadraticCurveTo(thumbX-2,thumbY+14,-25,99);
  thumb.lineTo(-16,111);thumb.lineTo(thumbX-11,thumbY+21);thumb.closePath();
  paint(c,thumb,p.deep+'96');
  const web=new Path2D();web.moveTo(-29,91);web.quadraticCurveTo(-24,95,-21,101);
  web.quadraticCurveTo(-23,94,-23,87);paint(c,web,p.shadow);
  for(const [i,{x,y,tx,ty,a,b,d,e,r,t}] of joints.entries()) {
    const plane=new Path2D();
    plane.moveTo(tx,ty);plane.quadraticCurveTo(d-t*.85,e,d-t*.36,e+2);
    plane.lineTo(a-r*.4,b-2);plane.lineTo(a-r*.55,b+2);
    plane.quadraticCurveTo(x-r*.67,y-1,x-r*.24,y+9);
    plane.lineTo(x-r-1,y+1);plane.lineTo(a-r-1,b);plane.lineTo(d-t-1,e);plane.closePath();
    paint(c,plane,p.shadow);
    const gleam=new Path2D();
    gleam.moveTo(tx+t*.24,ty+3);gleam.quadraticCurveTo(d+t*.6,e,d+t*.15,e+3);
    gleam.lineTo(a+r*.32,b-2);gleam.quadraticCurveTo(d-t*.09,e+3,tx+t*.24,ty+3);
    paint(c,gleam,p.shine+'b0');
    const crease=new Path2D();crease.moveTo(a-r*.83,b+1);crease.quadraticCurveTo(a-r*.34,b-1,a+.6,b);
    crease.moveTo(d-t*.8,e+2);crease.lineTo(d-t*.22,e+1);
    crease.moveTo(x-r*.68,y+1);crease.quadraticCurveTo(x-r*.66,y+5,x-r*.33,y+8);
    paint(c,crease,null,p.edge,.8);
    const tendon=new Path2D();tendon.moveTo(x+1,y+2);tendon.quadraticCurveTo(x*.9,y+11,x*.45,108);
    paint(c,tendon,null,p.shine+'54',i===3?.85:1.45);
  }
  paint(c,embroidery,null,p.thread,1.05);
  c.restore();
  paint(c,path,null,p.ink,1.1);
  paint(c,trim,p.mid,p.ink,1);
  for(let i=-3;i<=3;i++) {
    const spot=new Path2D();spot.ellipse(i*7.15,146-i*i*.57,1.35,2.1,-i*.18,0,Math.PI*2);
    paint(c,spot,p.deep);
  }
  paint(c,band,p.silk,p.ink,1);
  paint(c,shape('M-21 127 Q0 134 20 127 M-22 133 Q0 141 21 133'),null,p.thread,1);
  for(const dir of [-1,1]) {
    c.save();c.scale(dir,1);
    paint(c,ribbon,p.ribbon,p.ink,.85);paint(c,loop,p.ribbon,p.ink,.95);
    paint(c,shape('M4 136 Q15 129 20 131 Q22 132 20 135 Q16 132 4 136 M6 138 L17 138 L20 142Z'),p.light);
    c.restore();
  }
  paint(c,charm,p.thread,p.ink,.85);paint(c,facets,p.stone);
  c.translate(-1.2,135);c.scale(.56,.56);paint(c,glint,'#fff');
  c.restore();
}
