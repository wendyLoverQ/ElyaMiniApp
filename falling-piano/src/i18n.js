import {libraryCatalogs} from './library-i18n.js';

const zh={
  helpInstrument:'钢琴采用 Steinway B 的弱、中、强三档实录，包含 90 个无损主音及真实释音、共鸣和踏板采样。首次演奏按片段加载，之后预取；轻重触键使用不同录音。Shift／延音按钮控制手动踏板，松键和曲末保留自然尾音。',
  castle:'天空之城 · 主旋律',always:'永远同在 · 千与千寻',howl:'人生的旋转木马 · 哈尔的移动城堡',
  windpath:'风之甬道 · 龙猫',stroll:'散步 · 龙猫',seaside:'看得见海的街道 · 魔女宅急便',ashitaka:'阿席达卡与珊 · 幽灵公主',
  windlegend:'风之传说 · 风之谷',name_of_life:'生命之名 · 千与千寻',sixth_station:'第六站 · 千与千寻',bygone:'那些逝去的日子 · 红猪',
  helpGhibli:'吉卜力目录有 25 部长片封面，31 首片中相关曲目覆盖其中 19 部。新加入甜蜜的家和肖邦夜曲 Op.9 No.1，均有实际用曲依据，并标注为独立钢琴版本。其他谱面转录、短版与改编也有明确标签。余下六部表示尚未完成导入，不是认定没有琴谱；详情见 SCORE_SOURCES.md。',
  canghai:'沧海一声笑 · 林文信版',
  rangeNotice:'当前曲段有 {n} 个音符超出显示范围，仍会正常播放。',showAllKeys:'显示 88 键',
  crave:'The Crave · EOP 1794',lowerPart:'低音部',upperPart:'高音部',
  visualError:'音符渲染失败：{code}',
  score:'乐谱',options:'设置',chooseSong:'选择曲目',
  brand:'吉卜力钢琴室',dragHint:'拖动此处移动',help:'使用说明',close:'关闭',pianoSessions:'PIANO SESSIONS',
  komm:'来吧，甜蜜的死亡 · 旧谱待换',ocean:'海潮之声',liangzhu:'梁祝 · 克莱德曼旧版',staff:'五线谱',numbers:'简谱',hideScore:'收起',
  scoreHint:'钢琴改编谱 · 滚动浏览',previousPage:'前两小节',nextPage:'后两小节',
  lowRegister:'左手',highRegister:'右手',ready:'待演奏',live:'实时演奏中',keyRange:'琴键显示范围',keys88:'88 键全琴',keys61:'61 键视图',
  liveNotes:'REALTIME NOTES',playKeys:'弹奏',octave:'八度',sustain:'延音',sampleLabel:'STEINWAY B · 3 VELOCITY LAYERS',
  seek:'演奏进度',restart:'回到开头',play:'自动演奏',pause:'暂停',speed:'速度',setA:'将循环起点设为当前小节',setB:'将循环终点设为当前小节末尾',loop:'循环',metronome:'节拍器',volume:'音量',reverb:'空间',
  connecting:'正在连接 Elya…',loading:'正在载入钢琴音源…',loadingCount:'正在载入钢琴音源 {n}/{total}',
  saved:'已保存 · 空格播放 / 暂停',normal:'点击播放，或直接弹奏琴键',restored:'已恢复上次曲目和进度',
  noHost:'未连接 Elya，请将完整文件夹导入 Mini App。',hostError:'Elya 连接失败：{code}',assetError:'曲谱或音源读取失败：{code}',
  readError:'存档读取失败，暂不覆盖原存档：{code}',saveError:'保存失败，本次修改尚未保存：{code}',scoreError:'谱面绘制失败：{code}',
  pausedHidden:'窗口隐藏，演奏已暂停',pausedSystem:'系统暂停，演奏已停止',audioPaused:'音频设备暂停，请点击播放继续',loopRangeError:'循环终点必须晚于起点',
  loopDisabledSeek:'已退出循环，跳转至所选位置',scoreMeta:'{count} 音符 · 编配 {arranger}',measure:'第 {a}–{b} 小节',
  helpPlayback:'点击「自动演奏」，每个音符会实时触发钢琴采样，并同步驱动琴键、落音和谱面。可随时变速、拖动进度或关闭某个声部。首次点击会解码音源。',
  helpKeyboard:'电脑键盘 A W S E D F T G Y H U J K O L P ; 依次弹奏半音；Z/X 切换八度，Shift 或延音按钮踩下踏板，空格播放/暂停。也支持鼠标滑奏和多点触控。',
  helpScore:'本次已更新三首：《海潮之声》使用 Aquaral 原谱速度；《The Crave》使用人人钢琴 1794 版，保留双手；《沧海一声笑》使用林文信／mac6868 版。《来吧，甜蜜的死亡》和《梁祝》仍是旧谱，目标版本尚待替换。同步谱面按演奏事件近似排版，原始参考谱随包保存。',
  helpLoop:'A 设置当前小节起点，B 设置当前小节末尾，再点击循环。点击谱面可跳转，左右箭头浏览前后两小节。重开后恢复进度但保持暂停。',
  sources:'曲谱与音源',credits:'《海潮之声》：永田茂作曲，Aquaral 发布原谱与 MIDI；《The Crave》：Jelly Roll Morton 作曲，人人钢琴 Music-1794；《沧海一声笑》：黄霑作曲，林文信版，mac6868 制谱。待替换旧谱：《来吧，甜蜜的死亡》AuraDj 总谱缩编、《梁祝》克莱德曼钢琴转写。Steinway B · University of Iowa / Alexander Holm 的 Salamander / Yamaha C5，CC BY 3.0。谱面：VexFlow，MIT。来源见 ATTRIBUTION.md。'
};
const en={
  helpInstrument:'Steinway B uses three recorded dynamics with 90 lossless main samples plus real hammer, string-resonance and pedal samples. Sections load on demand and prefetch ahead. Shift/Sustain controls the manual pedal; key releases and song endings retain their natural tails.',
  castle:'Castle in the Sky · Innocent',always:'Always With Me · Spirited Away',howl:'Merry-Go-Round of Life · Howl',
  windpath:'Path of the Wind · Totoro',stroll:'Stroll · Totoro',seaside:'A Town with an Ocean View · Kiki',ashitaka:'Ashitaka and San · Mononoke',
  windlegend:'Legend of the Wind · Nausicaa',name_of_life:'The Name of Life · Spirited Away',sixth_station:'The Sixth Station · Spirited Away',bygone:'The Bygone Days · Porco Rosso',
  helpGhibli:'All 25 Ghibli features have covers; 31 related pieces cover 19 films. Home, Sweet Home and Chopin Op.9 No.1 are verified film-used works in independent piano editions, not original Ghibli compositions or movie recordings. Six films remain unimported; that is not evidence their scores do not exist. See SCORE_SOURCES.md.',
  canghai:'A Laugh in the Sea · Lin Wenxin',
  rangeNotice:'{n} notes in this section are outside the visible range; they still play.',showAllKeys:'Show 88 keys',
  crave:'The Crave · EOP 1794',lowerPart:'Lower register',upperPart:'Upper register',
  visualError:'Note rendering failed: {code}',
  score:'Score',options:'Settings',chooseSong:'Choose a score',
  brand:'Ghibli Piano Room',dragHint:'Drag to move',help:'How to play',close:'Close',pianoSessions:'PIANO SESSIONS',
  komm:'Komm, süsser Tod · Legacy',ocean:'Ocean Waves',liangzhu:'Butterfly Lovers · Legacy Clayderman',staff:'Staff',numbers:'Numbers',hideScore:'Hide',
  scoreHint:'Piano arrangement · Scroll to browse',previousPage:'Previous two bars',nextPage:'Next two bars',
  lowRegister:'Left hand',highRegister:'Right hand',ready:'Ready to play',live:'Playing live',keyRange:'Visible keys',keys88:'88 keys',keys61:'61 keys',
  liveNotes:'REALTIME NOTES',playKeys:'Play',octave:'Octave',sustain:'Sustain',sampleLabel:'STEINWAY B · 3 VELOCITY LAYERS',
  seek:'Score position',restart:'Start again',play:'Auto play',pause:'Pause',speed:'Speed',setA:'Loop starts at the current bar',setB:'Loop ends after the current bar',loop:'Loop',metronome:'Click',volume:'Volume',reverb:'Room',
  connecting:'Connecting to Elya…',loading:'Loading piano samples…',loadingCount:'Loading piano samples {n}/{total}',
  saved:'Saved · Space to play / pause',normal:'Press play, or play the keys yourself',restored:'Previous score and position restored',
  noHost:'Elya is not connected. Import the complete folder as a Mini App.',hostError:'Elya connection failed: {code}',assetError:'Could not load score or samples: {code}',
  readError:'Could not read your save; it will not be overwritten: {code}',saveError:'Changes have not been saved: {code}',scoreError:'Notation could not be drawn: {code}',
  pausedHidden:'Window hidden; playback paused',pausedSystem:'System suspended; playback stopped',audioPaused:'Audio device paused. Press play to continue.',loopRangeError:'The loop end must follow its start',
  loopDisabledSeek:'Loop off; moved to the selected position',scoreMeta:'{count} notes · Arr. {arranger}',measure:'Bars {a}–{b}',
  helpPlayback:'Auto play triggers individual piano samples in real time, synchronized with keys, falling notes and notation. Change speed, seek or mute either register at any time. The first click decodes the instrument samples.',
  helpKeyboard:'A W S E D F T G Y H U J K O L P ; play chromatic notes. Z/X shift octaves. Hold Shift or use Sustain for the pedal. Space plays/pauses. Mouse glissando and multitouch are also supported.',
  helpScore:'Three sources updated: Ocean Waves uses the original Aquaral MIDI tempo; The Crave uses Everyone Piano edition 1794 with authored hands; A Laugh in the Sea uses the Lin Wenxin/mac6868 edition. Komm, süsser Tod and Butterfly Lovers still contain legacy scores awaiting replacement. Synchronized notation is approximate; published reference sheets are bundled.',
  helpLoop:'A sets the start of the current bar; B sets its end. Enable Loop to repeat the section. Click the score to seek or use the arrows to browse two bars. Reopening restores the position and stays paused.',
  sources:'Scores & instrument',credits:'Ocean Waves: Shigeru Nagata, original score/MIDI published by Aquaral. The Crave: Jelly Roll Morton, Everyone Piano Music-1794. A Laugh in the Sea: James Wong, Lin Wenxin edition prepared by mac6868. Legacy scores awaiting replacement: AuraDj ensemble reduction of Komm, süsser Tod; Clayderman-style Butterfly Lovers transcription. Steinway B by University of Iowa, release and pedal samples: Salamander/Yamaha C5 by Alexander Holm, CC BY 3.0. Notation: VexFlow, MIT. See ATTRIBUTION.md.'
};
const tw={...zh,brand:'吉卜力鋼琴室',dragHint:'拖動此處移動',help:'使用說明',close:'關閉',komm:'來吧，甜蜜的死亡 · 舊譜待換',ocean:'海潮之聲',staff:'五線譜',numbers:'簡譜',hideScore:'收起',scoreHint:'鋼琴改編譜 · 捲動瀏覽',previousPage:'前兩小節',nextPage:'後兩小節',lowRegister:'左手',highRegister:'右手',ready:'待演奏',live:'即時演奏中',keyRange:'琴鍵顯示範圍',keys88:'88 鍵全琴',keys61:'61 鍵視圖',playKeys:'彈奏',octave:'八度',sustain:'延音',seek:'演奏進度',restart:'回到開頭',play:'自動演奏',pause:'暫停',setA:'將循環起點設為目前小節',setB:'將循環終點設為目前小節末尾',loop:'循環',metronome:'節拍器',volume:'音量',reverb:'空間',connecting:'正在連接 Elya…',loading:'正在載入鋼琴音源…',loadingCount:'正在載入鋼琴音源 {n}/{total}',saved:'已儲存 · 空白鍵播放 / 暫停',normal:'點擊播放，或直接彈奏琴鍵',restored:'已恢復上次曲目和進度',noHost:'未連接 Elya，請將完整資料夾匯入 Mini App。',hostError:'Elya 連接失敗：{code}',assetError:'曲譜或音源讀取失敗：{code}',readError:'存檔讀取失敗，暫不覆蓋原存檔：{code}',saveError:'儲存失敗，本次修改尚未儲存：{code}',scoreError:'譜面繪製失敗：{code}',pausedHidden:'視窗隱藏，演奏已暫停',pausedSystem:'系統暫停，演奏已停止',audioPaused:'音訊裝置暫停，請點擊播放繼續',loopRangeError:'循環終點必須晚於起點',loopDisabledSeek:'已退出循環，跳轉至所選位置',scoreMeta:'{count} 音符 · 編配 {arranger}',measure:'第 {a}–{b} 小節',sources:'曲譜與音源',helpPlayback:'點擊「自動演奏」，每個音符會即時觸發鋼琴採樣，並同步驅動琴鍵、落音和譜面。可隨時變速、拖動進度或關閉某個聲部。首次點擊會解碼音源。',helpKeyboard:'電腦鍵盤 A W S E D F T G Y H U J K O L P ; 依次彈奏半音；Z/X 切換八度，Shift 或延音按鈕踩下踏板，空白鍵播放/暫停。也支援滑奏與多點觸控。',helpScore:'本次已更新三首：《海潮之聲》使用 Aquaral 原譜速度；《The Crave》使用人人鋼琴 1794 版，保留雙手；《滄海一聲笑》使用林文信／mac6868 版。《來吧，甜蜜的死亡》和《梁祝》仍是舊譜，目標版本尚待替換。同步譜面按演奏事件近似排版，原始參考譜隨包保存.',helpLoop:'A 設定目前小節起點，B 設定目前小節末尾，再點擊循環。點擊譜面可跳轉，箭頭瀏覽前後兩小節。重開後恢復進度並保持暫停。',credits:'《海潮之聲》：永田茂作曲，Aquaral 發布原譜與 MIDI；《The Crave》：Jelly Roll Morton 作曲，人人鋼琴 Music-1794；《滄海一聲笑》：黃霑作曲，林文信版，mac6868 製譜。待替換舊譜：《來吧，甜蜜的死亡》AuraDj 總譜縮編、《梁祝》克萊德曼鋼琴轉寫。Steinway B · University of Iowa / Alexander Holm 的 Salamander / Yamaha C5，CC BY 3.0。譜面：VexFlow，MIT。來源見 ATTRIBUTION.md。'};
Object.assign(tw,{score:'樂譜',options:'設定',chooseSong:'選擇曲目',liangzhu:'梁祝 · 克萊德曼舊版',
  helpInstrument:'鋼琴採用 Steinway B 的弱、中、強三檔實錄，包含 90 個無損主音與真實釋音、共鳴、踏板採樣。首次演奏按片段載入，之後預取；輕重觸鍵使用不同錄音。Shift／延音按鈕控制手動踏板，鬆鍵與曲末保留自然尾音。',
  castle:'天空之城 · 主旋律',always:'永遠同在 · 千與千尋',howl:'人生的旋轉木馬 · 霍爾的移動城堡',
  windpath:'風之甬道 · 龍貓',stroll:'散步 · 龍貓',seaside:'看得見海的街道 · 魔女宅急便',ashitaka:'阿席達卡與珊 · 魔法公主',
  windlegend:'風之傳說 · 風之谷',name_of_life:'生命之名 · 神隱少女',sixth_station:'第六站 · 神隱少女',bygone:'那些逝去的日子 · 紅豬',
  helpGhibli:'吉卜力目錄有 25 部長片封面，31 首片中相關曲目涵蓋其中 19 部。新加入甜蜜的家與蕭邦夜曲 Op.9 No.1，皆有實際用曲依據，並標注為獨立鋼琴版本。其他譜面轉錄、短版與改編也有明確標籤。餘下六部表示尚未完成匯入，不是認定沒有琴譜；詳情見 SCORE_SOURCES.md。',
  canghai:'滄海一聲笑 · 林文信版',
  rangeNotice:'目前曲段有 {n} 個音符超出顯示範圍，仍會正常播放。',showAllKeys:'顯示 88 鍵',
  lowerPart:'低音部',upperPart:'高音部',
  visualError:'音符繪製失敗：{code}',
  helpScore:'本次已更新三首：《海潮之聲》使用 Aquaral 原譜速度；《The Crave》使用人人鋼琴 1794 版，保留雙手；《滄海一聲笑》使用林文信／mac6868 版。《來吧，甜蜜的死亡》和《梁祝》仍是舊譜，目標版本尚待替換。同步譜面按演奏事件近似排版，原始參考譜隨包保存.',
  credits:'《海潮之聲》：永田茂作曲，Aquaral 發布原譜與 MIDI；《The Crave》：Jelly Roll Morton 作曲，人人鋼琴 Music-1794；《滄海一聲笑》：黃霑作曲，林文信版，mac6868 製譜。待替換舊譜：《來吧，甜蜜的死亡》AuraDj 總譜縮編、《梁祝》克萊德曼鋼琴轉寫。Steinway B · University of Iowa / Alexander Holm 的 Salamander / Yamaha C5，CC BY 3.0。譜面：VexFlow，MIT。來源見 ATTRIBUTION.md。'});
