import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export const V=(...p)=>new T.Vector3(...p)
export const up=V(0,1,0)
export const sat=x=>Math.min(1,Math.max(0,x))
export function add(parent,obj,x=0,y=0,z=0){
 parent.add(obj);obj.position.set(x,y,z);return obj
}
export function solid(parent,geometry,color,...p){
 return add(parent,new T.Mesh(geometry,new T.MeshToonMaterial({color,side:T.DoubleSide})),...p)
}
export function ball(parent,x,y,z,w,h,d,color){
 const mesh=solid(parent,new T.SphereGeometry(1,16,12),color,x,y,z)
 mesh.scale.set(w,h,d);return mesh
}
export function span(mesh,a,b){
 const dir=b.clone().sub(a)
 mesh.position.lerpVectors(a,b,.5)
 mesh.scale.y=dir.length();mesh.quaternion.setFromUnitVectors(up,dir.normalize())
}
function joint(parent,child){
 const bone=add(parent,new T.Bone(),...child.position.toArray())
 bone.name='joint_'+child.name
 add(bone,child);return bone
}
function tail(parent,mesh){
 const geo=mesh.geometry,indices=[],weights=[],bones=[]
 const skin=add(parent,new T.SkinnedMesh(geo,mesh.material),-.32,.29,-.23)
 for(let i=0;i<=8;i++)bones.push(add(i?bones[i-1]:skin,new T.Bone(),i?-2.23/8:0))
 for(let i=0;i<geo.attributes.position.count;i++){
  const d=sat(-geo.attributes.position.getX(i)/2.23)*8,j=Math.min(7,Math.floor(d))
  indices.push(j,j+1,0,0);weights.push(1-(d-j),d-j,0,0)
 }
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 skin.updateWorldMatrix(true,true);skin.bind(new T.Skeleton(bones));skin.frustumCulled=false
 return t=>bones.forEach((b,i)=>{
  b.rotation.z=(i===0?.04:-.225)+.052*Math.sin(t*2.2-i*.58)
  b.rotation.y=(i===0?-.39:0)+.056*Math.sin(t*1.7-i*.46)
 })
}
function painted(vertexColors,color=0xffffff){
 const mat=new T.MeshLambertMaterial({vertexColors,color,side:T.DoubleSide})
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localPoint=position;')
  shader.fragmentShader='varying vec3 localPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float incidence=dot(normal,normalize(vec3(-.6,.79,.54)));
   float key=.25*smoothstep(-.42,.64,incidence)+.75*smoothstep(-.15,.14,incidence);
   float glint=pow(1.-clamp(normal.z,0.,1.),3.)*smoothstep(.0,.8,normal.y-.42*normal.x);
   vec3 tint=mix(vec3(.55,.61,.73),vec3(1.06,1.0,.91),key);
   float thread=sin(169.*localPoint.x+22.*sin(3.*localPoint.y)+12.*localPoint.z);
   float grain=thread*sin(147.*localPoint.y+37.*localPoint.z);
   vec3 basePaint=diffuseColor.rgb*tint*(1.+.035*grain);
   outgoingLight=mix(basePaint,outgoingLight,.28)+vec3(.24,.166,.085)*glint;
   #include <opaque_fragment>`)
 }
 return mat
}
function arm(scene,torso,s,paw){
 const shoulder=add(torso,new T.Bone(),s*.53,1.02,.095)
 const upper=add(scene,new T.Bone()),lower=add(upper,new T.Bone()),wrist=joint(scene,paw)
 const segment=(parent,r,color)=>solid(parent,new T.CapsuleGeometry(r,1-2*r,6,16),color,0,.5,0)
 const a=segment(upper,.192,0xa68c77),b=segment(lower,.163,0x776053)
 const tuft=ball(lower,0,0,0,.164,.166,.165,0x907766)
 for(const part of [a,b,tuft])part.material=painted(false,part.material.color)
 function aim(bone,mesh,dir){
  mesh.scale.y=dir.length();mesh.position.y=mesh.scale.y/2
  bone.quaternion.setFromUnitVectors(up,dir.normalize())
 }
 return (goal,angle)=>{
  const origin=shoulder.getWorldPosition(V()),axis=goal.clone().sub(origin),half=axis.length()/2
  axis.normalize()
  const outward=V(s*.6,-1,.18)
  outward.addScaledVector(axis,-outward.dot(axis)).normalize()
  const elbow=origin.clone().lerp(goal,.5).addScaledVector(outward,Math.sqrt(Math.max(0,.535**2-half**2)))
  upper.position.copy(origin);aim(upper,a,elbow.clone().sub(origin))
  lower.position.y=a.scale.y
  aim(lower,b,goal.clone().sub(elbow).applyQuaternion(upper.quaternion.clone().invert()))
  wrist.position.copy(goal);wrist.rotation.z=angle
 }
}
export async function fisher(scene){
 const {scene:model}=await new GLTFLoader().loadAsync('./fisher.glb')
 const parts=Object.fromEntries(model.children.map(m=>[m.name,m]))
 const paint=painted(true)
 for(const m of model.children)m.material=paint
 const seat=add(scene,new T.Group(),-1,.72,.12)
 seat.rotation.y=.37
 const torso=joint(seat,parts.Torso),head=joint(torso,parts.Head),hat=joint(head,parts.Hat),mouth=joint(head,parts.Smile)
 const wag=tail(seat,parts.Tail)
 const sides=['L','R'].map((k,i)=>({
  s:i*2-1,eye:joint(head,parts['Eye'+k]),ear:joint(head,parts['Ear'+k]),
  foot:joint(seat,parts['Foot'+k]),reach:arm(scene,torso,i*2-1,parts['Paw'+k])
 }))
 return function pose(t,cast,jerk,haul,show,load,junk,angle,pivot,dir,idle){
  const breathe=Math.sin(t*2.32),blink=Math.exp(-Math.pow(((t%4.67)-.23)/.061,2))
  const yawn=idle?Math.max(0,Math.sin(t*.59))**26:0
  torso.rotation.x=.035+.022*breathe-.16*cast+.155*jerk-(.12+.11*load)*haul-.065*show
  torso.rotation.z=.025*Math.sin(t*1.7)+.069*haul-.068*jerk
  torso.scale.y=1+.012*breathe
  head.rotation.set(.17+.045*Math.sin(t*1.34)-.21*cast+.095*jerk-.15*show-.23*yawn,
   .205+.06*Math.sin(t*.9)-.39*show+.09*cast,.04*Math.sin(t*1.32)+(junk?.24:-.105)*show-.07*jerk)
  mouth.scale.y=.12+.85*yawn+.86*jerk+(junk?0:1.19)*show
  hat.rotation.z=-.08+.035*Math.sin(t*2)+.09*jerk
  wag(t)
  for(const {s,eye,ear,foot,reach} of sides){
   eye.scale.y=Math.max(.055,(1-blink)*(1-.9*yawn)*(1-.62*show*Number(junk))+.08*jerk)
   eye.position.x=s*.404+.022*Math.sin(t*.9)+.02*(1-show)
   ear.rotation.z=s*(-.06+.19*jerk+.15*show+.22*Math.max(0,Math.cos(t*2.13+s))**26)
   foot.rotation.x=.11*Math.sin(t*2+s)+.32*haul+.13*show*Math.sin(t*8+s)
   reach(pivot.clone().addScaledVector(dir,s*.307),angle)
  }
 }
}
