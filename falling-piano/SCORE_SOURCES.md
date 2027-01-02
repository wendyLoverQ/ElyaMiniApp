# 谱源核对表 · 1.0.42

当前全曲库 50 首，吉卜力分组 37 首，覆盖 24/25 部影片。犬夜叉、火影各四首的选版依据见 [ANIME_SOURCES.md](ANIME_SOURCES.md)。

## 1.0.42 Domaeno 免费完整《阿雅与魔女》开场曲

[作者公开页](https://domaeno.com/synthesia/aya-majyo/)及[下载页](https://domaeno.com/download/aya-majyo/)无需购买或登录。四页、65 小节、D 大调、4/4，印刷速度 155 BPM。全部 1,069 个符头、临时升降号、14 组三连音与 64 段延音线均保留 PDF 字形或绘图位置；61 条连结合并后 1,008 次起音（479 左手 / 529 右手），约 100.645 秒。

作者特别注明引子后的滑奏记谱异常：第 12 小节全部 16 个六十四分音符按印刷谱保留，最高 A♯7 在钢琴音域内，没有补写、移八度或替换。原谱没有数值力度，使用固定 76；断奏记号保存于 MusicXML，基础播放不擅设缩短比例或踏板。SHA-256：`f7105aaec541cedb976dd50cf963f82cfc4efe15b8d1c3037abde8e58ce424e8`。完整原 PDF、转录、MusicXML、MIDI 与审计随包保存。不是付费候选中的片尾歌；未试听，不宣称官方原版。

## 1.0.41 Sonygor 免费完整《玛妮》钢琴谱

[作者来源](https://sonygor.blogspot.com/2015/04/6-fine-on-outside-priscilla-ahn-piano.html)，[作者公开 PDF](https://drive.google.com/file/d/0B_-xHdXR6LENUktNbklQX0lCbE0/view?usp=sharing)。Fine On The Outside，Priscilla Ahn 作曲，Sonygor 编配。五页、206 小节、A 大调、6/8；1,611 个原谱符头和所有临时升降号均与 PDF 字形逐一核对。215 条延音线合并后 1,396 次起音，19 个跨行续线片段也保留引用。

原谱没有数值速度和力度；100 BPM 与力度 76 是明确标注的基础播放设置，时长 370.8 秒。没有编造踏板、渐变速度或演奏力度。原 PDF SHA-256：`7de08b8bf462b316644a22c27e22c34b8aa238908501aad880601b6eef29c13a`。原件、转录 JSON、MusicXML、派生 MIDI 与导入审计随包归档。未试听，也不宣称是官方原版。

## 1.0.40 新增的四份公开双手谱

| 曲目 | 公开谱源 | 编配与实际内容 |
| --- | --- | --- |
| 阿莉埃蒂之歌 | [Everyone Piano 1888](https://www.everyonepiano.cn/Music-1888.html) | 五页，1,172 音符，183.980 秒；编配未署名；按印刷第 26、74 小节恢复 B♭→E♭→B♭ 转调 |
| 生命的记忆 | [Everyone Piano 16501](https://www.everyonepiano.cn/Music-16501.html) | Rain 六页编配，1,433 音符，336.724 秒，B♭ 调 |
| 地球仪 | [Everyone Piano 15581](https://www.everyonepiano.cn/Music-15581.html) | Chor D 六页编配，1,079 音符，265.335 秒，B♭ 调 |
| 崖上的波妞 · 主题歌 | [Everyone Piano 399](https://www.everyonepiano.cn/Music-399.html) | 三页 42 小节，653 音符，76.565 秒，F 调；明确标为短版，不作为原曲完整版 |

保留原 EOP 事件的毫秒时间、力度及作者手别，只减去录制前两秒空白。调号与组切换对照完整印刷谱核实。《波妞》有一组缺失键位映射、但起止与力度完整的事件：按第 2 页第 23 小节第 4 拍的左手 D♭4 补回音高和手别，原时序与力度 88 未改；修复记录在 `ponyo_theme-import.json` 的 `printedScoreRepairs`。20 页印刷原谱、四份原 EOP、下载链接、哈希与逐事件审计均位于 `sources/ghibli/`。没有添加未记录的踏板，也没有延长、拼接或复制片段。这些是公开钢琴编配，未获官方原谱认证。

## 本次替换的公开双手钢琴谱

| 曲目 | 本次采用 | 实际内容 |
| --- | --- | --- |
| 龙猫主题曲 | [Everyone Piano 5916](https://www.everyonepiano.com/Music-5916.html) | 四页钢琴编配；1,161 音符，左 845 / 右 316，187.95 秒；编配未署名 |
| 告别夏天 | [Everyone Piano 8617](https://www.everyonepiano.com/Music-8617.html) | 七页钢琴编配，谱面署名 bird；1,587 音符，左 896 / 右 691，330.621 秒 |

沿页面公开免费 EOPFile 链接取得；付费 MIDI 下载未使用。保留音符起止、力度、左右手，只去掉录制前两秒空白。《告别夏天》按印刷音高恢复 G 调，并保留开头两拍休止。没有通过延长或重复片段凑时长，纸谱踏板标记不转成虚构的踏板事件。已归档原文件、SHA-256、11 页完整印刷谱面及逐事件审计；旧版本另存 `sources/ghibli/replaced/`。

这些版本没有官方原谱认证。虫虫候选包括 [龙猫 916842](https://www.gangqinpu.com/cchtml/916842.htm)、[阿席达卡 929714](https://www.gangqinpu.com/cchtml/929714.htm)、[千寻华尔兹 940507](https://www.gangqinpu.com/cchtml/940507.htm)、[旅路 923618](https://www.gangqinpu.com/cchtml/923618.htm)；页面标题不能作为原版证明，下载尚未取得。

未采用候选：[旅路 EOP 16959](https://www.everyonepiano.com/Music-16959.html) 包含三个键盘组及变调控制，控制切换与印刷谱位置未核实一致；[幻化成风 EOP 2323](https://www.everyonepiano.com/Music-2323.html) 全部 1,685 次起音力度为零。暂不据此替换。

“尚未导入”表示文件获取、版本核验或转录尚未完成，**不表示作品没有琴谱**。这里分别记录已经取得的文件、只有条目线索的来源，以及尚未核实的项目。

## 已取得并加入应用的明确反例

| 影片 | 曲目与使用依据 | 已取得的谱源 | 本应用版本 |
| --- | --- | --- | --- |
| 萤火虫之墓 | [影片音乐资料](https://en.wikipedia.org/wiki/Grave_of_the_Fireflies)列出主题歌曲 Home Sweet Home，演唱者 Amelita Galli-Curci；曲作者 Henry Rowley Bishop，不是配乐作者 Michio Mamiya | [Mutopia 435](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=435)，声乐与钢琴谱，Stan Sanderson 排版；[MIDI](https://www.mutopiaproject.org/ftp/BishopHR/homeshome/homeshome.mid)、[PDF](https://www.mutopiaproject.org/ftp/BishopHR/homeshome/homeshome-a4.pdf)公开可取，排版为 Public Domain / CC0 | 只演奏原谱的上下钢琴声部，329 音符、约 1:04；标为片中音乐的独立钢琴版本，不是电影中的声乐录音 |
| 我的邻居山田君 | [影片用曲资料](https://ja.wikipedia.org/wiki/ホーホケキョ_となりの山田くん)列出肖邦 Nocturne Op.9 No.1 in B-flat minor | [Mutopia 582](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=582)，Benjamin D. Esham 排版；[MIDI](https://www.mutopiaproject.org/ftp/ChopinFF/O9/nocturne_in_b-flat_minor/nocturne_in_b-flat_minor.mid)、[PDF](https://www.mutopiaproject.org/ftp/ChopinFF/O9/nocturne_in_b-flat_minor/nocturne_in_b-flat_minor-a4.pdf)公开可取；下载页标 CC BY-SA 2.5 | 1714 音符、约 4:24；保留源文件固定力度，标为片中音乐及独立钢琴谱，不冒充吉卜力原创主题曲或电影录音 |
| 地海战记 | Teru's Song，Hiroko Taniyama 作曲 | [Ichigo's 3660](https://ichigos.com/sheets/859#s3660)，Musicman 双手 PDF | 已逐小节转录，按印刷反复展开；原 PDF、MusicXML 和 MIDI 随包保留 |
| 起风了 | Journey (Dreamy Flight)，Joe Hisaishi 作曲 | [Ichigo's 3147](https://ichigos.com/sheets/736#s3147)，Oasiks 右手 PDF | 已转录右手旋律；明确标注右手谱，不添加不存在的伴奏 |

《甜蜜的家》的独立人声轨有 75 次起音，其中 74 次与钢琴上声部同时同音，余下一次已被钢琴持续音覆盖。因此使用原钢琴两谱表即可，不叠加一条同音“人声转钢琴”轨来重复加响。完整源 MIDI 仍原样保存。

## 最后三部的获取与接入状态

| 影片 | 目前线索 / 查询对象 | 当前结论 |
| --- | --- | --- |
| 记忆中的玛妮 | Sonygor 免费完整五页 Fine On The Outside PDF，来源见上 | 已转录并补入 1.0.41；保留作者编配署名和播放速度说明 |
| 红海龟 | [Yamaha GTK01102925 / ISBN 9784636125443](https://sheetmusic.jp.yamaha.com/products/9784636125443) 第 27 首 The girl，Laurent Perez Del Mar 作曲、安蒜佐知子编配 | 2027-01-02 核实：136 页实体谱集，2,200 日元含税、运费另计，商店显示有库存；出版社称本曲首次乐谱化。已定位正式钢琴谱，但尚未取得谱面；未核实到可即时下载的完整电子版 |
| 阿雅与魔女 | [Domaeno 开场曲免费 PDF](https://domaeno.com/synthesia/aya-majyo/) | 已转录并补入 1.0.42；完整四页、65 小节双手编配，D 大调、4/4、155 BPM。第 12 小节异常滑奏记谱已按原件逐音保留 |

Yamaha 谱集同时收录三部影片的曲目，第 26 首《Fine On The Outside》由铃木奈美编配。商品目录证明有正式谱源，不等于本应用已取得或导入。用户于 2027-01-02 明确选择「只继续寻找免费完整谱源」；付费条目仅保留为版本参考，不再推进购买，也不以试读片段凑覆盖率。

本轮直接检索 Ichigo's 与虫虫钢琴没有找到可采用的对应完整输入；EOP 搜索遇到验证码后停止，未绕过。Yamaha 旧出版站维护中，已改查其公开新商店。检索结果仅说明本轮获取状态，不能据此断言免费谱或电子版不存在。

## 检索和授权边界

- 搜索 API 的空结果、抓取失败、页面只靠 JavaScript 渲染，都不是不存在的证据。GitHub 旧代码搜索不支持 `is:public`，现改为读取结果的仓库公开标志过滤。
- MuseScore、Musicnotes、Sheet Music Direct 本轮返回 403；Piascore 搜索响应没有可读取内容。没有把这些结果说成“站上没有谱”，也没有绕过账号、验证码、付费或证书检查。
- 本应用可以接入 MIDI，也已具备经逐音符核验的 PDF → 转录记录 → MusicXML/MIDI 路径。不能直接下载 MIDI，不再等于放弃现成琴谱。
- 确认有作品/有用曲、确认有谱页、取得实际文件、验证编配、接入应用，是不同阶段；表中不互相冒充。
- 当前吉卜力分组 37 首、覆盖 24/25 部影片，全曲库 50 首。包含经核实的片中独立作品，不宣称全部是吉卜力原创配乐。音乐、图片仍只用于当前私人本地应用；公开发布需分别满足各项许可。
