const tau=2*Math.PI;
function oval(x,y,w,h,color,angle=0){
 c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill()
}
function stroke(color,width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
function ripple(x,y,p,radius,color){
 c.save();c.globalAlpha=1-p;
 c.beginPath();c.ellipse(x,y,6+p*radius,3+p*radius*.28,0,0,tau);stroke(color,4);c.restore()
}
function spark(x,y,r,color){
 c.beginPath();c.moveTo(x-r,y);c.quadraticCurveTo(x,y-1,x,y-r*1.4);c.quadraticCurveTo(x,y,x+r,y);c.quadraticCurveTo(x,y,x,y+r*1.4);c.quadraticCurveTo(x,y,x-r,y);c.fillStyle=color;c.fill()
}
function rod(t,a,left){
 const flight=Math.min(a/1250,1),pull=Math.max(0,1-left/1050);
 const bite=left<3000&&left>1050?Math.sin((3000-left)/110)**2:0;
 const bend=-Math.sin(flight*Math.PI)*.38+.12*bite-.31*pull;
 const tx=1350-94*bend,ty=96+305*bend;
 const x=1268-317*Math.sin(flight*Math.PI)+106*pull,y=779+6*Math.sin(t*3)+21*bite-486*Math.sin(flight*Math.PI)-440*pull**2;
 c.lineCap='round';
 for(const [width,paint] of [[19,'#59371f'],[13,'#bf7335'],[5,'#ffce76']]){
  c.beginPath();c.moveTo(935,305);c.quadraticCurveTo(1140,125+90*bend,tx,ty);stroke(paint,width)
 }
 for(let j=1;j<=5;j++){
  const u=j/5,v=1-u;
  oval(v*v*935+2*u*v*1140+u*u*tx,v*v*305+2*u*v*(125+90*bend)+u*u*ty,6,12,'#764123',.5)
 }
 c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo((x+tx)/2+8,(ty+y)/2+40*Math.sin(flight*Math.PI),x,y);stroke('#70412b',4);stroke('#fff0c9',2);
 if(a<1250||pull>0){
  c.save();c.translate(x,y+54);c.rotate(.35*Math.sin(t*9));
  if(pull>0&&state.cast){const size=85+pull*125;c.drawImage(icons[state.cast.i],-size/2,-12,size,size*.66)}
  else{c.beginPath();c.moveTo(0,-30);c.lineTo(0,38);c.bezierCurveTo(0,65,35,57,24,32);stroke('#573c2d',5)}
  c.restore()
 }
 c.save();c.translate(x,y);c.rotate(.13+Math.sin(3*t)*.08);c.fillStyle='#9c4324';c.fillRect(-4,-42,8,32);
 oval(0,0,28,24,'#793c20');oval(0,0,25,22,'#fff2bb');c.beginPath();c.arc(0,0,25,Math.PI,tau);c.fillStyle='#e54c18';c.fill();oval(-8,-13,6,4,'white');c.restore();
 if(a>=1250&&!pull)for(let j=0;j<3;j++)ripple(x,y+21,(t*.54+j/3)%1,135,'#fff8c3');
 const splash=a<1250?-1:a<2030?(a-1250)/780:pull;
 if(splash>0)for(let k=0;k<15;k++){
  oval(1268+Math.sin(k*7)*190*splash,798-(75+(k%5)*30)*4*splash*(1-splash),6*(1-splash),12*(1-splash),'#e5ffff')
 }
}
function environment(t,event){
 for(let j=0;j<17;j++)spark(815+j*37,848+64*Math.sin(j*23),Math.max(0,Math.sin(t*2+j*17))*10,'#fffbea');
 if(night||event==='stars')for(let i=0;i<21;i++){
  const x=90+i*68+20*Math.sin(t+i),y=420+260*Math.sin(i*17+t*.22);
  oval(x,y,14,14,'#ffef631a');spark(x,y,5+4*Math.sin(i+t*2),'#fffc92')
 }
 if(event==='stars')for(let j=0;j<3;j++){
  const p=(t*.54+j*.34)%1,x=1450-440*p,y=100+j*90+230*p;
  c.beginPath();c.moveTo(x,y);c.lineTo(x+91,y-48);stroke('#fff2a695',4);spark(x,y,12,'#fffadd')
 }
 if(event==='bell')for(let j=0;j<3;j++)ripple(1240,779,(t*.36+j/3)%1,240,'#ffc238');
 if(weather==='snow'||weather==='rain')for(let i=0;i<75;i++){
  const snow=weather==='snow',y=(i*137+t*(snow?95:620))%840+50,x=120+i*17+(snow?26*Math.sin(i+t):-.13*y);
  if(snow)oval(x,y,6,6,'#fffef3db');
  else{c.beginPath();c.moveTo(x,y);c.lineTo(x-5,y+30);stroke('#b4e6faa8',3)}
  if(!snow&&i%9===0)ripple(915+i*6,866+47*Math.sin(i),(t+i*.31)%1,47,'#c3edff')
 }
}
function draw(stamp){
 if(disposed)return;
 frame=requestAnimationFrame(draw);
 if(stamp-previous<(state.cast?30:60))return;previous=stamp;
 const now=Date.now(),t=stamp*.001,job=state.cast,age=job?Math.max(0,now-job.start):30000,left=job?Math.max(0,job.end-now):Infinity;
 if(!weather){const h=new Date().getHours();night=h<6||h>=19}
 c.clearRect(0,0,1536,1024);c.drawImage(plate,0,0);
 if(job&&left<7200&&left>950){
  const p=(7200-left)/6250;
  c.save();c.translate(914+p*344,926-p*125+13*Math.sin(t*5));c.rotate(-.36+.13*Math.sin(t*7));
  oval(0,0,67,19,'#143f40a0');c.beginPath();c.moveTo(-42,0);c.lineTo(-96,-24);c.lineTo(-96,24);c.fill();c.restore()
 }
 rod(t,age,left);
 if(night||weather==='rain'||weather==='fog'||weather==='cloud'||job?.event==='stars'){
  c.globalCompositeOperation='source-atop';c.fillStyle=night||job?.event==='stars'?'#13245d73':weather==='fog'?'#d1ebed54':'#27476b39';c.fillRect(0,0,1536,1024);c.globalCompositeOperation='source-over'
 }
 environment(t,job?.event);
 if(job&&book.hidden){
  const label=({stars:'星落 · ',bell:'渡铃 · ', '':''})[job.event]+Math.ceil(left/1000)+' s';
  if(clock.hidden||clock.textContent!==label){clock.hidden=false;clock.textContent=label;surface()}
 }
 if(!hint.hidden&&now>hintUntil){hint.hidden=true;surface()}
 if(!card.hidden&&now>receiptUntil){card.hidden=true;surface()}
}
const icons=items.map((_,i)=>{const el=new Image();el.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art(i));return el});
async function start(){
 img.crossOrigin='anonymous';img.src='shore.png';
 await Promise.all([api.whenReady(),img.decode(),...icons.map(el=>el.decode())]);
 prepare();
 const record=await api.storage.get('river');
 state=record===undefined?{log:{},cast:null,last:null}:record;
 if(!state||!state.log||!Object.hasOwn(state,'cast'))throw Error('存档格式错误');
 ready=true;
 api.onSettingsChange(s=>{city=s.city.trim();updateWeather()});
 const refresh=setInterval(updateWeather,1800000);
 api.onDispose(()=>{disposed=true;epoch++;clearTimeout(timer);clearInterval(refresh);cancelAnimationFrame(frame)});
 if(state.cast)schedule();
 else if(!count()){hint.textContent='点击浣熊后按空格　·　右键图鉴';hint.hidden=false;hintUntil=Date.now()+6500}
 surface();frame=requestAnimationFrame(draw)
}
start().catch(fail)
