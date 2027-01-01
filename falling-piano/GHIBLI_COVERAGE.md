# 吉卜力影片与曲目覆盖 · 1.0.39

范围按 [吉卜力官网作品目录](https://www.ghibli.jp/works/) 的 **25 部长片**，包含《风之谷》《海潮之声》《阿雅与魔女》，不把短片、音乐录像或重映算作额外长片。

- **25/25 部都有真实高清海报。**
- **19/25 部有可演奏曲目，共 31 首。** 包含经核实的片中独立作品，不宣称全是吉卜力原创配乐。其余 6 部标为「曲谱待导入」，不是认定没有琴谱。
- 加上其他十三个曲目版本，全曲库 **44 首**（包含《沧海一声笑 · 简单版》及 1.0.39 新增的犬夜叉、火影各四首）。全部作品入口都有独立封面；《梁祝》采用原创矢量封面，犬夜叉和火影采用文字封面卡片。
- 有封面不等于已取得曲谱；表内短版、合奏转钢琴及单旋律版均保持来源版本标记。

| 年份 | 影片 | 曲目数 | 已收录 / 当前状态 |
| --- | --- | ---: | --- |
| 1984 | 风之谷 | 3 | 风之传说、鸟之人、娜乌西卡安魂曲 |
| 1986 | 天空之城 | 1 | 主旋律（Innocent） |
| 1988 | 龙猫 | 3 | 主题曲、风之甬道、散步；主题曲已换为 Everyone Piano 5916 双手钢琴版 |
| 1988 | 萤火虫之墓 | 1 | 甜蜜的家（Home, Sweet Home）；片中歌曲的独立钢琴声部版 |
| 1989 | 魔女宅急便 | 2 | 看得见海的街道、晴朗的一天 |
| 1991 | 岁月的童话 | 1 | 爱是花，你是种子（The Rose），公开钢琴编配 |
| 1992 | 红猪 | 1 | 那些逝去的日子 |
| 1993 | 海潮之声 | 1 | Aquaral 原 MIDI 钢琴版 |
| 1994 | 百变狸猫 | 1 | 总会有人（Itsudemo Dareka Ga），钢琴短版 |
| 1995 | 侧耳倾听 | 1 | Country Roads |
| 1997 | 幽灵公主 | 2 | 主题曲、阿席达卡与珊；主题曲为合奏转钢琴 |
| 1999 | 我的邻居山田君 | 1 | 肖邦《夜曲 Op.9 No.1》；经核实的片中音乐，独立完整钢琴谱版 |
| 2001 | 千与千寻 | 6 | 永远同在、生命之名、第六站、千寻的华尔兹（短版）、白龙少年、那个夏天 |
| 2002 | 猫的报恩 | 1 | 幻化成风，短合奏转钢琴 |
| 2004 | 哈尔的移动城堡 | 2 | 人生的旋转木马、世界的约定 |
| 2006 | 地海战记 | 1 | 瑟鲁之歌；Musicman 双手钢琴谱转录，按原谱反复展开 |
| 2008 | 崖上的波妞 | 1 | 波妞华尔兹；**不是《波妞》主题歌** |
| 2010 | 借东西的小人阿莉埃蒂 | 0 | 曲谱待补 |
| 2011 | 虞美人盛开的山坡 | 1 | 告别夏天，已换为 Everyone Piano 8617 / bird 双手钢琴版 |
| 2013 | 起风了 | 1 | 梦幻飞行；Oasiks 右手谱转录，未添加伴奏 |
| 2013 | 辉夜姬物语 | 0 | 曲谱待补 |
| 2014 | 记忆中的玛妮 | 0 | 曲谱待补 |
| 2016 | 红海龟 | 0 | 曲谱待补 |
| 2020 | 阿雅与魔女 | 0 | 曲谱待补；年份按首次电视播出 |
| 2023 | 你想活出怎样的人生 | 0 | 曲谱待补 |

## 1.0.38 质量替换

《龙猫》主题曲从合奏转钢琴换为四页双手钢琴版（3:08）；《告别夏天》从单旋律换为七页双手钢琴版（5:31）。原始 EOP 和印刷谱面保存在 `sources/ghibli/`；旧导出和审计位于 `sources/ghibli/replaced/`。公开钢琴编配不等于作曲家官方版。

《旅路》EOP 16959 的分组转调与纸谱位置尚未核实一致，未采用；《幻化成风》EOP 2323 全部音符力度为零，未采用。其余合奏、短版与右手谱仍保留真实标签，详细候选见 `SCORE_SOURCES.md`。

## 1.0.27 按实际用曲取得的两份谱源

| 曲目 | 文件来源 | 影片使用依据 | 本应用处理 |
| --- | --- | --- | --- |
| Home, Sweet Home | [Mutopia 435](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=435)，公开声乐/钢琴谱及 MIDI | [《萤火虫之墓》音乐资料](https://en.wikipedia.org/wiki/Grave_of_the_Fireflies)列明该曲 | 只使用原上下钢琴声部，329 音符、约 1:04；不叠加重复声乐轨 |
| Nocturne Op.9 No.1 | [Mutopia 582](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=582)，公开钢琴谱及 MIDI | [《山田君》用曲资料](https://ja.wikipedia.org/wiki/ホーホケキョ_となりの山田くん)列明该作 | 完整独立谱版，1714 音符、约 4:24；固定源力度有明确标注 |

这两首在曲库显示「片中音乐」「独立钢琴谱」。没有把它们说成电影原创主题曲或电影录音。取得、核实、未取得的情况分别列在 [SCORE_SOURCES.md](SCORE_SOURCES.md)。

## 1.0.26 从公开 PDF 补入的两首

| 曲目 | 原谱 | 转录范围 | 基础回放 |
| --- | --- | --- | --- |
| 瑟鲁之歌 · 地海战记 | [Ichigo's 3660 / Musicman](https://ichigos.com/sheets/859#s3660) | 26 个书面小节，9–24 小节按反复演奏两遍；341 个记谱符头逐一对应 PDF 矢量位置 | 42 个演奏小节、606 个音符、75 BPM、2:19 |
| 梦幻飞行 · 起风了 | [Ichigo's 3147 / Oasiks](https://ichigos.com/sheets/736#s3147) | 58 个右手小节，284 个记谱音符，43 处同音连结 | 合并连音后 241 个音符、80 BPM、2:54 |

原 PDF、逐小节 JSON、MusicXML 与派生 MIDI 都随包保存。延长号、Largo、accel.、rit. 及没有数值的滑入装饰等保留为注释；基础回放不冒充原作者的表现性演奏。力度标记用公开记录的 MIDI 力度档位近似渲染。

## 1.0.25 新增的七个原 MIDI

| 曲目 ID | 来源 | 原文件时长 | 音符 | 标记 |
| --- | --- | --- | ---: | --- |
| `one_summer_day` | [固定版本输入 MIDI](https://github.com/GavinSLee/Ghibli-Computer-Generation/blob/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data/Ghibli-Spirited-Away-One-Summer-Day.mid) | 5:12 | 1419 | 调号未提供；编配未署名 |
| `promise_world` | [固定版本输入 MIDI](https://github.com/GavinSLee/Ghibli-Computer-Generation/blob/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data/Ghibli-Howl-The-Promise-of-the-World.mid) | 5:50 | 1222 | 调号未提供；编配未署名 |
| `ponyo_waltz` | [固定版本输入 MIDI](https://github.com/GavinSLee/Ghibli-Computer-Generation/blob/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data/Ghibli-Ponyo-on-the-Cliff-by-the-Sea-Waltz.mid) | 2:56 | 1028 | 华尔兹，非主题歌；调号未提供 |
| `the_rose` | [Ichigo's 791](https://ichigos.com/sheets/61#s791) | 2:27 | 634 | 钢琴编配；完整原作版本未独立认证 |
| `itsudemo` | [Ichigo's 797](https://ichigos.com/sheets/68#s797) | 1:22 | 301 | 钢琴短版 |
| `become_the_wind` | [Ichigo's 983](https://ichigos.com/sheets/140#s983) | 1:26 | 909 | Curry Wu；短合奏转钢琴 |
| `sayonara_natsu` | [BitMidi 47841](https://bitmidi.com/from-up-on-poppy-hill-sayonara-no-natsu-mid) | 1:58 | 214 | 单旋律转钢琴，保留 344 条速度事件 |

三个资料库文件来自 `data/` 输入，不使用 `results/` 的生成曲。原音符、力度、时序和踏板不变；缺少的调号只影响近似记谱，采用无调号显示并在 UI 标明，未移调。每首的原 MIDI 与逐音符审计保存在 `sources/ghibli/`；不是已认证的官方原谱或原声录音。

## 其他四首也各有封面

| 曲目 | 封面 |
| --- | --- |
| 来吧，甜蜜的死亡 | 《The End of Evangelion》（1997）真实电影海报 |
| The Crave | 《海上钢琴师》（1998）真实电影海报 |
| 沧海一声笑 | 《笑傲江湖》（1990）真实电影海报 |
| 梁祝 | [原创 1200 × 1800 矢量封面](covers/liangzhu.svg)，标为原创，不冒充发行专辑 |

## 缺口与检索边界

此前把 PDF-only 条目排除得过早；1.0.26 已实际下载、读取并转录《地海战记》《起风了》的现成谱面。1.0.27 又按具体片中曲名取得两份 Mutopia 谱源。余下 6 部尚未取得并完成核验的可导入文件；这不等于这些影片没有琴谱。MusicXML 检索已修正 GitHub 旧 API 不支持的过滤写法，按返回仓库的公开标志筛选结果。《借东西的小人》《你想活出怎样的人生》本轮仍未取得可用输入。登录、积分、验证码和 403 等受限页面继续跳过。

《波妞》主题歌仍待合适版本。之前的 71 秒《那个夏天》合奏节选继续排除，现有同名曲使用新取得的较长输入 MIDI。封面来源、像素尺寸及权利说明见 [covers/SOURCES.md](covers/SOURCES.md)，音乐署名和来源限制见 [ATTRIBUTION.md](ATTRIBUTION.md)。这些素材用于当前私人本地应用，不代表具备工坊或其他公开分发许可。
