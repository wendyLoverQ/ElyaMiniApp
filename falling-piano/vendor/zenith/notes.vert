#version 300 es
precision highp float;
precision highp int;

layout(location=0) in vec2 in_position;
layout(location=1) in vec4 in_color;
layout(location=2) in vec2 in_uv;
layout(location=3) in float in_texid;

out vec4 v2f_color;
out vec2 uv;
out float texid;

void main()
{
    gl_Position = vec4(in_position.x * 2.0 - 1.0, in_position.y * 2.0 - 1.0, 1.0, 1.0);
    v2f_color = in_color;
    uv = in_uv;
    texid = in_texid;
}
