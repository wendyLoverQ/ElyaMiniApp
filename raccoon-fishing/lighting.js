import {waves} from './waves.js'
import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

// Claude Code / Claude / claude-ferry-astra-max[1m] — Keep transparent, planar river reflections and soft leaf shadows synchronized with the real viewport.
export function lightRig(renderer,scene,camera){
 camera.layers.enable(1)
 const pmrem=new T.PMREMGenerator(renderer),studio=new RoomEnvironment()
 const env=pmrem.fromScene(studio,.052)
 studio.dispose();pmrem.dispose()
 scene.environment=env.texture;scene.environmentIntensity=.31
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
 const sun=scene.getObjectByName('Sun'),water=scene.getObjectByName('River'),biteCue=scene.getObjectByName('BiteSignal')
 if(!sun||!water)throw Error('RIVER_LIGHTING_INCOMPLETE')
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-4.4,right:4.4,top:4.4,bottom:-4.4,near:.2,far:24})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024)
 sun.shadow.bias=-.00026;sun.shadow.normalBias=.012;sun.shadow.radius=2.2
 const filter=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),54)
 const twig=new T.Object3D()
 for(let j=0;j<filter.count;j++){
  const a=j*2.395,r=1.38+(j%12)*.23
  twig.position.set(Math.cos(a)*r,4.91+.28*Math.sin(a),Math.sin(a)*r+.84)
  twig.scale.set(.21+.086*Math.cos(11*j),.015,.135);twig.rotation.y=a
  twig.updateMatrix();filter.setMatrixAt(j,twig.matrix)
 }
 filter.castShadow=true;filter.frustumCulled=false;scene.add(filter)
 scene.traverse(m=>{
  if(!m.isMesh||m.userData.detail||m===water||m.material.transparent||m.isSprite)return
  m.castShadow=true;m.receiveShadow=true
 })
 const reflection=new T.WebGLRenderTarget(480,315,{type:T.HalfFloatType,depthBuffer:true})
 const mirror=camera.clone(),direction=new T.Vector3(),target=new T.Vector3()
 const clip=new T.Plane(new T.Vector3(0,1,0),-.025)
 const uniforms=water.material.uniforms
 const ripple=waves(renderer,uniforms)
 uniforms.reflection={value:reflection.texture};uniforms.projectMirror={value:new T.Matrix4()}
 let last=-Infinity
 function alignMirror(){
  mirror.copy(camera,false);mirror.layers.disable(1)
  mirror.position.copy(camera.position);mirror.position.y*=-1
  mirror.up.copy(camera.up);mirror.up.y*=-1
  camera.getWorldDirection(direction);target.copy(camera.position).add(direction);target.y*=-1
  mirror.lookAt(target);mirror.updateMatrixWorld()
  uniforms.projectMirror.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
 }
 return {
  resize(width,height){
   const w=Math.max(1,Math.min(480,Math.round(width*.75))),h=Math.max(1,Math.round(w*height/width))
   reflection.setSize(w,h);alignMirror();last=-Infinity
  },
  render(stamp,moving,time,reducedMotion){
   ripple.update(time,reducedMotion)
   if(stamp-last>=(moving?83:150)){
    last=stamp
    filter.rotation.y=.044*Math.sin(time*.71)*(reducedMotion?.12:1)
    filter.position.x=.084*Math.sin(time*1.38)*(reducedMotion?.12:1)
    renderer.shadowMap.needsUpdate=true;alignMirror()
    const previousTarget=renderer.getRenderTarget(),previousClipping=renderer.clippingPlanes,cueVisible=biteCue?.visible
    water.visible=false;if(biteCue)biteCue.visible=false
    try{
     renderer.clippingPlanes=[clip];renderer.setRenderTarget(reflection);renderer.clear();renderer.render(scene,mirror)
    }finally{
     renderer.setRenderTarget(previousTarget);renderer.clippingPlanes=previousClipping;water.visible=true
     if(biteCue)biteCue.visible=cueVisible
    }
   }
   renderer.render(scene,camera)
  },
  dispose(){ripple.dispose();scene.environment=null;env.dispose();reflection.dispose();sun.shadow.dispose()}
 }
}

// Claude Code / Claude / claude-ferry-astra-max[1m] — Displace only the finite water patch; ripple rings stay attached to the supplied lure coordinates.
export const riverVertex=`
uniform float time,wind,power,splash;
uniform vec2 lure;
uniform mat4 projectMirror;
uniform sampler2D heightField;
varying vec2 point;
varying vec4 reflectionCoord;
void main(){
 vec3 p=position;
 point=p.xy;

 p.z=(.008*sin(p.x*6.+time*1.7)+.007*cos(p.y*8.-time))*(.45+.55*wind);
 p.z+=texture2D(heightField,uv).r;
 reflectionCoord=projectMirror*modelMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`

