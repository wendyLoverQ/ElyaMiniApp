import {PlayingHands} from './playing-hands.js';
import {Piano,Transport} from './engine.js';
import {ScoreView} from './notation.js';
import {KeyboardView,Waterfall,BINDINGS,noteName} from './visuals.js';
import {setLocale,localize,t} from './i18n.js';
import {hiddenNoteCount} from './note-events.js';
import {SONG_IDS} from './song-catalog.js';
import {SongLibrary} from './library.js';

const $=id=>document.getElementById(id);
const app=$('app'),piano=new Piano();
const keyboard=new KeyboardView($('keyboard'));
const hands=new PlayingHands($('playing-hands'),keyboard);
const waterfall=new Waterfall($('waterfall'),keyboard,
  error=>status('visualError',{code:errorCode(error)},true,true),
  ()=>{if(stickyError?.key==='visualError')stickyError=null;status('normal');dirty=true;},hands);
let ready=false,disposed=false,dirty=true,host=null,saveAllowed=false,songs={},current=null;
let notation='staff',scoreVisible=false,range=88,base=60,showNames=true,pauseWhenHidden=true;
let playRequest=0,audioBusy=false,animation=0,saveTimer=0,saveChain=Promise.resolve();
let shiftPedal=false,latchPedal=false,viewHidden=false;
let notice={key:'connecting',values:{},error:false},stickyError=null;
let positions={},loops={};
const held=new Map(),shiftKeys=new Set();
const transport=new Transport(piano,()=>{
  if(!transport.playing)waterfall.reset();
  if(current){dirty=true;syncControls();}
},error=>status('assetError',{code:errorCode(error)},true,true));
const score=new ScoreView($('score-paper'),$('staff'),$('numbers'),$('score-cursor'),error=>{
  $('score-error').textContent=t('scoreError',{code:errorCode(error)});
});
const library=new SongLibrary({dialog:$('song-library'),picker:$('open-library'),pickerTitle:$('current-song'),
  search:$('library-search'),filters:$('library-filters'),list:$('library-list'),count:$('library-count'),
  empty:$('library-empty'),reset:$('reset-library'),close:$('close-library'),title:$('library-title'),
  back:$('library-back'),viewAll:$('library-view-all'),sectionLabel:$('library-section-label'),collections:$('library-collections'),
  filmCover:$('library-film-cover'),footer:$('library-footer'),
  onSelect:id=>selectSong(id),beforeOpen:()=>{toggleOptions(false);allManualOff();}});

