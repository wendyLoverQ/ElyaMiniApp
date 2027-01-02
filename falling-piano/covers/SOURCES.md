# 吉卜力钢琴室 · 海报与曲目封面来源

## 1.0.40 犬夜叉与火影

两个入口采用独立设计的原创排版封面，由本地 HTML/CSS 与系统字体构成，无外部图片请求：犬夜叉为松绿、朱红与竖排字；火影为琥珀、墨色与圆环排版。曲库明确显示「原创封面」，不冒充官方动画海报。既有 29 个图片封面保留。

指定图片接口曾对两个不同 prompt 返回完全相同、与需求不符的图片（原响应 SHA-256 `e330cd023298a812503e10a067a3f88e1cbc094f37f6fd2a88fdb6799495b37e`）；这些结果没有加入应用。

获取日期：**2026-12-31**。影片年份为最初发行年份，修复重映海报仍归属于原影片。

已获取 **25 部吉卜力长片 + 3 部其他影片，共 28 张完整竖版海报**；《梁祝》使用单独创作、明确标为原创的高清矢量曲目封面。合计 **29 个图片封面**，另有犬夜叉和火影两个原创排版封面，共 31 个作品入口。

## 权利说明

版权归原权利人。公开可访问不等于取得重分发许可；这些素材仅为当前本地应用准备。本目录不宣称开放许可，也不代表已获 Steam 工坊或其他渠道的发布授权。向外分发前须另行确认图片及相关标识的使用权并取得所需许可。

## 获取与处理