Object.assign(zh,libraryCatalogs.zh);
Object.assign(en,libraryCatalogs.en);
Object.assign(tw,libraryCatalogs.tw);
Object.assign(zh,{handsLabel:'演奏双手',gloveWhite:'白手套',gloveBlack:'黑手套',handsOff:'关闭'});
Object.assign(tw,{handsLabel:'演奏雙手',gloveWhite:'白手套',gloveBlack:'黑手套',handsOff:'關閉'});
Object.assign(en,{handsLabel:'Playing hands',gloveWhite:'White gloves',gloveBlack:'Black gloves',handsOff:'Off'});
export const catalogs={zh,en,tw};
let dictionary=zh;
export function setLocale(locale) {dictionary=locale==='zh-TW'?tw:locale?.startsWith('zh')?zh:en; document.documentElement.lang=locale||'en';}
export function t(key,values={}) {return (dictionary[key]||en[key]||key).replace(/\{(\w+)\}/g,(_,name)=>String(values[name]??''));}
export function localize() {
  document.querySelectorAll('[data-text]').forEach(node=>{node.textContent=t(node.dataset.text);});
  document.querySelectorAll('[data-title]').forEach(node=>{node.title=t(node.dataset.title);node.setAttribute('aria-label',t(node.dataset.title));});
}