function errorCode(error) {return String(error?.code||error?.message||'UNKNOWN').slice(0,110);}
function status(key,values={},error=false,sticky=false) {
  if(sticky) stickyError={key,values,error};
  notice={key,values,error};renderStatus();
}
function renderStatus() {
  const message=stickyError||notice;
  $('status').textContent=t(message.key,message.values);
  $('status').classList.toggle('error',message.error);
  $('status-notice').hidden=!message.error&&!['connecting','loading','loadingCount','audioPaused'].includes(message.key);
}
function time(beat,total=false) {const seconds=Math[total?'round':'floor'](transport.timeline.seconds(beat)/transport.speed);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
function fill(input) {input.style.setProperty('--fill',`${(Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))*100}%`);}

function snapshot() {
  if(current) {positions[current.id]=transport.getBeat();loops[current.id]={...transport.loop};}
  return {version:1,song:current?.id||'komm',scoreRevisions:Object.fromEntries(Object.values(songs).map(s=>[s.id,s.scoreRevision||'eop-v1'])),positions:{...positions},loops:structuredClone(loops),speed:transport.speed,volume:piano.volume,reverb:piano.reverb,enabled:[...transport.enabled],metronome:transport.metronome,gloves:hands.mode,notation,range,base};
}
function save(immediate=false) {
  clearTimeout(saveTimer);
  if(!saveAllowed||!current) return Promise.resolve();
  if(!immediate) {saveTimer=setTimeout(()=>void save(true),240);return Promise.resolve();}
  const state=snapshot();
  // TRAE / GPT-6 / 模型 ID 无法确认: serial writes preserve the latest snapshot.
  saveChain=saveChain.then(()=>host.storage.set('piano-session-v1',state)).then(()=>{
    if(stickyError?.key==='saveError') stickyError=null;
    if(!audioBusy) status('saved');
  }).catch(error=>status('saveError',{code:errorCode(error)},true,true));
  return saveChain;
}

function selectSong(id,restoring=false) {
  playRequest++;audioBusy=false;
  if(current) {positions[current.id]=transport.getBeat();loops[current.id]={...transport.loop};}
  transport.pause();allManualOff();
  current=songs[id]||songs.komm;
  transport.setSong(current);
  transport.position=clamp(positions[current.id],0,current.durationBeats,0);
  const stored=loops[current.id];
  if(stored&&Number.isFinite(stored.a)&&Number.isFinite(stored.b)&&stored.a>=0&&stored.b<=current.durationBeats&&stored.b-stored.a>=1) {
    transport.loop={a:stored.a,b:stored.b,enabled:stored.enabled===true};
  }
  score.setSong(current);rebuildKeyboard();syncControls();dirty=true;
  if(!restoring){status('normal');void save();}
}

function rebuildKeyboard() {
  allManualOff();waterfall.reset();keyboard.build(range,base,showNames);dirty=true;
  $('octave-value').textContent=noteName(base);
  updateRangeNotice();
}

function updateRangeNotice() {
  const count=current?hiddenNoteCount(current,keyboard.keys,transport.enabled,transport.loop):0;
  $('range-notice').hidden=!count;
  $('range-message').textContent=count?t('rangeNotice',{n:count}):'';
}

function syncControls() {
  if(!current)return;
  library.syncSelected(current.id);
  $('play-label').textContent=audioBusy||transport.buffering?t('loading'):transport.playing?t('pause'):t('play');
  $('play-symbol').textContent=transport.playing?'Ⅱ':'▶';$('play').disabled=!ready;
  $('play').setAttribute('aria-pressed',String(transport.playing||transport.buffering));
  $('speed').value=String(transport.speed);$('key-range').value=String(range);$('gloves').value=hands.mode;
  $('volume').value=piano.volume;fill($('volume'));$('reverb').value=piano.reverb;fill($('reverb'));
  $('low-register').setAttribute('aria-pressed',String(transport.enabled[0]));$('high-register').setAttribute('aria-pressed',String(transport.enabled[1]));
  $('low-register').textContent=t(current.partMode==='register'?'lowerPart':'lowRegister');
  $('high-register').textContent=t(current.partMode==='register'?'upperPart':'highRegister');
  $('metronome').setAttribute('aria-pressed',String(transport.metronome));$('loop').setAttribute('aria-pressed',String(transport.loop.enabled));
  $('set-a').querySelector('span').textContent=transport.timeline.barIndex(transport.loop.a)+1;
  $('set-b').querySelector('span').textContent=transport.timeline.barIndex(Math.max(0,transport.loop.b-1e-6))+1;
  const region=$('loop-region');region.style.display=transport.loop.enabled?'block':'none';
  region.style.left=`${transport.timeline.seconds(transport.loop.a)/transport.timeline.duration*100}%`;region.style.width=`${(transport.timeline.seconds(transport.loop.b)-transport.timeline.seconds(transport.loop.a))/transport.timeline.duration*100}%`;
  $('time-total').textContent=time(current.durationBeats,true);
  document.querySelectorAll('[data-notation]').forEach(button=>{button.classList.toggle('selected',button.dataset.notation===notation);button.setAttribute('aria-pressed',String(button.dataset.notation===notation));});
  $('score-section').hidden=!scoreVisible;
  $('toggle-score').setAttribute('aria-pressed',String(scoreVisible));
  const scoreMode=scoreVisible?notation:'hidden';
  if(score.mode!==scoreMode)score.setMode(scoreMode);
  updateRangeNotice();
}

async function preparePiano() {
  status('loading');
  await piano.prepare((n,total)=>status('loadingCount',{n,total}));
  if(!piano.context.onstatechange) piano.context.onstatechange=()=>{
    if((transport.playing||transport.buffering)&&piano.context.state!=='running') {cancelPlay();status('audioPaused');}
  };
}
async function togglePlay() {
  if(!ready||disposed) return;
  if(transport.playing||transport.buffering||audioBusy) {cancelPlay();return;}
  const token=++playRequest;
  audioBusy=true;syncControls();
  try {
    await preparePiano();
    if(token!==playRequest||disposed)return;
    if(stickyError?.key==='assetError')stickyError=null;
    await transport.play();
    if(token!==playRequest||disposed)return;
    status('normal');void save();
  } catch(error) {
    if(token===playRequest)status('assetError',{code:errorCode(error)},true,true);
  } finally {if(token===playRequest){audioBusy=false;syncControls();}}
}
function cancelPlay() {playRequest++;audioBusy=false;transport.pause();syncControls();void save();}
function seek(beat) {
  if(transport.loop.enabled&&(beat<transport.loop.a||beat>=transport.loop.b)) {transport.configure({loop:{...transport.loop,enabled:false}});status('loopDisabledSeek');}
  waterfall.reset();transport.seek(beat);dirty=true;void save();
}

function pedalChanged(silent=false) {
  const on=shiftPedal||latchPedal;$('sustain').setAttribute('aria-pressed',String(on));
  piano.setPedal(on,{silent});
}
const MANUAL_VELOCITY=102;
async function manualDown(id,pitch,velocity=MANUAL_VELOCITY) {
  manualUp(id);
  if(!ready||disposed)return;
  const press={pitch,voice:null};held.set(id,press);dirty=true;
  let prepared;
  try {
    if(!piano.ready||piano.context?.state!=='running')await preparePiano();
    prepared=await piano.prepareNote(pitch,velocity);
    if(held.get(id)!==press||disposed)return;
    press.voice=piano.play(pitch,velocity,piano.context.currentTime,null,'manual',0,{prepared});
    if(!press.voice){status('audioPaused');return;}
    waterfall.manualDown(id,pitch,velocity);
    dirty=true;
    if(stickyError?.key==='assetError')stickyError=null;
    status('normal');
  } catch(error) {if(held.get(id)===press)held.delete(id);status('assetError',{code:errorCode(error)},true,true);dirty=true;}
  finally {prepared?.release();}
}
function manualUp(id) {
  const press=held.get(id);if(!press)return;
  held.delete(id);
  waterfall.manualUp(id);
  if(press.voice)piano.keyUp(press.voice);
  dirty=true;
}
function allManualOff() {
  held.clear();shiftKeys.clear();shiftPedal=false;latchPedal=false;
  waterfall.clearManual();piano.stop('manual');pedalChanged(true);dirty=true;
}

function frame(now) {
  if(disposed||viewHidden)return;
  if(current&&(dirty||transport.playing||waterfall.animating)) {
    const beat=transport.getBeat();
    const active=waterfall.draw(current,beat,transport.enabled,
      {playing:transport.playing,speed:transport.speed,now:now/1000,loop:transport.loop});
    keyboard.paint(active);
    score.update(beat,dirty);
    const page=Math.floor(transport.timeline.barIndex(beat)/2);
    $('measure-label').textContent=t('measure',{a:page*2+1,b:Math.min(page*2+2,score.model.barCount)});
    $('progress').value=String(transport.timeline.seconds(beat)/transport.timeline.duration*100);fill($('progress'));$('time-current').textContent=time(beat);
    dirty=false;
  }
  animation=requestAnimationFrame(frame);
}

function bindControls() {
  $('toggle-score').addEventListener('click',()=>{
    if(!ready)return;
    scoreVisible=!scoreVisible;
    if(notation==='hidden')notation='staff';
    syncControls();dirty=true;void save();
  });
  $('toggle-options').addEventListener('click',()=>toggleOptions($('options-panel').hidden));
  document.addEventListener('pointerdown',event=>{
    if(!event.target.closest('#options-panel,#toggle-options'))toggleOptions(false);
  });
  $('play').addEventListener('click',()=>void togglePlay());
  $('restart').addEventListener('click',()=>seek(transport.loop.enabled?transport.loop.a:0));
  document.querySelectorAll('[data-notation]').forEach(button=>button.addEventListener('click',()=>{notation=button.dataset.notation;score.setMode(notation);dirty=true;syncControls();void save();}));
  $('key-range').addEventListener('change',event=>{range=Number(event.target.value);rebuildKeyboard();void save();});
  $('show-all-keys').addEventListener('click',()=>{range=88;rebuildKeyboard();syncControls();void save();});
  $('speed').addEventListener('change',event=>{waterfall.reset();transport.configure({speed:Number(event.target.value)});dirty=true;void save();});
  $('gloves').addEventListener('change',event=>{
    hands.mode=event.target.value;hands.reset();dirty=true;void save();
  });
  $('volume').addEventListener('input',event=>{piano.setVolume(Number(event.target.value));fill(event.target);void save();});
  $('reverb').addEventListener('input',event=>{piano.setReverb(Number(event.target.value));fill(event.target);void save();});
  $('progress').addEventListener('input',event=>seek(transport.timeline.beat(Number(event.target.value)/100*transport.timeline.duration)));
  $('metronome').addEventListener('click',()=>{transport.configure({metronome:!transport.metronome});void save();});
  ['low-register','high-register'].forEach((id,index)=>$(id).addEventListener('click',()=>{const enabled=[...transport.enabled];enabled[index]=!enabled[index];waterfall.reset();transport.configure({enabled});dirty=true;void save();}));
  $('loop').addEventListener('click',()=>{transport.configure({loop:{...transport.loop,enabled:!transport.loop.enabled}});void save();});
  $('set-a').addEventListener('click',()=>{
    const measure=transport.timeline.bars[transport.timeline.barIndex(transport.getBeat())];
    const a=Math.max(0,measure.start-current.scoreOffsetBeats);
    const b=transport.loop.b>a?transport.loop.b:Math.min(current.durationBeats,measure.end-current.scoreOffsetBeats);
    if(b-a<1){status('loopRangeError',{},true);return;}
    transport.configure({loop:{...transport.loop,a,b}});void save();
  });
  $('set-b').addEventListener('click',()=>{
    const measure=transport.timeline.bars[transport.timeline.barIndex(transport.getBeat())];
    const b=Math.min(current.durationBeats,measure.end-current.scoreOffsetBeats);
    if(b-transport.loop.a<1){status('loopRangeError',{},true);return;}
    transport.configure({loop:{...transport.loop,b}});void save();
  });
  const turnPage=direction=>{
    cancelPlay();
    const bars=transport.timeline.bars,index=Math.max(0,Math.floor(transport.timeline.barIndex(transport.getBeat())/2)*2+direction*2);
    seek(index>=bars.length?current.durationBeats:Math.max(0,bars[index].start-current.scoreOffsetBeats));
  };
  $('previous-page').addEventListener('click',()=>turnPage(-1));
  $('next-page').addEventListener('click',()=>turnPage(1));
  $('score-paper').addEventListener('click',event=>{if(ready)seek(score.beatAt(event.clientX,event.clientY));});
  $('sustain').addEventListener('click',()=>{latchPedal=!latchPedal;pedalChanged();});
  $('help').addEventListener('click',()=>{toggleOptions(false);$('help-dialog').showModal();allManualOff();});
  $('close-help').addEventListener('click',()=>$('help-dialog').close());
  $('help-dialog').addEventListener('click',event=>{if(event.target===$('help-dialog'))$('help-dialog').close();});
  const pitchAt=event=>document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-pitch]')?.dataset.pitch;
  $('keyboard').addEventListener('pointerdown',event=>{
    if(event.button!==0)return;event.preventDefault();
    const pitch=pitchAt(event);if(!pitch)return;
    $('keyboard').setPointerCapture(event.pointerId);
    void manualDown(`pointer:${event.pointerId}`,Number(pitch),event.pressure>0&&event.pointerType==='pen'?Math.round(55+event.pressure*65):MANUAL_VELOCITY);
  });
  $('keyboard').addEventListener('pointermove',event=>{
    if(!$('keyboard').hasPointerCapture(event.pointerId))return;
    const id=`pointer:${event.pointerId}`,pitch=pitchAt(event);
    if(!pitch){manualUp(id);return;}
    if(held.get(id)?.pitch!==Number(pitch))void manualDown(id,Number(pitch));
  });
  ['pointerup','pointercancel','lostpointercapture'].forEach(name=>$('keyboard').addEventListener(name,event=>manualUp(`pointer:${event.pointerId}`)));
  window.addEventListener('keydown',event=>{
    if(event.code==='Escape')toggleOptions(false);
    if(!ready||event.repeat||event.metaKey||event.ctrlKey||event.altKey||$('help-dialog').open||$('song-library').open)return;
    if(event.target.closest('input,select,textarea,[contenteditable]'))return;
    if(event.code==='Space') {event.preventDefault();void togglePlay();return;}
    if(event.code==='ShiftLeft'||event.code==='ShiftRight'){shiftKeys.add(event.code);shiftPedal=shiftKeys.size>0;pedalChanged();return;}
    if(event.code==='KeyZ'||event.code==='KeyX') {event.preventDefault();base=Math.max(24,Math.min(84,base+(event.code==='KeyX'?12:-12)));rebuildKeyboard();void save();return;}
    const index=BINDINGS.indexOf(event.code);
    if(index>=0){event.preventDefault();void manualDown(event.code,base+index);}
  });
  window.addEventListener('keyup',event=>{
    manualUp(event.code);
    if(event.code==='ShiftLeft'||event.code==='ShiftRight'){shiftKeys.delete(event.code);shiftPedal=shiftKeys.size>0;pedalChanged();}
  });
  window.addEventListener('blur',allManualOff);
}

