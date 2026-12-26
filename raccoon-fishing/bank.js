import {garden} from './garden.js'
import {riverVertex,riverFragment} from './lighting.js'
import * as T from 'three'
import {add,ball,solid,sat} from './rig.js'
const pi=Math.PI
const smooth=x=>{x=sat(x);return x*x*(3-2*x)}

// Claude Code / Claude / claude-ferry-astra-max[1m] — Render the miniature bank from explicit scene time/weather; lighting, water and camp never read game globals.
export function bank(scene){
 let seed=2387
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const sun=add(scene,new T.DirectionalLight(0xffe8c8,2.1),-4,7,4)
 const sky=add(scene,new T.HemisphereLight(0xfff5e4,0xb7abbe,1.63))
 const rim=add(scene,new T.DirectionalLight(0xffd38b,1.45),3,2,-4)
 sun.name='Sun'
 const uniforms={daylight:{value:1},time:{value:0},lure:{value:new T.Vector2()},power:{value:0},dark:{value:0},rain:{value:0},fish:{value:0},wind:{value:1},haze:{value:0},splash:{value:0},lantern:{value:0}}
 const water=add(scene,new T.Mesh(new T.PlaneGeometry(7,5.1,98,66),new T.ShaderMaterial({
  transparent:true,uniforms,side:T.DoubleSide,depthWrite:false,
  vertexShader:riverVertex,fragmentShader:riverFragment
 })),.08,0,.27)
 water.name='River';water.rotation.x=-pi/2
 const rock=(x,y,z,w,h,d,color)=>{
  const m=solid(scene,new T.DodecahedronGeometry(1,1),color,x,y,z)
  const attr=m.geometry.attributes.position
  for(let i=0;i<attr.count;i++){
   const u=attr.getX(i),v=attr.getY(i),depth=attr.getZ(i)
   const k=1+.068*Math.sin(u*6+depth*2.7)*Math.cos(v*4.3-depth*2)
   attr.setXYZ(i,u*k,v*k,depth*k)
  }
  m.geometry.computeVertexNormals();m.material.dispose()
  m.material=new T.MeshStandardMaterial({color,roughness:.94})
  m.material.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 stonePosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stonePosition=(modelMatrix*vec4(position,1.)).xyz;')
   shader.fragmentShader='varying vec3 stonePosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 seat=(stonePosition.xz-vec2(-1.,.10))*vec2(1.62,2.24);
    vec2 paw=(stonePosition.xz-vec2(-.87,.86))*vec2(1.25,3.6);
    float contact=.64*exp(-dot(seat,seat))+.30*exp(-dot(paw,paw));
    outgoingLight*=1.-contact*vec3(.98,.9,.72);
    #include <opaque_fragment>`)
  }
  m.scale.set(w,h,d);m.rotation.y=rand()*pi*.1;return m
 }
 rock(-1.4,.12,-.32,1.73,.61,1.23,0x807363)
 rock(-1.48,.42,-.38,1.71,.342,1.2,0x637f31)

 for(let j=0;j<15;j++){
  const a=j*.22
  rock(-1.36+1.5*Math.cos(a),.09,-.15+.89*Math.sin(a),.17+rand()*.24,.18+rand()*.2,.29,[0xae906c,0xd2af80,0x8c8667][j%3])
 }
 for(let i=0;i<22;i++){
  const a=rand()*pi,x=-1.35+Math.cos(a)*1.48,z=-.18+Math.sin(a)*1.04
  const pebble=ball(scene,x,.23+rand()*.06,z,.035+rand()*.03,.02,.026+rand()*.03,i%3?0xa69b79:0xd3c49d)
  pebble.rotation.y=a
 }
 const mist=new T.FogExp2(0xc5ddd6,0)
 scene.fog=mist
 const sway=garden(scene,rand),reeds=[]
 for(let i=0;i<5;i++){
  const x=i<3?-2.76+i*.22:.12+(i-3)*.28,h=1.39+rand()*.8
  const reed=add(scene,new T.Group(),x,.12,-.61)
  solid(reed,new T.CylinderGeometry(.016,.023,h),0x688535,0,h*.5,0)
  solid(reed,new T.CapsuleGeometry(.065,.31,4,8),0x984e24,0,h,0)
  reeds.push(reed)
 }
 const pads=[]
 for(const [x,z,r] of [[1.56,-.32,.41],[1.07,-.59,.28],[.28,1.87,.42],[-.33,1.94,.3],[.81,1.71,.22]]){
  const pad=solid(scene,new T.CylinderGeometry(r,r,.035,32,1,false,rand()*2,5.83),0x79ac43,x,.048,z)
  pad.rotation.y=x*4;pads.push(pad)
  const vein=solid(scene,new T.BoxGeometry(.012,.003,r*.79),0xb4bf60,x,.068,z-r*.06)
  vein.rotation.y=pad.rotation.y
 }
 const lotus=add(scene,new T.Group(),.27,.14,1.85)
 for(let j=0;j<11;j++){
  const a=j*2.4
  const petal=ball(lotus,.132*Math.sin(a),.016,.132*Math.cos(a),.066,.142,.066,j%2?0xffc7be:0xfff1d8)
  petal.rotation.order='YXZ';petal.rotation.y=a;petal.rotation.x=.62
 }
 ball(lotus,0,.069,0,.086,.071,.085,0xffb332)
 const precipitation=add(scene,new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xf1fbff,transparent:true,opacity:.66,depthWrite:false}),86))
 const magic=add(scene,new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.85,depthWrite:false}),30))
 const frost=add(scene,new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshStandardMaterial({color:0xe6f4ec,roughness:1,transparent:true,depthWrite:false}),22))
 const dummy=new T.Object3D(),motes=Array.from({length:86},()=>[rand()*5.74-2.9,rand()*4,rand()*2-.75])
 for(let i=0;i<22;i++){
  const a=i*2.399,r=.38+.62*rand()
  dummy.position.set(-1.49+Math.cos(a)*1.57*r,.43+.34*Math.sqrt(1-r*r),-.36+Math.sin(a)*1.10*r)
  dummy.scale.set(.075+rand()*.055,.012,.07+rand()*.04);dummy.rotation.set(0,a,0);dummy.updateMatrix();frost.setMatrixAt(i,dummy.matrix)
 }
 precipitation.frustumCulled=magic.frustumCulled=frost.frustumCulled=false
 const warm=new T.Color(0xffb979),day=new T.Color(0xffefd3),moon=new T.Color(0x9ebaff)
 const daySky=new T.Color(0xfff3df),nightSky=new T.Color(0x9ab5df),dayGround=new T.Color(0x7eaaa1),nightGround=new T.Color(0x595777)
 const dayRim=new T.Color(0xffd999),nightRim=new T.Color(0x84cedf),dayMist=new T.Color(0xc5ddd6),nightMist=new T.Color(0x7595af)
 let dark=0,wet=0,snow=0,fog=0,overcast=0,initialized=false
 return (t,dt,visual)=>{
  const {hook,depth,approach,event,night,weather,hour,campLevel,reducedMotion,splash}=visual
  const blend=initialized?1-Math.exp(-dt*.85):1
  initialized=true
  dark+=((night||event==='stars'?1:0)-dark)*blend
  wet+=((weather==='rain'?1:0)-wet)*blend
  snow+=((weather==='snow'?1:0)-snow)*blend
  fog+=((weather==='fog'?1:0)-fog)*blend
  overcast+=((weather==='cloud'?1:0)-overcast)*blend
  const solar=sat((hour-6)/12),height=Math.max(.08,Math.sin(pi*solar)),haze=1-.45*wet-.35*fog-.27*snow-.22*overcast
  const wind=(.65+wet*.9+snow*.22+overcast*.25)*(reducedMotion?.35:1)
  sun.position.set(T.MathUtils.lerp(-5.4*Math.cos(solar*pi)-1.2,-4.6,dark),3.3+4.9*height,3.6+1.9*height)
  sun.color.copy(warm).lerp(day,smooth(height)).lerp(moon,dark)
  sun.intensity=T.MathUtils.lerp(1.93+height*.79,1.12,dark)*haze
  sky.color.copy(daySky).lerp(nightSky,dark);sky.groundColor.copy(dayGround).lerp(nightGround,dark)
  sky.intensity=T.MathUtils.lerp(1.34,.83,dark)
  rim.color.copy(dayRim).lerp(nightRim,dark);rim.intensity=T.MathUtils.lerp(.92*haze,1.30,dark)
  scene.environmentIntensity=T.MathUtils.lerp(.31,.18,dark)
  mist.color.copy(dayMist).lerp(nightMist,dark);mist.density=fog*.046+wet*.013+snow*.022
  uniforms.daylight.value=(1-dark)*height*haze
  uniforms.time.value=t;uniforms.dark.value=dark;uniforms.rain.value=wet
  uniforms.power.value=depth*(event==='bell'?1.85:1)
  uniforms.lure.value.set(hook.x-.08,.27-hook.z);uniforms.fish.value=approach
  uniforms.wind.value=wind;uniforms.haze.value=fog*.48+wet*.13+snow*.22
  uniforms.splash.value=splash;uniforms.lantern.value=campLevel>=2?dark:0
  sway(t,{wind,dark,weather,campLevel,reducedMotion})
  const motion=reducedMotion?.2:1
  reeds.forEach((reed,i)=>{reed.rotation.z=Math.sin(t*1.7+i*.8)*.025*wind;reed.rotation.x=Math.cos(t*.9+i)*.012*wind})
  pads.forEach((pad,i)=>{pad.position.y=.048+.006*Math.sin(t*1.2+i)*motion;pad.rotation.z=.012*Math.sin(t*.9+i)*motion})
  lotus.rotation.z=Math.sin(t*.8)*.024*motion
  precipitation.visible=wet+snow>.02;magic.visible=(dark>.05||event==='bell')&&!reducedMotion
  precipitation.material.opacity=.65*Math.min(1,wet+snow)*(reducedMotion?.32:1)
  frost.visible=snow>.02;frost.material.opacity=snow*.88
  magic.material.color.set(event==='bell'?0xffcf77:0xe9f7b0)
  if(precipitation.visible||magic.visible)motes.forEach(([x,y,z],i)=>{
   if(precipitation.visible){
    const rainFraction=wet/Math.max(.01,wet+snow),speed=(.63+3.07*rainFraction)*(reducedMotion?.35:1)
    dummy.position.set(x+.14*Math.sin(t+i),4-(y+t*speed)%4,z)
    dummy.scale.set(.012+.007*(1-rainFraction),.021+.088*rainFraction,.015)
    dummy.rotation.set(0,0,-.19*rainFraction);dummy.updateMatrix();precipitation.setMatrixAt(i,dummy.matrix)
   }
   if(magic.visible&&i<30){
    const star=event==='stars',progress=(t*.25+y)%1,glow=.65+.35*Math.sin(t*1.9+i)
    dummy.position.set(x+(star?.8-progress*1.6:.19*Math.sin(t*.7+i)),star?3.55-progress*1.74:y*.65+.15*Math.sin(t*.8+i),z)
    dummy.scale.setScalar((.016+.014*glow)*(event==='bell'?1:dark));dummy.scale.y*=star?2.6:1
    dummy.rotation.set(0,0,star?-.76:t*.3+i);dummy.updateMatrix();magic.setMatrixAt(i,dummy.matrix)
   }
  })
  precipitation.instanceMatrix.needsUpdate=precipitation.visible;magic.instanceMatrix.needsUpdate=magic.visible
 }
}