- 吉卜力片目范围由 [Studio Ghibli 作品目录](https://www.ghibli.jp/works/) 核对，含《风之谷》《海潮之声》《阿雅与魔女》，共 25 部长片。
- 优先查询 [Studio Ghibli API](https://ghibliapi.vercel.app/films) 的片名、年份与 `image`，下载同一 TMDB 图片的 `/original/` 版本；不足尺寸或取不到时采用官方发行商或影片海报图库。
- 最终 17 张来自 TMDB，11 张来自 GKIDS 官方发行商。
- 每项外部下载隔离保存；读取真实像素元数据、完整解码 JPEG，并检视片名和画面。所有海报均保持完整原图及纵横比。
- 原图宽度超过 1200 时等比缩至 1200，JPEG quality 90；宽度为 1000–1200 的 JPEG 原样保留。所有输出均未放大。
- 本文逐项列出原图及输出的 SHA-256；[`sources.json`](sources.json) 同时记录精确字节数、处理方式、回退情况、类别与可用状态。

## Mini App 封面

原 Logo 来自吉卜力官网：https://www.ghibli.jp/img/totoro.png 。本地 `ghibli-official.png` 原样保存，1200 × 800，45,480 字节，SHA-256 为 `5a69cffae2f8c86497ff3b20c2718c1ed58f27e85b883098fb8e6ef1509e66fe`。它是透明层，不能脱离网页背景直接当作完整封面。

`../preview.png` 按官网 https://www.ghibli.jp/css/cover.css 的 `#slide-ghibli` 样式，将该透明层置于原定的 `#109CEB` 蓝底上；Logo 不裁切、缩放、改色或添加标题。预览为 1200 × 800 RGB PNG，45,368 字节，SHA-256 为 `6f9192f18cd598c17bb96b424a7db7bdae1ac1f38dadbc814d183db23f246286`。详见 `LOGO_SOURCE.json`。Logo 权利归吉卜力工作室所有；本应用不是工作室官方发布。

## 文件清单

| 文件 | 类型 / 分组 | 影片（首映年） | 原图尺寸 | 最终尺寸 | 字节 |
| --- | --- | --- | --- | --- | ---: |
| [castle.jpg](castle.jpg) | 电影海报 / 吉卜力 | Castle in the Sky (1986) | 1200 × 1756 | 1200 × 1756 | 192700 |
| [spirited.jpg](spirited.jpg) | 电影海报 / 吉卜力 | Spirited Away (2001) | 2000 × 3000 | 1200 × 1800 | 253208 |
| [howl.jpg](howl.jpg) | 电影海报 / 吉卜力 | Howl's Moving Castle (2004) | 1200 × 1756 | 1200 × 1756 | 520004 |
| [totoro.jpg](totoro.jpg) | 电影海报 / 吉卜力 | My Neighbor Totoro (1988) | 2000 × 3000 | 1200 × 1800 | 732950 |
| [kiki.jpg](kiki.jpg) | 电影海报 / 吉卜力 | Kiki's Delivery Service (1989) | 2000 × 3000 | 1200 × 1800 | 414756 |
| [mononoke.jpg](mononoke.jpg) | 电影海报 / 吉卜力 | Princess Mononoke (1997) | 1000 × 1463 | 1000 × 1463 | 395531 |
| [nausicaa.jpg](nausicaa.jpg) | 电影海报 / 吉卜力 | Nausicaä of the Valley of the Wind (1984) | 1200 × 1756 | 1200 × 1756 | 289702 |
| [porco.jpg](porco.jpg) | 电影海报 / 吉卜力 | Porco Rosso (1992) | 2000 × 3000 | 1200 × 1800 | 597789 |
| [whisper.jpg](whisper.jpg) | 电影海报 / 吉卜力 | Whisper of the Heart (1995) | 2000 × 3000 | 1200 × 1800 | 655069 |
| [ocean.jpg](ocean.jpg) | 电影海报 / 吉卜力 | Ocean Waves (1993) | 1200 × 1756 | 1200 × 1756 | 426800 |
| [fireflies.jpg](fireflies.jpg) | 电影海报 / 吉卜力 | Grave of the Fireflies (1988) | 1500 × 2250 | 1200 × 1800 | 281520 |
| [yesterday.jpg](yesterday.jpg) | 电影海报 / 吉卜力 | Only Yesterday (1991) | 1200 × 1756 | 1200 × 1756 | 353668 |
| [pompoko.jpg](pompoko.jpg) | 电影海报 / 吉卜力 | Pom Poko (1994) | 2000 × 3000 | 1200 × 1800 | 426059 |
| [yamadas.jpg](yamadas.jpg) | 电影海报 / 吉卜力 | My Neighbors the Yamadas (1999) | 2000 × 3000 | 1200 × 1800 | 238263 |
| [cat_returns.jpg](cat_returns.jpg) | 电影海报 / 吉卜力 | The Cat Returns (2002) | 1200 × 1756 | 1200 × 1756 | 251757 |
| [earthsea.jpg](earthsea.jpg) | 电影海报 / 吉卜力 | Tales from Earthsea (2006) | 2000 × 3000 | 1200 × 1800 | 527509 |
| [ponyo.jpg](ponyo.jpg) | 电影海报 / 吉卜力 | Ponyo (2008) | 1200 × 1756 | 1200 × 1756 | 219069 |
| [arrietty.jpg](arrietty.jpg) | 电影海报 / 吉卜力 | Arrietty (2010) | 1200 × 1750 | 1200 × 1750 | 825082 |
| [poppy.jpg](poppy.jpg) | 电影海报 / 吉卜力 | From Up on Poppy Hill (2011) | 1000 × 1500 | 1000 × 1500 | 189243 |
| [wind_rises.jpg](wind_rises.jpg) | 电影海报 / 吉卜力 | The Wind Rises (2013) | 2000 × 3000 | 1200 × 1800 | 425950 |
| [kaguya.jpg](kaguya.jpg) | 电影海报 / 吉卜力 | The Tale of the Princess Kaguya (2013) | 1200 × 1756 | 1200 × 1756 | 241802 |
| [marnie.jpg](marnie.jpg) | 电影海报 / 吉卜力 | When Marnie Was There (2014) | 2000 × 3000 | 1200 × 1800 | 442571 |
| [red_turtle.jpg](red_turtle.jpg) | 电影海报 / 吉卜力 | The Red Turtle (2016) | 2000 × 3000 | 1200 × 1800 | 464333 |
| [earwig.jpg](earwig.jpg) | 电影海报 / 吉卜力 | Earwig and the Witch (2020) | 2000 × 3000 | 1200 × 1800 | 519993 |
| [heron.jpg](heron.jpg) | 电影海报 / 吉卜力 | The Boy and the Heron (2023) | 1500 × 2194 | 1200 × 1755 | 448555 |
| [evangelion.jpg](evangelion.jpg) | 电影海报 / 其他 | The End of Evangelion (1997) | 2000 × 2924 | 1200 × 1754 | 420862 |
| [legend1900.jpg](legend1900.jpg) | 电影海报 / 其他 | The Legend of 1900 (1998) | 1200 × 1800 | 1200 × 1800 | 316058 |
| [swordsman.jpg](swordsman.jpg) | 电影海报 / 其他 | Swordsman / 笑傲江湖 (1990) | 1000 × 1500 | 1000 × 1500 | 252977 |
| [liangzhu.svg](liangzhu.svg) | 原创曲目封面 / 其他 | 梁祝 · 钢琴版（不是发行专辑封面） | 原创矢量 | 1200 × 1800 | 3299 |

28 张 JPEG 合计 **11,323,780 字节**（10.80 MiB）。原创 SVG 另占 **3,299 字节**；媒体合计 **11,327,079 字节**。

## 每张海报来源与校验

### castle — Castle in the Sky (1986)

- 文件：`castle.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/castle-in-the-sky/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_CSTL_Poster_27x40_Web.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`a24573b261d9e72152db0b7224b9a02606fba5bf5668c5142bb7fa9fb494efcb`
- 输出 SHA-256：`a24573b261d9e72152db0b7224b9a02606fba5bf5668c5142bb7fa9fb494efcb`
- 选择说明：The API-linked TMDB original is 960 × 1440; the official distributor poster provides 1200 × 1756 without upscaling.

### spirited — Spirited Away (2001)

- 文件：`spirited.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/dc2e6bd1-8156-4886-adff-b39e6043af0c
- 下载原图 URL：https://image.tmdb.org/t/p/original/39wmItIWsg5sZMyRUHLkWBcuVCM.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`a7e620806d15ac52665d61a1497ac152ba1f322da5ddd73f9c45ab945ac5d275`
- 输出 SHA-256：`f5a6e744ff1e1e2f5f4c553f2e7539ad3b93fabdb702b53d6c1abdbe2ae689b6`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### howl — Howl's Moving Castle (2004)

- 文件：`howl.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/howls-moving-castle/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_HOWL_Poster_27x402.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`e707f8c99aa30a422d8f309676a837011f8c0c8fe4340b21fff91f8f478b0f74`
- 输出 SHA-256：`e707f8c99aa30a422d8f309676a837011f8c0c8fe4340b21fff91f8f478b0f74`
- 选择说明：The API-linked TMDB original could not be retrieved due to repeated TLS connection resets (curl 35); the official distributor poster was used.

### totoro — My Neighbor Totoro (1988)

- 文件：`totoro.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/58611129-2dbc-4a81-a72f-77ddfc1b1b49
- 下载原图 URL：https://image.tmdb.org/t/p/original/rtGDOeG9LzoerkDGZF9dnVeLppL.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`6c70a92c47f962b5638679b952359af7a24c98918b0e035c90091ebc2b0c85e6`
- 输出 SHA-256：`3776447ab56cb4d3758e686db4e4af295a69be185b790c96c5dd07412d89c875`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### kiki — Kiki's Delivery Service (1989)

- 文件：`kiki.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/ea660b10-85c4-4ae3-8a5f-41cea3648e3e
- 下载原图 URL：https://image.tmdb.org/t/p/original/7nO5DUMnGUuXrA4r2h6ESOKQRrx.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`c32db194dd27f421a7cb54cbd1e7b7418b52ba25c693f7c9581ecd9ee1dd3564`
- 输出 SHA-256：`2040f8cfed1fabdee62f99692d89940cb67a8cf6386f4e8c111a63e321bccbae`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### mononoke — Princess Mononoke (1997)

- 文件：`mononoke.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/princess-mononoke/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/04/MONONOKE4K_4KPoster_2025-03-18-min.jpg
- 获取日期：2026-12-31
- 原图尺寸：1000 × 1463；输出尺寸：1000 × 1463。
- 原图 SHA-256：`5acd52f2b9dcac06162d704aeadeb143875fc72da8fb44613f10fcc89e8929b9`
- 输出 SHA-256：`5acd52f2b9dcac06162d704aeadeb143875fc72da8fb44613f10fcc89e8929b9`
- 选择说明：The API-linked TMDB original is 800 × 1200; the official distributor poster provides 1000 × 1463. This is the 2025 4K-restoration rerelease poster for the 1997 film; printed “4K” describes the film release, not the image pixel resolution.

### nausicaa — Nausicaä of the Valley of the Wind (1984)

- 文件：`nausicaa.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/nausicaa-of-the-valley-of-the-wind/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_NSCAA_Poster_27x40_Web.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`458d48bd5fddaddce4f6725dd05021c0983e8e482e01798a2a7a302e91d17d8f`
- 输出 SHA-256：`458d48bd5fddaddce4f6725dd05021c0983e8e482e01798a2a7a302e91d17d8f`
- 选择说明：The film is absent from the fetched Studio Ghibli API catalog; the official distributor poster was used.

### porco — Porco Rosso (1992)

- 文件：`porco.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/ebbb6b7c-945c-41ee-a792-de0e43191bd8
- 下载原图 URL：https://image.tmdb.org/t/p/original/byKAndF6KQSDpGxp1mTr23jPbYp.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`0c60d553296697010cd693c31e8dc4f67b1ba69263d5bcdbfa2a833fcd8ecac0`
- 输出 SHA-256：`5ba83dc3352a20552af685fae30439a39f7ed4d4f75e78285ad23fafd5b6873d`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### whisper — Whisper of the Heart (1995)

- 文件：`whisper.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/ff24da26-a969-4f0e-ba1e-a122ead6c6e3
- 下载原图 URL：https://image.tmdb.org/t/p/original/5E3Hvbu0bg38ouYf6chGftVGqZ7.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`edd9f433ee51650429cf179e92d7cb1a6eba205b8766429ad41301b281e5e4af`
- 输出 SHA-256：`971226d0407733d544b0a02448cf26a28461bca0629b21fb7cfeb4d9f4c3100f`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### ocean — Ocean Waves (1993)

- 文件：`ocean.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/ocean-waves/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_OWAV_Poster_27x40_01.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`9ccfb480df5f0cd8ef87f77325e2a07dcceb3bc04e57157627361b5fad379e71`
- 输出 SHA-256：`9ccfb480df5f0cd8ef87f77325e2a07dcceb3bc04e57157627361b5fad379e71`
- 选择说明：The film is absent from the fetched Studio Ghibli API catalog; the official distributor poster was used. The film year is 1993, not the later international/home-video release year.

### fireflies — Grave of the Fireflies (1988)

- 文件：`fireflies.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/12cfb892-aac0-4c5b-94af-521852e46d6a
- 下载原图 URL：https://image.tmdb.org/t/p/original/qG3RYlIVpTYclR9TYIsy8p7m7AT.jpg
- 获取日期：2026-12-31
- 原图尺寸：1500 × 2250；输出尺寸：1200 × 1800。
- 原图 SHA-256：`f1c4f6644df32a1936463abed3b9a398c28d9600bac8eedab32b4b29b93a4ffe`
- 输出 SHA-256：`cf3affe1550d68d5fa3e5fbbcc4254a1e88a39cc6c60e005d646cc6201174433`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### yesterday — Only Yesterday (1991)

- 文件：`yesterday.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/only-yesterday/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_ONYE_Poster_WEB.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`e7876c2b57be1ee9be53ddd65afb2617f164465a8d3bc96227dd02722cc89c4c`
- 输出 SHA-256：`e7876c2b57be1ee9be53ddd65afb2617f164465a8d3bc96227dd02722cc89c4c`
- 选择说明：The API-linked TMDB original was 500 × 750, below the minimum width; the full official distributor poster is used.

### pompoko — Pom Poko (1994)

- 文件：`pompoko.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/1b67aa9a-2e4a-45af-ac98-64d6ad15b16c
- 下载原图 URL：https://image.tmdb.org/t/p/original/kowo9E1e1JcWLXj9cCvAOFZcy5n.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`c44234fa78c24885c4da3d26100f3e25b9f678fa929c5d27f063f5a03d56595e`
- 输出 SHA-256：`4fd7b2672c5dd267347ccfe3fa7245d3e3259208d9362dd0f8212b70aa27045b`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### yamadas — My Neighbors the Yamadas (1999)

- 文件：`yamadas.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/45204234-adfd-45cb-a505-a8e7a676b114
- 下载原图 URL：https://image.tmdb.org/t/p/original/wTGuHmMIBBgKakY80J1D52VvQKI.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`d1dacdd32bb40b9e65522eb77b3b2788c6d3cec99f0dc15f62567032a968489a`
- 输出 SHA-256：`ed3f09a04abf659722f55822cc35d70a50b894aceb161996801a6d9baa47e685`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### cat_returns — The Cat Returns (2002)

- 文件：`cat_returns.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/the-cat-returns/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_TCR_Poster_27x40_Web_01.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`882815c562cfb73ef44c0c474aa9efc9f761addc4c8c90d6698d636b616c5019`
- 输出 SHA-256：`882815c562cfb73ef44c0c474aa9efc9f761addc4c8c90d6698d636b616c5019`
- 选择说明：The API-linked TMDB original suffered TLS connection resets; the full official distributor poster is used.

### earthsea — Tales from Earthsea (2006)

- 文件：`earthsea.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/112c1e67-726f-40b1-ac17-6974127bb9b9
- 下载原图 URL：https://image.tmdb.org/t/p/original/67yYwCPq7NbxSF6BIIXCMD34sY0.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`6a0ea50e25bc301c42e079d1d630a084485c137c2f3445cf84d6311095119bd5`
- 输出 SHA-256：`39c01d6d436bb75a178f43018dcc1f3734455febd3da29530cc0edd8d50286eb`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### ponyo — Ponyo (2008)

- 文件：`ponyo.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/ponyo/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_Ponyo_Poster_27x40_Web.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`a76f3dcf6b35d96ac8ad87e301757862efc5c4de9bd7156132b281d715fe8c3c`
- 输出 SHA-256：`a76f3dcf6b35d96ac8ad87e301757862efc5c4de9bd7156132b281d715fe8c3c`
- 选择说明：The API-linked TMDB original suffered TLS connection resets; the full official distributor poster is used.

### arrietty — Arrietty (2010)

- 文件：`arrietty.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/the-secret-world-of-arrietty/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2024/05/ARIET_4K-Poster_WEB_Dated.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1750；输出尺寸：1200 × 1750。
- 原图 SHA-256：`649187a9a2b0d9b881230f441ec1a7d288f928ca23cf07a8e50e6a643e3c3a0d`
- 输出 SHA-256：`649187a9a2b0d9b881230f441ec1a7d288f928ca23cf07a8e50e6a643e3c3a0d`
- 选择说明：The API-linked TMDB original was 800 × 1200, below the minimum width; the full official distributor poster is used. The title on the North American release poster is The Secret World of Arrietty; the original film year is 2010. The printed 4K refers to a film rerelease, not JPEG pixel resolution.

### poppy — From Up on Poppy Hill (2011)

- 文件：`poppy.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/45db04e4-304a-4933-9823-33f389e8d74d
- 下载原图 URL：https://image.tmdb.org/t/p/original/rRLYX4RZIyloHSJwvZKAhphAjiB.jpg
- 获取日期：2026-12-31
- 原图尺寸：1000 × 1500；输出尺寸：1000 × 1500。
- 原图 SHA-256：`154dccc663ab507df82c0ad85c39573776f00923183dbe4df5eecbedfa11089c`
- 输出 SHA-256：`154dccc663ab507df82c0ad85c39573776f00923183dbe4df5eecbedfa11089c`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### wind_rises — The Wind Rises (2013)

- 文件：`wind_rises.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/67405111-37a5-438f-81cc-4666af60c800
- 下载原图 URL：https://image.tmdb.org/t/p/original/jfwSexzlIzaOgxP9A8bTA6t8YYb.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`5d56046e419014c01ad7cdfedbf092c1e8735cc4d9da692de8e0fe9db0d8c572`
- 输出 SHA-256：`1402a33cb87793d9f36e1a1c0b9c1ed3f6c476d1c9bb1a8c6efe6f8fd3b1b24f`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### kaguya — The Tale of the Princess Kaguya (2013)

- 文件：`kaguya.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/the-tale-of-the-princess-kaguya/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2025/11/GHIBLI_KGYA_Poster_27x40_03.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1756；输出尺寸：1200 × 1756。
- 原图 SHA-256：`5bc4a27101652c2f10e10481e8f9b736fe4995ff8ed050b81821cf07e2f1a006`
- 输出 SHA-256：`5bc4a27101652c2f10e10481e8f9b736fe4995ff8ed050b81821cf07e2f1a006`
- 选择说明：The API-linked TMDB original suffered TLS connection resets; the full official distributor poster is used.

### marnie — When Marnie Was There (2014)

- 文件：`marnie.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/5fdfb320-2a02-49a7-94ff-5ca418cae602
- 下载原图 URL：https://image.tmdb.org/t/p/original/vug1dvDI1tSa60Z8qjCuUE7ntkO.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`b2c6b0d90e8942e65ee63fedbab02fe183d6573af9529c0cfc7b80aee78182db`
- 输出 SHA-256：`f9e7888030dbe92766bd13686344d8294dfe2d161556bd0ee4cea8a0a93921cf`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail.

### red_turtle — The Red Turtle (2016)

- 文件：`red_turtle.jpg`（电影海报）
- 来源：TMDB (English poster gallery)
- 影片 / 目录页面：https://www.themoviedb.org/movie/337703-la-tortue-rouge/images/posters?image_language=en
- 下载原图 URL：https://image.tmdb.org/t/p/original/939VdwAFKPHDLWXewWBu7o6oSxE.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`6dcc4ad00014537d54d1ac1b1e09320d21f6992a8661d260a71bbac89a46c217`
- 输出 SHA-256：`0f47b4530c329c4c96fd8003bffd353d6a49b0926f8b2b7527e9b289bebf9cb2`
- 选择说明：The API-linked original suffered TLS connection resets; a different complete English poster listed in the same film’s public TMDB poster gallery was downloaded at 2000 × 3000.

### earwig — Earwig and the Witch (2020)

- 文件：`earwig.jpg`（电影海报）
- 来源：TMDB (poster identified via Studio Ghibli API)
- 影片 / 目录页面：https://ghibliapi.vercel.app/films/790e0028-a31c-4626-a694-86b7a8cada40
- 下载原图 URL：https://image.tmdb.org/t/p/original/sJhFtY3eHuvvACaPpxpzdCLQqpQ.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 3000；输出尺寸：1200 × 1800。
- 原图 SHA-256：`26864ecdaf667297d4af52f289718d3b347f25847edea3ec021785a1d02f4dca`
- 输出 SHA-256：`3ca9c380de3c8ca3d05d504ed5154bd1fd9e014b01a9d364346ac5a8571dde9d`
- 选择说明：The filename matches the catalog image; the /original/ size is used instead of the catalog thumbnail. The catalog uses 2021 (theatrical release). Studio Ghibli’s official page explicitly identifies the film as 2020 and gives its first NHK broadcast as 2020-12-30; this record uses the original year 2020.
- 原始年份核对：https://www.ghibli.jp/works/aya/

### heron — The Boy and the Heron (2023)

- 文件：`heron.jpg`（电影海报）
- 来源：GKIDS (official film distributor)
- 影片 / 目录页面：https://gkids.com/films/the-boy-and-the-heron/
- 下载原图 URL：https://gkids.com/wp-content/uploads/2024/05/HERON_TheBoyAndTheHeron_Poster.jpg
- 获取日期：2026-12-31
- 原图尺寸：1500 × 2194；输出尺寸：1200 × 1755。
- 原图 SHA-256：`9dfb66c1bf2a9bbf718e298325b5f526d824913ab2ad32a7738a5d9801580528`
- 输出 SHA-256：`4005d5e80c6c1e567a63ddb1e88f21569fe4367ecdb35d6111691dec289a6932`
- 选择说明：The film is absent from the fetched Studio Ghibli API catalog; the official distributor poster is used.

### evangelion — The End of Evangelion (1997)

- 文件：`evangelion.jpg`（电影海报）
- 来源：TMDB (film page)
- 影片 / 目录页面：https://www.themoviedb.org/movie/18491
- 下载原图 URL：https://media.themoviedb.org/t/p/original/23xbAHURR9uASY1LtGxmjEupsZO.jpg
- 获取日期：2026-12-31
- 原图尺寸：2000 × 2924；输出尺寸：1200 × 1754。
- 原图 SHA-256：`16275601cb4a7f9d99ae02f14830f528fce2ef21cea6863f7ce484bbf2d1059f`
- 输出 SHA-256：`fa321a602c04e7ed6d4f23274b988dfb3b9d025112bad04444867d6f45708e52`
- 选择说明：The GKIDS poster original was 900 × 1317, below the minimum width; this full TMDB poster is 2000 × 2924. It advertises a 2026 Hong Kong festival rerelease of the 1997 film; 2026 is not the original film year.
- 对应曲目：Komm, süsser Tod

### legend1900 — The Legend of 1900 (1998)

- 文件：`legend1900.jpg`（电影海报）
- 来源：TMDB (film page)
- 影片 / 目录页面：https://www.themoviedb.org/movie/10376-la-leggenda-del-pianista-sull-oceano
- 下载原图 URL：https://media.themoviedb.org/t/p/original/bXk1kSDSiVPj06LtpESZK7C8HsL.jpg
- 获取日期：2026-12-31
- 原图尺寸：1200 × 1800；输出尺寸：1200 × 1800。
- 原图 SHA-256：`8c4f917e08a3b29d466e2c58da604277e88bf807e33177a80eb0399f8f20270c`
- 输出 SHA-256：`8c4f917e08a3b29d466e2c58da604277e88bf807e33177a80eb0399f8f20270c`
- 选择说明：The complete poster is linked from the public page for the 1998 film.
- 对应曲目：The Crave

### swordsman — Swordsman / 笑傲江湖 (1990)

- 文件：`swordsman.jpg`（电影海报）
- 来源：TMDB (Chinese poster gallery)
- 影片 / 目录页面：https://www.themoviedb.org/movie/18860/images/posters?image_language=zh
- 下载原图 URL：https://image.tmdb.org/t/p/original/h6RqEsYNG3e6N6uYui13r822bqL.jpg
- 获取日期：2026-12-31
- 原图尺寸：1000 × 1500；输出尺寸：1000 × 1500。
- 原图 SHA-256：`41f1ceb5840cd4b45aeca313057ea5aad8b0e34e97c477bf02550be0db61ffec`
- 输出 SHA-256：`41f1ceb5840cd4b45aeca313057ea5aad8b0e34e97c477bf02550be0db61ffec`
- 选择说明：The film page’s default poster was 690 × 1035. This complete 1000 × 1500 Chinese/English poster visibly features the original 1990 cast (including Sam Hui and Cecilia Yip) and the film title 笑傲江湖 / Swordsman.
- 对应曲目：沧海一声笑

## 梁祝：原创曲目封面

- 文件：`liangzhu.svg`，1200 × 1800 矢量画布；原创青色夜空、双蝶与琴弦意象，曲库标注「原创封面」。它不是商业专辑或电影海报，也不表示音频来自某张发行专辑。
- SHA-256：`a8f4b5e8a81ab78595970daa4d9078175eebd6b365d950cb551fdfcaa820f56b`。
- 未找到曲单可核验包含 **Butterfly Lovers / Liang Zhu / 梁祝**、且封面可可靠取得的 Richard Clayderman 专辑，因此采用原创封面。
- iTunes 检索得到的 **New Dream of Lovers (Bird & Butterfly Dream)** 不符合指定曲目；已核对 **New Era**（2003）公开完整曲单，也未找到指定曲目。
- 已核对的公开元数据：
  - https://itunes.apple.com/search?term=Richard+Clayderman+Butterfly+Lovers&entity=song&limit=25&country=us
  - https://itunes.apple.com/search?term=Richard+Clayderman+Liang+Zhu&entity=song&limit=100&country=hk
  - https://itunes.apple.com/search?term=Richard+Clayderman+Chinese+Garden&entity=album&limit=25&country=hk
  - https://itunes.apple.com/lookup?id=1452805709&entity=song&country=hk&limit=200
- MusicBrainz 查询返回 HTTP 503；Discogs、AllMusic 公共搜索返回 HTTP 403，未继续尝试受拒绝资源。

## 年份与回退说明

- `earwig` 使用 2020：吉卜力官网列明首次 NHK 播出为 2020-12-30；API 的 2021 对应后续院线发行。
- `mononoke` 与 `arrietty` 海报所印“4K”描述修复重映影片，不表示 JPEG 像素规格；实际尺寸以上表为准。
- `castle`、`mononoke`、`yesterday`、`arrietty`、`evangelion`、`swordsman` 的最初候选分辨率不足，已换成满足至少 1000 像素宽的完整海报。
- `howl`、`cat_returns`、`ponyo`、`kaguya`、`red_turtle` 的 API 原图取用遇到连接重置，已使用其他公开可靠原图。
- `nausicaa`、`ocean`、`heron` 未收录于本次 API 目录，采用 GKIDS 官方发行商海报。
- `evangelion` → **The End of Evangelion (1997)** → **Komm, süsser Tod**。
- `legend1900` → **The Legend of 1900 (1998)** → **The Crave**。
- `swordsman` → **Swordsman / 笑傲江湖 (1990)** → **沧海一声笑**。
