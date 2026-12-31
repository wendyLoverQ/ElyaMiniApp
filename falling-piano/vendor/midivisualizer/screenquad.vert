#version 300 es
// MIDIVisualizer / Simon Rodriguez, MIT. Mechanical GLSL ES port.
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;

layout(location = 0) in vec3 v;

out vec2 io_uv;


void main(){
	
	// We directly output the position.
	gl_Position = vec4(v, 1.0);
	// Output the UV coordinates computed from the positions.
	io_uv = v.xy * 0.5 + 0.5;
	
}
