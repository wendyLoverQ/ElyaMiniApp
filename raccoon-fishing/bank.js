import * as T from 'three'
import {V,add,ball,solid} from './rig.js'
const pi=Math.PI
let seed=2387
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
export function bank(scene){
 const sun=add(scene,new T.DirectionalLight(0xffe8c8,2.1),-4,7,4)
 const sky=add(scene,new T.HemisphereLight(0xfff5e4,0xb7abbe,1.63))
 const rim=add(scene,new T.DirectionalLight(0xffd38b,1.45),3,2,-4)
 const uniforms={time:{value:0},lure:{value:new T.Vector2()},power:{value:0},dark:{value:0},rain:{value:0},fish:{value:0}}
 const water=add(scene,new T.Mesh(new T.PlaneGeometry(7,5.1,98,66),new T.ShaderMaterial({
  transparent:true,uniforms,side:T.DoubleSide,
  vertexShader:`uniform float time;varying vec2 point;
  void main(){vec3 p=position;point=p.xy;p.z=.019*sin(p.x*6.+time*2.)+.012*cos(p.y*8.-time);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader:`varying vec2 point;uniform vec2 lure;uniform float time,power,dark,rain,fish;
  void main(){
   vec2 p=point;float t=time;float r=length(p/vec2(3.35,2.29))+.018*sin(6.*p.x+3.*p.y)+.014*cos(11.*p.y+t);
   if(r>1.)discard;
   float l=sin(6.*p.x+3.*sin(4.*p.y+t))+cos(p.y*9.+2.*cos(p.x*5.+t*.5));
   vec3 col=mix(vec3(.043,.36,.407),vec3(.25,.768,.72),clamp(.25+r*.68+.065*l,0.,1.));
   col+=vec3(.21,.16,.086)*smoothstep(1.48,1.96,l);
   vec2 f=p-lure+vec2(1.33*(1.-fish),.46*(1.-fish)+.08*sin(10.*t));
   col*=1.-.49*smoothstep(0.,.06,fish)*(1.-smoothstep(.73,1.,length(f*vec2(2.8,7.))));
   float d=length(p-lure);float w=fract(d*3.-t*1.4);
   float ring=(1.-smoothstep(.01,.086,abs(w-.51)))*(1.-smoothstep(.05,.98,d))*power;
   vec2 q=p*2.7;float u=fract(t*1.8+sin(dot(floor(q),vec2(86.,27.)))*79.);
   ring+=rain*(1.-smoothstep(.0,.048,abs(length(fract(q)-.5)-u*.45)))*(1.-u);
   col=mix(col,vec3(.067,.15,.32)+col*.27,dark);
   col+=vec3(.68,.79,.73)*(ring+.51*smoothstep(.958,.988,r));
   gl_FragColor=vec4(col,(1.-smoothstep(.981,1.,r))*.955);
  }`
 })),.08,0,.27)
 water.rotation.x=-pi/2
 const rock=(x,y,z,w,h,d,color)=>{
  const m=solid(scene,new T.DodecahedronGeometry(1,1),color,x,y,z)
  m.scale.set(w,h,d);m.rotation.y=rand()*pi*.1;return m
 }
 rock(-1.4,.12,-.32,1.73,.61,1.23,0x86735e)
 rock(-1.48,.42,-.38,1.71,.342,1.2,0x80a435)
 ball(scene,-1.09,.741,-.10,.74,.03,.52,0x5a632c)
 for(let j=0;j<15;j++){
  const a=j*.22
  rock(-1.36+1.5*Math.cos(a),.09,-.15+.89*Math.sin(a),.17+rand()*.24,.18+rand()*.2,.29,[0xae906c,0xd2af80,0x8c8667][j%3])
 }
 const mist=new T.Fog(0xcce4e1,8,16)
 const plants=[]
 for(let i=0;i<64;i++){
  const x=i<29?-2.68+rand()*.47:-.13+rand()*.85,z=-.86+rand()*.62,y=.22+rand()*.23
  const h=.45+rand()*(i<29?1.31:.79),s=rand()-.5
  const points=[],indices=[]
  for(let j=0;j<=6;j++){
   const f=j/6,w=.076*(1-f*f),b=s*f*f*1.32
   points.push(b-w,h*f,.23*f*f,b+w,h*f,.23*f*f)
   if(j)indices.push(j*2-2,j*2-1,j*2,j*2,j*2-1,j*2+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals()
  plants.push(solid(scene,g,[0x507e32,0x84b533,0xb8ce3e,0x649947][i%4],x,y,z))
 }
 for(let i=0;i<5;i++){
  const x=i<3?-2.76+i*.22:.12+(i-3)*.28,h=1.39+rand()*.8
  solid(scene,new T.CylinderGeometry(.016,.023,h),0x688535,x,h*.5,-.61)
  solid(scene,new T.CapsuleGeometry(.065,.31,4,8),0x984e24,x,h,-.61)
 }
 for(let i=0;i<6;i++){
  const x=i<4?-2.65+rand()*.52:-.04+rand()*.27,z=.4+.23*rand(),y=.52+rand()*.19
  for(let j=0;j<7;j++){
   const a=j*2*pi/7
   ball(scene,x+.079*Math.sin(a),y+.079*Math.cos(a),z,.04,.082,.037,0xfffae2).rotation.z=-a
  }
  ball(scene,x,y,z+.032,.061,.061,.039,0xffbf27)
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
  sun.color.set(dark?0x95acff:0xffe6c3);sun.intensity=dark?1.22:wet?1.36:2.04
  sky.intensity=dark?.94:weather==='cloud'?1.29:1.58;rim.color.set(dark?0x78dfff:0xffd185)
  scene.fog=weather==='fog'?mist:null
  uniforms.time.value=t;uniforms.dark.value=Number(dark);uniforms.power.value=depth*(event==='bell'?1.85:1)
  uniforms.lure.value.set(hook.x-.08,.27-hook.z);uniforms.fish.value=Math.max(0,approach);uniforms.rain.value=Number(wet)
  plants.forEach((m,i)=>m.rotation.z=.068*Math.sin(t*1.85+i*.32))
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
