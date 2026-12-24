import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {add,ball,solid,span,V} from './rig.js'

function blade(length,width,bend,curl,base,tip){
 const pos=[],idx=[],colors=[]
 const tint=new T.Color(base),end=new T.Color(tip)
 for(let j=0;j<=10;j++){
  const u=j/10,spread=width*(.32+.68*Math.sin(u*Math.PI)**.62)*(1-u**4)
  const arc=bend*u*u
  for(let k=-1;k<=1;k++){
   const dx=k*spread
   pos.push(arc+dx,length*(u-curl*u*u)-2*bend*u*dx/length,.29*u*u+.035*(1-k*k)*Math.sin(u*Math.PI))
   colors.push(...tint.clone().lerp(end,u).multiplyScalar(k===0?1.35:1).toArray())
   if(j&&k<1){
    const a=j*3+k+1
    idx.push(a-3,a-2,a,a,a-2,a+1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(idx);g.computeVertexNormals();return g
}
function cluster(scene,geometries,wind){
 const merged=mergeGeometries(geometries)
 geometries.forEach(g=>g.dispose())
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide})
 if(wind)material.onBeforeCompile=shader=>{
  shader.uniforms.breeze=wind.time;shader.uniforms.windPower=wind.power
  shader.vertexShader='uniform float breeze,windPower;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  float flex=max(0.,position.y-.5);
  transformed.x+=windPower*.039*flex*flex*sin(breeze*1.83+position.x*3.+position.z*4.);
  transformed.z+=windPower*.026*flex*cos(breeze+position.x*8.);`)
 }
 return add(scene,new T.Mesh(merged,material))
}
// Claude Code / Claude / claude-ferry-astra-max[1m] — Keep the hand-built botanical bank, then reveal crafted camp details from the supplied growth level.
export function garden(scene,rand){
 const breeze={value:0},windPower={value:1},leaves=[],flowers=[]
 for(let i=0;i<125;i++){
  const left=i<66,x=left?-2.92+rand()*.97:-.26+rand()*.91,z=-1.03+rand()*.81
  const h=.44+rand()*(left?1.77:1.08)
  leaves.push(blade(h,.031+rand()*.078,rand()-.5,.07+rand()*.37,0x284c36,[0x90b144,0xccce4d,0x75ad51,0x9cbd57][i%4])
   .rotateY(rand()*1.9-.95).translate(x,.27,z))
 }
 for(let i=0;i<90;i++){
  const a=rand()*Math.PI,x=-1.41+Math.cos(a)*1.52,z=-.27+Math.sin(a)*1.06
  leaves.push(blade(.18+rand()*.29,.057,rand()*.33-.158,.23,0x436126,0xb7c44e).rotateY(rand()*5).translate(x,.32,z))
 }
 cluster(scene,leaves,{time:breeze,power:windPower})
 function bead(x,y,z,w,h,d,c,tilt=0){
  const g=new T.SphereGeometry(1,9,6).scale(w,h,d).rotateZ(tilt).translate(x,y,z)
  const tint=new T.Color(c),rgb=[]
  for(let k=0;k<g.attributes.position.count;k++)rgb.push(...tint.clone().multiplyScalar(.93+.2*g.attributes.normal.getY(k)).toArray())
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));flowers.push(g)
 }
 for(let i=0;i<290;i++){
  const a=rand()*6.283,r=Math.sqrt(rand()),x=-1.48+Math.cos(a)*1.66*r,z=-.38+Math.sin(a)*1.17*r
  const height=.417+.339*Math.sqrt(1-r*r),size=.024+rand()*.071
  bead(x,height,z,size,size*.56,size*.94,[0x749337,0x809b38,0x97a63b,0x4d762f][i%4])
 }
 for(let i=0;i<15;i++){
  const x=i<9?-2.9+rand()*.81:-.08+rand()*.49,z=.19+.45*rand(),y=.51+rand()*.38
  bead(x,y-.159,z-.04,.012,.21,.012,0x698236)
  const size=.048+.041*rand()
  for(let j=0;j<8;j++){
   const a=j*Math.PI/4+.2*i
   bead(x+size*Math.sin(a),y+size*Math.cos(a),z,size*.44,size*.79,size*.33,i%4?0xfff3dc:0xe2cfff,-a)
  }
  bead(x,y,z+.021,size*.57,size*.57,.037,0xfbb530)
 }
 cluster(scene,flowers)
 const fly=add(scene,new T.Group())
 ball(fly,0,0,0,.049,.045,.043,0x16516c)
 ball(fly,-.11,0,0,.146,.026,.033,0x228296)
 ball(fly,-.286,.027,0,.127,.013,.016,0x33769e).rotation.z=-.19
 ball(fly,.024,.012,.026,.018,.019,.018,0x6aeaea)
 const wings=[]
 for(const side of [-1,1])for(const front of [-1,1]){
  const pivot=add(fly,new T.Group(),-.082,0,0)
  const wing=ball(pivot,.095*front,0,.154*side,.065,.011,.181,0xc9f8fc)
  wing.material.transparent=true;wing.material.opacity=.71
  wing.rotation.y=.53*side*front
  wings.push([pivot,side])
 }
 const camp=campDetails(scene)
 return (t,{wind,dark,weather,campLevel,reducedMotion})=>{
  breeze.value=t;windPower.value=wind*(reducedMotion?.16:1)
  fly.visible=dark<.4&&weather!=='rain'&&weather!=='snow'
  const motion=reducedMotion?.12:1
  fly.position.set(-2.52+.41*Math.sin(t*.78)*motion,2.73+(.12*Math.cos(2.3*t)+.22*Math.sin(.73*t))*motion,.23+.51*Math.sin(.98*t)*motion)
  fly.rotation.z=.09*Math.cos(2*t)*motion;fly.rotation.y=.29+.54*Math.cos(.78*t)*motion
  for(const [pivot,side] of wings)pivot.rotation.x=side*(.41*Math.sin(t*28)*motion-.23)
  camp(t,campLevel,dark,wind*motion)
 }
}

// Claude Code / Claude / claude-ferry-astra-max[1m] — Three cumulative camp tiers add basket and blanket, a warm lantern, then a tiny landing and river bunting.
function campDetails(scene){
 const tiers=Array.from({length:3},()=>add(scene,new T.Group()))
 tiers.forEach(group=>{group.visible=false})
 const linen=0xd7c49c,cedar=0x936746,brass=0xb28b4c
 const blanket=add(tiers[0],new T.Group(),-1.99,.744,-.22)
 blanket.rotation.y=.18
 solid(blanket,new T.BoxGeometry(.67,.018,.61),0x617d76)
 for(const z of [-.24,-.15,.15,.24])solid(blanket,new T.BoxGeometry(.67,.022,.035),linen,0,0,z)
 for(let i=0;i<9;i++){
  solid(blanket,new T.BoxGeometry(.018,.012,.065),linen,-.28+i*.07,0,-.335)
  solid(blanket,new T.BoxGeometry(.018,.012,.065),linen,-.28+i*.07,0,.335)
 }
 const basket=add(tiers[0],new T.Group(),-2.15,.79,-.57)
 solid(basket,new T.CylinderGeometry(.22,.19,.31,16),0x987244,0,.155,0)
 for(let i=0;i<6;i++)solid(basket,new T.TorusGeometry(.193+i*.004,.015,5,20),i%2?0xd3ae6b:0xac834c,0,.035+i*.052,0).rotation.x=Math.PI/2
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6
  solid(basket,new T.CylinderGeometry(.009,.009,.29,5),0xd7b87a,.21*Math.sin(a),.15,.21*Math.cos(a))
 }
 solid(basket,new T.CylinderGeometry(.224,.22,.032,20),0xb18d52,0,.32,0)
 const handle=solid(basket,new T.TorusGeometry(.145,.017,6,24,Math.PI),0x795334,0,.32,0)
 handle.rotation.y=.32
 const bottle=add(tiers[0],new T.Group(),-1.74,.77,-.66)
 solid(bottle,new T.CylinderGeometry(.072,.078,.25,12),0x376c69,0,.125,0)
 solid(bottle,new T.CylinderGeometry(.066,.066,.055,12),0xd3c4a0,0,.277,0)
 const pole=add(tiers[1],new T.Group(),.10,.08,-.71)
 solid(pole,new T.CylinderGeometry(.031,.05,1.85,10),cedar,0,.925,0)
 const hanger=solid(pole,new T.CylinderGeometry(.022,.022,1,8),brass)
 span(hanger,V(0,1.82,0),V(.39,1.82,0))
 solid(pole,new T.CylinderGeometry(.008,.008,.15,6),brass,.32,1.75,0)
 const lamp=add(pole,new T.Group(),.32,1.51,0)
 const globe=solid(lamp,new T.CylinderGeometry(.12,.10,.28,8),0xffd487)
 globe.material.dispose();globe.material=new T.MeshStandardMaterial({color:0xffd595,emissive:0xffb644,emissiveIntensity:.24,roughness:.35,transparent:true,opacity:.8})
 for(const y of [-.16,.16])solid(lamp,new T.CylinderGeometry(.14,.14,.045,8),0x466b60,0,y,0)
 for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])solid(lamp,new T.CylinderGeometry(.008,.008,.28,5),brass,.115*Math.sin(a),0,.115*Math.cos(a))
 const lampLight=add(lamp,new T.PointLight(0xffc476,.2,3.1,2),0,.01,.05)
 const stool=add(tiers[1],new T.Group(),-.11,.13,-.34)
 solid(stool,new T.CylinderGeometry(.23,.26,.22,12),0x77583c,0,.11,0)
 solid(stool,new T.CylinderGeometry(.235,.235,.028,20),0xc5aa76,0,.236,0)
 for(const r of [.09,.16,.21])solid(stool,new T.TorusGeometry(r,.006,4,28),0xa68a59,0,.252,0).rotation.x=Math.PI/2
 const dock=add(tiers[2],new T.Group(),.18,.16,.69)
 for(let i=0;i<6;i++){
  const plank=solid(dock,new T.BoxGeometry(.69,.075,.15),i%2?0x9d825a:0xae9061,.16,0,-.42+i*.17)
  plank.rotation.y=.015*Math.sin(i*7)
  for(const x of [-.10,.42])solid(dock,new T.CylinderGeometry(.012,.012,.004,6),0x5c6151,x,.040,-.42+i*.17)
 }
 for(const x of [-.16,.49])for(const z of [-.49,.52]){
  solid(dock,new T.CylinderGeometry(.046,.063,.46,8),cedar,x,-.08,z)
  solid(dock,new T.TorusGeometry(.05,.011,5,12),linen,x,.07,z).rotation.x=Math.PI/2
 }
 const pot=add(tiers[2],new T.Group(),.58,.24,.27)
 solid(pot,new T.CylinderGeometry(.105,.074,.16,12),0xaf6c46,0,.08,0)
 solid(pot,new T.CylinderGeometry(.107,.107,.026,12),0xcd8756,0,.157,0)
 ball(pot,0,.177,0,.085,.018,.085,0x584d35)
 for(let i=0;i<5;i++){
  const a=i*2.399
  const leaf=ball(pot,.049*Math.sin(a),.23+i*.008,.047*Math.cos(a),.038,.085,.027,0x739342)
  leaf.rotation.z=.4*Math.sin(a)
 }
 const bunting=add(tiers[2],new T.Group())
 const left=V(-2.78,2.66,-1.03),right=V(.08,2.45,-.95)
 for(const anchor of [left,right])solid(bunting,new T.CylinderGeometry(.023,.039,anchor.y-.18,8),cedar,anchor.x,(anchor.y+.18)/2,anchor.z)
 const flags=[]
 const cordPoints=Array.from({length:21},(_,i)=>left.clone().lerp(right,i/20).add(V(0,-.19*Math.sin(Math.PI*i/20),0)))
 const cord=add(bunting,new T.Line(new T.BufferGeometry().setFromPoints(cordPoints),new T.LineBasicMaterial({color:0xc7b58a})))
 cord.frustumCulled=false
 for(let i=0;i<7;i++){
  const u=(i+1)/8,p=left.clone().lerp(right,u).add(V(0,-.19*Math.sin(Math.PI*u),0))
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute([-.095,0,0,.095,0,0,0,-.24,0],3));geometry.computeVertexNormals()
  const flag=solid(bunting,geometry,[0x648f86,0xd9bb75,0xb77d61][i%3],...p.toArray())
  flags.push(flag)
 }
 return (t,level,dark,wind)=>{
  tiers.forEach((group,i)=>{group.visible=level>i})
  lampLight.intensity=.12+dark*1.35
  globe.material.emissiveIntensity=.18+dark*1.9
  lamp.rotation.z=Math.sin(t*1.8)*.025*wind
  flags.forEach((flag,i)=>{flag.rotation.x=Math.sin(t*1.7+i*.52)*.14*wind})
 }
}
