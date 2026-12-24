import {lightRig} from './lighting.js'
import * as T from 'three'
import {V,add,ball,solid,span,sat,fisher} from './rig.js'
import {bank} from './bank.js'

const sin=Math.sin,cos=Math.cos,pi=Math.PI
const ease=x=>{x=sat(x);return x*x*(3-2*x)}
const scene=new T.Scene(),camera=new T.OrthographicCamera(-3.6,3.6,2.4,-2.4,.1,40)
camera.position.set(0,5.16,10);camera.lookAt(0,1.55,0)
let illumination,hitPixels,renderer,pose,shore,gear,refresh,signature='',lastHit=-Infinity
let textures=[]
async function tackle(){
 const rod=Array.from({length:14},(_,i)=>solid(scene,new T.CylinderGeometry(.043-i*.0021,.046-i*.0021,1,10),i<4?0x73391e:0xcf8539))
 const joints=rod.map((_,i)=>ball(scene,0,0,0,.051-i*.002,.051-i*.002,.051-i*.002,i%2?0xb15b2a:0xffcb70))
 const line=new T.Line(new T.BufferGeometry().setFromPoints(Array.from({length:25},()=>V())),new T.LineBasicMaterial({color:0xffefbd}))
 line.frustumCulled=false;scene.add(line)
 const reel=solid(scene,new T.CylinderGeometry(.123,.123,.081,24),0x204652)
 const spool=solid(scene,new T.CylinderGeometry(.091,.091,.094,24),0xffad3b)
 reel.rotation.x=spool.rotation.x=pi/2
 const crank=add(scene,new T.Group())
 const handle=solid(crank,new T.BoxGeometry(.165,.028,.025),0xad713c,.069,0,.069)
 ball(crank,.14,0,.095,.042,.041,.051,0x472d26)
 const rings=[.16,.38,.63,.87,.996].map((u,i)=>{
  const band=solid(scene,new T.TorusGeometry(.052-.004*i,.009,6,18),0xe7b35e)
  band.material=new T.MeshStandardMaterial({color:0xb57231,roughness:.28,metalness:.63})
  return {u,band}
 })
 const leader=solid(scene,new T.CylinderGeometry(.006,.006,1,6),0xeed5a1)
 const bob=add(scene,new T.Group())
 ball(bob,0,0,0,.116,.14,.116,0xfff0c8)
 solid(bob,new T.SphereGeometry(.119,20,12,0,pi*2,0,pi*.52),0xe44119).scale.y=1.24
 solid(bob,new T.CylinderGeometry(.017,.017,.12,8),0x963724,0,.17,0)
 const catchSprite=add(scene,new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false})))
 textures=await Promise.all(items.map(async (_,i)=>{
  const image=new Image()
  image.src=illustrations[i]
  await image.decode()
  const tile=document.createElement('canvas')
  tile.width=576;tile.height=384
  tile.getContext('2d').drawImage(image,0,0,tile.width,tile.height)
  const texture=new T.CanvasTexture(tile)
  texture.colorSpace=T.SRGBColorSpace
  texture.generateMipmaps=false
  texture.minFilter=T.LinearFilter
  return texture
 }))
 const spray=Array.from({length:16},()=>ball(scene,0,0,0,.035,.065,.035,0xc1f6ff))
 return (t,now)=>{
  const job=state.cast,a=job?(now-job.start)*.001:99,left=job?Math.max(0,(job.end-now)*.001):99
  const elapsed=receiptUntil?(now-receiptUntil+7200)*.001:99
  const show=job?0:1-ease((elapsed-1.4)/.84)
  const lift=ease(a/.61),release=ease((a-.61)/.48)
  const cast=lift-release-.27*sin(pi*sat((a-1.09)/.43))
  const jerk=ease((2.8-left)/.45)*(1-ease((1.19-left)/.5))*(.56+.44*sin(14*left))
  const haul=ease((1.12-left)/1.06)+show
  const index=job?.i??state.last??0,load=job?sat(Math.sqrt(job.grams/8300)):sat(Math.sqrt((state.log[index]?.best||0)/8300))
  const recoil=sin(pi*sat((1.07-left)/.94))
  const tug=load*recoil*sin(left*16)
  const angle=.449+.011*sin(t*2)+.395*cast-.133*jerk+.205*haul+.041*tug
  const dir=V(cos(angle),sin(angle),0)
  const pivot=V(-.577-.119*cast-.122*haul,1.607+.206*cast-.074*jerk+.15*haul,1.022-.084*haul-.094*cast)
  pose(t,cast,jerk,haul,show,load,index>=12,angle,pivot,dir,!job&&!show)
  let prev=pivot.clone().addScaledVector(dir,-.574)
  rod.forEach((stick,i)=>{
   const u=(i+1)/14
   const end=pivot.clone().addScaledVector(dir,-.574+4.02*u)
   end.y-=u*u*u*(.32+1.03*cast+.43*jerk+.14*tug+(.28+.28*load)*haul)
   end.z-=.255*u*u
   joints[i].position.copy(prev);span(stick,prev,end);prev=end
  })
  reel.position.copy(pivot).add(V(.045,-.115,.026));spool.position.copy(reel.position)
  crank.position.copy(reel.position);crank.rotation.z=-haul*12-jerk
 for(const {u,band} of rings){
  band.position.copy(pivot).addScaledVector(dir,-.574+4.02*u)
  const bend=.32+1.03*cast+.43*jerk+.14*tug+(.28+.28*load)*haul
  band.position.y-=bend*u*u*u;band.position.z-=.255*u*u
  band.quaternion.setFromUnitVectors(V(0,0,1),dir.clone().sub(V(0,3*bend*u*u/4.02,.51*u/4.02)).normalize())
 }
 const flight=sat((a-.48)/1.11),hop=4*flight*(1-flight),flick=ease((1.1-left)/1.02)+show
  const hook=V(2.28-.99*lift*(1-flight)-.48*hop-.42*flick+.083*sin(7*t)*flick,
   .081+.031*sin(3.8*t)-.145*jerk+1.39*lift*(1-flight)+1.74*hop+2.12*flick,1.07+.074*sin(2*t))
  bob.position.copy(hook);bob.rotation.z=.13*sin(t*3)+jerk*.52
  const points=line.geometry.attributes.position
  for(let i=0;i<=24;i++){
   const u=i/24,p=prev.clone().lerp(hook,u)
   points.setXYZ(i,p.x+.34*sin(pi*u)*(.12+hop),p.y+.194*u-.31*hop*sin(pi*u),p.z)
  }
  points.needsUpdate=true
  catchSprite.visible=flick>.128
  leader.visible=catchSprite.visible
  if(catchSprite.visible){
   catchSprite.material.map=textures[index]
   catchSprite.position.copy(hook).add(V(.044*sin(10*t),-.46,.05))
   catchSprite.material.rotation=.11+.34*sin(10*t)*(job?1:Math.exp(-elapsed*1.7))
   const scale=(1.16+load*.32)*ease(flick*3)
   catchSprite.scale.set(scale,scale*2/3,1)
   span(leader,hook,catchSprite.position.clone().add(V(0,scale*.047,0)))
  }
  const splash=job?(left<1.03?sat((1.03-left)/.72):sat((a-1.59)/.68)):0
  spray.forEach((drop,i)=>{
   drop.visible=splash>0&&splash<1
   drop.position.set(2.28+.59*sin(i*8)*splash,4*splash*(1-splash)*(.34+.062*(i%7)),1.07+.42*cos(i*8)*splash)
  })
  shore(t,hook,1-sat((hop+flick+lift*(1-flight))*7),ease((6.84-left)/6.23)*(1-flick),job?.event,night,weather)
 }
}
function contours(stamp){
 if(!book.hidden||stamp-lastHit<220)return
 lastHit=stamp
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
 const pixels=hitPixels??=new Uint8Array(w*h*4)
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
 const next=[]
 for(let y=0;y<320;y+=5){
  let start=0,last=''
  for(let x=0;x<=480;x+=4){
   const pos=((h-1-Math.floor((y+2)*h/320))*w+Math.floor((x+2)*w/480))*4
   const hit=x<480&&pixels[pos+3]>125
   const action=hit?(x<107&&y>101&&y<235?'drag':'interactive'):''
   if(action!==last){
    if(last)next.push({shape:'rect',action:last,x:start,y,width:x-start,height:5,hostGestures:last==='drag'?['move','scale-wheel','scale-hold']:['scale-wheel']})
    last=action;start=x
   }
  }
 }
 const key=next.map(r=>[r.x,r.y,r.width]).join('|')
 if(key!==signature){regions=next;signature=key;surface()}
}
function draw(stamp){
 if(disposed)return
 frame=requestAnimationFrame(draw)
 if(stamp-previous<(state.cast||receiptUntil>Date.now()?23:41))return
 previous=stamp
 const now=Date.now(),job=state.cast
 if(!weather){const h=new Date().getHours();night=h<6||h>=19}
 if(job&&book.hidden){
  const label=({stars:'星落 · ',bell:'渡铃 · ', '':''})[job.event]+Math.ceil(Math.max(0,job.end-now)/1000)+' s'
  if(clock.hidden||clock.textContent!==label){clock.hidden=false;clock.textContent=label;surface()}
 }
 if(!hint.hidden&&now>hintUntil){hint.hidden=true;surface()}
 if(!card.hidden&&now>receiptUntil){card.hidden=true;surface()}
 gear(stamp*.001,now)
 illumination.render(stamp,job||receiptUntil>now)
 contours(stamp)
}
async function start(){
 await api.whenReady()
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
 renderer.setSize(960,640,false)
 renderer.setClearColor(0,0)
 pose=await fisher(scene);shore=bank(scene);gear=await tackle()
 illumination=lightRig(renderer,scene,camera)
 const record=await api.storage.get('river')
 state=record===undefined?{log:{},cast:null,last:null}:record
 if(!state||!state.log||!Object.hasOwn(state,'cast'))throw Error('存档格式错误')
 api.onSettingsChange(s=>{city=s.city.trim();updateWeather()})
 refresh=setInterval(updateWeather,1800000)
 api.onDispose(()=>{
  disposed=true;epoch++;clearTimeout(timer);clearInterval(refresh);cancelAnimationFrame(frame)
  scene.traverse(m=>{m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose();m.skeleton?.dispose()})
  textures.forEach(tex=>tex.dispose())
  illumination.dispose()
  renderer.dispose()
 })
 ready=true
 if(state.cast)schedule()
 else if(!count()){hint.textContent='点击浣熊后按空格　·　右键图鉴';hint.hidden=false;hintUntil=Date.now()+6500}
 frame=requestAnimationFrame(draw)
}
start().catch(fail)