function toggleOptions(open) {
  $('options-panel').hidden=!open;
  $('toggle-options').setAttribute('aria-expanded',String(open));
}

function clamp(value,min,max,fallback) {return typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;}
function restore(data) {
  if(!data||data.version!==1)return;
  if(data.positions&&typeof data.positions==='object')positions={...data.positions};
  if(data.loops&&typeof data.loops==='object')loops=structuredClone(data.loops);
  // TRAE / GPT-6 / 模型 ID 无法确认: the full score has different bar coordinates.
  // Archive the former excerpt's progress, preserving all other preferences.
  for(const song of Object.values(songs))if(song.scoreRevision&&data.scoreRevisions?.[song.id]!==song.scoreRevision) {
    if(Number.isFinite(positions[song.id]))positions[`${song.id}:previous-score`]=positions[song.id];
    if(loops[song.id])loops[`${song.id}:previous-score`]=loops[song.id];
    delete positions[song.id];delete loops[song.id];
  }
  transport.speed=[0.25,0.5,0.75,1,1.25,1.5].includes(data.speed)?data.speed:1;
  piano.setVolume(clamp(data.volume,0,1,0.7));piano.setReverb(clamp(data.reverb,0,0.6,0.2));
  if(Array.isArray(data.enabled)&&data.enabled.length===2)transport.enabled=data.enabled.map(x=>x!==false);
  transport.metronome=data.metronome===true;
  notation=['staff','numbers','hidden'].includes(data.notation)?data.notation:'staff';
  if(['white','black','off'].includes(data.gloves))hands.mode=data.gloves;
  range=data.range===61?61:88;base=Math.round(clamp(data.base,24,84,60)/12)*12;
  score.setMode('hidden');
}
function settingsChanged(settings) {
  showNames=settings.showKeyNames!==false;pauseWhenHidden=settings.pauseWhenHidden!==false;
  $('keyboard').classList.toggle('key-names-off',!showNames);
  if(pauseWhenHidden&&viewHidden)cancelPlay();dirty=true;
}
function localeChanged(locale) {setLocale(locale);localize();renderStatus();syncControls();library.refresh();dirty=true;}
function hidden(value,system=false) {
  viewHidden=value;allManualOff();waterfall.reset();
  if(value){
    cancelAnimationFrame(animation);
    if(pauseWhenHidden||system){cancelPlay();status(system?'pausedSystem':'pausedHidden');}
    void save(true);
  } else {dirty=true;cancelAnimationFrame(animation);animation=requestAnimationFrame(frame);}
}

