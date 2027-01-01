import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildScore} from '../src/score-model.js';
import {timelineFor} from '../src/timeline.js';
import {SONG_CATALOG,filterSongs} from '../src/song-catalog.js';
import {catalogs} from '../src/i18n.js';

const load=async path=>JSON.parse(await readFile(new URL(`../${path}`,import.meta.url),'utf8'));
const song=await load('scores/canghai_easy.json');
const audit=await load('sources/canghai-easy-arrangement.json');
assert.equal(song.id,'canghai_easy');
assert.equal(song.arrangementKind,'easy-arrangement');
assert.equal(song.bpm,64);
assert.equal(song.notes.length,156);
assert.equal(song.durationBeats,80);
assert.equal(timelineFor(song).duration,75);
assert.deepEqual(song.barMap,Array.from({length:20},(_,i)=>[i*4,4]));
assert.deepEqual(song.notes.filter(n=>n[4]===1).slice(0,5).map(n=>n[2]),[69,67,64,62,60]);
assert.equal(song.notes.filter(n=>n[4]===1).at(-1)[2],60);
for(const [hand,count,low,high] of [[0,34,41,48],[1,122,55,69]]) {
  const notes=song.notes.filter(n=>n[4]===hand);
  assert.equal(notes.length,count);
  let end=-1;
  for(const [start,length,pitch,velocity] of notes) {
    assert.ok(start>=end-1e-9,'Each hand must remain monophonic');
    assert.ok(start%0.5===0,'Attacks must fall on the easy eighth-note grid');
    assert.ok(length>=.44-1e-9&&pitch>=low&&pitch<=high);
    assert.ok([0,2,4,5,7,9,11].includes(pitch%12),'White keys only');
    assert.equal(velocity,hand?84:60);
    end=start+length;
  }
  for(let bar=0;bar<20;bar++) {
    const indices=song.notes.map((n,i)=>n[4]===hand&&n[0]>=bar*4&&n[0]<(bar+1)*4?i:-1).filter(i=>i>=0);
    let position=bar*4;
    for(const i of indices) {
      const [start,duration]=song.notationNotes[i];
      assert.equal(start,position,'Written notes must fill the measure continuously');
      assert.ok([.5,1,2,4].includes(duration));
      position=start+duration;
    }
    assert.equal(position,(bar+1)*4);
    if(hand===0)assert.ok(indices.length<=2,'At most two bass attacks per bar');
  }
}
assert.equal(song.noteGains.length,song.notes.length);
assert.equal(song.keyDurations.length,song.notes.length);
assert.equal(song.notationNotes.length,song.notes.length);
assert.deepEqual(song.notationNotes,audit.writtenNotes.map(n=>n.slice(0,2)));
for(const [i,note] of song.notes.entries()) {
  assert.equal(song.keyDurations[i],note[1]);
  assert.equal(song.noteGains[i],1);
  assert.deepEqual(note.slice(2),audit.writtenNotes[i].slice(2));
}
const model=buildScore(song);
assert.equal(model.barCount,20);
const ids=new Set();
for(let hand=0;hand<2;hand++)for(let bar=0;bar<20;bar++) {
  assert.equal(model.hands[hand][bar].length,1,'Only one notation voice per hand');
  const tokens=model.hands[hand][bar][0];
  let position=model.bars[bar].start;
  for(const token of tokens) {
    assert.equal(token.start,position);
    assert.ok(!token.dotted&&!token.triplet);
    assert.ok(['w','h','q','8'].includes(token.duration));
    token.ids.forEach(id=>ids.add(id));
    position=token.end;
  }
  assert.equal(position,model.bars[bar].end);
}
assert.equal(ids.size,song.notes.length,'Every easy note must appear in the staff');
assert.deepEqual(SONG_CATALOG.filter(e=>e.film==='swordsman').map(e=>e.id),['canghai','canghai_easy']);
const original=await load('scores/canghai.json');
for(const locale of ['zh','tw','en']) {
  const query=locale==='en'?'easy':locale==='tw'?'簡單':'简单';
  const results=filterSongs(SONG_CATALOG,{canghai:original,canghai_easy:song},
    {query,label:id=>catalogs[locale][id],filmLabel:id=>catalogs[locale][`film_${id}`]});
  assert.deepEqual(results.map(e=>e.id),['canghai_easy']);
}
for(const [file,expected] of [
  ['scores/canghai.json','581ce002e460b268cd318f582e437b19a3e2fef0b357bfdca04132796fcdf249'],
  ['scores/canghai.mid','7a182f38389260c3f86dbdf32be55b6e6fea427cdecceb4300679e793b68cc47'],
])assert.equal(createHash('sha256').update(await readFile(new URL(`../${file}`,import.meta.url))).digest('hex'),expected,'Keep the original version unchanged');
assert.equal(audit.sourceSha256,'581ce002e460b268cd318f582e437b19a3e2fef0b357bfdca04132796fcdf249');
console.log('PASS: easy arrangement, 20 complete bars, monophonic hands, simple rhythm, searchable versions and original-song preservation.');
