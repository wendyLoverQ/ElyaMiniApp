// Zenith Textured, Arduano, DBAD 1.1. Source/port notes: vendor/zenith and ATTRIBUTION.md.
// TRAE / GPT-6: C# geometry/palette port; the app supplies its audio-clock seconds.
export const isBlack=pitch=>[1,3,6,8,10].includes(pitch%12);

// RenderFrame's default Pack: separate white/black widths and two/three-key offsets.
export function keyboardLayout(range=88) {
  const low=range===88?21:36,high=range===88?108:96,all=new Map();
  let white=0,blackIndex=0;
  for(let pitch=0;pitch<=high;pitch++) {
    const black=isBlack(pitch),width=black?.6:1;
    let left;
    if(black) {
      const group=blackIndex++%5;
      let offset=width/2;
      if(group===0)offset+=width/2*.3;
      if(group===2)offset+=width/2*.5;
      if(group===1)offset-=width/2*.3;
      if(group===4)offset-=width/2*.5;
      left=white-offset;
    } else left=white++;
    all.set(pitch,{left,width,black});
  }
  const first=all.get(low).left,last=all.get(high),span=last.left+last.width-first;
  return new Map([...all].filter(([pitch])=>pitch>=low).map(([pitch,key])=>
    [pitch,{...key,left:(key.left-first)/span,width:key.width/span}]));
}

// .NET Framework System.Random, used by NoteColorPalettePick.GetColors.
// The original checked shuffle control increments the initial seed from 0 to 1.
// Keep its shuffle stable across restarts instead of using JavaScript Math.random.
function randomSequence() {
  const max=2147483647,seed=new Array(56).fill(0);
  let previous=161803398-1,next=1;
  seed[55]=previous;
  for(let i=1;i<55;i++) {
    const position=21*i%55;
    seed[position]=next;next=previous-next;
    if(next<0)next+=max;
    previous=seed[position];
  }
  for(let pass=0;pass<4;pass++)for(let i=1;i<56;i++) {
    seed[i]-=seed[1+(i+30)%55];
    if(seed[i]<0)seed[i]+=max;
  }
  let a=0,b=21;
  return ()=>{
    if(++a>=56)a=1;if(++b>=56)b=1;
    let value=seed[a]-seed[b];
    if(value===max)value--;if(value<0)value+=max;
    seed[a]=value;return value/max;
  };
}

export function trackPalette(tracks=2) {
  const random=randomSequence();
  const order=Array.from({length:tracks*16},(_,index)=>({index,order:random()}))
    .sort((a,b)=>a.order-b.order);
  // Original Random.png: 16×8, HSV(i * 0.12345f % 1, 1, 1), no gradient.
  return order.map(({index})=>{
    const hue=Math.fround((index%128)*Math.fround(.12345))%1;
    const h=Math.fround(hue*6),sector=Math.floor(h),fraction=h-sector;
    const color=[[1,fraction,0],[1-fraction,1,0],[0,1,fraction],
      [0,1-fraction,1],[fraction,0,1],[1,0,1-fraction]][sector];
    return [...color.map(value=>Math.floor(value*255)/255),1];
  });
}

const palette=trackPalette();
export const noteColor=register=>palette[register*16];
export const keyColor=register=>`rgb(${noteColor(register).slice(0,3).map(value=>Math.round(value*255)).join(' ')})`;

// RenderFrame, normal stretched texture with squeezeEndCaps=true and no oversize.
// y is bottom-up; return original corner UVs, including the negative middle repeat.
export function noteQuads(note,key,{seconds,keyboardHeight,screenSeconds,viewAspect,capAspect}) {
  const factor=(1-keyboardHeight)/screenSeconds;
  const top=keyboardHeight+(note.end-seconds)*factor;
  const bottom=keyboardHeight+(note.start-seconds)*factor;
  const capHeight=key.width*capAspect*viewAspect;
  let y1=top-capHeight,y2=bottom+capHeight;
  if(y2>y1)y1=y2=(y2+y1)/2;
  const bounds={x1:key.left,x2:key.left+key.width};
  return [
    {...bounds,y1:y2,y2:y1,v1:0,v2:-1,texture:0},
    {...bounds,y1:bottom,y2:y2,v1:1,v2:0,texture:1},
    {...bounds,y1:y1,y2:top,v1:1,v2:0,texture:2}
  ];
}

export function appendQuad(vertices,quad,color) {
  const {x1,x2,y1,y2,v1,v2,texture}=quad;
  const corners=[[x2,y1,1,v1],[x2,y2,1,v2],[x1,y2,0,v2],[x1,y1,0,v1]];
  for(const index of [0,1,3,1,2,3]) {
    const [x,y,u,v]=corners[index];
    vertices.push(x,y,...color,u,v,texture);
  }
}
