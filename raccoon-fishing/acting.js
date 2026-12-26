import * as T from 'three'

const bounded=x=>Math.max(0,Math.min(1,x))

export function acting(clips,parts){
 const controls=new T.Group()
 const face=new T.Object3D(),body=new T.Object3D()
 face.name='Head';body.name='Torso';controls.add(face,body)
 const mixer=new T.AnimationMixer(controls)
 const animation={}
 for(const name of ['Breathe','Cast','Strike','Haul','Proud','Puzzled','Miss']){
  const clip=T.AnimationClip.findByName(clips,name)
  if(!clip)throw Error('MISSING_CLIP_'+name)
  if(name==='Breathe')T.AnimationUtils.makeClipAdditive(clip)
  const action=mixer.clipAction(clip)
  action.play()
  action.paused=true
  animation[name]=action
 }
 function shape(mesh,name,value){
  const key=mesh.morphTargetDictionary[name]
  if(key===undefined)throw Error('MISSING_EXPRESSION_'+name)
  mesh.morphTargetInfluences[key]=bounded(value)
 }
 const previous=new Map()
 let buzz=0,wasBiting=false
 const sample=(t,dt,v,torso,head)=>{
  const {phase,a,pull,landedAge,missAge,load,junk,reducedMotion,jerk,show,miss,idle}=v
  const motion=reducedMotion?.22:1
  if(phase==='bite'&&!wasBiting)buzz=t
  wasBiting=phase==='bite'
  const act=(name,weight,progress)=>{
   const action=animation[name]
   const amplitude=T.MathUtils.damp(previous.get(name)??0,weight,phase==='bite'?28:18,dt)
   previous.set(name,amplitude)
   if(weight>0)action.time=bounded(progress)*action.getClip().duration
   action.setEffectiveWeight(amplitude*motion)
  }
  act('Breathe',1,(t%2.8)/2.8)
  act('Cast',Number(phase==='cast'),a)
  act('Strike',phase==='bite'?1:phase==='nibble'?jerk:0,phase==='bite'?t-buzz:.36)
  act('Haul',phase==='haul'?.72+.28*load:0,pull)
  act('Proud',junk?0:show,(landedAge%1.5)/1.5)
  act('Puzzled',junk?show:0,(landedAge%1.5)/1.5)
  act('Miss',Number(phase==='miss'),missAge/2.2)
  mixer.update(0)
  const yawn=idle?Math.pow(Math.max(0,Math.sin(t*.39)),39)*motion:0
  const watch=idle?Math.sin(t*.8)*Math.pow(Math.max(0,Math.sin(t*.54)),6)*motion:0
  torso.rotation.set(.028,.0,.0)
  torso.quaternion.multiply(body.quaternion)
  torso.scale.y=1+.011*Math.sin(t*2.244)*motion-.035*miss
  head.rotation.set(.103-.16*yawn,.18-.27*watch,.018*watch)
  head.quaternion.multiply(face.quaternion)
  const clock=t%8.83
  const blink=Math.max(...[1.41,4.95,5.23,8.13].map(x=>Math.exp(-(((clock-x)/.075)**2))))
  for(const eye of [parts.EyeL,parts.EyeR]){
   shape(eye,'Blink',blink)
   shape(eye,'Squint',(1-blink)*bounded(.77*yawn+.59*miss+(junk?.51:.26)*show))
  }
  shape(parts.Smile,'Delight',(.12+.76*yawn+.68*jerk+(junk?0:.88)*show)*(1-miss))
  shape(parts.Smile,'Pout',Math.max(miss,show*Number(junk)))
  return watch
 }
 sample.dispose=()=>{mixer.stopAllAction();mixer.uncacheRoot(controls)}
 return sample
}
