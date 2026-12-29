import {items,colors,catchInfo} from './catches.js';
import {art} from './illustration.js';
import {text,list,setLocale,isChinese} from './locales.js';
import {emptyRiver,validateRiver,stamps,campLevel,chooseCatch,landedCatch,ROD_COSTS} from './river-state.js';

// Claude Code / Claude / claude-ferry-astra-max[1m]: Automatic casts and explicit, edge-triggered global pulls share one cancellable game clock.
const api=window.elyaPet,$=s=>document.querySelector(s),book=$('#book');
let state=emptyRiver(),ready=false,disposed=false,halted=false,pending=null,timer=0,cycle=0;
let granted=false,keyboard='reset',spaceHeld=false,userPaused=false,hostHidden=false,hostSleeping=false,streak=0;
let round=null,receipt=null,tab='collection',filter='all',selected=0,regions=[],weather='',weatherHour,weatherNight=false,weatherCheckedAt=0,weatherText='',city='',weatherEpoch=0,weatherTimer=0;
let audio=null,soundAllowed=true,soundEnabled=false,motionReduced=false,toastTimer=0,stampTimer=0;
let criticalMessage='',bookState=null,bookSignature='';
const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
let visual={phase:'loading',castAt:0,biteAt:0,biteUntil:0,haulAt:0,landedAt:0,missedAt:0,index:0,grams:0,event:''};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mass=g=>g>=1000?(g/1000).toFixed(2)+' kg':g+' g';
const patchText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
const nightNow=()=>weather?weatherNight:(new Date().getHours()<6||new Date().getHours()>=19);
const canFish=()=>ready&&!disposed&&!halted&&!pending&&granted&&keyboard==='active'&&!userPaused&&!hostHidden&&!hostSleeping&&book.hidden;
function publishSurface(){
  if(!api||disposed)return;
  const panels=[...document.querySelectorAll('[data-hit]')].filter(el=>!el.hidden&&el.getClientRects().length).map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return {shape:'rect',action:'interactive',x:Math.max(0,x),y:Math.max(0,y),width:Math.min(width,innerWidth-Math.max(0,x)),height:Math.min(height,innerHeight-Math.max(0,y)),hostGestures:[]};}).filter(r=>r.width>0&&r.height>0);
  api.setInteractionSurface({width:innerWidth,height:innerHeight,regions:[...panels,...(book.hidden?regions:[])]});
}
export function setSceneRegions(next){regions=next;publishSurface();}
function clearClock(){clearTimeout(timer);timer=0;cycle++;}
function at(deadline,action){
  clearTimeout(timer);const id=cycle;
  timer=setTimeout(()=>{timer=0;if(disposed||id!==cycle)return;action();},Math.max(0,deadline-Date.now()));
}
function phase(value){visual.phase=value;render();}
function stopCycle(){clearClock();round=null;spaceHeld=false;visual.event='';visual.phase=halted||!granted||keyboard!=='active'?'blocked':'paused';render();}
function reconcile(){
  if(!ready||disposed)return;
  if(!canFish()){if(!pending)stopCycle();else render();return;}
  if(['loading','blocked','paused','rest'].includes(visual.phase)&&!timer){phase('rest');at(Date.now()+650,cast);}
}
function cast(){
  if(!canFish())return;
  clearClock();receipt=null;$('#catch').hidden=true;
  const now=Date.now(),roll=Math.random(),event=roll<.10?'stars':roll<.19?'bell':'';
  round={index:chooseCatch(state,event,weather,nightNow()),event,castAt:now,biteAt:now+6500+Math.floor(Math.random()*8500)};
  round.biteUntil=round.biteAt+4200+state.rod*350;
  visual={...visual,phase:'cast',castAt:now,biteAt:round.biteAt,biteUntil:round.biteUntil,haulAt:0,landedAt:0,missedAt:0,index:round.index,grams:0,event};
  render();tone('cast');at(now+1800,waitForFish);
}
function waitForFish(){
  if(!canFish()||!round)return;
  if(Date.now()>=round.biteUntil){miss();return;}
  phase('wait');at(round.biteAt-1400,()=>{if(!canFish()||!round)return;phase('nibble');at(round.biteAt,bite);});
}
function bite(){
  if(!canFish()||!round)return;
  if(Date.now()>=round.biteUntil){miss();return;}
  phase('bite');tone('bite');at(round.biteUntil,miss);
}
function miss(){
  if(!canFish()||!round)return;
  clearClock();streak=0;round=null;visual.missedAt=Date.now();phase('miss');at(Date.now()+2200,cast);
}
function pull(){
  const now=Date.now();
  if(!canFish()||visual.phase!=='bite'||!round||now<round.biteAt)return;
  if(now>=round.biteUntil){miss();return;}
  clearClock();
  const elapsed=now-round.biteAt,perfect=elapsed>=600&&elapsed<=1250+state.rod*60;
  const result=landedCatch(state,round.index,perfect,streak+1,now);
  visual.haulAt=now;visual.grams=result.receipt.grams;visual.phase='haul';
  pending={...result,kind:'catch',streak:streak+1};render();tone('pull');persistPending();
}
// Claude Code / Claude / claude-ferry-astra-max[1m]: Commit one immutable snapshot before awarding anything; a failed write remains the same explicit retry, never another roll.
let writing=false;
async function persistPending(){
  if(!pending||writing||disposed)return;
  writing=true;const transaction=pending;
  try{
    await api.storage.set('river',transaction.next);
    if(disposed)return;
    state=transaction.next;pending=null;halted=false;criticalMessage='';$('#toast').hidden=true;
    if(transaction.kind==='catch'){
      receipt=transaction.receipt;streak=transaction.streak;
      if(canFish())at(Math.max(Date.now(),visual.haulAt+1500),land);
      else{round=null;visual.phase='paused';render();}
    }else{notify(text('rodReady'));renderBook();reconcile();}
    render();
  }catch(error){
    if(disposed)return;
    halted=true;clearClock();visual.phase='blocked';showError('saveError',error,true);render();
  }finally{writing=false;}
}
function land(){
  if(!receipt||!canFish()){reconcile();return;}
  round=null;visual.landedAt=Date.now();phase('land');tone(receipt.perfect?'perfect':'land');renderReceipt();
  if(receipt.stamps.length){
    $('#stamp-toast').textContent=text('newStamp')+' · '+receipt.stamps.map(i=>list('stamps')[i]).join('、');$('#stamp-toast').hidden=false;
    clearTimeout(stampTimer);stampTimer=setTimeout(()=>{$('#stamp-toast').hidden=true;publishSurface();},4800);
  }
  at(Date.now()+5500,cast);publishSurface();
}
function renderReceipt(){
  if(!receipt)return;
  const {index,grams,earned,perfect,fresh,record}=receipt;
  $('#catch').style.setProperty('--catch-color',colors[items[index][2]]);
  $('#catch-label').textContent=text(perfect?'perfect':fresh?'first':record?'record':'good');
  $('#catch-art').innerHTML=art(index);$('#catch-name').textContent=catchInfo(index,isChinese())[0];
  $('#catch-weight').textContent=[list('rankNames')[items[index][2]],grams?mass(grams):''].filter(Boolean).join(' · ');
  $('#catch-reward').textContent=text('experience',{n:earned})+(receipt.campGrew?' · '+text('newCamp'):'');
  $('#catch').hidden=!book.hidden||visual.phase!=='land';
}
function keyboardFrame(frame){
  if(disposed)return;
  const previous=keyboard;
  keyboard=frame.status;
  if(frame.status!=='active'){
    spaceHeld=false;if(ready)stopCycle();return;
  }
  if(previous!=='active')reconcile();
  for(const change of frame.changes){
    if(change.key!=='Space')continue;
    const fresh=change.down&&!spaceHeld;
    spaceHeld=change.down;
    if(fresh)pull();
  }
  spaceHeld=frame.held.some(key=>key.key==='Space');
  if(previous!==keyboard)render();
}
function render(){
  if(disposed)return;
  const blocked=!granted||keyboard!=='active';
  $('#loading').hidden=ready||halted;
  $('#permission').hidden=!ready||!blocked||!book.hidden||halted;
  $('#keyboard-retry').hidden=!granted||keyboard==='active';
  patchText($('#permission-text'),text(!granted?'permission':keyboard==='unavailable'?'unavailable':'reset'));
  patchText($('#pause'),text(userPaused?'resume':'pause'));
  $('#pause').setAttribute('aria-pressed',String(userPaused));
  $('#close-book').setAttribute('aria-label',text('close'));$('#dismiss-toast').setAttribute('aria-label',text('close'));
  patchText($('#camp-title'),list('campNames')[campLevel(state)]);
  patchText($('#collection-count'),text('progress',{n:Object.keys(state.log).length,total:items.length}));
  patchText($('#connection'),text(granted&&keyboard==='active'?'globalReady':'attention'));
  $('#connection').dataset.active=String(granted&&keyboard==='active');
  patchText($('#sound'),text(soundEnabled?'listen':'soundStart'));
  $('#sound').setAttribute('aria-pressed',String(soundEnabled));$('#sound').disabled=!soundAllowed;
  let cue=visual.phase==='rest'?'resting':visual.phase==='blocked'?(pending?'saving':'paused'):visual.phase==='loading'?'loading':visual.phase;
  if(hostHidden||hostSleeping)cue='hidden';
  patchText($('#cue-text'),text(cue));$('#cue').dataset.phase=visual.phase;
  $('#cue').hidden=!book.hidden||!ready||(!granted&&visual.phase==='blocked')||halted;
  $('#bite-window').hidden=visual.phase!=='bite';
  $('#event').hidden=!visual.event||!book.hidden||!canShowEvent();
  if(visual.event)patchText($('#event'),text(visual.event));
  document.body.dataset.reduced=String(motionReduced||motionQuery.matches);
  if(receipt)renderReceipt();
  if(!book.hidden)renderBook();
  publishSurface();
}
function canShowEvent(){return ['cast','wait','nibble','bite','haul','land'].includes(visual.phase);}
export function getVisualState(now=Date.now()){
  if(visual.phase==='bite'){
    const duration=visual.biteUntil-visual.biteAt;
    $('#bite-window').style.setProperty('--bite-progress',String(Math.max(0,Math.min(1,(now-visual.biteAt)/duration))));
    $('#bite-window').style.setProperty('--perfect-left',(600/duration*100)+'%');
    $('#bite-window').style.setProperty('--perfect-width',((650+state.rod*60)/duration*100)+'%');
  }
  return {...visual,night:nightNow(),weather,weatherHour:weatherHour===undefined?undefined:(weatherHour+(now-weatherCheckedAt)/3600000)%24,rodLevel:state.rod,campLevel:campLevel(state),reducedMotion:motionReduced||motionQuery.matches};
}
function notify(message){
  if(halted&&criticalMessage){$('#toast-text').textContent=criticalMessage+'\n'+message;$('#toast').hidden=false;publishSurface();return;}
  $('#toast-text').textContent=message;$('#retry').hidden=true;$('#dismiss-toast').hidden=false;$('#toast').hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{$('#toast').hidden=true;publishSurface();},5000);publishSurface();
}
function showError(key,error,retry=false){
  console.error(error);clearTimeout(toastTimer);
  const message=text(key)+' '+text('saveDetail',{code:error.code||error.message||'RIVER_ERROR'});
  if(halted&&criticalMessage&&!['saveError','fatal','loadError'].includes(key)){notify(message);return;}
  if(halted)criticalMessage=message;
  $('#toast-text').textContent=message;
  $('#retry').hidden=!retry;$('#dismiss-toast').hidden=halted;$('#toast').hidden=false;publishSurface();
}
export function reportFatal(error){
  if(disposed)return;
  halted=true;clearClock();visual.phase='blocked';showError('fatal',error);render();
}
function localize(){
  document.title=text('title');
  document.querySelectorAll('[data-text]').forEach(node=>{node.textContent=text(node.dataset.text);});
  $('#entries').setAttribute('aria-label',text('collection'));
  render();
}
function selectBook(show){
  if(!ready)return;
  book.hidden=!show;
  if(show){selected=state.last??0;stopCycle();$('#catch').hidden=true;$('#stamp-toast').hidden=true;renderBook();$('#close-book').focus({preventScroll:true});}
  else{render();$('#open-book').focus({preventScroll:true});reconcile();}
  publishSurface();
}
function condition(index){return text(index>=16?'conditionBell':({night:'conditionNight',rain:'conditionRain',snow:'conditionSnow',stars:'conditionStars'})[items[index][5]]||'conditionDefault');}
function renderBook(){
  if(book.hidden)return;
  const signature=[tab,filter,selected,document.documentElement.lang,weatherText,Boolean(pending),halted].join('|');
  if(bookState===state&&bookSignature===signature)return;
  bookState=state;bookSignature=signature;
  const active=document.activeElement?.dataset.i;
  $('#book-progress').textContent=text('progress',{n:Object.keys(state.log).length,total:items.length});
  for(const name of ['collection','camp','stories']){$('#'+name+'-panel').hidden=tab!==name;$('#tab-'+name).setAttribute('aria-selected',String(tab===name));}
  document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
  $('#weather').textContent=weatherText||text('weatherOff');
  if(tab==='collection'){
    const indices=items.map((_,i)=>i).filter(i=>filter==='all'||(filter==='fish'?i<12:i>=12));
    if(!indices.includes(selected))selected=indices[0];
    $('#entries').innerHTML=indices.map(i=>{const found=!!state.log[i],name=found?catchInfo(i,isChinese())[0]:text('unknown');return `<button type="button" data-i="${i}" aria-label="${esc(name)}" aria-pressed="${selected===i}" class="${found?'':'unknown'}" style="--catch-color:${colors[items[i][2]]}">${found?art(i):'◇'}${found?'<span class="entry-tier"></span>':''}</button>`;}).join('');
    const item=state.log[selected],[name,lore]=catchInfo(selected,isChinese());
    $('#entry-detail').innerHTML=item?`${art(selected)}<small style="color:${colors[items[selected][2]]}">${esc(list('rankNames')[items[selected][2]])}</small><h2>${esc(name)}</h2><p>${esc(lore)}</p><div class="entry-notes"><small>${esc(text('captured',{n:item.n}))}${item.best?' · '+esc(text('best'))+' '+mass(item.best):''}</small><br><small>${esc(text('firstSeen'))} ${esc(new Intl.DateTimeFormat(document.documentElement.lang,{month:'short',day:'numeric'}).format(item.first))}</small></div>`:`<div class="unknown-art">◇</div><h2>${esc(text('unknown'))}</h2><p>${esc(text('emptyPage'))}</p><small>${esc(condition(selected))}</small>`;
    if(active)$('#entries').querySelector(`[data-i="${active}"]`)?.focus({preventScroll:true});
  }else if(tab==='camp'){
    const earned=stamps(state),cost=ROD_COSTS[state.rod],available=state.xp-state.spent;
    $('#camp-content').innerHTML=`<div class="camp-overview"><div><h2>${esc(list('campNames')[campLevel(state)])}</h2><small>${esc(text('xp'))} ${available}</small></div><div class="camp-stats">${[['total',state.total],['perfects',state.perfect],['streak',state.bestStreak]].map(([key,n])=>`<span><strong>${n}</strong>${esc(text(key))}</span>`).join('')}</div></div><div class="rod-workbench"><div><h3>${esc(list('rodNames')[state.rod])}</h3><p>${esc(text('rodBenefit'))}</p></div><button id="upgrade" type="button" ${state.rod===3||available<cost||pending||halted?'disabled':''}>${esc(text(state.rod===3?'maxRod':'improve'))}${cost?`<small>${esc(text('cost',{n:cost}))}</small>`:''}</button></div><div class="stamp-grid">${earned.map((yes,i)=>`<div class="stamp ${yes?'earned':''}"><span class="stamp-seal">${yes?'✦':'·'}</span><div><strong>${esc(list('stamps')[i])}</strong><small>${esc(list('stampDetails')[i])}</small></div></div>`).join('')}</div><p class="camp-note">${esc(text('inputNote'))}</p>`;
  }else{
    const completed=[16,17,18,19].every(i=>state.log[i]);
    $('#story-content').innerHTML=`<p>${esc(text('storiesIntro'))}</p>`+[16,17,18,19].map((i,n)=>`<div class="story-chapter">${state.log[i]?art(i):'<div class="sealed">◇</div>'}<div><h2>${esc(text('chapter',{n:n+1}))} · ${esc(state.log[i]?list('chapterTitles')[n]:text('unknown'))}</h2><p>${esc(state.log[i]?list('chapterTexts')[n]:text('storiesLocked'))}</p></div></div>`).join('')+(completed?`<div class="story-end">${esc(text('storiesEnd'))}</div>`:'');
  }
}
async function upgrade(){
  const cost=ROD_COSTS[state.rod];
  if(!ready||halted||pending||state.rod===3||state.xp-state.spent<cost)return;
  pending={kind:'upgrade',next:{...state,rod:state.rod+1,spent:state.spent+cost}};renderBook();await persistPending();
}
async function request(url){
  const response=await api.network.fetch({url});if(response.status!==200)throw Error('HTTP_'+response.status);
  return JSON.parse(response.body);
}
async function updateWeather(){
  const id=++weatherEpoch;clearTimeout(weatherTimer);weather='';weatherHour=undefined;
  weatherText=!city?text('weatherOff'):!api.permissions.includes('networkAccess')?text('weatherPermission'):text('weatherLoading');renderBook();
  if(!city||!api.permissions.includes('networkAccess'))return;
  try{
    const geo=await request('https://geocoding-api.open-meteo.com/v1/search?count=1&language='+ (isChinese()?'zh':'en') +'&name='+encodeURIComponent(city));
    if(disposed||id!==weatherEpoch)return;
    const place=geo.results?.[0];if(!place)throw Error('CITY_NOT_FOUND');
    if(!Number.isFinite(place.latitude)||!Number.isFinite(place.longitude))throw Error('WEATHER_RESPONSE_INVALID');
    const data=await request('https://api.open-meteo.com/v1/forecast?latitude='+place.latitude+'&longitude='+place.longitude+'&timezone=auto&current=temperature_2m,weather_code,is_day');
    if(disposed||id!==weatherEpoch)return;
    const current=data.current,code=current?.weather_code;
    if(!Number.isFinite(code)||!Number.isFinite(current.temperature_2m)||![0,1].includes(current.is_day)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(current.time))throw Error('WEATHER_RESPONSE_INVALID');
    weather=(code>=71&&code<=77)||code===85||code===86?'snow':code>=51?'rain':code>=45?'fog':code>=2?'cloud':'sun';
    weatherHour=Number(current.time.slice(11,13))+Number(current.time.slice(14,16))/60;weatherNight=current.is_day===0;weatherCheckedAt=Date.now();
    weatherText=place.name+' · '+list('weatherNames')[weather]+' '+current.temperature_2m+'°C · Open-Meteo';
    weatherTimer=setTimeout(updateWeather,1800000);
  }catch(error){if(disposed||id!==weatherEpoch)return;console.error(error);weatherText=text('weatherFailed')+' · '+(error.code||error.message);notify(weatherText);}
  renderBook();
}
function tone(kind){
  if(!audio||audio.state!=='running'||!soundEnabled||!soundAllowed)return;
  const notes=({cast:[294],bite:[587,880],pull:[220,330],land:[392,494,587],perfect:[523,659,784,1046]})[kind];
  notes.forEach((frequency,i)=>{const osc=audio.createOscillator(),gain=audio.createGain(),when=audio.currentTime+i*.085;osc.type='sine';osc.frequency.setValueAtTime(frequency,when);gain.gain.setValueAtTime(0,when);gain.gain.linearRampToValueAtTime(.045,when+.012);gain.gain.exponentialRampToValueAtTime(.0001,when+.28);osc.connect(gain);gain.connect(audio.destination);osc.start(when);osc.stop(when+.29);osc.onended=()=>{osc.disconnect();gain.disconnect();};});
}
async function toggleSound(){
  if(!soundAllowed)return;
  try{
    if(soundEnabled){soundEnabled=false;await audio.suspend();}
    else{audio??=new AudioContext();await audio.resume();if(audio.state!=='running')throw Error('AUDIO_NOT_RUNNING');soundEnabled=true;tone('land');}
    render();
  }catch(error){soundEnabled=false;showError('soundUnavailable',error);render();}
}
function settingsChanged(settings){
  const nextCity=String(settings.city??'').trim(),changed=nextCity!==city;city=nextCity;
  soundAllowed=settings.sound!==false;if(!soundAllowed){soundEnabled=false;if(audio)audio.suspend().catch(error=>showError('soundUnavailable',error));}
  motionReduced=settings.reducedMotion===true;
  if(changed)updateWeather();render();
}
const resizeObserver=new ResizeObserver(()=>publishSurface());
function bindControls(){
  $('#open-book').onclick=()=>selectBook(true);$('#close-book').onclick=()=>selectBook(false);$('#catch').onclick=()=>selectBook(true);
  $('#pause').onclick=()=>{userPaused=!userPaused;reconcile();};$('#sound').onclick=toggleSound;
  $('#keyboard-retry').onclick=()=>{if(!granted||disposed)return;stopCycle();keyboard='reset';spaceHeld=false;api.onKeyboard(null);api.onKeyboard(keyboardFrame);render();};
  $('#retry').onclick=()=>persistPending();$('#dismiss-toast').onclick=()=>{$('#toast').hidden=true;publishSurface();};
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;renderBook();publishSurface();});
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{filter=b.dataset.filter;renderBook();publishSurface();});
  $('#entries').onclick=event=>{const button=event.target.closest('[data-i]');if(button){selected=Number(button.dataset.i);renderBook();}};
  $('#entries').onkeydown=event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;const buttons=[...$('#entries').querySelectorAll('[data-i]')],position=buttons.indexOf(document.activeElement),delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[event.key];if(position<0)return;event.preventDefault();const next=buttons[Math.max(0,Math.min(buttons.length-1,position+delta))];selected=Number(next.dataset.i);renderBook();$('#entries').querySelector(`[data-i="${selected}"]`).focus();};
  $('#camp-content').onclick=event=>{if(event.target.closest('#upgrade'))upgrade();};
  document.addEventListener('contextmenu',onContextMenu);document.addEventListener('keydown',onKeyDown);
  document.querySelectorAll('[data-hit]').forEach(el=>resizeObserver.observe(el));
}
function onContextMenu(event){event.preventDefault();selectBook(book.hidden);}
function onKeyDown(event){
  if(event.code==='Escape'&&!book.hidden){event.preventDefault();selectBook(false);return;}
  if(event.code==='Space'&&book.hidden)event.preventDefault();
  if(event.key==='Tab'&&!book.hidden){const nodes=[...book.querySelectorAll('button:not(:disabled)')].filter(el=>el.getClientRects().length);const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
}
export async function initGame(){
  if(!api)throw Error('ELYA_RUNTIME_REQUIRED');
  await api.whenReady();setLocale(api.locale);localize();
  const supportsKeyboard=api.protocol.permissions.some(permission=>permission.id==='keyboardInput');
  if(!supportsKeyboard||typeof api.onKeyboard!=='function')throw Error('KEYBOARD_INPUT_UNSUPPORTED');
  try{const record=await api.storage.get('river');state=record===undefined?emptyRiver():validateRiver(record);}
  catch(error){halted=true;showError('loadError',error);render();return;}
  if(disposed)return;
  granted=api.permissions.includes('keyboardInput');bindControls();
  api.onLocaleChange(locale=>{setLocale(locale);localize();updateWeather();});
  api.onSettingsChange(settingsChanged);
  api.onPermissionsChange(permissions=>{const previous=granted;granted=permissions.includes('keyboardInput');if(!granted)spaceHeld=false;if(previous!==granted)reconcile();updateWeather();render();});
  api.onLifecycle(event=>{if(event.type==='hidden')hostHidden=true;else if(event.type==='shown')hostHidden=false;else if(event.type==='paused')hostSleeping=true;else if(event.type==='resumed')hostSleeping=false;reconcile();});
  api.onKeyboard(keyboardFrame);ready=true;settingsChanged(api.settings);updateWeather();reconcile();render();
}
export function disposeGame(){
  disposed=true;clearClock();weatherEpoch++;clearTimeout(weatherTimer);clearTimeout(toastTimer);clearTimeout(stampTimer);resizeObserver.disconnect();
  document.removeEventListener('contextmenu',onContextMenu);document.removeEventListener('keydown',onKeyDown);
  api.onKeyboard(null);api.onLifecycle(null);api.onSettingsChange(null);api.onPermissionsChange(null);api.onLocaleChange(null);
  if(audio)audio.close().catch(error=>console.error('AUDIO_CLOSE_FAILED',error));
}
