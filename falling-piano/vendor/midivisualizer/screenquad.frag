#version 300 es
// MIDIVisualizer / Simon Rodriguez, MIT. Mechanical GLSL ES port.
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;

in vec2 io_uv;

uniform sampler2D screenTexture;
uniform vec2 inverseScreenSize;

out vec4 fragColor;


void main(){
	
	fragColor = texture(screenTexture,io_uv);
	
}
