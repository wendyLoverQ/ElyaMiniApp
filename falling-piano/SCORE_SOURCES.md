# 谱源核对表 · 1.0.39

1.0.39 新增犬夜叉、火影各四首署名钢琴编配。比较范围、选用与排除理由、原 PDF/MIDI 下载链接见 [ANIME_SOURCES.md](ANIME_SOURCES.md)。原文件和逐音符审计保存在 `sources/anime/`。全曲库 44 首，吉卜力分组仍为 31 首。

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

## 剩余六部：准确的当前状态

| 影片 | 目前线索 / 查询对象 | 当前结论 |
| --- | --- | --- |
| 借东西的小人阿莉埃蒂 | Arrietty's Song；[公开上传条目线索](https://www.midishow.com/en/midi/71684.html) | 只能核实先前公开检索元数据，详情请求 403；未取得文件，不能确认完整双手钢琴编配。其他书写格式检索也未取得可导入输入 |
| 你想活出怎样的人生 | 地球儀 / Spinning Globe；[公开上传条目线索](https://www.midishow.com/en/midi/spinning-globe-midi-download-207986) | 先前检索元数据显示条目及约 4:47 时长，但详情 403，实际文件与乐器仍未核实 |
| 辉夜姬物语 | いのちの記憶 / Memory of Life 等影片曲目 | 本轮没有定位到可实际读取并核验的琴谱文件；不是“没有琴谱” |
| 记忆中的玛妮 | Fine on the Outside | 艺人站点证书错误；商业谱站请求受阻。未据此判断曲谱不存在，也未把搜索词当作已确认商品 |
| 红海龟 | 影片原声曲目 | 尚未完成具体可用谱页定位与文件核验 |
| 阿雅与魔女 | 影片歌曲及原声曲目 | 尚未完成具体可用谱页定位与文件核验 |

## 检索和授权边界

- 搜索 API 的空结果、抓取失败、页面只靠 JavaScript 渲染，都不是不存在的证据。GitHub 旧代码搜索不支持 `is:public`，现改为读取结果的仓库公开标志过滤。
- MuseScore、Musicnotes、Sheet Music Direct 本轮返回 403；Piascore 搜索响应没有可读取内容。没有把这些结果说成“站上没有谱”，也没有绕过账号、验证码、付费或证书检查。
- 本应用可以接入 MIDI，也已具备经逐音符核验的 PDF → 转录记录 → MusicXML/MIDI 路径。不能直接下载 MIDI，不再等于放弃现成琴谱。
- 确认有作品/有用曲、确认有谱页、取得实际文件、验证编配、接入应用，是不同阶段；表中不互相冒充。
- 当前吉卜力分组 31 首、覆盖 19/25 部影片，全曲库 44 首（包含《沧海一声笑 · 简单版》和犬夜叉、火影各四首）。包含已核实的片中独立作品，不宣称是 31 首吉卜力原创配乐。音乐、图片仍只用于当前私人本地应用；公开发布需分别满足各项许可。
