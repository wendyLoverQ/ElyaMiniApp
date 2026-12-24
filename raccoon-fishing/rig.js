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
function arm(scene,torso,s,paw){
 const shoulder=add(torso,new T.Bone(),s*.53,1.02,.095)
 const upper=add(scene,new T.Bone()),lower=add(upper,new T.Bone()),wrist=joint(scene,paw)
 const segment=(parent,r,color)=>solid(parent,new T.CapsuleGeometry(r,1-2*r,6,16),color,0,.5,0)
 const a=segment(upper,.192,0xaa6b46),b=segment(lower,.163,0x835036)
 ball(lower,0,0,0,.164,.166,.165,0x985936)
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
 const ramp=new T.DataTexture(new Uint8Array([104,145,191,218,243,255]),6,1,T.RedFormat)
 ramp.needsUpdate=true
 const paint=new T.MeshToonMaterial({vertexColors:true,gradientMap:ramp,side:T.DoubleSide})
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
