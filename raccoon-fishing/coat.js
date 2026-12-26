import * as T from 'three'

export function undercoat(source,isTail){
 const base=source.geometry
 const pos=base.attributes.position,normal=base.attributes.normal
 const geometry=new T.BufferGeometry()
 for(const name of ['position','normal','color','skinWeight','skinIndex']){
  if(base.attributes[name])geometry.setAttribute(name,base.attributes[name])
 }
 const index=base.index,faces=[]
 for(let i=0;i<index.count;i+=3){
  const j=index.getX(i),x=Math.abs(pos.getX(j)),y=pos.getY(j),z=pos.getZ(j)
  if(isTail){
   if(normal.getY(j)*y+normal.getZ(j)*z<.1)continue
  }else{
   if(y>.47||x<.23||y<-.51||(x<.64&&z>.42&&y>-.29))continue
   if(normal.getX(j)*pos.getX(j)+normal.getZ(j)*z<.45)continue
  }
  faces.push(index.getX(i),index.getX(i+1),index.getX(i+2))
 }
 geometry.setIndex(faces)
 for(let level=1;level<=4;level++){
  const material=new T.MeshStandardMaterial({roughness:.94,vertexColors:true,side:T.DoubleSide})
  material.customProgramCacheKey=()=>isTail?'plume':'cheek'
  material.onBeforeCompile=shader=>{
   shader.uniforms.layer={value:level/4}
   shader.vertexShader='uniform float layer; varying vec3 rootPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    rootPoint=position;
    float extent=${isTail?'.046':'.028*smoothstep(.18,.68,abs(position.x))'};
    vec3 sweep=${isTail?'vec3(-.81,.08,.0)':'vec3(sign(position.x)*.48,-.38,-.24)'};
    transformed+=(normal+sweep)*extent*layer;
   `)
   shader.fragmentShader='uniform float layer; varying vec3 rootPoint;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
    #include <clipping_planes_fragment>
    vec3 seed=floor(rootPoint*vec3(82.,163.,155.));
    vec3 h=fract(seed*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    float strand=fract((h.x+h.y)*h.z);
    if(strand<.16+.72*layer)discard;
   `).replace('#include <opaque_fragment>',`
    float edge=pow(1.-abs(normal.z),2.);
    outgoingLight*=.87+.24*layer;
    outgoingLight+=vec3(.124,.084,.045)*edge*layer;
    #include <opaque_fragment>
   `)
  }
  const shell=isTail?new T.SkinnedMesh(geometry,material):new T.Mesh(geometry,material)
  shell.name='Undercoat'+level
  shell.userData.detail=true
  shell.layers.set(1)
  shell.frustumCulled=false
  source.add(shell)
  if(isTail)shell.bind(source.skeleton,source.bindMatrix)
 }
}
