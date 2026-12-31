#version 300 es
precision highp float;
// TRAE / GPT-6 / 模型 ID 无法确认: CSS-pixel geometry keeps the rim independent
// of viewport scale and DPR. The canvas composites premultiplied transparency.
layout(location=0) in vec2 position;
layout(location=1) in vec2 local;
layout(location=2) in vec2 halfSize;
layout(location=3) in vec2 style;
uniform vec2 viewport;
uniform float baseline;
out vec2 vLocal;
flat out vec2 vHalf;
flat out vec2 vStyle;
out float vHeight;
void main() {
  vLocal=local;vHalf=halfSize;vStyle=style;
  vHeight=(position.y-baseline)/max(1.0,viewport.y-baseline);
  gl_Position=vec4(position/viewport*2.0-1.0,0.0,1.0);
}
