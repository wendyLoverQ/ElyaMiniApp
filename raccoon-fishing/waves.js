import * as T from 'three'
import {GPUComputationRenderer} from 'three/addons/misc/GPUComputationRenderer.js'

const stepSource=`
uniform vec2 floatPoint,fishPoint;
uniform float impact,wake,drizzle,tick;
float impulse(vec2 p,float radius){
 float r=dot(p,p)/(radius*radius);
 return (1.-r)*exp(-r);
}
void main(){
 vec2 st=1./resolution.xy;
 vec2 uv=gl_FragCoord.xy*st;
 vec2 p=(uv-.5)*vec2(7.,5.1);
 vec2 state=texture2D(waves,uv).rg;
 vec2 dx=vec2(st.x,0.),dy=vec2(0.,st.y);
 float lap=texture2D(waves,uv+dx).r+texture2D(waves,uv-dx).r+
  texture2D(waves,uv+dy).r+texture2D(waves,uv-dy).r-4.*state.r;
 float velocity=(state.r-state.g)*.968+.38*lap;
 float value=state.r+velocity+impact*impulse(p-floatPoint,.102)+wake*impulse(p-fishPoint,.085);
 vec2 rainPos=fract(vec2(tick*.61803399,tick*.41421356)+.17)*vec2(5.8,3.8)-vec2(2.9,1.9);
 value+=drizzle*.011*impulse(p-rainPos,.059);
 float damping=1.-smoothstep(.85,1.025,length(p/vec2(3.35,2.29)));
 gl_FragColor=vec4(clamp(value,-.066,.066)*damping,state.r,0.,1.);
}`

export function waves(renderer,u){
 const gpu=new GPUComputationRenderer(160,116,renderer)
 gpu.setDataType(T.HalfFloatType)
 const field=gpu.addVariable('waves',stepSource,gpu.createTexture())
 gpu.setVariableDependencies(field,[field])
 const params=field.material.uniforms
 Object.assign(params,{
  floatPoint:u.lure,fishPoint:{value:new T.Vector2()},impact:{value:0},wake:{value:0},drizzle:u.rain,tick:{value:0}
 })
 const error=gpu.init()
 if(error)throw Error(error)
 u.heightField={value:gpu.getCurrentRenderTarget(field).texture}
 u.wakeCenter=params.fishPoint
 let last=0,carry=0,previous=0,fish=0,tick=0,pending=0
 return {
  update(t,reduced){
   if(last===t)return
   const dt=Math.min(.085,t-last)
   last=t
   const factor=reduced?.22:1
   const x=u.lure.value.x,y=u.lure.value.y
   fish=T.MathUtils.damp(fish,u.fish.value,6,dt)
   params.fishPoint.value.set(x-1.37*(1-fish),y-.46*(1-fish)-.073*Math.sin(10*t)*factor)
   if(u.splash.value>previous+.21)pending+=.055*factor
   previous=u.splash.value
   carry+=dt
   while(carry>=1/40){
    carry-=1/40
    params.tick.value=++tick
    params.impact.value=pending+.0028*u.power.value*Math.sin(t*8.4)*factor
    params.wake.value=.0055*fish*Math.sin(t*13)*factor
    pending=0
    gpu.compute()
   }
   u.heightField.value=gpu.getCurrentRenderTarget(field).texture
  },
  dispose(){field.material.dispose();gpu.dispose()}
 }
}
