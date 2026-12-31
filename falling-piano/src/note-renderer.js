import {appendSprite,noteBounds} from './neon-effects.js';

// TRAE / GPT-6 / 模型 ID 无法确认: hollow neon notes and impact light share one
// procedural shader; no image uploads or external visual assets are required.
export class NoteRenderer {
  constructor(canvas,onError,onRestore) {
    this.canvas=canvas;this.onError=onError;this.onRestore=onRestore;
    this.gl=null;this.resources=[];this.ready=false;this.disposed=false;
    this.lost=event=>{event.preventDefault();this.ready=false;this.onError(new Error('WEBGL_CONTEXT_LOST'));};
    this.restored=()=>{
      if(this.disposed)return;
      try {this.compile();this.onRestore();}
      catch(error){this.onError(error);}
    };
    canvas.addEventListener('webglcontextlost',this.lost);
    canvas.addEventListener('webglcontextrestored',this.restored);
  }
  async prepare() {
    this.sources=await Promise.all(['vert','frag'].map(async extension=>{
      const response=await fetch('./src/shaders/neon.'+extension);
      if(!response.ok)throw new Error('NOTE_SHADER_READ_FAILED:'+extension+':'+response.status);
      return response.text();
    }));
    if(this.disposed)return;
    this.gl=this.canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,stencil:false});
    if(!this.gl)throw new Error('WEBGL2_UNAVAILABLE');
    this.compile();
  }
  own(kind,object) {
    if(!object)throw new Error('NOTE_GPU_ALLOCATION:'+kind);
    this.resources.push([kind,object]);return object;
  }
  compile() {
    const gl=this.gl;
    this.release();
    try {
      this.program=this.own('Program',gl.createProgram());
      const shaders=[];
      try {
        for(const [index,type] of [gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].entries()) {
          const shader=gl.createShader(type);
          if(!shader)throw new Error('NOTE_SHADER_ALLOCATION');
          shaders.push(shader);gl.shaderSource(shader,this.sources[index]);gl.compileShader(shader);
          if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error('NOTE_SHADER_COMPILE:'+gl.getShaderInfoLog(shader));
          gl.attachShader(this.program,shader);
        }
        gl.linkProgram(this.program);
        if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw new Error('NOTE_SHADER_LINK:'+gl.getProgramInfoLog(this.program));
      } finally {
        for(const shader of shaders)gl.deleteShader(shader);
      }
      gl.useProgram(this.program);
      this.vao=this.own('VertexArray',gl.createVertexArray());gl.bindVertexArray(this.vao);
      this.buffer=this.own('Buffer',gl.createBuffer());gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
      for(const [location,offset] of [[0,0],[1,8],[2,16],[3,24]]) {
        gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,32,offset);
      }
      this.viewport=gl.getUniformLocation(this.program,'viewport');
      this.baseline=gl.getUniformLocation(this.program,'baseline');
      gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      gl.blendEquation(gl.FUNC_ADD);
      gl.clearColor(0,0,0,0);this.ready=true;this.reset();
    } catch(error) {this.release();throw error;}
  }
  reset() {
    if(!this.ready)return;
    const gl=this.gl;gl.disable(gl.SCISSOR_TEST);gl.clear(gl.COLOR_BUFFER_BIT);
  }
  draw({notes,keys,seconds,keyboardHeight,screenSeconds,width,height,particles,impacts}) {
    if(!this.ready)return;
    const gl=this.gl;
    if(!width||!height)return;
    this.reset();gl.viewport(0,0,this.canvas.width,this.canvas.height);
    const bottom=Math.round(keyboardHeight*this.canvas.height);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(0,bottom,this.canvas.width,this.canvas.height-bottom);
    const frame={seconds,keyboardHeight,screenSeconds,width,height,baseline:keyboardHeight*height};
    const vertices=[];
    appendSprite(vertices,{cx:width/2,cy:frame.baseline+.65,halfWidth:width/2,halfHeight:.7,
      kind:3,opacity:impacts.size?.6:.2,padding:5},frame);
    for(const note of notes) {
      const key=keys.get(note.pitch),keyEnd=note.keyEnd??note.end;
      const heldFraction=Math.max(0,Math.min(1,(keyEnd-note.start)/(note.end-note.start)));
      // One continuous outline; the shader fades only the pedal tail, without a cut or second cap.
      appendSprite(vertices,{...noteBounds(note,key,frame),heldFraction},frame);
    }
    for(const particle of particles) {
      const key=keys.get(particle.pitch);
      appendSprite(vertices,{cx:(key.left+key.width*(.5+particle.offset))*width+particle.dx,
        cy:frame.baseline+particle.rise,halfWidth:particle.radius,halfHeight:particle.radius*1.45,
        kind:1,opacity:particle.opacity,padding:4},frame);
    }
    for(const [pitch,strength] of impacts) {
      const key=keys.get(pitch);
      appendSprite(vertices,{cx:(key.left+key.width/2)*width,cy:frame.baseline+1,
        halfWidth:key.width*width*1.1,halfHeight:11,
        kind:2,opacity:strength,padding:9},frame);
    }
    if(!vertices.length)return;
    gl.useProgram(this.program);gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    gl.uniform2f(this.viewport,width,height);gl.uniform1f(this.baseline,frame.baseline);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLES,0,vertices.length/8);
  }
  release() {
    if(this.gl&&!this.gl.isContextLost())for(const [kind,object] of this.resources)this.gl['delete'+kind](object);
    this.resources=[];this.ready=false;
  }
  dispose() {
    this.disposed=true;this.release();
    this.canvas.removeEventListener('webglcontextlost',this.lost);
    this.canvas.removeEventListener('webglcontextrestored',this.restored);
    this.sources=null;
  }
}
