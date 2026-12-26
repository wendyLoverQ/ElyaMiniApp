import * as T from 'three'
import {lightRig} from './lighting.js'
import {V,add,ball,solid,span,sat,fisher} from './rig.js'
import {bank} from './bank.js'
import {initGame,getVisualState,setSceneRegions,disposeGame,reportFatal} from './app/pond.js'
import {items} from './app/catches.js'
import {illustrations} from './app/illustration.js'

const sin=Math.sin,cos=Math.cos,pi=Math.PI
const ease=x=>{x=sat(x);return x*x*(3-2*x)}
const pulse=(x,start,end)=>ease((x-start)/.12)*(1-ease((x-end)/.22))
const scene=new T.Scene(),camera=new T.OrthographicCamera(-3.6,3.6,2.4,-2.4,.1,40)
camera.position.set(0,5.16,10);camera.lookAt(0,1.55,0)
let renderer,illumination,pose,shore,gear,mask,hitPixels,tailPixels
let disposed=false,frame=0,previous=0,visualTime=0,lastHit=-Infinity,signature='',width=640,height=420
const textures=[]

// Claude Code / Claude / claude-ferry-astra-max[1m] — Build tackle and derive its entire performance from the read-only game snapshot.
async function tackle(){
 const rod=Array.from({length:14},(_,i)=>solid(scene,new T.CylinderGeometry(.043-i*.0021,.046-i*.0021,1,10),i<4?0x73391e:0xcf8539))
 const joints=rod.map((_,i)=>ball(scene,0,0,0,.051-i*.002,.051-i*.002,.051-i*.002,i%2?0xb15b2a:0xffcb70))
 const line=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:33},()=>V())),new T.LineBasicMaterial({color:0xffefbd,transparent:true,opacity:.88}))
 line.frustumCulled=false;scene.add(line)
 const reel=solid(scene,new T.CylinderGeometry(.123,.123,.081,24),0x204652)
 const spool=solid(scene,new T.CylinderGeometry(.091,.091,.094,24),0xffad3b)
 reel.rotation.x=spool.rotation.x=pi/2
 const crank=add(scene,new T.Group())
 solid(crank,new T.BoxGeometry(.165,.028,.025),0xad713c,.069,0,.069)
 ball(crank,.14,0,.095,.042,.041,.051,0x472d26)
 const rings=[.16,.38,.63,.87,.996].map((u,i)=>{
  const band=solid(scene,new T.TorusGeometry(.052-.004*i,.009,6,18),0xe7b35e)
  band.material.dispose()
  band.material=new T.MeshStandardMaterial({color:0xb57231,roughness:.28,metalness:.63})
  return {u,band}
 })
 const tassel=add(scene,new T.Group())
 solid(tassel,new T.CylinderGeometry(.009,.009,.18,6),0xa7563e,0,-.09,0)
 for(let i=0;i<4;i++)ball(tassel,(i-1.5)*.017,-.20,.006*i,.012,.052,.012,0x63afa3)
 const leader=solid(scene,new T.CylinderGeometry(.006,.006,1,6),0xeed5a1)
 const bob=add(scene,new T.Group())
 ball(bob,0,0,0,.105,.13,.105,0xfff0c8)
 solid(bob,new T.SphereGeometry(.108,20,12,0,pi*2,0,pi*.52),0xe44119).scale.y=1.24
 solid(bob,new T.CylinderGeometry(.015,.015,.12,8),0x963724,0,.16,0)
 const catchSprite=add(scene,new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false})))
 catchSprite.visible=false
 await Promise.all(items.map(async (_,i)=>{
  const image=new Image()
  image.src=illustrations[i]
  await image.decode()
  if(disposed)return
  const tile=document.createElement('canvas')
  tile.width=576;tile.height=384
  const context=tile.getContext('2d')
  if(!context)throw Error('CATCH_TEXTURE_CONTEXT_UNAVAILABLE')
  context.drawImage(image,0,0,tile.width,tile.height)
  const texture=new T.CanvasTexture(tile)
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
  textures[i]=texture
 }))
 const spray=Array.from({length:28},(_,i)=>{
  const drop=ball(scene,0,0,0,.019+(i%3)*.008,.047+(i%4)*.008,.023,0xc1f6ff)
  drop.material.transparent=true;drop.material.depthWrite=false;drop.visible=false
  return drop
 })
 const wash=solid(scene,new T.TorusGeometry(1,.022,6,64),0xe5fbdf)
 wash.material.transparent=true;wash.material.depthWrite=false;wash.rotation.x=pi/2;wash.visible=false
 const signal=add(scene,new T.Group())
 signal.name='BiteSignal'
 const markerMaterial=new T.MeshBasicMaterial({color:0xfff3c4,transparent:true,depthTest:false,depthWrite:false})
 const stem=add(signal,new T.Mesh(new T.CapsuleGeometry(.042,.18,4,10),markerMaterial),0,.10,0)
 const dot=add(signal,new T.Mesh(new T.SphereGeometry(.045,12,8),markerMaterial),0,-.12,0)
 stem.renderOrder=dot.renderOrder=10
 const track=add(signal,new T.Mesh(new T.RingGeometry(.265,.312,64),new T.MeshBasicMaterial({color:0x3c514b,transparent:true,opacity:.82,depthTest:false,depthWrite:false})))
 track.renderOrder=9
 const countdown=add(signal,new T.Mesh(new T.RingGeometry(.264,.313,64),new T.ShaderMaterial({
  transparent:true,depthTest:false,depthWrite:false,
  uniforms:{remaining:{value:1},tint:{value:new T.Color(0xffcf72)}},
  vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float remaining;uniform vec3 tint;varying vec2 p;
   void main(){float a=mod(1.5707963-atan(p.y,p.x)+6.2831853,6.2831853)/6.2831853;
    if(a>remaining)discard;gl_FragColor=vec4(tint,1.);
    #include <colorspace_fragment>
   }`
 })))
 countdown.renderOrder=10
 const accents=Array.from({length:9},(_,i)=>{
  const star=add(scene,new T.Mesh(new T.OctahedronGeometry(.046,0),new T.MeshBasicMaterial({color:i%3?0xffe7a6:0xaff6df,transparent:true,depthWrite:false})))
  star.visible=false;return star
 })
 const landing=V(1.78,2.28,1.04),waterline=V(2.28,.09,1.07),park=V(1.53,.69,1.07)
 const pivot=V(),dir=V(),hook=park.clone(),target=V(),prev=V(),end=V(),point=V()
 let flex=.32,speed=0
 let lastLevel=-1,angle=.449,cast=0,jerk=0,haul=0,show=0,miss=0
 return (t,now,visual,dt)=>{
  const phase=visual.phase,calm=visual.reducedMotion,frozen=phase==='paused'||phase==='blocked'||phase==='loading'
  const motion=calm?.22:1
  const casting=phase==='cast',hauling=phase==='haul',landed=phase==='land',biting=phase==='bite',nibbling=phase==='nibble',waiting=phase==='wait',missing=phase==='miss'
  const a=casting?sat((now-visual.castAt)/1800):1
  const pull=hauling?sat((now-visual.haulAt)/1500):landed?1:0
  const landedAge=landed?Math.max(0,(now-visual.landedAt)*.001):0
  const missAge=missing?Math.max(0,(now-visual.missedAt)*.001):0
  const index=visual.index,load=sat(Math.sqrt(visual.grams/18000)),rarity=items[index][2]
  const windup=casting?pulse(a,0,.28):0
  const follow=casting?sin(pi*sat((a-.40)/.60)):0
  const biteWave=biting?(calm?.72:.57+.43*sin(t*9)**2):nibbling?(calm?.12:Math.max(0,sin(t*5.4))**8*.42):0
  const landedShow=landed?1-ease((landedAge-4.95)/.55):0
  const blend=1-Math.exp(-dt*14)
  cast+=(windup-.34*follow-cast)*blend
  jerk+=(biteWave-jerk)*blend
  haul+=((hauling?ease(pull/.62):landedShow*.80)-haul)*blend
  show+=(landedShow-show)*blend
  miss+=((missing?sin(pi*sat(missAge/2.2)):0)-miss)*blend
  const strain=(hauling?sin(pi*pull):0)*(calm?.2:1)
  const recoil=sin(pull*pi*4)*Math.exp(-pull*3)*strain
  const celebration=landed&&!calm?sin(pi*sat(landedAge/1.05))*.13:0
  const desired=.449+.009*sin(t*2)*motion+.42*cast-.125*jerk+.23*haul+.026*load*recoil-.055*miss
  angle+=(desired-angle)*blend
  dir.set(cos(angle),sin(angle),0)
  pivot.set(-.577-.10*cast-.12*haul,1.607+.18*cast-.069*jerk+.12*haul+celebration,1.022-.075*haul-.087*cast)
  pose(t,dt,{phase,a,pull,landedAge,missAge,cast,jerk,haul,show,miss,load,junk:index>=12,angle,pivot,dir,idle:waiting||phase==='rest',reducedMotion:calm,celebration,frozen})
  const targetFlex=.32+.86*cast+.48*jerk+(.25+.35*load)*haul+.09*recoil
  const steps=Math.ceil(dt*120),h=dt/steps
  for(let j=0;j<steps;j++){
   speed+=((targetFlex-flex)*325-speed*(calm?38:18))*h
   flex+=speed*h
  }
  const bend=flex
  prev.copy(pivot).addScaledVector(dir,-.574)
  rod.forEach((stick,i)=>{
   const u=(i+1)/14
   end.copy(pivot).addScaledVector(dir,-.574+4.02*u)
   end.y-=u*u*u*bend;end.z-=.255*u*u
   joints[i].position.copy(prev);span(stick,prev,end);prev.copy(end)
  })
  for(const {u,band} of rings){
   band.position.copy(pivot).addScaledVector(dir,-.574+4.02*u)
   band.position.y-=bend*u*u*u;band.position.z-=.255*u*u
   band.quaternion.setFromUnitVectors(V(0,0,1),dir.clone().sub(V(0,3*bend*u*u/4.02,.51*u/4.02)).normalize())
  }
  reel.position.copy(pivot).add(V(.045,-.115,.026));spool.position.copy(reel.position)
  crank.position.copy(reel.position);crank.rotation.z=-haul*12-jerk
  tassel.visible=visual.rodLevel>=2;tassel.position.copy(reel.position).add(V(-.075,-.045,.04));tassel.rotation.z=.15*sin(t*3)*motion+.19*jerk
  if(lastLevel!==visual.rodLevel){
   lastLevel=visual.rodLevel
   const wood=[0xcf8539,0xb27939,0x3c7772,0x264e62][lastLevel]
   rod.forEach((stick,i)=>stick.material.color.set(i<4?[0x73391e,0x68442c,0x49383a,0x343944][lastLevel]:wood))
   rings.forEach(({band})=>band.material.color.set(lastLevel>=2?0xe4bd68:0xb57231))
   spool.material.color.set(lastLevel===3?0xffdc88:0xffad3b)
   line.material.color.set(lastLevel>=2?0xd5fff1:0xffefbd)
  }
  let flight=0
  if(casting){
   flight=ease((a-.34)/.52)
   target.copy(park).lerp(V(.74,2.04,.94),ease(a/.30))
   if(a>.34)target.copy(V(.74,2.04,.94)).lerp(waterline,flight).add(V(0,(calm?.38:1.13)*sin(pi*flight),0))
  }else if(hauling||landed){
   const lift=hauling?ease((pull-.07)/.80):landedShow
   target.copy(waterline).lerp(landing,lift)
   target.x+=motion*.065*sin(t*9)*(hauling?strain:Math.exp(-landedAge*1.5))
   target.y+=motion*.20*sin(pi*lift)
  }else if(waiting||nibbling||biting){
   target.copy(waterline);target.y+=.024*sin(t*3.8)*motion-.123*jerk
   target.x+=.045*sin(t*8)*jerk*motion
  }else if(missing){
   target.copy(waterline);target.y+=.10*sin(pi*sat(missAge/.8))
   target.lerp(park,ease((missAge-1.4)/.8))
  }else target.copy(park)
  hook.lerp(target,1-Math.exp(-dt*(casting?24:18)))
  bob.position.copy(hook);bob.rotation.z=.10*sin(t*3)*motion+jerk*.62
  const positions=line.geometry.attributes.position
  for(let i=0;i<=32;i++){
   const u=i/32,sag=(hauling||biting)?.035:.14+.22*sin(pi*flight)
   point.copy(prev).lerp(hook,u)
   point.x+=.11*sin(pi*u)*motion;point.y+=.17*u-sag*sin(pi*u)
   positions.setXYZ(i,point.x,point.y,point.z)
  }
  positions.needsUpdate=true
  const fishLift=hauling?ease((pull-.09)/.82):landedShow
  catchSprite.visible=(hauling&&pull>.16)||(landed&&landedShow>.04)
  leader.visible=catchSprite.visible
  if(catchSprite.visible){
   if(catchSprite.material.map!==textures[index]){catchSprite.material.map=textures[index];catchSprite.material.needsUpdate=true}
   catchSprite.position.copy(hook).add(V(.042*sin(t*11)*motion,-.42,.045))
   catchSprite.material.rotation=.11+.27*sin(t*11)*motion*(hauling?1:Math.exp(-landedAge*1.3))
   catchSprite.material.opacity=landed?ease(landedShow*5):ease((pull-.16)/.11)
   const scale=(1.05+load*.40)*(.65+.35*ease(fishLift*3))
   catchSprite.scale.set(scale,scale*2/3,1)
   span(leader,hook,catchSprite.position.clone().add(V(0,scale*.047,0)))
  }
  const splashAge=casting||waiting?(now-visual.castAt-1530)/820:hauling?(now-visual.haulAt-210)/870:missing?(now-visual.missedAt)/720:-1
  const splashing=splashAge>0&&splashAge<1&&!frozen
  spray.forEach((drop,i)=>{
   drop.visible=splashing&&(!calm||i<7)
   if(!drop.visible)return
   const spread=splashAge*(calm?.48:1),angle=i*2.399
   drop.position.set(waterline.x+cos(angle)*(.15+.43*spread),.045+sin(pi*splashAge)*(.18+(i%7)*.075)*(calm?.45:1),waterline.z+sin(angle)*(.10+.36*spread))
   drop.material.opacity=1-ease((splashAge-.58)/.42)
   drop.rotation.z=-cos(angle)*splashAge
  })
  wash.visible=splashing
  if(splashing){wash.position.set(waterline.x,.043,waterline.z);wash.scale.setScalar(.15+splashAge*.64);wash.material.opacity=(1-splashAge)*.63}
  signal.visible=biting
  if(biting){
   signal.position.copy(waterline).add(V(0,.74,0));signal.quaternion.copy(camera.quaternion)
   signal.scale.setScalar(calm?1:1+.035*sin(t*6))
   countdown.material.uniforms.remaining.value=sat((visual.biteUntil-now)/Math.max(1,visual.biteUntil-visual.biteAt))
   countdown.material.uniforms.tint.value.set(countdown.material.uniforms.remaining.value<.28?0xffb06c:0xffdb8c)
  }
  const sparkle=landed&&landedAge<1.85&&!calm
  accents.forEach((star,i)=>{
   star.visible=sparkle
   if(!sparkle)return
   const progress=sat((landedAge-i*.038)/1.4),arc=i*2.399
   star.position.copy(i<5?catchSprite.position:V(-1.1,2.85,.26)).add(V(cos(arc)*(.23+progress*.49),sin(arc)*(.19+progress*.37)+progress*.16,.15))
   star.scale.setScalar(sin(pi*progress)*(rarity===3?1.4:1));star.rotation.z=t+i
   star.material.opacity=1-ease((progress-.55)/.45)
  })
  const approach=waiting?.08:nibbling?.58:biting?1:hauling?1-ease(pull/.30):0
  const localTime=new Date(now),hour=Number.isFinite(visual.weatherHour)?visual.weatherHour:localTime.getHours()+localTime.getMinutes()/60
  shore(t,dt,{...visual,hour,hook,depth:waiting||nibbling||biting?1:0,approach,splash:splashing?1-splashAge:0})
 }
}

// Claude Code / Claude / claude-ferry-astra-max[1m] — Sample the rendered alpha at reduced resolution; publish only opaque scanline spans, with tail-only dragging.
function contours(stamp,force=false){
 if(!force&&stamp-lastHit<420)return
 lastHit=stamp
 const sampleWidth=mask.width,sampleHeight=mask.height
 const tail=scene.getObjectByName('FisherTail')
 renderer.setRenderTarget(mask)
 try{
  renderer.clear();renderer.render(scene,camera)
  renderer.readRenderTargetPixels(mask,0,0,sampleWidth,sampleHeight,hitPixels)
  tailPixels.fill(0)
  if(tail){
   renderer.clear();renderer.render(tail,camera)
   renderer.readRenderTargetPixels(mask,0,0,sampleWidth,sampleHeight,tailPixels)
  }
 }finally{renderer.setRenderTarget(null)}
 const next=[],runs=new Map(),cellWidth=width/sampleWidth,cellHeight=height/sampleHeight
 for(let row=0;row<sampleHeight;row++){
  const y=row*cellHeight,active=new Map()
  let start=0,last=''
  for(let column=0;column<=sampleWidth;column++){
   const index=((sampleHeight-1-row)*sampleWidth+column)*4
   const opaque=column<sampleWidth&&hitPixels[index+3]>140
   const drag=opaque&&tailPixels[index+3]>140
   const action=opaque?(drag?'drag':'interactive'):''
   if(action!==last){
    if(last){
     const key=`${start}:${column}:${last}`,existing=runs.get(key)
     if(existing){existing.height=(row+1)*cellHeight-existing.y;active.set(key,existing)}
     else{
      const region={shape:'rect',action:last,x:start*cellWidth,y,width:(column-start)*cellWidth,height:cellHeight,hostGestures:last==='drag'?['move','scale-wheel','scale-hold']:['scale-wheel']}
      next.push(region);active.set(key,region)
     }
    }
    last=action;start=column
   }
  }
  runs.clear();for(const [key,value] of active)runs.set(key,value)
 }
 const key=next.map(r=>`${r.action}:${r.x.toFixed(1)},${r.y.toFixed(1)},${r.width.toFixed(1)},${r.height.toFixed(1)}`).join('|')
 if(key!==signature){signature=key;setSceneRegions(next)}
}

// Claude Code / Claude / claude-ferry-astra-max[1m] — Keep framing and hit coordinates in the actual local CSS viewport, independent of display scaling.
function resize(){
 width=Math.max(1,window.innerWidth);height=Math.max(1,window.innerHeight)
 const halfHeight=2.4,halfWidth=halfHeight*width/height
 camera.left=-halfWidth;camera.right=halfWidth;camera.top=halfHeight;camera.bottom=-halfHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));renderer.setSize(width,height,false)
 const w=Math.ceil(width/5),h=Math.ceil(height/5)
 if(!mask)mask=new T.WebGLRenderTarget(w,h,{depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
 else mask.setSize(w,h)
 hitPixels=new Uint8Array(w*h*4);tailPixels=new Uint8Array(w*h*4);signature='';lastHit=-Infinity
 illumination?.resize(width,height)
}

function draw(stamp){
 if(disposed)return
 try{
  const now=Date.now(),visual=getVisualState(now)
  const performing=['cast','nibble','bite','haul','land','miss'].includes(visual.phase)
  if(stamp-previous<(performing&&!visual.reducedMotion?30:50)){frame=requestAnimationFrame(draw);return}
  const dt=Math.min(.08,Math.max(.001,(stamp-previous)*.001));previous=stamp
  if(!['loading','paused','blocked'].includes(visual.phase))visualTime+=dt
  gear(visualTime,now,visual,dt)
  illumination.render(stamp,performing&&!visual.reducedMotion,visualTime,visual.reducedMotion)
  contours(stamp)
  frame=requestAnimationFrame(draw)
 }catch(error){try{reportFatal(error)}finally{dispose()}}
}

// Claude Code / Claude / claude-ferry-astra-max[1m] — Release every shared geometry, material and texture once per scene teardown.
function releaseScene(){
 const geometries=new Set(),materials=new Set(),maps=new Set(textures.filter(Boolean)),skeletons=new Set()
 scene.traverse(object=>{
  if(object.geometry)geometries.add(object.geometry)
  if(object.skeleton)skeletons.add(object.skeleton)
  for(const material of object.material?(Array.isArray(object.material)?object.material:[object.material]):[]){
   materials.add(material)
   for(const value of Object.values(material))if(value?.isTexture)maps.add(value)
  }
 })
 geometries.forEach(value=>value.dispose());materials.forEach(value=>value.dispose());maps.forEach(value=>value.dispose());skeletons.forEach(value=>value.dispose())
 textures.length=0;scene.clear()
}
function dispose(){
 if(disposed)return
 disposed=true;cancelAnimationFrame(frame)
 window.removeEventListener('resize',resize)
 document.removeEventListener('visibilitychange',visibility)
 window.elyaPet.onDispose(null)
 disposeGame();pose?.dispose();illumination?.dispose();mask?.dispose();releaseScene();renderer?.dispose()
}
function visibility(){
 cancelAnimationFrame(frame)
 if(!document.hidden&&!disposed){previous=performance.now();lastHit=-Infinity;frame=requestAnimationFrame(draw)}
}
async function start(){
 const canvas=document.querySelector('canvas')
 if(!canvas)throw Error('RIVER_CANVAS_MISSING')
 window.elyaPet.onDispose(dispose)
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.13
 resize()
 pose=await fisher(scene)
 if(disposed){releaseScene();return}
 shore=bank(scene);gear=await tackle()
 if(disposed){releaseScene();return}
 illumination=lightRig(renderer,scene,camera)
 illumination.resize(width,height)
 await initGame()
 if(disposed)return
 window.addEventListener('resize',resize)
 document.addEventListener('visibilitychange',visibility)
 previous=performance.now();if(!document.hidden)frame=requestAnimationFrame(draw)
}
start().catch(error=>{try{reportFatal(error)}finally{dispose()}})
