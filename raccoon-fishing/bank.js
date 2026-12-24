import {garden} from './garden.js'
import {riverVertex,riverFragment} from './lighting.js'
import * as T from 'three'
import {V,add,ball,solid} from './rig.js'
const pi=Math.PI
let seed=2387
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export function bank(scene){
 const sun=add(scene,new T.DirectionalLight(0xffe8c8,2.1),-4,7,4)
 const sky=add(scene,new T.HemisphereLight(0xfff5e4,0xb7abbe,1.63))
 const rim=add(scene,new T.DirectionalLight(0xffd38b,1.45),3,2,-4)
 sun.name='Sun'
 const uniforms={daylight:{value:1},time:{value:0},lure:{value:new T.Vector2()},power:{value:0},dark:{value:0},rain:{value:0},fish:{value:0}}
 const water=add(scene,new T.Mesh(new T.PlaneGeometry(7,5.1,98,66),new T.ShaderMaterial({
  transparent:true,uniforms,side:T.DoubleSide,
  vertexShader:riverVertex,fragmentShader:riverFragment
 })),.08,0,.27)
 water.name='River'
 water.rotation.x=-pi/2
 const rock=(x,y,z,w,h,d,color)=>{
  const m=solid(scene,new T.DodecahedronGeometry(1,1),color,x,y,z)
  const attr=m.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
   const u=attr.getX(i),v=attr.getY(i),z=attr.getZ(i)
   const k=1+.068*Math.sin(u*6+z*2.7)*Math.cos(v*4.3-z*2)
   attr.setXYZ(i,u*k,v*k,z*k)
  }
  m.geometry.computeVertexNormals()
  m.material=new T.MeshStandardMaterial({color,roughness:.94})
  m.scale.set(w,h,d);m.rotation.y=rand()*pi*.1;return m
 }
 rock(-1.4,.12,-.32,1.73,.61,1.23,0x807363)
 rock(-1.48,.42,-.38,1.71,.342,1.2,0x637f31)
 ball(scene,-1.09,.741,-.10,.74,.03,.52,0x5a632c)
 for(let j=0;j<15;j++){
  const a=j*.22
  rock(-1.36+1.5*Math.cos(a),.09,-.15+.89*Math.sin(a),.17+rand()*.24,.18+rand()*.2,.29,[0xae906c,0xd2af80,0x8c8667][j%3])
 }
 const mist=new T.Fog(0xcce4e1,8,16)
 const sway=garden(scene,rand)
 for(let i=0;i<5;i++){
  const x=i<3?-2.76+i*.22:.12+(i-3)*.28,h=1.39+rand()*.8
  solid(scene,new T.CylinderGeometry(.016,.023,h),0x688535,x,h*.5,-.61)
  solid(scene,new T.CapsuleGeometry(.065,.31,4,8),0x984e24,x,h,-.61)
 }
 for(const [x,z,r] of [[1.56,-.32,.41],[1.07,-.59,.28],[.28,1.87,.42],[-.33,1.94,.3],[.81,1.71,.22]]){
  const pad=solid(scene,new T.CylinderGeometry(r,r,.046,32,1,false,rand()*2,5.83),0x79ac43,x,.048,z)
  pad.rotation.y=x*4
 }
 for(let j=0;j<11;j++){
  const a=j*2.4
  const petal=ball(scene,.27+.132*Math.sin(a),.156,1.85+.132*Math.cos(a),.066,.142,.066,j%2?0xffc7be:0xfff1d8)
  petal.rotation.order='YXZ';petal.rotation.y=a;petal.rotation.x=.62
 }
 ball(scene,.27,.209,1.85,.086,.071,.085,0xffb332)
 const rain=add(scene,new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xf1fbff,transparent:true,opacity:.76}),86))
 const magic=add(scene,new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffef88}),30))
 const dummy=new T.Object3D()
 const motes=Array.from({length:86},()=>[rand()*5.74-2.9,rand()*4,rand()*2-.75])
 rain.frustumCulled=magic.frustumCulled=false
 return (t,hook,depth,approach,event,night,weather)=>{
  const dark=night||event==='stars',wet=weather==='rain',snow=weather==='snow'
  const date=new Date(),hour=date.getHours()+date.getMinutes()/60
  const localTime=weather&&Number.isFinite(weatherHour)?weatherHour:hour
  const phase=Math.max(0,Math.min(1,(localTime-6)/12))
  const height=dark?.1:Math.max(.08,Math.sin(Math.PI*phase))
  const haze=wet||weather==='fog'||snow?.54:weather==='cloud'?.78:1
  sun.position.set(dark?-4.6:-5.4*Math.cos(phase*Math.PI)-1.2,3.3+4.9*height,3.6+1.9*height)
  sun.color.set(0xffad60).lerp(new T.Color(0xffefd3),height)
  if(dark)sun.color.set(0x94baff)
  sun.intensity=(dark?1.21:1.93+height*.79)*haze
  sky.color.set(dark?0xafc7ff:0xfff3df)
  sky.groundColor.set(dark?0x675679:0x70a4a5)
  sky.intensity=dark?.86:1.4
  rim.color.set(dark?0x89dbff:0xffd58c);rim.intensity=dark?1.63:1.01*haze
  scene.environmentIntensity=dark?.18:.33
  uniforms.daylight.value=dark?0:height*haze
  scene.fog=weather==='fog'?mist:null
  uniforms.time.value=t;uniforms.dark.value=Number(dark);uniforms.power.value=depth*(event==='bell'?1.85:1)
  uniforms.lure.value.set(hook.x-.08,.27-hook.z);uniforms.fish.value=Math.max(0,approach);uniforms.rain.value=Number(wet)
  sway(t)
  rain.visible=wet||snow;magic.visible=dark||event==='bell'
  if(rain.visible||magic.visible)motes.forEach(([x,y,z],i)=>{
   if(rain.visible){
    dummy.position.set(x+.14*Math.sin(t+i),4-(y+t*(wet?3.7:.63))%4,z)
    dummy.scale.set(.017,wet?.109:.021,.016);dummy.rotation.z=wet?-.19:0;dummy.updateMatrix();rain.setMatrixAt(i,dummy.matrix)
   }
   if(magic.visible&&i<30){
    const star=event==='stars',phase=(t*.54+y)%1
    dummy.position.set(x+(star?1-phase*2:.19*Math.sin(t+i)),star?3.76-phase*1.94:y*.71+.26*Math.sin(t+i),z)
    dummy.scale.setScalar(.022+.017*Math.sin(t*3+i));dummy.scale.y*=star?3:1;dummy.rotation.z=star?-.76:0
    dummy.updateMatrix();magic.setMatrixAt(i,dummy.matrix)
   }
  })
  rain.instanceMatrix.needsUpdate=rain.visible;magic.instanceMatrix.needsUpdate=magic.visible
 }
}
