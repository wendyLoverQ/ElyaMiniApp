#version 300 es
precision highp float;
precision highp int;

in vec4 v2f_color;
in vec2 uv;
in float texid;

uniform sampler2D textureSampler1;
uniform sampler2D textureSampler2;
uniform sampler2D textureSampler3;
uniform sampler2D textureSampler4;
uniform sampler2D textureSampler5;
uniform sampler2D textureSampler6;
uniform sampler2D textureSampler7;
uniform sampler2D textureSampler8;
uniform sampler2D textureSampler9;
uniform sampler2D textureSampler10;
uniform sampler2D textureSampler11;
uniform sampler2D textureSampler12;

out vec4 out_color;

void main()
{
    vec4 col;
    if(texid < 0.5) col = texture( textureSampler1, uv );
    else if(texid < 1.5) col = texture( textureSampler2, uv );
    else if(texid < 2.5) col = texture( textureSampler3, uv );
    else if(texid < 3.5) col = texture( textureSampler4, uv );
    else if(texid < 4.5) col = texture( textureSampler5, uv );
    else if(texid < 5.5) col = texture( textureSampler6, uv );
    else if(texid < 6.5) col = texture( textureSampler7, uv );
    else if(texid < 7.5) col = texture( textureSampler8, uv );
    else if(texid < 8.5) col = texture( textureSampler9, uv );
    else if(texid < 9.5) col = texture( textureSampler10, uv );
    else if(texid < 10.5) col = texture( textureSampler11, uv );
    else if(texid < 11.5) col = texture( textureSampler12, uv );
    out_color = col * v2f_color;
}
