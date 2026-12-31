#version 300 es
// MIDIVisualizer / Simon Rodriguez, MIT. Mechanical GLSL ES port.
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
#define SETS_COUNT 12

layout(location = 0) in vec2 v;

uniform float time;
uniform float scale;
uniform vec3 baseColor[SETS_COUNT];
uniform vec2 inverseScreenSize;
uniform sampler2D textureParticles;
uniform vec2 inverseTextureSize;
uniform sampler2D textureNoise;

uniform int globalId;
uniform float duration;
uniform int channel;

uniform int texCount;
uniform float colorScale;

uniform float expansionFactor;
uniform float speedScaling;
uniform float keyboardHeight;

uniform float turbulenceStrength;
uniform float turbulenceScale;

uniform int minNote;
uniform float notesCount;
uniform bool horizontalMode;

vec2 flipIfNeeded(vec2 inPos){
	return horizontalMode ? vec2(inPos.y, -inPos.x) : inPos;
}

const float shifts[128] = float[](
0.0,0.5,1.0,1.5,2.0,3.0,3.5,4.0,4.5,5.0,5.5,6.0,7.0,7.5,8.0,8.5,9.0,10.0,10.5,11.0,11.5,12.0,12.5,13.0,14.0,14.5,15.0,15.5,16.0,17.0,17.5,18.0,18.5,19.0,19.5,20.0,21.0,21.5,22.0,22.5,23.0,24.0,24.5,25.0,25.5,26.0,26.5,27.0,28.0,28.5,29.0,29.5,30.0,31.0,31.5,32.0,32.5,33.0,33.5,34.0,35.0,35.5,36.0,36.5,37.0,38.0,38.5,39.0,39.5,40.0,40.5,41.0,42.0,42.5,43.0,43.5,44.0,45.0,45.5,46.0,46.5,47.0,47.5,48.0,49.0,49.5,50.0,50.5,51.0,52.0,52.5,53.0,53.5,54.0,54.5,55.0,56.0,56.5,57.0,57.5,58.0,59.0,59.5,60.0,60.5,61.0,61.5,62.0,63.0,63.5,64.0,64.5,65.0,66.0,66.5,67.0,67.5,68.0,68.5,69.0,70.0,70.5,71.0,71.5,72.0,73.0,73.5,74.0
);

out vec4 io_color;
out vec2 io_uv;
out float io_id;


float rand(vec2 co){
	return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}


void main(){
	io_id = float(gl_InstanceID % texCount);
	io_uv = v + 0.5;
	// Fade color based on time.
	io_color = vec4(colorScale * baseColor[channel], 1.0-time*time);
	
	float localTime = speedScaling * time * duration;
	float particlesCount = 1.0/inverseTextureSize.y;
	
	// Pick particle id at random.
	float particleId = float(gl_InstanceID) + floor(particlesCount * 10.0 * rand(vec2(globalId,globalId)));
	float textureId = mod(particleId,particlesCount);
	float particleShift = floor(particleId/particlesCount);
	
	// Particle uv, in pixels.
	vec2 particleUV = vec2(localTime / inverseTextureSize.x + 10.0 * particleShift, textureId);
	// UV in [0,1]
	particleUV = (particleUV+0.5)*vec2(1.0,-1.0)*inverseTextureSize;
	// Avoid wrapping.
	particleUV.x = clamp(particleUV.x,0.0,1.0);
	// We want to skip reading from the very beginning of the trajectories because they are identical.
	// particleUV.x = 0.95 * particleUV.x + 0.05;
	// Read corresponding trajectory to get particle current position.
	vec3 position = texture(textureParticles, particleUV).xyz;
	// Center position (from [0,1] to [-0.5,0.5] on x axis.
	position.x -= 0.5;
	
	// Compute shift, randomly disturb it.
	vec2 shift = 0.5*position.xy;
	float random = rand(vec2(particleId + float(globalId),time*0.000002+100.0*float(globalId)));
	shift += vec2(0.0,0.1*random);
	
	// Scale shift with time (expansion effect).
	shift = shift*time*expansionFactor;
	// and with altitude of the particle (ditto).
	shift.x *= max(0.5, pow(shift.y,0.3));
	
	// Horizontal shift is based on the note ID.
	float xshift = -1.0 + ((shifts[globalId] - shifts[int(minNote)]) * 2.0 + 1.0) / notesCount;
	//  Combine global shift (due to note id) and local shift (based on read position).
	vec2 globalShift = vec2(xshift, (2.0 * keyboardHeight - 1.0)-0.02);
	vec2 localShift = shift * duration * vec2(1.0,0.5);
	vec2 vertexShift = 0.003 * scale * v;

	float screenRatio = inverseScreenSize.y/inverseScreenSize.x;
	vec2 screenScaling = vec2(1.0, horizontalMode ? (1.0/screenRatio) : screenRatio);

	vec2 particlePos = globalShift + screenScaling * localShift;

	vec2 curlNoise = textureLod(textureNoise, turbulenceScale * particlePos.xy / screenScaling, 0.0).gb;
	curlNoise.x = 2.0 * curlNoise.x - 1.0;
	vec2 curlShift = 0.01 * turbulenceStrength * time * curlNoise;

	vec2 finalPos = particlePos + screenScaling * (vertexShift + curlShift);
	// Discard particles that reached the end of their trajectories by putting them off-screen.
	finalPos = mix(vec2(-200.0),finalPos, position.z);
	// Output final particle position.
	gl_Position = vec4(flipIfNeeded(finalPos), 0.0, 1.0);
	
	
}
