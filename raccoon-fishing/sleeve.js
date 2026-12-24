import * as T from 'three'

const sides=18,rings=19
const radii=[.038,.118,.168,.183,.185,.182,.18,.174,.17,.164,.16,.158,.153,.149,.146,.142,.133,.12,.075]
export function limb(scene,material,sign){
 const geometry=new T.BufferGeometry()
 const position=new T.BufferAttribute(new Float32Array(sides*rings*3),3).setUsage(T.DynamicDrawUsage)
 const triangles=[],colors=[]
 const rootColor=new T.Color(0xc39d7a),midColor=new T.Color(0x9f785d),endColor=new T.Color(0x503834)
 for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
  const a=j*sides+i,b=j*sides+(i+1)%sides
  if(j)triangles.push(a-sides,b-sides,a,b-sides,b,a)
  const shade=rootColor.clone().lerp(midColor,j/18).lerp(endColor,T.MathUtils.smoothstep(j+.54*Math.sin(i*11),9,16))
  colors.push(...shade.multiplyScalar(1+.075*Math.sin(i*7)).toArray())
 }
 geometry.setAttribute('position',position)
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(triangles)
 const mesh=new T.Mesh(geometry,material)
 mesh.frustumCulled=false
 scene.add(mesh)
 const chain=Array.from({length:rings},()=>new T.Vector3())
 const tangent=new T.Vector3(),x=new T.Vector3(),y=new T.Vector3(),v=new T.Vector3()
 return (origin,elbow,goal)=>{
  for(let j=0;j<rings;j++){
   const u=j/(rings-1)
   const t=2*u-1,smooth=Math.sqrt(t*t+.032)
   const a=(smooth-t)*.5,b=(smooth+t)*.5
   chain[j].copy(elbow).multiplyScalar(1-a-b).addScaledVector(origin,a).addScaledVector(goal,b)
  }
  x.set(sign,.22,0)
  for(let j=0;j<rings;j++){
   tangent.subVectors(chain[Math.min(j+1,rings-1)],chain[Math.max(0,j-1)]).normalize()
   x.addScaledVector(tangent,-x.dot(tangent)).normalize()
   y.crossVectors(tangent,x)
   for(let i=0;i<sides;i++){
    const angle=i*Math.PI*2/sides
    const radius=radii[j]*(1+.019*Math.sin(7*angle+.3*j))
    v.copy(chain[j]).addScaledVector(x,radius*Math.cos(angle)).addScaledVector(y,radius*Math.sin(angle))
    position.setXYZ(j*sides+i,v.x,v.y,v.z)
   }
  }
  position.needsUpdate=true
  geometry.computeVertexNormals()
 }
}