bindControls();
keyboard.build();
const resizeObserver=new ResizeObserver(()=>{dirty=true;});resizeObserver.observe(app);
app.querySelectorAll('button,input,select').forEach(el=>{
  if(!['toggle-score','toggle-options','help'].includes(el.id))el.disabled=true;
});
renderStatus();

async function start() {
  try {
    const loaded=await Promise.all(SONG_IDS.map(async id=>{
      const response=await fetch(`./scores/${id}.json`);
      if(!response.ok)throw new Error(`SCORE_READ_FAILED:${response.status}`);
      return response.json();
    }));
    songs=Object.fromEntries(loaded.map(song=>[song.id,song]));library.setSongs(songs);
  } catch(error) {status('assetError',{code:errorCode(error)},true,true);return;}
  host=window.elyaPet;
  if(!host){status('noHost',{},true,true);app.setAttribute('aria-busy','false');return;}
  try {
    await host.whenReady();
    host.setHostPresentation({bubble:false,voice:false});
    localeChanged(host.locale);settingsChanged(host.settings);
    host.onLocaleChange(localeChanged);host.onSettingsChange(settingsChanged);
  } catch(error){status('hostError',{code:errorCode(error)},true,true);app.setAttribute('aria-busy','false');return;}
  let stored;
  try {stored=await host.storage.get('piano-session-v1');saveAllowed=true;restore(stored);}
  catch(error){status('readError',{code:errorCode(error)},true,true);}
  try {await waterfall.prepare();}
  catch(error){status('visualError',{code:errorCode(error)},true,true);app.setAttribute('aria-busy','false');return;}
  selectSong(stored?.song||'komm',true);
  ready=true;app.setAttribute('aria-busy','false');
  document.querySelectorAll('button,input,select').forEach(el=>el.disabled=false);
  syncControls();status(stored?'restored':'normal');
  piano.preload().catch(error=>status('assetError',{code:errorCode(error)},true,true));
  host.onLifecycle(event=>{if(event.type==='hidden'||event.type==='paused')hidden(true,event.type==='paused');else hidden(false);});
  const checkpoint=setInterval(()=>{if(transport.playing)void save(true);},8000);
  host.onDispose(()=>{
    const flush=save(true);disposed=true;ready=false;playRequest++;
    clearInterval(checkpoint);clearTimeout(saveTimer);cancelAnimationFrame(animation);resizeObserver.disconnect();
    waterfall.reset();waterfall.dispose();
    transport.pause();allManualOff();void piano.dispose();return flush;
  });
  animation=requestAnimationFrame(frame);
}
void start();
