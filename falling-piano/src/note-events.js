// Key releases are independent of pedal-extended sounding releases.
export function keyEndBeat(song,index) {
  const [start,duration]=song.notes[index];
  const keyDuration=song.keyDurations?.[index];
  return start+Math.min(duration,Number.isFinite(keyDuration)&&keyDuration>=0?keyDuration:duration);
}

export function hiddenNoteCount(song,keys,enabled,loop) {
  return song.notes.filter(([start,duration,pitch,,hand])=>enabled[hand]&&!keys.has(pitch)&&
    (!loop?.enabled||start<loop.b&&start+duration>loop.a)).length;
}
