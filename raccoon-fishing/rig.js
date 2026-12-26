import {acting} from './acting.js'
import {undercoat} from './coat.js'
import {limb} from './sleeve.js'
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
// Claude Code / Claude / claude-ferry-astra-max[1m] — Preserve the painted tail mesh while giving its eight-joint silhouette readable emotional motion.
function tail(parent,mesh){
 const geo=mesh.geometry,indices=[],weights=[],bones=[]
 const skin=add(parent,new T.SkinnedMesh(geo,mesh.material),-.37,.325,-.19)
 skin.name='FisherTail'
 for(let i=0;i<=8;i++)bones.push(add(i?bones[i-1]:skin,new T.Bone(),i?-2.31/8:0))
 for(let i=0;i<geo.attributes.position.count;i++){
  const d=sat(-geo.attributes.position.getX(i)/2.31)*8,j=Math.min(7,Math.floor(d))
  indices.push(j,j+1,0,0);weights.push(1-(d-j),d-j,0,0)
 }
 geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 skin.updateWorldMatrix(true,true);skin.bind(new T.Skeleton(bones));skin.frustumCulled=false
 undercoat(skin,true)
 return (t,energy,miss,motion)=>bones.forEach((b,i)=>{
  const excitement=.056+.067*energy
  b.rotation.z=(i===0?.025:-.274)+.038*Math.sin(t*2.2-i*.58)*motion+(i===0?.09:-.014)*miss
  b.rotation.y=(i===0?-.32:.026)+excitement*Math.sin(t*(1.7+energy*1.8)-i*.46)*motion
 })
}
function painted(vertexColors,color=0xffffff){
 const mat=new T.MeshStandardMaterial({vertexColors,color,side:T.DoubleSide,roughness:.84})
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
   outgoingLight=mix(basePaint,outgoingLight,.76)+vec3(.135,.102,.059)*glint;
   #include <opaque_fragment>`)
 }
 return mat
}
function arm(scene,torso,s,paw){
 const shoulder=add(torso,new T.Bone(),s*.51,.996,.162)
 const wrist=joint(scene,paw)
 const skin=limb(scene,painted(true),s)
 const origin=V()
 return (goal,angle)=>skin(shoulder.getWorldPosition(origin),goal,wrist,angle)
}
// Claude Code / Claude / claude-ferry-astra-max[1m] — Animate the existing sculpt with anticipation, strain, delight and disappointment; never decide a catch outcome here.
export async function fisher(scene){
 const {scene:model,animations}=await new GLTFLoader().loadAsync('./fisher.glb')
 const parts=Object.fromEntries(model.children.map(m=>[m.name,m]))
 for(const name of ['Torso','Head','Hat','Smile','Tail','EyeL','EyeR','EarL','EarR','FootL','FootR','PawL','PawR']){
  if(!parts[name])throw Error('FISHER_MODEL_PART_MISSING: '+name)
 }
 const paint=painted(true),originalMaterials=new Set()
 for(const m of model.children){
  for(const material of Array.isArray(m.material)?m.material:[m.material])if(material)originalMaterials.add(material)
  m.material=paint
  if(m.name.startsWith('Eye'))m.material=new T.MeshPhysicalMaterial({vertexColors:true,clearcoat:.63,clearcoatRoughness:.19,roughness:.31,side:T.DoubleSide})
 }
 originalMaterials.forEach(material=>material.dispose())
 const seat=add(scene,new T.Group(),-1,.72,.12)
 seat.rotation.y=.29
 const torso=joint(seat,parts.Torso),head=joint(torso,parts.Head),hat=joint(head,parts.Hat),mouth=joint(head,parts.Smile)
 head.name='FisherHead'
 const play=acting(animations,parts)
 undercoat(parts.Head,false)
 const wag=tail(seat,parts.Tail)
 const sides=['L','R'].map((k,i)=>({
  s:i*2-1,eye:joint(head,parts['Eye'+k]),ear:joint(head,parts['Ear'+k]),
  foot:joint(seat,parts['Foot'+k]),reach:arm(scene,torso,i*2-1,parts['Paw'+k])
 }))
 function pose(t,dt,v){
  const {jerk,haul,show,miss,load,junk,angle,pivot,dir,reducedMotion,celebration}=v
  const motion=reducedMotion?.22:1
  const curious=play(t,dt,v,torso,head)
  seat.position.y=.72+celebration
  seat.rotation.y=.29-.025*show+.024*miss
  torso.rotation.x-=.06*load*haul*motion
  hat.rotation.z=-.08+.03*Math.sin(t*2)*motion+.09*jerk+.036*curious-.045*miss
  wag(t,show+jerk*.4,miss,motion)
  for(const {s,eye,ear,foot,reach} of sides){
   eye.rotation.z=s*(.08*show*(junk?-1:1)-.11*miss)
   eye.position.x=s*.401+.006*Math.sin(t*.9)*motion+.008*jerk
   ear.rotation.z=s*(-.06+.21*jerk+.17*show-.16*miss+.14*Math.max(0,Math.cos(t*2.13+s))**26*motion)
   foot.rotation.x=.085*Math.sin(t*2+s)*motion+.32*haul+.16*show*Math.sin(t*7+s)*motion-.12*miss
   foot.rotation.z=s*(.018+.06*show)
   reach(pivot.clone().addScaledVector(dir,s*.307),angle)
  }
 }
 pose.dispose=play.dispose
 return pose
}
