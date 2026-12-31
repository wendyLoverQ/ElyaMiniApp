#version 300 es
precision highp float;
// TRAE / GPT-6 / 模型 ID 无法确认: own SDF implementation of the chosen visual
// reference, not Embers source. The note interior carries no opaque fill.
in vec2 vLocal;
flat in vec2 vHalf;
flat in vec2 vStyle;
in float vHeight;
uniform vec2 viewport;
uniform float baseline;
out vec4 fragColor;
vec3 neon(float height) {
  float t=clamp(height,0.0,1.0);
  vec3 pink=vec3(.88,.20,1.0),violet=vec3(.60,.48,1.0);
  vec3 ice=vec3(.40,.78,1.0),cyan=vec3(.32,.98,1.0);
  if(t<.28)return mix(pink,violet,smoothstep(0.0,.28,t));
  if(t<.60)return mix(violet,ice,smoothstep(.28,.60,t));
  return mix(ice,cyan,smoothstep(.60,1.0,t));
}
void main() {
  vec3 color=neon(vHeight);
  float core,halo;
  if(vStyle.x<.5) {
    float radius=min(3.2,min(vHalf.x*.32,vHalf.y*.55));
    vec2 q=abs(vLocal)-(vHalf-vec2(radius));
    float distance=length(max(q,0.0))+min(max(q.x,q.y),0.0)-radius;
    float rim=min(1.15,min(vHalf.x,vHalf.y)*.45);
    float aa=max(fwidth(distance)*.7,.3);
    core=1.0-smoothstep(rim*.42,rim*.42+aa,abs(distance+rim*.52));
    float outside=max(distance,0.0);
    halo=(.28*exp(-outside*outside/9.0)+.07*exp(-outside*outside/40.0))*smoothstep(-.3,.45,distance);
  } else if(vStyle.x<1.5) {
    vec2 q=vLocal/vHalf;
    float d=dot(q,q);
    core=.9*exp(-d*3.8);halo=.28*exp(-d*.75);
  } else if(vStyle.x<2.5) {
    vec2 q=vLocal/vHalf;
    float d=dot(q,q);
    core=.9*exp(-d*18.0);halo=.30*exp(-d*1.8);
  } else {
    float d=abs(vLocal.y);
    core=.60*(1.0-smoothstep(.25,.9,d));halo=.12*exp(-d*d/5.0);
    float edge=1.0-smoothstep(vHalf.x-8.0,vHalf.x,abs(vLocal.x));
    core*=edge;halo*=edge;
  }
  float opacity=vStyle.y;
  if(vStyle.x<.5) {
    // Notes use style.y for the held fraction. Keep a single rounded outline
    // across the key-release boundary instead of drawing two disconnected bars.
    float held=clamp(vStyle.y,0.0,1.0);
    if(held>=.9999)opacity=1.0;
    else if(held<=.0001)opacity=.22;
    else {
      float boundary=-vHalf.y+held*2.0*vHalf.y;
      opacity=mix(1.0,.22,smoothstep(boundary-2.0,boundary+2.0,vLocal.y));
    }
    float visible=max(1.0,viewport.y-baseline);
    float y=vHeight*visible;
    float entrance=min(24.0,visible*.15);
    float contact=min(10.0,visible*.08);
    opacity*=smoothstep(0.0,contact,y)*(1.0-smoothstep(visible-entrance,visible,y));
  }
  float alpha=(core+halo*(1.0-core))*opacity;
  if(alpha<.001)discard;
  vec3 light=mix(color,vec3(1.0),.86);
  fragColor=vec4((light*core+color*halo*(1.0-core))*opacity,alpha);
}
