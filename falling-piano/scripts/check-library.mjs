import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {SONG_CATALOG,SONG_IDS,FILM_IDS,FILM_COVERS,isGhibliFilm,filterSongs} from '../src/song-catalog.js';
import {navigationIndex} from '../src/library.js';
import {catalogs} from '../src/i18n.js';
const songs=Object.fromEntries(await Promise.all(SONG_IDS.map(async id=>[id,JSON.parse(await readFile(new URL(`../scores/${id}.json`,import.meta.url),'utf8'))])));
assert.equal(new Set(SONG_IDS).size,SONG_IDS.length);
const options={label:id=>catalogs.zh[id],filmLabel:id=>catalogs.zh[`film_${id}`]};
const all=filterSongs(SONG_CATALOG,songs,options);
assert.equal(all.length,SONG_IDS.length);
const ghibli=SONG_CATALOG.filter(entry=>isGhibliFilm(entry.film));
assert.equal(filterSongs(SONG_CATALOG,songs,{...options,query:'吉卜力'}).length,ghibli.length);
assert.equal(filterSongs(SONG_CATALOG,songs,{...options,collection:'ghibli'}).length,ghibli.length);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,query:'龙猫 散步'}).map(entry=>entry.id),['stroll']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,query:'country roads'}).map(entry=>entry.id),['country_roads']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'totoro'}).map(entry=>entry.id),['totoro_theme','windpath','stroll']);
assert.equal(filterSongs(SONG_CATALOG,songs,{...options,collection:'other'}).length,13);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,query:'其他'}).map(entry=>entry.id),SONG_CATALOG.filter(entry=>!isGhibliFilm(entry.film)).map(entry=>entry.id));
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,query:'犬夜叉 思念'}).map(entry=>entry.id),['inuyasha_affection']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,query:'火影 千夜'}).map(entry=>entry.id),['naruto_senya']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'inuyasha'}).map(entry=>entry.id),['inuyasha_affection','inuyasha_every_heart','inuyasha_dearest','inuyasha_to_loves_end']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'naruto'}).map(entry=>entry.id),['naruto_sadness','naruto_wind','naruto_rising_spirit','naruto_senya']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,query:'沧海 简单'}).map(entry=>entry.id),['canghai_easy']);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'swordsman'}).map(entry=>entry.id),['canghai','canghai_easy']);
assert.equal(songs.canghai_easy.arrangementKind,'easy-arrangement');
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'legend1900'}).map(entry=>entry.id),['crave']);
assert.equal(filterSongs(SONG_CATALOG,songs,{...options,query:'no-matching-piece'}).length,0);
for(const song of Object.values(songs)) {
  if(!song.noteGains)continue;
  assert.equal(song.noteGains.length,song.notes.length);
  assert.ok(song.noteGains.every(gain=>Number.isFinite(gain)&&gain>=0&&gain<=1));
}
assert.equal(songs.totoro_theme.arrangementKind,'published-piano');
assert.equal(songs.mononoke_theme.arrangementKind,'ensemble-reduction');
assert.equal(songs.chihiro_waltz.arrangementKind,'short-edition');
assert.equal(SONG_IDS.length,50);
assert.equal(ghibli.length,37);
assert.equal(new Set(ghibli.map(entry=>entry.film)).size,24);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'marnie'}).map(entry=>entry.id),['fine_on_the_outside']);
assert.equal(songs.fine_on_the_outside.declaredTempo,true);
assert.deepEqual(songs.fine_on_the_outside.meter,[6,8]);
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'earwig'}).map(entry=>entry.id),['earwig_opening']);
assert.equal(songs.earwig_opening.arrangementKind,'score-transcription');
assert.equal(songs.earwig_opening.fixedVelocity,true);
for(const [film,id] of [['arrietty','arrietty_song'],['kaguya','memory_of_life'],['heron','spinning_globe']]) {
  assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film}).map(entry=>entry.id),[id]);
  assert.equal(songs[id].arrangementKind,'published-piano');
  for(const catalog of Object.values(catalogs))assert.ok(catalog[id]);
}
assert.deepEqual(filterSongs(SONG_CATALOG,songs,{...options,film:'ponyo'}).map(entry=>entry.id),['ponyo_waltz','ponyo_theme']);
assert.equal(songs.ponyo_theme.shortEdition,true);
assert.equal(songs.home_sweet_home.filmMusic,true);
assert.equal(songs.nocturne_op9_1.filmMusic,true);
assert.equal(songs.nocturne_op9_1.fixedVelocity,true);
assert.equal(songs.teru_song.arrangementKind,'score-transcription');
assert.equal(songs.journey_flight.singleHand,true);
assert.equal(songs.itsudemo.arrangementKind,'short-edition');
assert.equal(songs.become_the_wind.arrangementKind,'ensemble-reduction');
assert.equal(songs.become_the_wind.shortEdition,true);
assert.equal(songs.sayonara_natsu.arrangementKind,'published-piano');
for(const id of ['one_summer_day','promise_world','ponyo_waltz'])assert.equal(songs[id].notationKeyIsFallback,true);
assert.equal(FILM_IDS.filter(isGhibliFilm).length,25);
assert.equal(FILM_IDS.length,31);
assert.deepEqual(Object.keys(FILM_COVERS).sort(),[...FILM_IDS].sort());
for(const film of FILM_IDS) {
  const cover=FILM_COVERS[film];
  for(const catalog of Object.values(catalogs))assert.ok(catalog[`film_${film}`]);
  if(cover.kind==='typography') {
    assert.ok(['inuyasha','naruto'].includes(film));
    assert.equal(cover.image,undefined,'Typography cards must not request a placeholder image');
    continue;
  }
  assert.ok(!cover.image.startsWith('http'),`${film}: cover must be packaged locally`);
  const bytes=await readFile(new URL(`../${cover.image}`,import.meta.url));
  assert.ok(bytes.length>1000,`${film}: missing cover image`);
  if(cover.image.endsWith('.svg')) {
    assert.equal(cover.kind,'original');
    assert.equal(cover.image,`covers/${film}.svg`);
    assert.ok(bytes.toString('utf8').startsWith('<svg '));
  } else {
    assert.equal(cover.image,`covers/${film}.jpg`);
    assert.equal(bytes.readUInt16BE(0),0xffd8,`${film}: expected a JPEG`);
    assert.ok(cover.year>=1984&&cover.year<=2023);
  }
}
assert.equal(navigationIndex(1,'ArrowDown',11,5),6);
assert.equal(navigationIndex(6,'ArrowUp',11,5),1);
assert.equal(navigationIndex(0,'ArrowLeft',11,5),0);
assert.equal(navigationIndex(10,'ArrowRight',11,5),10);
assert.equal(navigationIndex(8,'ArrowDown',11,5),10);
assert.equal(navigationIndex(4,'Home',11,5),0);
assert.equal(navigationIndex(4,'End',11,5),10);
assert.equal(navigationIndex(-1,'ArrowDown',11,5),0);
assert.equal(navigationIndex(-1,'ArrowUp',11,5),10);
assert.equal(navigationIndex(0,'ArrowDown',0),-1);
console.log('PASS: catalog coverage, multilingual search, local film covers, grid navigation, source labels and independent note gains.');
