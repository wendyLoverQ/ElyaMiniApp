const $=s=>document.querySelector(s), api=window.elyaPet, canvas=$('canvas'), c=canvas.getContext('2d');
const book=$('#book'), card=$('#catch'), clock=$('#clock'), hint=$('#hint'), error=$('#error');
const img=new Image(),plate=document.createElement('canvas'),base=plate.getContext('2d');
plate.width=1536;plate.height=1024;
let state, busy=false, ready=false, city='',weather='',statusText='',epoch=0,night=false,selected=0,regions=[],timer,frame,previous=0,receiptUntil=0,hintUntil=0,disposed=false;
const mass=g=>g>=1000?(g/1000).toFixed(2)+' kg':g+' g';
const count=()=>Object.keys(state.log).length;
function fail(e){
 console.error(e);error.textContent='未能完成操作 · '+e.message;error.hidden=false
}
function surface(){
 const panels=[book,card,hint,clock,error].filter(el=>!el.hidden).map(el=>{
 const {x,y,width,height}=el.getBoundingClientRect();return {shape:'rect',action:'interactive',x,y,width,height}
 });
 api.setInteractionSurface({width:innerWidth,height:innerHeight,regions:book.hidden?[...panels,...regions]:panels})
}
function prepare(){
 base.drawImage(img,0,0);
 const pixels=base.getImageData(0,0,1536,1024).data;
 for(let y=0;y<320;y+=5){
  let start=-1,last='';
  for(let x=0;x<=480;x+=4){
   const visible=x<480&&!(x>=292&&y<108)&&!(x>=400&&y<196)&&pixels[(Math.floor((y+2)*3.2)*1536+Math.floor((x+2)*3.2))*4+3]>100;
   const action=visible?(x<110&&y>108&&y<210?'drag':'interactive'):'';
   if(action!==last){
    if(last)regions.push({shape:'rect',action:last,x:start,y,width:x-start,height:5,hostGestures:last==="drag"?["move","scale-wheel","scale-hold"]:["scale-wheel"]});
    start=x;last=action
   }
  }
 }
 base.clearRect(939,0,597,345);
 base.clearRect(1281,337,100,291);
 base.save();base.beginPath();base.moveTo(1286,622);base.lineTo(1297,622);base.lineTo(1280,752);base.lineTo(1266,752);base.closePath();base.clip();base.drawImage(img,1245,622,38,132,1264,622,38,132);base.restore();
 base.save();base.beginPath();base.ellipse(1268,778,34,38,.20,0,Math.PI*2);base.clip();base.drawImage(img,1160,737,76,86,1230,735,76,86);base.restore()
}
function pick(event){
 const odds=items.map((it,i)=>[36,20,8,3][it[2]]*(state.log[i]?1:2.25)*(it[9]&&[weather,event,night?'night':''].includes(it[9])?4:1)*(event==='bell'&&i>=16?3:1));
 let v=Math.random()*odds.reduce((s,w)=>s+w,0);
 return odds.findIndex(w=>(v-=w)<0)
}
async function save(next){
 await api.storage.set('river',next);state=next
}
async function cast(){
 if(!ready||busy||state.cast||!book.hidden)return;
 busy=true;
 try{
  const roll=Math.random(),event=roll<.10?'stars':roll<.18?'bell':'',i=pick(event),it=items[i],start=Date.now();
  const grams=i<12?Math.round(it[3]+Math.random()*(it[4]-it[3])):0;
  await save({...state,cast:{i,grams,start,end:start+10000+Math.floor(Math.random()*20001),event}});
  card.hidden=hint.hidden=error.hidden=true;receiptUntil=hintUntil=0;
  schedule()
 }catch(e){fail(e)}finally{busy=false;surface()}
}
function schedule(){
 clearTimeout(timer);
 timer=setTimeout(settle,Math.max(0,state.cast.end-Date.now()))
}
async function settle(){
 if(disposed||!state.cast)return;
 if(Date.now()<state.cast.end){schedule();return}
 busy=true;
 const {i,grams,end}=state.cast,old=state.log[i];
 try{
  const entry={n:(old?.n||0)+1,best:Math.max(old?.best||0,grams),first:old?.first||end};
  await save({log:{...state.log,[i]:entry},cast:null,last:i});
  clock.hidden=error.hidden=true;
  card.innerHTML=detail(i,grams,old);card.hidden=!book.hidden;receiptUntil=Date.now()+7200;
  if(!book.hidden){selected=i;journal()}
 }catch(e){fail(e)}finally{busy=false;surface()}
}
function detail(i,grams,old){
 const [name,lore,tier]=items[i],entry=state.log[i],inBook=grams===undefined;
 const label=inBook?'× '+entry.n:!old?'初获':grams>old.best?'新纪录':'× '+entry.n;
 const weight=inBook?entry.best:grams;
 return '<small style="color:'+colors[tier]+'">'+ranks[tier]+'　·　'+label+(weight?'　'+(inBook?'最大 ':'')+mass(weight):'')+'</small>'+art(i)+'<h3>'+name+'</h3><p>'+lore+'</p>'+(inBook?'<small>初遇 '+new Date(entry.first).toLocaleString('zh-CN',{hour12:false})+'</small>':'')
}
function journal(){
 $('#total').textContent=count()+' / 20';
 $('nav').innerHTML=items.map((it,i)=>'<button class="'+(selected===i?'active':'')+'" data-i="'+i+'">'+(state.log[i]?art(i):'◇')+'</button>').join('');
 $('article').innerHTML=state.log[selected]?detail(selected):'<h3>第 '+(selected+1)+' 页</h3><p>这页还空着。'+(selected>=16?'听见渡铃时，留意河床的旧物。':'下一竿会是什么？')+'</p>';
 $('footer').textContent=statusText+'　·　'+([16,17,18,19].every(i=>state.log[i])?'渡河记终章 · 他们在对岸开了一家修船铺。':'渡河记 '+[16,17,18,19].filter(i=>state.log[i]).length+'/4')
}
function toggle(){
 if(!ready)return;
 book.hidden=!book.hidden;card.hidden=hint.hidden=true;hintUntil=0;
 if(!book.hidden){selected=state.last??0;journal();clock.hidden=true}
 surface()
}
$('nav').onclick=e=>{const b=e.target.closest('button');if(b){selected=Number(b.dataset.i);journal()}};
$('#close').onclick=toggle;
card.onclick=toggle;
document.addEventListener('contextmenu',e=>{e.preventDefault();toggle()});
canvas.onpointerdown=()=>{
 document.body.focus({preventScroll:true});
 if(ready&&!state.cast&&card.hidden&&book.hidden){hint.textContent='空格抛竿　·　右键图鉴';hint.hidden=false;hintUntil=Date.now()+3200;surface()}
};
window.addEventListener('keydown',e=>{
 if(e.code==='Escape'&&!book.hidden)toggle();
 if(e.code!=='Space'||e.altKey||e.ctrlKey||e.metaKey)return;
 e.preventDefault();if(e.repeat||!ready||busy||!book.hidden)return;
 if(state.cast&&!error.hidden)settle();else cast()
});
async function request(url){
 const r=await api.network.fetch({url});if(r.status!==200)throw Error('HTTP '+r.status);
 return JSON.parse(r.body)
}
async function updateWeather(){
 const id=++epoch;
 weather='';statusText=!city?'未设置天气城市':!api.network?'天气需要网络权限':'查询天气中…';
 if(!book.hidden)journal();
 if(!city||!api.network)return;
 try{
  const data=await request('https://geocoding-api.open-meteo.com/v1/search?count=1&language=zh&name='+encodeURIComponent(city));
  if(id!==epoch)return;
  const place=data.results?.[0];if(!place)throw Error('找不到城市');
  const {current}=await request('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+'&current=temperature_2m,weather_code,is_day');
  if(id!==epoch)return;
  const code=current.weather_code;
  if(!Number.isFinite(code)||!Number.isFinite(current.temperature_2m))throw Error('天气数据异常');
  weather=(code>=71&&code<=77)||code===85||code===86?'snow':code>=51?'rain':code>=45?'fog':code>=2?'cloud':'sun';
  night=current.is_day===0;
  statusText=place.name+' '+({rain:'雨',snow:'雪',fog:'雾',cloud:'多云',sun:'晴'})[weather]+' '+current.temperature_2m+'°C · Open-Meteo'
 }catch(e){if(id!==epoch)return;console.error(e);statusText='天气不可用 · '+e.message}
 if(!book.hidden)journal()
}
