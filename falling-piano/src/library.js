import {SONG_CATALOG,FILM_IDS,FILM_COVERS,isGhibliFilm,filterSongs} from './song-catalog.js';
import {timelineFor} from './timeline.js';
import {t} from './i18n.js';

const element=(tag,className,text)=>{
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
};
const durationText=seconds=>{
  const value=Math.max(0,Math.round(seconds));
  return `${Math.floor(value/60)}:${String(value%60).padStart(2,'0')}`;
};
const coverImage=film=>{
  if(FILM_COVERS[film].kind==='typography') {
    const cover=element('span','collection-art');cover.dataset.artwork=film;
    cover.setAttribute('aria-hidden','true');
    const edition=film==='inuyasha'?['INUYASHA','犬夜叉']:['NARUTO','忍'];
    const heading=element('span','collection-art-heading');
    heading.append(element('span','collection-art-roman',edition[0]),
      element('span','collection-art-year',String(FILM_COVERS[film].year)));
    const footer=element('span','collection-art-footer');
    footer.append(element('strong','collection-art-title',t(`film_${film}`)),
      element('span','collection-art-label',t('libraryPianoCollection')));
    cover.append(heading,element('span','collection-art-mark',edition[1]),footer);
    return cover;
  }
  const image=element('img','');
  image.alt='';image.loading='lazy';image.decoding='async';
  image.width=600;image.height=900;image.src=FILM_COVERS[film].image;
  return image;
};
export function navigationIndex(index,key,length,columns=1) {
  if(!length)return -1;
  if(key==='Home')return 0;
  if(key==='End')return length-1;
  if(index<0)return key==='ArrowUp'?length-1:0;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[key]??0;
  return Math.max(0,Math.min(length-1,index+delta));
}

