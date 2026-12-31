#version 300 es
// MIDIVisualizer / Simon Rodriguez, MIT. Mechanical GLSL ES port.
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;

in vec4 io_color;
in vec2 io_uv;
in float io_id;

uniform sampler2DArray lookParticles;

out vec4 fragColor;


void main(){
	float alpha = texture(lookParticles, vec3(io_uv, io_id)).r;
	fragColor = io_color;
	fragColor.a *= alpha;
}
