export const SONG_CATALOG=[
  {id:'castle',film:'castle'},
  {id:'always',film:'spirited'},
  {id:'howl',film:'howl'},
  {id:'totoro_theme',film:'totoro'},
  {id:'windpath',film:'totoro'},
  {id:'stroll',film:'totoro'},
  {id:'seaside',film:'kiki'},
  {id:'clear_day',film:'kiki'},
  {id:'mononoke_theme',film:'mononoke'},
  {id:'ashitaka',film:'mononoke'},
  {id:'windlegend',film:'nausicaa'},
  {id:'bird_man',film:'nausicaa'},
  {id:'nausicaa_requiem',film:'nausicaa'},
  {id:'name_of_life',film:'spirited'},
  {id:'sixth_station',film:'spirited'},
  {id:'chihiro_waltz',film:'spirited'},
  {id:'dragon_boy',film:'spirited'},
  {id:'bygone',film:'porco'},
  {id:'country_roads',film:'whisper'},
  {id:'ocean',film:'ocean'},
  {id:'one_summer_day',film:'spirited'},
  {id:'promise_world',film:'howl'},
  {id:'ponyo_waltz',film:'ponyo'},
  {id:'ponyo_theme',film:'ponyo'},
  {id:'arrietty_song',film:'arrietty'},
  {id:'memory_of_life',film:'kaguya'},
  {id:'spinning_globe',film:'heron'},
  {id:'fine_on_the_outside',film:'marnie'},
  {id:'earwig_opening',film:'earwig'},
  {id:'the_rose',film:'yesterday'},
  {id:'itsudemo',film:'pompoko'},
  {id:'become_the_wind',film:'cat_returns'},
  {id:'sayonara_natsu',film:'poppy'},
  {id:'teru_song',film:'earthsea'},
  {id:'journey_flight',film:'wind_rises'},
  {id:'home_sweet_home',film:'fireflies'},
  {id:'nocturne_op9_1',film:'yamadas'},
  {id:'komm',film:'evangelion'},
  {id:'liangzhu',film:'liangzhu'},
  {id:'crave',film:'legend1900'},
  {id:'canghai',film:'swordsman'},
  {id:'canghai_easy',film:'swordsman'},
  {id:'inuyasha_affection',film:'inuyasha'},
  {id:'inuyasha_every_heart',film:'inuyasha'},
  {id:'inuyasha_dearest',film:'inuyasha'},
  {id:'inuyasha_to_loves_end',film:'inuyasha'},
  {id:'naruto_sadness',film:'naruto'},
  {id:'naruto_wind',film:'naruto'},
  {id:'naruto_rising_spirit',film:'naruto'},
  {id:'naruto_senya',film:'naruto'}
];
export const SONG_IDS=SONG_CATALOG.map(song=>song.id);
// Official feature-length works, including the two television features and Nausicaa.
const GHIBLI_FILM_YEARS={
  nausicaa:1984,castle:1986,totoro:1988,fireflies:1988,kiki:1989,yesterday:1991,
  porco:1992,ocean:1993,pompoko:1994,whisper:1995,mononoke:1997,yamadas:1999,
  spirited:2001,cat_returns:2002,howl:2004,earthsea:2006,ponyo:2008,arrietty:2010,
  poppy:2011,wind_rises:2013,kaguya:2013,marnie:2014,red_turtle:2016,earwig:2020,heron:2023
};
export const FILM_COVERS=Object.fromEntries(Object.entries(GHIBLI_FILM_YEARS).map(([id,year])=>
  [id,{image:`covers/${id}.jpg`,year,collection:'ghibli'}]));
Object.assign(FILM_COVERS,{
  evangelion:{image:'covers/evangelion.jpg',year:1997,collection:'other'},
  legend1900:{image:'covers/legend1900.jpg',year:1998,collection:'other'},
  swordsman:{image:'covers/swordsman.jpg',year:1990,collection:'other'},
  liangzhu:{image:'covers/liangzhu.svg',collection:'other',kind:'original'},
  inuyasha:{year:2000,collection:'other',kind:'typography'},
  naruto:{year:2002,collection:'other',kind:'typography'}
});
export const FILM_IDS=Object.keys(FILM_COVERS);
export const isGhibliFilm=id=>FILM_COVERS[id]?.collection==='ghibli';
export const normalizeSearch=value=>String(value||'').normalize('NFKC').toLocaleLowerCase().trim();

export function filterSongs(catalog,songs,{query='',film='all',collection='all',label=id=>id,filmLabel=id=>id}={}) {
  const terms=normalizeSearch(query).split(/\s+/).filter(Boolean);
  return catalog.filter(entry=>{
    const song=songs[entry.id];
    if(!song||film!=='all'&&entry.film!==film||collection!=='all'&&FILM_COVERS[entry.film]?.collection!==collection)return false;
    const haystack=normalizeSearch([label(entry.id),song.title,song.english,song.composer,song.arranger,
      filmLabel(entry.film),isGhibliFilm(entry.film)?'吉卜力 Ghibli':'其他作品 Other'].join(' '));
    return terms.every(term=>haystack.includes(term));
  });
}
