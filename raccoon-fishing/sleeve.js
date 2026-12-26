import * as T from 'three'

const radii=[.055,.118,.162,.181,.185,.182,.179,.175,.171,.168,.164,.16,.157,.154,.15,.146,.138,.122,.084]
const sides=20, length=.55
const up=new T.Vector3(0,1,0)

export function limb(scene,material,sign){
 const geometry=new T.BufferGeometry()
 const positions=[],triangles=[],colors=[],indices=[],weights=[]
 const warm=new T.Color(0xbc9270),shade=new T.Color(0x9e7459),cuff=new T.Color(0x493434)
 for(let j=0;j<radii.length;j++)for(let i=0;i<sides;i++){
  const angle=i*Math.PI*2/sides, r=radii[j]*(1+.024*Math.sin(7*angle+.3*j))
  positions.push(r*Math.cos(angle),j*length/9,-r*Math.sin(angle))
  const a=j*sides+i,b=j*sides+(i+1)%sides
  if(j)triangles.push(a-sides,b-sides,a,b-sides,b,a)
  const mix=T.MathUtils.smoothstep(j,6,12)
  indices.push(0,1,0,0);weights.push(1-mix,mix,0,0)
  const tint=warm.clone().lerp(shade,j/18).lerp(cuff,T.MathUtils.smoothstep(j+.54*Math.sin(i*11),9,16))
  colors.push(...tint.multiplyScalar(1+.065*Math.sin(i*7)).toArray())
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4))
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
 geometry.setIndex(triangles);geometry.computeVertexNormals()
 const mesh=new T.SkinnedMesh(geometry,material)
 const upper=new T.Bone(),lower=new T.Bone()
 upper.name=sign<0?'ShoulderL':'ShoulderR';lower.name=sign<0?'ElbowL':'ElbowR'
 scene.add(mesh);mesh.add(upper);upper.add(lower);lower.position.y=length
 mesh.bind(new T.Skeleton([upper,lower]));mesh.frustumCulled=false
 const axis=new T.Vector3(),pole=new T.Vector3(),joint=new T.Vector3()
 const direction=new T.Vector3(),inverse=new T.Quaternion()
 return (origin,goal,wrist,angle)=>{
  axis.subVectors(goal,origin)
  const distance=axis.length()
  axis.normalize()
  pole.set(sign*.63,-1,.21)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  const reach=Math.max(length,distance*.502)
  const offset=Math.sqrt(reach*reach-distance*distance*.25)
  joint.lerpVectors(origin,goal,.5).addScaledVector(pole,offset)
  mesh.position.copy(origin);mesh.scale.setScalar(reach/length)
  upper.quaternion.setFromUnitVectors(up,direction.subVectors(joint,origin).normalize())
  inverse.copy(upper.quaternion).invert()
  direction.subVectors(goal,joint).normalize()
  wrist.position.copy(goal)
  wrist.rotation.set(-.12*direction.z+sign*.065,-sign*.12,angle,'ZXY')
  lower.quaternion.setFromUnitVectors(up,direction.applyQuaternion(inverse))
 }
}
