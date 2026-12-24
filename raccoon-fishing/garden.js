import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {add,ball,V} from './rig.js'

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
  shader.uniforms.breeze=wind
  shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
  #include <begin_vertex>
  float flex=max(0.,position.y-.5);
  transformed.x+=.039*flex*flex*sin(breeze*1.83+position.x*3.+position.z*4.);
  transformed.z+=.026*flex*cos(breeze+position.x*8.);`)
 }
 return add(scene,new T.Mesh(merged,material))
}
export function garden(scene,rand){
 const breeze={value:0},leaves=[],flowers=[]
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
 cluster(scene,leaves,breeze)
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
 return t=>{
  breeze.value=t
  fly.position.set(-2.52+.41*Math.sin(t*.78),2.73+.12*Math.cos(2.3*t)+.22*Math.sin(.73*t),.23+.51*Math.sin(.98*t))
  fly.rotation.z=.09*Math.cos(2*t);fly.rotation.y=.29+.54*Math.cos(.78*t)
  for(const [pivot,side] of wings)pivot.rotation.x=side*(.41*Math.sin(t*28)-.23)
 }
}
