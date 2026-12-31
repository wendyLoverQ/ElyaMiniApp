// MIDIVisualizer State::reset / Renderer defaults, Simon Rodriguez (MIT).
// These are the original values, including color channels above 1.0.
export const MAJOR_COLOR=[1.35*.57,1.35*.19,1.35*.98];
export const MINOR_COLOR=MAJOR_COLOR.map(value=>value*.8);
export const ORIGINAL={
  mainSpeed:.5,minorsWidth:.8,cornerRadius:.09*.12,edgeWidth:.1,edgeBrightness:1.05,
  flashScale:1,haloIntensity:1,haloInnerRadius:.14,haloOuterRadius:1,
  texRowCount:4,texColCount:2,particleCount:256,systemCount:256,
  particleScale:1,particleSpeed:.2,expansion:1,turbulenceStrength:1,turbulenceScale:1,
  attenuation:.99,showBlurNotes:false
};
export const isBlack=pitch=>[1,3,6,8,10].includes(pitch%12);
export const majorIndex=pitch=>Math.floor(pitch/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][pitch%12];
export const keyColor=pitch=>'#'+(isBlack(pitch)?MINOR_COLOR:MAJOR_COLOR)
  .map(value=>Math.round(Math.min(1,value)*255).toString(16).padStart(2,'0')).join('');
