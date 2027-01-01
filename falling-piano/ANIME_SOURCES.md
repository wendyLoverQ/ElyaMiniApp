# 犬夜叉、火影选版记录 · 1.0.39

从 Ichigo's 的公开钢琴 PDF 与配套 MIDI 中比较 17 份候选，选用八份完整的已提供钢琴编配谱，共 34 页。此处“完整”指保存该署名编配的全部谱页和演奏事件，不意味着覆盖动画原声全部配器、原声时长或全部曲目，也不代表官方原谱认证。

| 作品 | 曲目 / 来源 | 编配 | 谱页 | MIDI 时长 | 音符 |
| --- | --- | --- | ---: | --- | ---: |
| 犬夜叉 | [穿越时空的思念 I · 1097](https://ichigos.com/sheets/i#s1097) | Edwin Ross Quantrall | 2 | 1:57 | 312 |
| 犬夜叉 | [Every Heart · 1226](https://ichigos.com/sheets/i#s1226) | W. C. Schleicher | 5 | 4:21 | 1031 |
| 犬夜叉 | [Dearest · 722](https://ichigos.com/sheets/i#s722) | R.，原声钢琴演奏转谱 | 7 | 4:51 | 1716 |
| 犬夜叉 | [二人的心情 / To Love's End · 997](https://ichigos.com/sheets/i#s997) | 页面 KitsuneSqueak / 谱面 Emily | 2 | 1:28 | 280 |
| 火影 | [哀与悲 · 1438](https://ichigos.com/sheets/n#s1438) | Michael Hoang | 2 | 1:44 | 341 |
| 火影 | [Wind · 1669](https://ichigos.com/sheets/n#s1669) | Prinsen Kaos | 8 | 4:59 | 1775 |
| 火影 | [振奋的斗志 · 1678](https://ichigos.com/sheets/n#s1678) | Pheonix786 | 5 | 1:22 | 781 |
| 疾风传 | [千夜 / Senya · 3455](https://ichigos.com/sheets/n#s3455) | creeperkabuto，更新版 | 3 | 2:04 | 617 |

《Dearest》谱面注明对应 Ayumi Hamasaki & Ken Shima 的 acoustic piano version。《Wind》保留八页编配全部段落和尾奏；作曲者应为 Akeboshi，源 PDF 将其误署给了配乐作曲家，文件原样归档，曲库署名已纠正。《穿越时空的思念》纸谱标 72 BPM，配套 MIDI 实际落在 70 BPM，保留下载文件速度并记录差异。

《千夜》的 MIDI 两条轨道与上下钢琴谱表相符，保留原始左右手。其余七首的源 MIDI 合并了谱表，界面标为高低声部，中央 C 以下为低声部；不会将推测分配称为原谱指法或左右手。没有补写伴奏、拼接其他版本、重复片段凑时长或重塑力度。

## 排除的候选

| 来源 | 排除理由 |
| --- | --- |
| 1567 · Ebby / Affections | 84 秒另版，节奏更压缩；优先保留 Edwin 电影主题段落版 |
| 774 · tenshinokage / 哀与悲 | 谱面四分音符 = 60，MIDI = 120；未擅自改速导入 |
| 1278 · Naruto No Theme (Better version) | MIDI 自带标题明确写 Short Version，仅 46 秒 |
| 1728 · Grief and Sorrow | 明确为 medley，未冒充单曲原版 |
| 1096 · Hanyou InuYasha | 约 68 秒另版，本批不用于填充曲数 |
| 2190 · Blue Bird | 约 88 秒电视片头版，不是完整歌曲 |
| 1508 / 2645 · Sign | 同一电视片头短编配，均约 92 秒 |
| 3661 · Pure Shards | 另一首约 75 秒短配乐，本批暂未选用 |

原始下载 URL、文件哈希和选版结果见 [selection.json](sources/anime/selection.json)。八份 PDF 与原 MIDI、逐音符起止和力度记录均在同目录。运行 `python scripts/prepare_anime.py` 可离线重建导出；不能从曲名或“Better”字样推断原版身份。

仍待更可靠完整版本：Blue Bird、Sign、Naruto Main Theme。吉卜力方面，《幽灵公主》主题、《幻化成风》《千寻华尔兹》和《梦幻飞行》等现有合奏、短版或右手谱仍保留真实标签，未声称已全部替换；具体缺口见 [SCORE_SOURCES.md](SCORE_SOURCES.md)。