// Claude Code / Claude / claude-ferry-astra-max[1m] — Layer refracted pebbles, caustics, fish approach, weather rings and lantern reflections without filling transparent corners.
export const riverFragment=`
uniform float time,power,dark,rain,fish,daylight,wind,haze,splash,lantern;
uniform vec2 lure;
uniform sampler2D reflection,heightField;
uniform vec2 wakeCenter;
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
 float r=length(p/vec2(3.35,2.29))+.018*sin(6.*p.x+3.*p.y)+.009*cos(11.*p.y+t*.7);
 if(r>1.)discard;
 vec2 wave=vec2(sin(p.y*19.+t*1.5+sin(p.x*4.+t*.7)),cos(p.x*8.-t*.9+cos(p.y*12.+t*.7)));
 vec2 coord=p/vec2(7.,5.1)+.5;
 vec2 dx=vec2(1./160.,0.),dy=vec2(0.,1./116.);
 vec2 slope=vec2(texture2D(heightField,coord+dx).r-texture2D(heightField,coord-dx).r,
  texture2D(heightField,coord+dy).r-texture2D(heightField,coord-dy).r);
 wave=wave*(.58+.42*wind)+slope*46.;
 float d=length(p-lure);
 float ring=smoothstep(.001,.026,length(slope))*.93+.24*power*exp(-d*5.0);
 ring+=(1.-smoothstep(.005,.06,abs(fract(d*2.4-t*1.1)-.5)))*splash*(1.-smoothstep(.1,1.1,d));
 vec2 q=p*2.7;
 float u=fract(t*1.8+hash(floor(q))*79.);
 ring+=rain*(1.-smoothstep(.0,.048,abs(length(fract(q)-.5)-u*.45)))*(1.-u)*.6;
 vec2 refracted=p+wave*.023;
 vec2 pebble=cell(refracted*vec2(5.5,6.3));
 vec3 gravel=mix(vec3(.105,.23,.226),vec3(.71,.65,.414),pebble.y)*(.49+.51*(1.-smoothstep(.025,.247,pebble.x)));
 vec3 col=mix(vec3(.045,.265,.294),vec3(.137,.657,.641),smoothstep(-.7,1.,r-.25*p.y));
 col=mix(col,gravel,.47*smoothstep(.31,.96,r));
 float caustic=sin(refracted.x*8.+1.45*cos(p.y*6.+t*.74))+cos(refracted.y*7.-t*.61+sin(p.x*4.7));
 col+=vec3(.28,.28,.16)*pow(max(0.,1.-abs(caustic)),7.)*daylight;
 vec2 fp=p-wakeCenter;
 float body=length(fp*vec2(3.5,8.6));
 float tail=abs(fp.y-.058*sin(t*13.))-.41*(-fp.x-.15);
 float silhouette=min(smoothstep(.66,1.,body),max(smoothstep(-.025,.025,tail),smoothstep(.34,.41,-fp.x)));
 col*=1.-.55*smoothstep(.06,.5,fish)*(1.-silhouette);
 vec2 uv=reflectionCoord.xy/reflectionCoord.w*.5+.5+wave*vec2(.0038,.009)+vec2(.002,ring*.010);
 vec4 mirrored=texture2D(reflection,clamp(uv,.001,.999));
 col=mix(col,mirrored.rgb*vec3(.84,.955,.96),mirrored.a*.59);
 col=mix(col,vec3(.026,.088,.173)+col*.34,dark);
 float glint=smoothstep(1.67,1.99,wave.x+wave.y)*smoothstep(-1.3,2.,p.x);
 col+=vec3(1.,.93,.71)*(ring*.61+.28*smoothstep(.965,.983,r)+glint*(.12+.37*daylight));
 float moonPath=exp(-pow(abs(p.x-1.12+wave.x*.13)*2.2,2.))*smoothstep(-.5,1.9,p.y);
 col+=vec3(.23,.39,.51)*moonPath*dark*pow(.5+.5*sin(p.y*31.+t*.7),10.)*.36;
 float lamplight=exp(-length((p-vec2(.34,.98))*vec2(3.,1.6)));
 col+=vec3(.62,.33,.08)*lamplight*lantern*(.65+.35*sin(p.y*24.+t));
 col=mix(col,mix(vec3(.52,.68,.64),vec3(.20,.32,.40),dark),haze*.31);
 gl_FragColor=vec4(col,(1.-smoothstep(.975,1.,r))*.987);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