export class SongLibrary {
  constructor({dialog,picker,pickerTitle,search,filters,list,count,empty,reset,close,title,back,viewAll,sectionLabel,collections,filmCover,footer,onSelect,beforeOpen}) {
    Object.assign(this,{dialog,picker,pickerTitle,search,filters,list,count,empty,reset,title,back,viewAll,sectionLabel,collections,filmCover,footer,onSelect,beforeOpen});
    this.songs={};this.durations=new Map();this.selected=null;this.film='all';this.view='films';this.lastFilm=null;this.collection='all';
    picker.addEventListener('click',()=>{
      if(picker.disabled||!Object.keys(this.songs).length)return;
      beforeOpen();this.render();dialog.showModal();search.focus();
    });
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>picker.focus({preventScroll:true}));
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog)return;
      const bounds=dialog.getBoundingClientRect();
      if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom)dialog.close();
    });
    filmCover.addEventListener('error',()=>{filmCover.hidden=true;});
    search.addEventListener('input',()=>this.renderResults());
    reset.addEventListener('click',()=>{this.collection='all';this.showFilms();search.focus();});
    collections.addEventListener('click',event=>{
      const button=event.target.closest('[data-collection]');if(!button)return;
      const collection=button.dataset.collection;if(!['all','ghibli','other'].includes(collection))return;
      this.collection=collection;this.render();this.filters.scrollTop=0;
    });
    back.addEventListener('click',()=>this.showFilms());
    viewAll.addEventListener('click',()=>{
      this.film='all';this.collection='all';this.view='tracks';search.value='';this.renderResults();this.focusFirstResult();
    });
    filters.addEventListener('click',event=>{
      const button=event.target.closest('[data-film]');if(!button||!FILM_IDS.includes(button.dataset.film))return;
      this.film=button.dataset.film;this.lastFilm=this.film;this.view='tracks';search.value='';
      this.renderResults();this.focusFirstResult();
    });
    list.addEventListener('click',event=>{
      const button=event.target.closest('[data-song]');if(!button)return;
      onSelect(button.dataset.song);dialog.close();
    });
    dialog.addEventListener('keydown',event=>this.navigate(event));
  }
  get galleryVisible() {return this.view==='films'&&!this.search.value.trim();}
  setSongs(songs) {
    this.songs=songs;
    this.durations=new Map(Object.values(songs).map(song=>[song.id,durationText(timelineFor(song).duration)]));
  }
  syncSelected(id) {
    const changed=this.selected!==id;this.selected=id;
    this.pickerTitle.textContent=t(id);
    this.picker.setAttribute('aria-label',`${t('libraryButton')}: ${t(id)}`);
    this.picker.title=t(id);
    if(changed&&this.dialog.open)this.renderResults({preserveScroll:true});
  }
  refresh() {
    this.search.placeholder=t('librarySearch');
    if(this.selected)this.syncSelected(this.selected);
    if(this.dialog.open)this.render();
  }
  showFilms() {
    this.film='all';this.view='films';this.search.value='';this.render();
    const card=[...this.filters.querySelectorAll('[data-film]')].find(button=>button.dataset.film===this.lastFilm);
    (card||this.search).focus({preventScroll:true});card?.scrollIntoView({block:'nearest'});
  }
  focusFirstResult() {(this.list.querySelector('[data-song]')||this.search).focus({preventScroll:true});}
  navigate(event) {
    const gallery=this.galleryVisible;
    const keys=gallery?['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End']:['ArrowDown','ArrowUp','Home','End'];
    if(!keys.includes(event.key))return;
    const selector=gallery?'[data-film]':'[data-song]';
    const current=event.target.closest(selector);
    if(event.target!==this.search&&!current)return;
    if(event.target===this.search&&!['ArrowDown','ArrowUp'].includes(event.key))return;
    const container=gallery?this.filters:this.list,buttons=[...container.querySelectorAll(selector)];
    if(!buttons.length)return;
    event.preventDefault();
    const columns=gallery?Math.max(1,getComputedStyle(this.filters).gridTemplateColumns.split(' ').length):1;
    const index=navigationIndex(buttons.indexOf(current),event.key,buttons.length,columns);
    buttons[index].focus({preventScroll:true});buttons[index].scrollIntoView({block:'nearest',inline:'nearest'});
  }
  render() {
    this.search.placeholder=t('librarySearch');
    const focused=document.activeElement?.dataset?.film;
    this.filters.replaceChildren();
    for(const button of this.collections.querySelectorAll('[data-collection]'))button.setAttribute('aria-pressed',String(button.dataset.collection===this.collection));
    for(const film of FILM_IDS) {
      if(this.collection!=='all'&&FILM_COVERS[film].collection!==this.collection)continue;
      const total=SONG_CATALOG.filter(entry=>this.songs[entry.id]&&entry.film===film).length;
      const button=element('button','film-card');button.type='button';button.dataset.film=film;
      button.dataset.available=String(total>0);
      const cover=element('span','film-cover'),image=coverImage(film);
      const unavailable=element('span','film-cover-error',t('libraryCoverUnavailable'));unavailable.hidden=true;
      image.addEventListener('error',()=>{image.hidden=true;unavailable.hidden=false;});
      cover.append(image,unavailable,element('span','film-current',t('libraryCurrent')));
      const caption=element('span','film-caption'),meta=element('span','film-meta');
      meta.append(element('span','film-year',['original','typography'].includes(FILM_COVERS[film].kind)?t('libraryOriginalCover'):FILM_COVERS[film].year||t('libraryPianoCollection')),
        element('span','film-count',total?t('libraryPieceCount',{n:total}):t('libraryScorePending')));
      caption.append(element('span','film-name',t(`film_${film}`)),meta);
      button.append(cover,caption);this.filters.append(button);
    }
    this.renderResults();
    if(focused&&this.galleryVisible)[...this.filters.querySelectorAll('[data-film]')].find(button=>button.dataset.film===focused)?.focus({preventScroll:true});
  }
  renderResults({preserveScroll=false}={}) {
    const gallery=this.galleryVisible,total=Object.keys(this.songs).length;
    this.filters.hidden=!gallery;this.collections.hidden=!gallery;this.back.hidden=gallery;this.sectionLabel.hidden=!gallery;
    this.reset.hidden=!this.search.value&&this.film==='all';
    this.reset.disabled=!this.search.value&&this.film==='all';
    this.viewAll.disabled=!gallery&&this.film==='all'&&!this.search.value;
    this.footer.textContent=t(gallery?'libraryGalleryHint':'libraryHint');
    const heading=!gallery&&this.film!=='all'?`film_${this.film}`:!gallery&&this.collection==='other'?'libraryOtherWorks':!gallery&&this.collection==='ghibli'?'libraryGhibli':'libraryTitle';
    this.title.textContent=t(heading);
    this.filmCover.hidden=gallery||this.film==='all'||!FILM_COVERS[this.film].image;
    if(!this.filmCover.hidden&&this.filmCover.getAttribute('src')!==FILM_COVERS[this.film].image)this.filmCover.src=FILM_COVERS[this.film].image;
    const selectedFilm=SONG_CATALOG.find(entry=>entry.id===this.selected)?.film;
    for(const card of this.filters.querySelectorAll('[data-film]')) {
      const current=card.dataset.film===selectedFilm;card.dataset.current=String(current);
      card.querySelector('.film-current').hidden=!current;
    }
    if(gallery) {
      const films=FILM_IDS.filter(isGhibliFilm).length;
      const covered=new Set(SONG_CATALOG.filter(entry=>this.songs[entry.id]&&isGhibliFilm(entry.film)).map(entry=>entry.film)).size;
      const shown=SONG_CATALOG.filter(entry=>this.songs[entry.id]&&(this.collection==='all'||FILM_COVERS[entry.film].collection===this.collection)).length;
      this.count.textContent=t(this.collection==='other'?'libraryOtherCount':'libraryCollectionCount',{films,covered,total:shown});
      this.list.hidden=true;this.empty.hidden=true;return;
    }
    const entries=filterSongs(SONG_CATALOG,this.songs,{query:this.search.value,film:this.film,collection:this.collection,label:t,filmLabel:id=>t(`film_${id}`)});
    this.count.textContent=t('libraryCount',{shown:entries.length,total});
    this.empty.hidden=entries.length>0;this.list.hidden=entries.length===0;
    const pendingFilm=this.film!=='all'&&!SONG_CATALOG.some(entry=>entry.film===this.film&&this.songs[entry.id]);
    this.empty.textContent=t(pendingFilm?'libraryFilmPending':'libraryEmpty');
    if(pendingFilm)this.footer.textContent=t('libraryPendingHint');
    const focused=document.activeElement?.dataset?.song;
    const scroll=preserveScroll?this.list.scrollTop:0;
    this.list.replaceChildren();
    for(const entry of entries) {
      const song=this.songs[entry.id],selected=entry.id===this.selected;
      const item=element('li','library-track'),button=element('button','track-row');
      button.type='button';button.dataset.song=entry.id;button.setAttribute('aria-pressed',String(selected));
      if(this.film==='all') {
        const image=coverImage(entry.film);image.classList.add('track-cover');
        image.addEventListener('error',()=>{image.hidden=true;});button.append(image);
      }
      const main=element('span','track-main');
      const title=element('span','track-title',song.arrangementKind==='easy-arrangement'?t(entry.id):t(entry.id).split(' · ')[0]);
      const meta=element('span','track-meta');
      meta.append(element('span','track-film',t(`film_${entry.film}`)));
      const arranger=/uncredited/i.test(song.arranger||'')?t('uncreditedScore'):song.arranger;
      if(arranger){const credit=element('span','track-credit',arranger);credit.title=arranger;meta.append(credit);}
      main.append(title,meta);
      const details=element('span','track-details');
      if(selected)details.append(element('span','track-current',t('libraryCurrent')));
      if(song.arrangementKind==='easy-arrangement')details.append(element('span','track-version',t('easyVersion')));
      if(song.arrangementKind==='ensemble-reduction')details.append(element('span','track-version',t('ensembleVersion')));
      if(song.arrangementKind==='melody-reduction')details.append(element('span','track-version',t('melodyVersion')));
      if(song.arrangementKind==='score-transcription')details.append(element('span','track-version',t(song.singleHand?'rightHandScoreVersion':'scoreTranscriptionVersion')));
      if(song.shortEdition||song.arrangementKind==='short-edition')details.append(element('span','track-version',t('shortVersion')));
      if(song.notationKeyIsFallback)details.append(element('span','track-version',t('keyUnspecified')));
      if(song.filmMusic)details.append(element('span','track-version',t('filmMusicVersion')));
      if(song.arrangementKind==='piano-score-edition')details.append(element('span','track-version',t('independentPianoVersion')));
      if(song.arrangementKind==='published-piano')details.append(element('span','track-version',t('publishedPianoVersion')));
      if(song.fixedVelocity)details.append(element('span','track-version',t('fixedVelocityVersion')));
      if(song.declaredTempo)details.append(element('span','track-version',t('tempoSetVersion')));
      details.append(element('span','track-duration',this.durations.get(entry.id)));
      button.append(main,details);item.append(button);this.list.append(item);
    }
    this.list.scrollTop=scroll;
    if(focused)[...this.list.querySelectorAll('[data-song]')].find(button=>button.dataset.song===focused)?.focus({preventScroll:true});
  }
}
