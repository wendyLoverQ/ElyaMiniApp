import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve,relative} from 'node:path';
import {spawnSync} from 'node:child_process';
import {catalogs} from '../src/i18n.js';
import {buildScore,spelling,numbered,signatureAccidental} from '../src/score-model.js';
import {timelineFor} from '../src/timeline.js';
import {SONG_IDS} from '../src/song-catalog.js';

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
assert.equal(preview.readUInt32BE(16),1200);assert.equal(preview.readUInt32BE(20),800);
const logoSource=await json('covers/LOGO_SOURCE.json');
assert.equal(createHash('sha256').update(await readFile(resolve(root,'covers/ghibli-official.png'))).digest('hex'),logoSource.sha256);
assert.equal(createHash('sha256').update(preview).digest('hex'),logoSource.previewSha256);
assert.equal(logoSource.background,'#109CEB','Use the background specified by the official website');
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
assert.equal(sampleMap.version,2);assert.equal(sampleMap.velocityLayers.length,16);
assert.equal(sampleMap.samples.length,641);
for(const zone of sampleMap.velocityLayers) {
  assert.deepEqual(sampleMap.samples.filter(item=>item.kind==='attack'&&item.layer===zone.layer).map(item=>item.pitch).sort((a,b)=>a-b),
    Array.from({length:30},(_,index)=>21+index*3));
}
assert.equal(sampleMap.samples.filter(item=>item.kind==='hammer').length,88);
assert.equal(sampleMap.samples.filter(item=>item.kind.startsWith('resonance-')).length,69);
assert.equal(sampleMap.samples.filter(item=>item.kind.startsWith('pedal-')).length,4);
for(const item of sampleMap.samples) {
  const path=resolve(root,item.file);
  assert.ok(!relative(root,path).startsWith('..'));
  const data=await readFile(path);
  assert.ok(data.length>1000,item.file);
  assert.equal(createHash('sha256').update(data).digest('hex'),item.sha256,item.file);
  assert.ok(data.subarray(0,3).toString()==='ID3'||(data[0]===0xff&&(data[1]&0xe0)===0xe0),item.file);
}
const expected={
  castle:{notes:533,key:'Eb',opening:[61,79,89,65,68,82,72,84]},
  always:{notes:1053,key:'F',opening:[53,60,65,69,53,60,65,69]},
  howl:{notes:2488,key:'Bb',opening:[70,74,72,75,70,74,72,75]},
  totoro_theme:{notes:1161,key:'C',opening:[60,79,67,64,76,67,72,60]},
  mononoke_theme:{notes:745,key:'Am',opening:[57,59,64,76,74,69,71,55]},
  country_roads:{notes:919,key:'F',opening:[65,67,53,60,74,75,74,70]},
  bird_man:{notes:756,key:'C',opening:[53,60,53,60,53,60,53,65]},
  nausicaa_requiem:{notes:2693,key:'Cm',opening:[48,55,60,63,48,55,63,65]},
  chihiro_waltz:{notes:362,key:'G',opening:[43,50,55,59,55,50,43,50]},
  clear_day:{notes:502,key:'D',opening:[62,81,74,78,74,78,62,80]},
  dragon_boy:{notes:530,key:'F',opening:[86,81,84,79,81,76,77,79]},
  windpath:{notes:763,key:'C',opening:[76,74,69,76,74,69,76,74]},
  stroll:{notes:723,key:'A',opening:[57,64,69,64,69,57,71,64]},
  seaside:{notes:872,key:'G',opening:[57,72,76,83,81,79,79,78]},
  ashitaka:{notes:826,key:'Db',opening:[63,65,68,37,49,63,65,70]},
  windlegend:{notes:405,key:'Eb',opening:[36,60,63,67,43,48,43,48]},
  name_of_life:{notes:1423,key:'C',opening:[69,71,53,76,60,65,74,79]},
  sixth_station:{notes:599,key:'Em',opening:[66,71,76,81,86,40,47,55]},
  bygone:{notes:1769,key:'Bb',opening:[51,55,58,62,74,75,77,74]},
  one_summer_day:{notes:1419,key:'C',opening:[53,64,59,76,76,76,76,74]},
  promise_world:{notes:1222,key:'C',opening:[60,76,71,79,86,69,84,88]},
  ponyo_waltz:{notes:1028,key:'C',opening:[77,53,69,60,72,72,77,79]},
  ponyo_theme:{notes:653,key:'F',opening:[36,48,60,72,60,72,60,72]},
  arrietty_song:{notes:1172,key:'Bb',opening:[55,62,65,67,69,70,74,53]},
  memory_of_life:{notes:1433,key:'Bb',opening:[70,77,82,77,82,77,82,77]},
  spinning_globe:{notes:1079,key:'Bb',opening:[41,74,72,74,43,79,77,39]},
  fine_on_the_outside:{notes:1396,key:'A',opening:[45,52,57,64,73,57,69,52]},
  earwig_opening:{notes:1008,key:'D',opening:[50,54,57,62,69,78,74,76]},
  the_rose:{notes:634,key:'C',opening:[72,79,72,79,72,79,72,79]},
  itsudemo:{notes:301,key:'C',opening:[60,76,76,76,76,59,74,72]},
  become_the_wind:{notes:909,key:'C',opening:[60,65,69,64,67,72,60,65]},
  sayonara_natsu:{notes:1587,key:'G',opening:[71,52,79,64,67,71,83,50]},
  teru_song:{notes:606,key:'C',opening:[67,67,72,74,74,74,76,77]},
  journey_flight:{notes:241,key:'D',opening:[71,69,67,62,67,71,76,73]},
  home_sweet_home:{notes:329,key:'F',opening:[65,67,41,65,69,48,53,48]},
  nocturne_op9_1:{notes:1714,key:'Bbm',opening:[82,84,85,81,82,78,46,77]},
  ocean:{notes:1501,key:'G',opening:[62]},
  komm:{notes:14816,key:'Bb',opening:[34,53,58,62]},
  liangzhu:{notes:810,key:'G',opening:[74]},
  crave:{notes:1380,key:'F',opening:[62,74,77,61,73,62,74,77]},
  canghai:{notes:755,key:'C',opening:[45,57,69,72,74,76]},
  canghai_easy:{notes:156,key:'C',opening:[45,69,67,64,62,48,60,45]},
  inuyasha_affection:{notes:312,key:'C',opening:[55,77,76,72,67,65,64,60]},
  inuyasha_every_heart:{notes:1031,key:'F',opening:[46,62,65,74,48,64,67,76]},
  inuyasha_dearest:{notes:1716,key:'G',opening:[50,71,76,57,62,69,74,57]},
  inuyasha_to_loves_end:{notes:280,key:'F',opening:[74,77,63,67,70,79,79,82]},
  naruto_sadness:{notes:341,key:'G',opening:[60,93,64,95,67,88,91,62]},
  naruto_wind:{notes:1775,key:'Eb',opening:[60,79,63,62,77,79,55,82]},
  naruto_rising_spirit:{notes:781,key:'G',opening:[40,47,52,64,64,64,40,47]},
  naruto_senya:{notes:617,key:'Eb',opening:[36,48,79,84,86,87,91,89]}
};
const songOptions=SONG_IDS;
assert.deepEqual([...songOptions].sort(),Object.keys(expected).sort(),'Every bundled score is selectable');
assert.ok(ids.includes('song-library')&&ids.includes('library-search')&&ids.includes('open-library'));
for(const id of songOptions) {
  const song=await json(`scores/${id}.json`);
  assert.equal(song.id,id);assert.ok(song.notes.length>0);assert.ok(song.bpm>0);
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
      assert.equal(song.notes[i][3],raw.velocity);
      assert.equal(song.noteGains[i],raw.channelVolume/127);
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
  } else if(song.sourceFormat==='eop-performance') {
    const audit=await json(`sources/ghibli/${id}-import.json`);
    assert.equal(createHash('sha256').update(await readFile(resolve(root,audit.sourceFile))).digest('hex'),audit.sourceSha256);
    assert.equal(audit.audibleNoteCount,song.notes.length);
    assert.equal(audit.referenceSheets.length,({totoro_theme:4,sayonara_natsu:7,arrietty_song:5,memory_of_life:6,spinning_globe:6,ponyo_theme:3})[id]);
    assert.equal(audit.hands.left+audit.hands.right,song.notes.length);
    assert.ok(audit.hands.left>0&&audit.hands.right>0);
    for(const ref of audit.referenceSheets)assert.equal(createHash('sha256').update(await readFile(resolve(root,ref.file))).digest('hex'),ref.sha256);
    for(let i=0;i<song.notes.length;i++) {
      const raw=audit.notes[i],[start,length,pitch,velocity,hand]=song.notes[i];
      assert.equal(pitch,raw.rawPitch+(audit.groupPitchOffsets?.[raw.group]??audit.transposeSemitones));
      const attack=audit.events[raw.attackEvent],release=audit.events[raw.releaseEvent];
      assert.equal(attack.status,0x90);assert.equal(release.status,0x80);
      assert.equal(attack.scan,release.scan);
      assert.equal(attack.timeMs,raw.startMs);assert.equal(release.timeMs,raw.endMs);
      assert.equal(attack.velocity,velocity);
      assert.equal(velocity,raw.velocity);assert.equal(hand,raw.hand);
      assert.ok(Math.abs(start-(raw.startMs-audit.sourceLeadInMs)*song.bpm/60000)<1e-8);
      assert.ok(Math.abs(length-(raw.endMs-raw.startMs)*song.bpm/60000)<1e-8);
    }
    assert.ok(Math.abs(timeline.duration-audit.durationSeconds)<1e-7);
    if(id==='sayonara_natsu')assert.equal(song.notes[0][0],2,'Keep the two written opening rests');
    if(id==='arrietty_song')assert.deepEqual(song.keyMap,[[0,'Bb'],[75,'Eb'],[219,'Bb']]);
    if(id==='ponyo_theme') {
      assert.equal(song.shortEdition,true);
      assert.equal(audit.printedScoreRepairs.length,1);
      const repaired=audit.notes.filter(note=>note.scan===0);
      assert.equal(repaired.length,1);
      assert.equal(repaired[0].pitch,61);assert.equal(repaired[0].hand,0);
      assert.equal(repaired[0].velocity,88);
    }
  } else if(song.collection==='ghibli'||song.sourceFormat==='published-midi') {
    const audit=await json(`sources/${song.sourceFormat==='published-midi'?'anime':'ghibli'}/${id}-import.json`);
    const source=await readFile(resolve(root,audit.sourceFile));
    assert.equal(createHash('sha256').update(source).digest('hex'),audit.sourceSha256);
    assert.deepEqual(midi,source,audit.sourceFormat==='pdf-transcription'?'Generated MIDI matches its archived transcription export':'MIDI stays byte-identical to its published source');
    if(song.sourceFormat==='published-midi') {
      assert.equal(song.collection,'other');
      assert.equal(song.arrangementKind,'published-piano');
      const pdf=await readFile(resolve(root,audit.referencePdf));
      assert.equal(pdf.subarray(0,4).toString(),'%PDF');
      assert.equal(createHash('sha256').update(pdf).digest('hex'),audit.referencePdfSha256);
    }
    if(audit.sourceFormat==='pdf-transcription') {
      assert.equal(createHash('sha256').update(await readFile(resolve(root,audit.originalSourceFile))).digest('hex'),audit.originalSourceSha256);
      assert.equal(createHash('sha256').update(await readFile(resolve(root,audit.transcriptionFile))).digest('hex'),audit.transcriptionSha256);
      await stat(resolve(root,`scores/${id}.musicxml`));
    }
    assert.equal(audit.noteCount,song.notes.length);
    assert.equal(song.keyDurations.length,song.notes.length);
    assert.equal(song.noteGains.length,song.notes.length);
    assert.ok(song.noteGains.every(gain=>Number.isFinite(gain)&&gain>=0&&gain<=1));
    const registerMode=audit.handMode?audit.handMode==='register':audit.handMethod.startsWith('single');
    assert.equal(song.partMode,registerMode?'register':undefined);
    for(let i=0;i<song.notes.length;i++) {
      const raw=audit.notes[i],[start,length,pitch,velocity,hand]=song.notes[i];
      assert.equal(pitch,raw.pitch);assert.equal(hand,raw.hand);assert.equal(velocity,raw.velocity);
      assert.equal(song.noteGains[i],raw.playbackGain);
      assert.ok(Math.abs(start-raw.startTick/audit.sourcePpq)<1e-8);
      assert.ok(Math.abs(length-(raw.soundingEndTick-raw.startTick)/audit.sourcePpq)<1e-8);
      assert.ok(Math.abs(song.keyDurations[i]-(raw.endTick-raw.startTick)/audit.sourcePpq)<1e-8);
    }
  }
  console.log(`${id}: ${song.notes.length} notes, ${timeline.duration.toFixed(1)} seconds`);
}
assert.equal(spelling(75,'Eb').name,'eb');
assert.equal(numbered(75,'Eb').text,'1');
assert.equal(signatureAccidental('a','Eb'),'b');
assert.equal(signatureAccidental('b','Bb'),'b');
assert.equal(signatureAccidental('f','G'),'#');
assert.equal(signatureAccidental('f','Em'),'#');
assert.equal(numbered(64,'Em').text,'1');
assert.equal(spelling(70,'Gm').name,'bb');
console.log('PASS: syntax, asset paths, score integrity, sample coverage, locale keys, DOM bindings and public-runtime boundaries.');
