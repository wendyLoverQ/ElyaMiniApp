import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

export function lightRig(renderer,scene,camera){
 const pmrem=new T.PMREMGenerator(renderer)
 const studio=new RoomEnvironment()
 const env=pmrem.fromScene(studio,.052)
 studio.dispose();pmrem.dispose()
 scene.environment=env.texture
 scene.environmentIntensity=.33
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const sun=scene.getObjectByName('Sun')
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-4.4,right:4.4,top:4.4,bottom:-4.4,near:.2,far:21})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.set(1024,1024)
 sun.shadow.bias=-.00026;sun.shadow.normalBias=.012;sun.shadow.radius=2.2
 const filter=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),54)
 const twig=new T.Object3D()
 for(let j=0;j<filter.count;j++){
  const a=j*2.395,r=1.38+(j%12)*.23
  twig.position.set(Math.cos(a)*r,4.91+.28*Math.sin(a),Math.sin(a)*r+.84)
  twig.scale.set(.21+.086*Math.cos(11*j),.015,.135)
  twig.rotation.y=a;twig.updateMatrix();filter.setMatrixAt(j,twig.matrix)
 }
 filter.castShadow=true;filter.frustumCulled=false
 scene.add(filter)
 const water=scene.getObjectByName('River')
 scene.traverse(m=>{
  if(!m.isMesh||m===water||m.material.transparent||m.isSprite)return
  m.castShadow=true;m.receiveShadow=true
 })
 const reflection=new T.WebGLRenderTarget(480,320,{type:T.HalfFloatType,depthBuffer:true})
 const mirror=camera.clone()
 mirror.position.y=-camera.position.y
 mirror.lookAt(0,-1.55,0)
 mirror.updateMatrixWorld()
 const uniforms=water.material.uniforms
 uniforms.reflection={value:reflection.texture}
 uniforms.projectMirror={value:new T.Matrix4().multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)}
 let last=-Infinity
 return {
  render(stamp,moving){
   if(stamp-last>=(moving?62:116)){
    last=stamp
    filter.rotation.y=.044*Math.sin(stamp*.00071)
    filter.position.x=.084*Math.sin(stamp*.00138)
    renderer.shadowMap.needsUpdate=true
    water.visible=false
    renderer.setRenderTarget(reflection)
    renderer.render(scene,mirror)
    renderer.setRenderTarget(null)
    water.visible=true
   }
   renderer.render(scene,camera)
  },
  dispose(){env.dispose();reflection.dispose();sun.shadow.dispose()}
 }
}

export const riverVertex=`
uniform float time;
uniform mat4 projectMirror;
varying vec2 point;
varying vec4 reflectionCoord;
void main(){
 vec3 p=position;
 point=p.xy;
 p.z=.012*sin(p.x*6.+time*2.)+.009*cos(p.y*8.-time);
 reflectionCoord=projectMirror*modelMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
export const riverFragment=`
uniform float time,power,dark,rain,fish,daylight;
uniform vec2 lure;
uniform sampler2D reflection;
varying vec2 point;
varying vec4 reflectionCoord;
float hash(vec2 p){
 vec3 q=fract(p.xyx*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
vec2 cell(vec2 p){
 vec2 id=floor(p),local=fract(p);
 float best=2.,tone=0.;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
  vec2 offset=vec2(float(i),float(j));
  float n=hash(id+offset);
  vec2 delta=offset+.17+.65*vec2(n,hash(id+offset+9.))-local;
  float d=dot(delta,delta);
  if(d<best){best=d;tone=n;}
 }
 return vec2(best,tone);
}
void main(){
 vec2 p=point;
 float t=time;
 float r=length(p/vec2(3.35,2.29))+.018*sin(6.*p.x+3.*p.y)+.014*cos(11.*p.y+t);
 if(r>1.)discard;
 vec2 wave=vec2(sin(p.y*19.+t*2.1+sin(p.x*4.+t)),cos(p.x*8.-t*1.2+cos(p.y*12.+t)));
 float d=length(p-lure);
 float ring=(1.-smoothstep(.01,.085,abs(fract(d*3.-t*1.35)-.51)))*(1.-smoothstep(.05,.98,d))*power;
 vec2 q=p*2.7;
 float u=fract(t*1.8+hash(floor(q))*79.);
 ring+=rain*(1.-smoothstep(.0,.048,abs(length(fract(q)-.5)-u*.45)))*(1.-u);
 vec2 refracted=p+wave*.023;
 vec2 pebble=cell(refracted*vec2(5.5,6.3));
 vec3 gravel=mix(vec3(.105,.23,.226),vec3(.71,.65,.414),pebble.y)*(.49+.51*(1.-smoothstep(.025,.247,pebble.x)));
 vec3 col=mix(vec3(.045,.265,.294),vec3(.137,.657,.641),smoothstep(-.7,1.,r-.25*p.y));
 col=mix(col,gravel,.47*smoothstep(.31,.96,r));
 float caustic=sin(refracted.x*8.+1.45*cos(p.y*6.+t*.74))+cos(refracted.y*7.-t*.61+sin(p.x*4.7));
 col+=vec3(.28,.28,.16)*pow(max(0.,1.-abs(caustic)),7.)*daylight;
 vec2 fp=p-lure+vec2(1.37*(1.-fish),.46*(1.-fish)+.073*sin(10.*t));
 float body=length(fp*vec2(3.5,8.6));
 float tail=abs(fp.y-.058*sin(t*13.))-.41*(-fp.x-.15);
 float silhouette=min(smoothstep(.66,1.,body),max(smoothstep(-.025,.025,tail),smoothstep(.34,.41,-fp.x)));
 col*=1.-.58*smoothstep(0.,.1,fish)*(1.-silhouette);
 vec2 uv=reflectionCoord.xy/reflectionCoord.w*.5+.5+wave*vec2(.0038,.009)+vec2(.002,ring*.014);
 vec4 mirrored=texture2D(reflection,clamp(uv,.001,.999));
 col=mix(col,mirrored.rgb*vec3(.84,.955,.96),mirrored.a*.57);
 col=mix(col,vec3(.026,.088,.173)+col*.34,dark);
 float glint=smoothstep(1.67,1.99,wave.x+wave.y)*smoothstep(-1.3,2.,p.x);
 col+=vec3(1.,.93,.71)*(ring*.78+.47*smoothstep(.965,.983,r)+glint*(.4+.48*daylight));
 gl_FragColor=vec4(col,(1.-smoothstep(.975,1.,r))*.987);
}`
