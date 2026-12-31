import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {catalogs} from '../src/i18n.js';
import {buildScore,spelling,numbered,signatureAccidental} from '../src/score-model.js';
import {timelineFor} from '../src/timeline.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=path=>readFile(resolve(root,path),'utf8');
const json=async path=>JSON.parse(await read(path));
const manifest=await json('manifest.json');
assert.equal(manifest.type,'web-pet');
assert.equal(manifest.storageScope,'resource');
assert.deepEqual(manifest.permissions,[]);
for(const path of [manifest.entry,manifest.preview,'vendor/vexflow.js']) assert.ok((await stat(resolve(root,path))).size>0,path);
const preview=await readFile(resolve(root,manifest.preview));
assert.equal(preview.subarray(1,4).toString(),'PNG');
assert.equal(preview.readUInt32BE(16),1024);assert.equal(preview.readUInt32BE(20),1024);
const html=await read(manifest.entry);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(ids).size,ids.length,'Unique HTML IDs');
for(const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert.ok(!/^(?:https?:|\/)/.test(match[1]),`Packaged assets only: ${match[1]}`);
  assert.ok((await stat(resolve(root,match[1]))).isFile(),match[1]);
}
const keys=Object.keys(catalogs.en).sort();
for(const [locale,catalog] of Object.entries(catalogs)) assert.deepEqual(Object.keys(catalog).sort(),keys,locale);
for(const match of html.matchAll(/data-(?:text|title)="([^"]+)"/g)) assert.ok(keys.includes(match[1]),match[1]);
for(const filename of await readdir(resolve(root,'src'))) {
  if(!filename.endsWith('.js'))continue;
  const path=resolve(root,'src',filename),text=await readFile(path,'utf8');
  const result=spawnSync(process.execPath,['--check',path],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.ok(!/\b(?:localStorage|OfflineAudioContext)\b|window\.parent|ipcRenderer|https?:\/\//.test(text),filename);
  for(const match of text.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.includes(match[1]),`${filename}: ${match[1]}`);
  for(const match of text.matchAll(/from\s+['"](\.\/[^'"]+)['"]/g)) await stat(resolve(root,'src',match[1]));
}
const sampleMap=await json('audio/samples.json');
assert.equal(sampleMap.length,30);
assert.equal(sampleMap[0].pitch,21);assert.equal(sampleMap.at(-1).pitch,108);
for(const item of sampleMap) {
  const path=resolve(root,item.file);
  assert.ok(!relative(root,path).startsWith('..'));
  const data=await readFile(path);
  assert.ok(data.length>1000,item.file);
  assert.ok(data.subarray(0,3).toString()==='ID3'||(data[0]===0xff&&(data[1]&0xe0)===0xe0),item.file);
}
const expected={komm:{notes:14816,key:'Bb',opening:[34,53,58,62]},ocean:{notes:1501,key:'G',opening:[62]},liangzhu:{notes:810,key:'G',opening:[74]},crave:{notes:1380,key:'F',opening:[62,74,77,61,73,62,74,77]},canghai:{notes:755,key:'C',opening:[45,57,69,72,74,76]}};
const songOptions=[...html.matchAll(/<option value="([^"]+)" data-text="\1"/g)].map(m=>m[1]);
assert.deepEqual(songOptions,Object.keys(expected),'Every bundled score is selectable');
for(const id of songOptions) {
  const song=await json(`scores/${id}.json`);
  assert.equal(song.id,id);assert.ok(song.notes.length>500);assert.ok(song.bpm>0);
  let previous=-1;
  for(const note of song.notes) {
    assert.equal(note.length,5);assert.ok(note.every(Number.isFinite));
    const [beat,length,pitch,velocity,hand]=note;
    assert.ok(beat>=previous&&length>0);previous=beat;
    assert.ok(Number.isInteger(pitch)&&pitch>=21&&pitch<=108);
    assert.ok(velocity>0&&velocity<=127);
    assert.ok(hand===0||hand===1);
    assert.ok(beat+length<=song.durationBeats+0.00002);
  }
  const midi=await readFile(resolve(root,`scores/${id}.mid`));assert.equal(midi.subarray(0,4).toString(),'MThd');
  assert.equal(song.notes.length,expected[id].notes);
  assert.equal(song.key,expected[id].key);
  assert.equal(song.scoreOffsetBeats,0);
  assert.deepEqual(song.notes.slice(0,expected[id].opening.length).map(n=>n[2]),expected[id].opening);
  const score=buildScore(song),coverage=new Map();
  for(const hand of [0,1])for(let bar=0;bar<score.barCount;bar++)for(const voice of score.hands[hand][bar]) {
    let tick=score.bars[bar].start;
    for(const token of voice) {
      assert.equal(token.start,tick,`${id}: missing note/rest time`);tick=token.end;
      assert.ok(token.end>token.start);
      token.ids.forEach((source,index)=>{
        assert.equal(token.pitches[index],song.notes[source][2]);
        assert.equal(hand,song.notes[source][4]);
        if(!coverage.has(source))coverage.set(source,[]);
        coverage.get(source).push(token);
      });
    }
    assert.equal(tick,score.bars[bar].end,`${id}: incomplete measure`);
  }
  assert.equal(coverage.size,song.notes.length,`${id}: every source note must be engraved`);
  for(const [source,tokens] of coverage) {
    tokens.sort((a,b)=>a.start-b.start);
    assert.equal(tokens[0].start,score.notes[source].start);
    assert.equal(tokens.at(-1).end,score.notes[source].end);
    for(let i=1;i<tokens.length;i++)assert.equal(tokens[i-1].end,tokens[i].start);
  }
  for(const note of song.notes) {
    const n=spelling(note[2],song.key);
    assert.ok(n.letter&&Number.isInteger(n.octave));
    assert.ok(numbered(note[2],song.key).text);
  }
  console.log(`${id}: ${score.barCount} complete bars; all ${coverage.size} source notes represented`);
  const timeline=timelineFor(song);
  for(let beat=0;beat<song.durationBeats;beat+=.37)assert.ok(Math.abs(timeline.beat(timeline.seconds(beat))-beat)<1e-7);
  if(id==='ocean') {
    assert.equal(score.barCount,86);
    assert.deepEqual(song.keyMap,[[0,'G'],[180,'Bb'],[228,'G']]);
    assert.deepEqual(song.meterMap,[[0,4,4],[252,2,4],[254,4,4]]);
    const audit=await json('sources/ocean-import.json');
    const source=await readFile(resolve(root,'sources/ocean-aquaral.mid'));
    assert.equal(createHash('sha256').update(source).digest('hex'),audit.sourceSha256);
    assert.deepEqual(midi,source,'downloadable Ocean MIDI is byte-identical to the published source');
    assert.deepEqual(audit.tempoEvents,[[0,731706]]);
    assert.deepEqual(song.tempoMap,[[0,60000000/731706]]);
    assert.deepEqual(song.notes,audit.notes);
    assert.deepEqual(audit.transformations,[]);
    assert.ok(Math.abs(timeline.duration-250.333391106402)<.000001);
    assert.ok(Math.abs(timeline.seconds(4)-2.926824)<.000001);
  } else if(id==='komm') {
    assert.equal(score.barCount,146);
    assert.deepEqual(score.bars.slice(0,2).map(b=>[b.start,b.end]),[[0,48],[48,144]]);
    assert.equal(score.bars.at(-1).end,579*24);
    assert.equal(song.notationNotes.length,song.notes.length);
    assert.deepEqual(song.keyMap,[[0,'Bb'],[166,'Eb'],[214,'Bb'],[274,'Eb']]);
    assert.ok(timeline.duration>462&&timeline.duration<463);
    assert.equal(song.sourceStatistics.rawNotes,18783);
    assert.equal(song.sourceStatistics.joinedTies,358);
    assert.ok(song.notes.some(n=>n[0]>550),'instrumental coda retained');
    const melody=await json('sources/komm-voices.json');
    assert.equal(melody.notes.filter(n=>n.staff===1).length,378,'lead vocal melody retained');
    assert.ok(song.notes.some((n,i)=>Math.abs(n[0]-song.notationNotes[i][0])>.07),'swing affects playback independently from engraving');
  } else if(id==='liangzhu') {
    assert.equal(score.barCount,47);
    assert.equal(song.notationNotes.length,song.notes.length);
    assert.ok(Math.abs(timeline.duration-181.543)<.01);
    assert.deepEqual(song.keyMap,[[0,'G'],[132,'Bb']]);
    assert.deepEqual(song.meterMap,[[0,4,4],[130,2,4],[132,4,4]]);
    assert.deepEqual(song.barMap[0],[0,2],'written pickup retained');
    const audit=await json('sources/liangzhu-import.json');
    const source=await readFile(resolve(root,'sources/liangzhu-piano.mid'));
    assert.equal(createHash('sha256').update(source).digest('hex'),audit.sourceSha256);
    assert.equal(audit.rawNoteCount,810);
    assert.equal(audit.notes.filter(n=>n.hand===1).length,423);
    assert.equal(audit.notes.filter(n=>n.hand===0).length,387);
    assert.equal(audit.pedalExtendedNotes,181);
    for(let i=0;i<song.notes.length;i++) {
      const raw=audit.notes[i], [start,length,pitch,,hand]=song.notes[i];
      assert.equal(pitch,raw.pitch,'source pitch must never be transposed');
      assert.equal(hand,raw.hand,'source hands must never be repartitioned');
      assert.ok(Math.abs(start-(raw.startTick-960)/480)<1e-6);
      assert.ok(Math.abs(length-(raw.soundingEndTick-raw.startTick)/480)<1e-6);
      assert.ok(Math.abs(song.notationNotes[i][1]-(raw.endTick-raw.startTick)/480)<1e-6);
    }
    assert.deepEqual(song.notes.filter(n=>n[0]>180).map(n=>n[2]),[46,50,53,86,89,94],'complete final chord retained');
  } else if(id==='crave'||id==='canghai') {
    // TRAE / GPT-6 / 模型 ID 无法确认: published notes retain authored hands and millisecond events.
    const config=id==='crave'
      ?{bars:68,bpm:140,key:'F',duration:116.092857142857,raw:1382,hands:{left:540,right:840},transpose:5,pages:4}
      :{bars:48,bpm:72,key:'C',duration:158.323984375,raw:755,hands:{left:321,right:434},transpose:0,pages:2};
    assert.equal(score.barCount,config.bars);
    assert.equal(song.partMode,undefined,'use authored hands rather than a register split');
    assert.deepEqual(song.tempoMap,[[0,config.bpm]]);
    assert.deepEqual(song.meterMap,[[0,4,4]]);
    assert.deepEqual(song.keyMap,[[0,config.key]]);
    assert.ok(Math.abs(timeline.duration-config.duration)<.000002);
    const audit=await json(`sources/${id}-import.json`);
    const source=await readFile(resolve(root,audit.sourceFile));
    assert.equal(createHash('sha256').update(source).digest('hex'),audit.sourceSha256);
    assert.equal(audit.eopVersion,201);
    assert.equal(audit.rawNoteCount,config.raw);
    assert.equal(audit.audibleNoteCount,song.notes.length);
    assert.equal(audit.events.length,config.raw*2);
    assert.deepEqual(audit.hands,config.hands);
    assert.equal(audit.transposeSemitones,config.transpose);
    assert.equal(song.sourceLeadInBeats,2*config.bpm/60);
    assert.equal(song.sourceTransposeSemitones,config.transpose);
    for(let i=0;i<song.notes.length;i++) {
      const raw=audit.notes[i],[start,length,pitch,velocity,hand]=song.notes[i];
      const attack=audit.events[raw.attackEvent],release=audit.events[raw.releaseEvent];
      assert.equal(attack.status,0x90);assert.equal(release.status,0x80);
      assert.equal(attack.scan,release.scan);
      assert.equal(attack.timeMs,raw.startMs);assert.equal(release.timeMs,raw.endMs);
      assert.equal(pitch,raw.rawPitch+config.transpose);assert.equal(pitch,attack.pitch);
      assert.equal(hand,raw.hand);assert.equal(hand,attack.hand);
      assert.equal(velocity,raw.velocity);assert.equal(velocity,attack.velocity);
      assert.ok(Math.abs(start-(raw.startMs-2000)*config.bpm/60000)<1e-6);
      assert.ok(Math.abs(length-(raw.endMs-raw.startMs)*config.bpm/60000)<1e-6);
    }
    assert.equal(audit.silentKeyPresses.length,config.raw-song.notes.length);
    for(const raw of audit.silentKeyPresses) {
      assert.equal(raw.velocity,0);
      assert.equal(audit.events[raw.attackEvent].velocity,0);
      assert.equal(audit.events[raw.attackEvent].scan,audit.events[raw.releaseEvent].scan);
    }
    assert.equal(audit.referenceSheets.length,config.pages);
    for(const ref of audit.referenceSheets) {
      assert.equal(createHash('sha256').update(await readFile(resolve(root,ref.file))).digest('hex'),ref.sha256);
    }
  }
  console.log(`${id}: ${song.notes.length} notes, ${timeline.duration.toFixed(1)} seconds`);
}
assert.equal(spelling(75,'Eb').name,'eb');
assert.equal(numbered(75,'Eb').text,'1');
assert.equal(signatureAccidental('a','Eb'),'b');
assert.equal(signatureAccidental('b','Bb'),'b');
assert.equal(signatureAccidental('f','G'),'#');
console.log('PASS: syntax, asset paths, score integrity, sample coverage, locale keys, DOM bindings and public-runtime boundaries.');
