# Sources and credits

## Earwig and the Witch opening · Domaeno complete piano arrangement · 1.0.42

Satoshi Takebe, arranged by Domaeno. Author page: https://domaeno.com/synthesia/aya-majyo/ ; public download: https://domaeno.com/download/aya-majyo/?wpdmdl=1218 . Four-page PDF, downloaded without purchase or login. SHA-256: `f7105aaec541cedb976dd50cf963f82cfc4efe15b8d1c3037abde8e58ce424e8`. All 1,069 printed heads, 65 bars, 14 triplets and 64 tie segments are accounted for; 61 ties produce 1,008 attacks. Printed quarter=155 gives 100.645 seconds. Original piano staves and clef changes are preserved.

The author warns that the post-intro glissando notation is unusual. Bar 12 retains all sixteen printed sixty-fourth notes, accidental spellings and highest A-sharp7 without guessed corrections, omissions or octave folding. Printed staccato marks are saved in MusicXML; playback uses written durations and fixed velocity 76, without invented articulation ratios, pedal or expression. Private local use only; not an official composer edition. No audition was performed.

## Fine On The Outside · Sonygor complete piano arrangement · 1.0.41

Priscilla Ahn, arranged by Sonygor. Author page: https://sonygor.blogspot.com/2015/04/6-fine-on-outside-priscilla-ahn-piano.html ; public PDF: https://drive.google.com/file/d/0B_-xHdXR6LENUktNbklQX0lCbE0/view?usp=sharing . Downloaded without login or purchase. The five-page 206-bar A-major 6/8 edition has 1,611 noteheads; 215 ties produce 1,396 attacks. All glyphs, accidentals and 234 tie segments retain PDF references. Source SHA-256: `7de08b8bf462b316644a22c27e22c34b8aa238908501aad880601b6eef29c13a`.

The printed score supplies no numerical tempo or dynamics. Quarter=100 and velocity=76 are declared rendering settings, not an original performance; duration 370.8 seconds. No pedal or expressive timing was invented. PDF, transcription, MusicXML and generated MIDI are bundled for the requested private local use. No official/composer-edition claim, audition, purchase or public publication.

## Ghibli additions and original typography covers · 1.0.40

Four published piano arrangements from Everyone Piano: [Arrietty’s Song / 1888](https://www.everyonepiano.cn/Music-1888.html), [Memory of Life / 16501](https://www.everyonepiano.cn/Music-16501.html) (Rain), [Spinning Globe / 15581](https://www.everyonepiano.cn/Music-15581.html) (Chor D), and [Ponyo theme / 399](https://www.everyonepiano.cn/Music-399.html). Arrietty and Ponyo arrangements are uncredited. The composers are Cécile Corbel / Simon Caby, Kazumi Nikaido, Kenshi Yonezu, and Joe Hisaishi respectively. Original EOP files and all 20 printed pages are archived with hashes and download URLs in `sources/ghibli/`.

The importer preserves attack/release milliseconds, source velocity and authored hand assignments, removing only the empty two-second recorder lead-in. Per-group transpositions and Arrietty’s B-flat / E-flat changes are verified against the printed pages. Ponyo is a complete 42-bar printed arrangement lasting 77 seconds and is explicitly labeled a short edition. One unmapped scan-0 note is assigned left-hand D-flat4 from page 2, bar 23, beat 4, retaining its exact event timing and velocity 88. This repair is recorded in `ponyo_theme-import.json`. No pedal events, extra repetitions or performance dynamics were invented. These are published arrangements, not certified official editions; no audition was performed.

InuYasha and Naruto have distinct original typographic cover layouts made with local HTML/CSS and system fonts: forest green / vermilion and amber / ink. They are labeled original artwork, not official posters. The mandated text-to-image endpoint returned identical unrelated cached images for both prompts; those outputs were rejected and are not packaged.

## InuYasha and Naruto piano arrangements · 1.0.39

Eight credited solo-piano editions from Ichigo's, with 34 pages of complete companion PDFs, are archived under `sources/anime/`. Every source MIDI is retained byte-for-byte. Download URLs, SHA-256 hashes, candidates rejected during comparison, and selection limitations are in `sources/anime/selection.json` and [ANIME_SOURCES.md](ANIME_SOURCES.md). No official-edition or original-soundtrack certification is claimed. These resources follow the site's private personal-use terms at https://ichigos.com/legal; this local import does not grant Workshop redistribution rights.

InuYasha: Edwin Ross Quantrall / Affections Touching Across Time I (1097), W. C. Schleicher / Every Heart (1226), R. / Dearest acoustic piano version (722), KitsuneSqueak on the page and Emily in the PDF / To Love's End (997). Naruto: Michael Hoang / Sadness and Sorrow (1438), Prinsen Kaos / Wind (1669), Pheonix786 / The Rising Fighting Spirit (1678), creeperkabuto / Senya updated version (3455).

Wind is by Akeboshi; its source PDF incorrectly attributes it to the Naruto soundtrack composer. The original PDF is preserved and the displayed composer corrected. Affections' paper score marks 72 BPM while its MIDI settles at 70; the supplied MIDI tempo is retained. Senya retains the upper/lower piano tracks. All other selected MIDI files merge the staves; the app explicitly uses pitch registers and does not claim authored hands. Original note velocities, controls and tempo changes are preserved.

The InuYasha and Naruto entries use CSS typography covers, not anime posters or downloaded placeholder images.

## Published piano replacements · 1.0.38

- **Tonari no Totoro** — Joe Hisaishi; Everyone Piano 5916, piano arranger uncredited. https://www.everyonepiano.com/Music-5916.html. Four complete printed pages; 1,161 recorded notes, 187.95 seconds.
- **Sayonara no Natsu** — Koichi Sakata; printed credit **bird**, Everyone Piano 8617. https://www.everyonepiano.com/Music-8617.html. Seven complete printed pages; 1,587 recorded notes, 330.620998 seconds.

These replace the ensemble reduction and flute-only melody listed in the historical sections below. Original publicly downloadable EOP files, source URLs, hashes, printed pages and event audits are in `sources/ghibli/`. Previous playback exports and audits are in `sources/ghibli/replaced/`. Event timing, touch velocity and authored hands are preserved. Only the two-second recording lead-in is removed; Sayonara's two written opening rests remain. Its normalized C keyboard pitches are transposed +7 to match the G-key printed score. No pedal or expressive tempo curve was invented.

These are published piano arrangements, not verified official/composer editions or soundtrack recordings. Public availability does not establish redistribution rights; this delivery is for the requested private local app. Desktop listening acceptance has not been performed.

## Canghai beginner arrangement · 1.0.33

**A Laugh in the Sea / 沧海一声笑**, composed by **James Wong (黄霑)**.
This new beginner edition is an editorial arrangement prepared for 吉卜力钢琴室,
based on the melody in the archived Lin Wenxin / mac6868 reference score:
https://www.everyonepiano.com/Music-11020.html.

The easy edition starts directly with the theme, uses 20 bars at **64 BPM**
(**75 seconds**), with **122 right-hand notes and 34 left-hand notes**. Melody
notes are lowered one octave; grace notes, sixteenth-note figures, repeated
preludes, dense chords and fast ending runs are removed or simplified. The left
hand plays one or two single bass notes per bar. Straight eighth-note rhythm,
velocities 84/60 and short release gaps are editorial practice choices, not the
source performance. No pedal is added.

`scores/canghai_easy.json`, `.mid` and `.musicxml` are generated by
`scripts/prepare_canghai_easy.py`. `sources/canghai-easy-arrangement.json` records
the written notes, bar choices, transformations and reference hashes. The
original `canghai.json`, original MIDI and its saved-score revision are unchanged.
The new library entry is explicitly marked as an easy arrangement, not a newly
found published MIDI. Underlying composition/reference rights are unchanged.

## Verified film-used repertoire · 1.0.27

These additions are existing works actually used in the films, rendered from
independent piano editions. They are not presented as original Ghibli compositions
or the exact movie performances. Evidence and access status are in `SCORE_SOURCES.md`.

### Home, Sweet Home / Grave of the Fireflies

Composed by **Henry Rowley Bishop**, words by John Howard Payne. The film's music
section identifies the song, sung by Amelita Galli-Curci:
https://en.wikipedia.org/wiki/Grave_of_the_Fireflies.
The independent voice-and-piano edition is maintained/typeset by **Stan Sanderson**:
https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=435.
MIDI: https://www.mutopiaproject.org/ftp/BishopHR/homeshome/homeshome.mid.
The piece page places the edition in the Public Domain; the repository header
uses CC0-1.0. Source MIDI SHA-256:
`f5f7e4a7f59bf3f6890ec25b3f25d0a2c938cc84a1dfb0f55ab6fc1ac5d995f7`.

The MIDI has 404 source notes: 75 vocal, 140 upper piano and 189 lower piano.
Runtime selects only the authored piano tracks 5 and 6 (**329 notes, 63.999936 s**).
The independent vocal part is omitted: 74 attacks are simultaneous same-pitch
piano attacks; its remaining attack lies inside an already held piano note of
the same pitch. No missing melody notes or accompaniment are invented. The
original MIDI including the vocal track is archived byte-for-byte, and the
selected/omitted track counts are in its audit.

### Nocturne in B-flat minor, Op.9 No.1 / My Neighbors the Yamadas

Composed by **Frédéric Chopin**, typeset/maintained by **Benjamin D. Esham**.
Film use: https://ja.wikipedia.org/wiki/ホーホケキョ_となりの山田くん.
Edition: https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=582.
MIDI: https://www.mutopiaproject.org/ftp/ChopinFF/O9/nocturne_in_b-flat_minor/nocturne_in_b-flat_minor.mid.
The composition is public domain. The downloadable edition page states
**Creative Commons Attribution-ShareAlike 2.5**:
https://creativecommons.org/licenses/by-sa/2.5/.
The current LilyPond repository has a newer license header; this package credits
the downloaded web edition under the page's stated 2.5 license.
Source MIDI SHA-256:
`97194fec7586ca37280a3a5641db96f09f515c8358ccba9a9dd6a0f427ff9330`.

**1,714 notes, 264.310151 seconds**, authored upper/lower piano tracks, B-flat minor.
The file uses a constant attack velocity of 127; it is preserved and labelled in
the UI, rather than silently adding invented humanization. Timing, source CC7
levels and CC64 sustain are retained. The full independent piano edition is
played; this is not a claim to reproduce the film's excerpt or recording.

Current coverage: **31 pieces in the Ghibli-film group across 19 of 25 films**,
35 overall, including these independently composed film-used works. Six films
remain unimported; no conclusion is drawn that their sheet music does not exist.

## Published-score transcriptions · 1.0.26

Two PDF-only entries are now transcribed rather than treated as absent music:

- **Teru's Song / Tales from Earthsea** — composed by **Hiroko Taniyama**, piano
  transcription credited to **Musicman**: https://ichigos.com/sheets/859#s3660.
  Original: `sources/ghibli/teru_song-ichigos-3660.pdf`, SHA-256
  `41782d6bee304277f503997ec0018c69be0d79e67b0329f07d398fb5b4f61fb1`.
  All 341 written noteheads are matched to their PDF vector outlines and staff
  positions. Rhythms, voices, accidentals and ties are transcribed from the page.
  Its 26 written bars expand to 42 performed bars by repeating bars 9–24 once:
  606 merged sounding events, 174 quarter-note beats, **75 BPM / 139.2 seconds**.
  The 6/4 bars and right/left piano staves remain distinct; overlapping inner
  right-hand voices have separate MIDI channels to preserve their note releases.

- **Journey (Dreamy Flight) / The Wind Rises** — composed by **Joe Hisaishi**,
  right-hand transcription credited to **Oasiks**:
  https://ichigos.com/sheets/736#s3147. The PDF prints the composer's surname as
  “Hisaichi”; the stored credit uses Hisaishi and records the printed form.
  Original: `sources/ghibli/journey_flight-ichigos-3147.pdf`, SHA-256
  `42e4f078fe74822229f7c5b669182fc8ffee1d449147d216044dbdc6eaeafa68`.
  58 bars, 284 written noteheads and six rests; 43 same-pitch ties merge into
  **241 sounding events, 232 beats, 80 BPM / 174 seconds**. Accidentals reset by
  bar, and the two-sharp key signature is retained. No left accompaniment is added.

These are newly generated MIDI transcriptions of published scores, not original
performance MIDI downloads. The UI distinguishes a piano-score transcription
from a right-hand-only score. Written-note positions, tie links, dynamics and
qualitative instructions are archived in `sources/ghibli/*-transcription.json`;
editable counterparts are `scores/teru_song.musicxml` and
`scores/journey_flight.musicxml`.

Teru's printed dynamics are rendered as velocities mp=60, mf=76, f=96, p=48,
with stated attack-velocity ramps for its hairpins. Journey uses mf=80, p=52,
mp=64. These are editorial rendering choices, not measured performance values.
Fermatas, ritardando, Largo, accelerando and Journey's three approach ornaments
have no exact numerical duration/curve in the PDF. Their annotations are retained;
mechanical playback stays at the printed numerical tempo rather than inventing a
recording-specific timing map. MusicXML preserves the written repeat and ties.

Regeneration: `scripts/transcribe_teru.py` extracts the pinned PDF outline
positions and applies the documented per-bar transcription;
`scripts/prepare_sheet_scores.py` emits MusicXML/MIDI and passes the derived MIDI
through the existing piano-score importer. Source PDFs are isolated input data.
Offline Python dependencies (PyMuPDF and mido) are development tools, not runtime
app assets. The scores remain for the requested private local use under
https://ichigos.com/legal; this is not permission for public redistribution.

Current coverage: **29 Ghibli pieces across 17 of 25 films**, 33 pieces overall.
See `GHIBLI_COVERAGE.md` for the eight remaining gaps.

## Complete feature catalog and additional editions · 1.0.25

The film catalog follows https://www.ghibli.jp/works/: 25 feature-length works,
including Nausicaa, Ocean Waves and Earwig and the Witch; shorts/music videos are
outside this count. All 25 have posters. Music currently covers 15 films with
27 pieces (31 pieces including the other four works), not the entire soundtrack
catalog. Missing-film entries remain visibly marked. See `GHIBLI_COVERAGE.md`.

Seven new source files, all preserved byte-for-byte in `sources/ghibli/` and
`scores/`, with per-note source audits:

| Piece / film | Composer | Published credit / source | Notes | Source duration | Edition |
| --- | --- | --- | ---: | ---: | --- |
| One Summer's Day / Spirited Away | Joe Hisaishi | Uncredited; public input MIDI, repository below | 1,419 | 312.278125 s | Piano input; source key signature absent |
| The Promise of the World / Howl | Youmi Kimura | Uncredited; public input MIDI, repository below | 1,222 | 350.369792 s | Piano input; source key signature absent |
| Ponyo Waltz / Ponyo | Joe Hisaishi | Uncredited; public input MIDI, repository below | 1,028 | 175.901042 s | Waltz, **not** the Ponyo title theme; key signature absent |
| The Rose / Only Yesterday | Amanda McBroom | Uncredited; https://ichigos.com/sheets/61#s791 | 634 | 147.156372 s | Published piano edition; completeness not independently established |
| Itsudemo Dareka Ga / Pom Poko | 紅龍 (Koryu) | Uncredited; https://ichigos.com/sheets/68#s797 | 301 | 81.995605 s | Piano short edition |
| Become the Wind / The Cat Returns | Ayano Tsuji | Curry Wu; https://ichigos.com/sheets/140#s983 | 909 | 86.250458 s | Short soprano/mandolin ensemble replayed on piano |
| Sayonara no Natsu / From Up on Poppy Hill | Koichi Sakata | Uncredited; https://bitmidi.com/from-up-on-poppy-hill-sayonara-no-natsu-mid | 214 | 117.640023 s | Single flute melody replayed on piano, without invented accompaniment |

The first three files are the existing `data/` inputs in
https://github.com/GavinSLee/Ghibli-Computer-Generation/tree/1b2a25a9912057d75dece9c2e56a56b058d00b6b/data.
Files under `results/` were not used. The exact pinned source page and SHA-256 are
recorded in each audit; repository contributors are not presented as arrangers.
No original performance/arrangement author is identified in these MIDIs.

These three MIDIs omit key signatures. A neutral C notation key is used solely
for approximate display; every pitch remains unchanged, and the UI labels the
missing source key. Source tempo/time-signature events, physical note releases,
CC64 sustain and touch velocities are preserved. Track layouts do not identify
piano hands, so the existing lower/upper-register labels apply. No repeats,
humanization or accompaniment have been invented. The Poppy Hill melody retains
all 344 source tempo events. The Cat Returns page calls its instruments soprano
and mandolin; its MIDI programs are 53 and 24 (zero-based), retained in the
archived original although runtime uses the sampled piano.

The Ichigo's files remain subject to https://ichigos.com/legal. The repository
and BitMidi sources provide no identified grant to redistribute the underlying
music; they are included only for the requested private local app. This update
is not a Workshop publication. Additional missing-film searches and their
scope are summarized in `GHIBLI_COVERAGE.md`.

Artwork: 25 Ghibli posters and three other film posters are sourced in
`covers/SOURCES.md`. The four non-Ghibli pieces now have individual cover entries.
Butterfly Lovers uses the explicitly labelled original `covers/liangzhu.svg`,
not an unverified Clayderman album cover. The complete cover set is 28 downloaded
posters plus one original vector illustration, all packaged locally.

## Film poster cards · 1.0.24

Ten film posters are bundled locally under `covers/` for the requested film-card
library. `covers/SOURCES.md` records the exact source URLs, image dimensions and
rights information. The artwork remains copyrighted by its respective rights
holders; public image availability does not grant a redistribution license or
Workshop publication permission. The four other pieces use the app's existing
original piano preview rather than an unrelated film poster.

## Ghibli standards and per-song gain adaptation · 1.0.23

Eight more public editions were retrieved on 2026-12-31. The same private,
noncommercial source terms apply: https://ichigos.com/legal.

| Piece / film | Published credit | Source entry | Notes | MIDI duration | Edition |
| --- | --- | --- | --- | --- | --- |
| Tonari no Totoro | Sebastian Liao | https://ichigos.com/sheets/94 · 3319 | 1,409 | 215.002818 s | Piano + flute arrangement replayed on piano |
| Mononoke Hime | Uncredited | https://ichigos.com/sheets/p · 809 | 745 | 165.000000 s | Melody + piano arrangement replayed on piano |
| Country Roads / Whisper of the Heart | Uncredited | https://ichigos.com/sheets/w · 769 | 919 | 195.428376 s | Piano |
| Tori no Hito / Nausicaa | Uncredited | https://ichigos.com/sheets/n · 780 | 756 | 204.127808 s | Piano |
| Requiem / Nausicaa | Bill Medina | https://ichigos.com/sheets/n · 1294 | 2,693 | 349.513315 s | Advanced piano |
| Waltz of Chihiro | Curry Wu | https://ichigos.com/sheets/s · 982 | 362 | 75.999924 s | Short piano edition |
| Hare Tajitsu Ni / Kiki | Uncredited | https://ichigos.com/sheets/k · 729 | 502 | 147.115365 s | Piano |
| Ryuu no Shounen / Spirited Away | Uncredited | https://ichigos.com/sheets/s · 860 | 530 | 127.777650 s | Piano |

Joe Hisaishi composed these pieces except Country Roads, composed by John Denver,
Bill Danoff and Taffy Nivert. The library visibly labels the two ensemble-to-piano
versions and the short Waltz of Chihiro edition. Their original program changes
and files remain in the archived MIDIs; runtime plays the notes on the piano.
All new files have per-note source records and SHA-256 hashes in `sources/ghibli/`.

For all imported Ghibli tracks, physical MIDI note velocity now chooses the
recorded sample layer. MIDI CC7/CC11 values at note onset are stored separately
as `noteGains`; they scale main and release components without changing timbre
selection. Butterfly Lovers uses the same separation for its source CC7 data.
Original time coordinates and score revision IDs are retained, preserving saved
positions and loops. Its older flattened downloadable MIDI is kept for compatibility.

At 1.0.23, One Summer's Day, the Ponyo theme and The Promise of the World were
unresolved. Version 1.0.25 adds the longer public input MIDIs for One Summer's Day
and The Promise of the World, plus Ponyo Waltz as a separate piece. The Ponyo
title theme remains pending. The former 71-second ensemble excerpt stays excluded.

## More Ghibli piano pieces · 1.0.21

Eight additional piano MIDIs retrieved on 2026-12-31 from Ichigo's Sheet Music
for the same private local Mini App. All eight compositions are by Joe Hisaishi.

| Piece / film | Published credit | Page / entry | Notes | MIDI duration |
| --- | --- | --- | --- | --- |
| Kaze no Toori Michi / Totoro | Arranger not credited | https://ichigos.com/sheets/94 · 873 | 763 | 190.000000 s |
| Sanpo / Totoro | Arranger not credited | https://ichigos.com/sheets/94 · 874 | 723 | 152.000488 s |
| Umi no Mieru Gai / Kiki's Delivery Service | Arranger not credited | https://ichigos.com/sheets/k · 733 | 872 | 206.875610 s |
| Ashitaka to San (D-flat) / Princess Mononoke | Arranger not credited | https://ichigos.com/sheets/p · 803 | 826 | 178.420898 s |
| Kaze no Densetsu / Nausicaa | Arranger not credited | https://ichigos.com/sheets/n · 776 | 405 | 160.975540 s |
| Inochi no Namae / Spirited Away | JJ on the page; Rei in the MIDI copyright event | https://ichigos.com/sheets/s · 858 | 1,423 | 261.989583 s |
| The Sixth Station / Spirited Away | fugu-chan | https://ichigos.com/sheets/s · 1650 | 599 | 221.842731 s |
| The Bygone Days / Porco Rosso | LZawada | https://ichigos.com/sheets/p · 4861 | 1,769 | 268.669022 s |

Original files and per-note audit records are under `sources/ghibli/`; exported
MIDI downloads are byte-identical to those sources. The Bygone Days has separate
piano staff tracks, retained as right/left hands. The other seven have a single
piano track and are explicitly labeled as lower/upper registers split at middle C.
No author is invented where the source page supplies none. The E-minor key of
The Sixth Station is retained, with minor-key accidentals and numbered tonic
support in the notation view.

Timing, key-release/sounding-release separation and private-use terms are the
same as the 1.0.20 entries below. This update adds no public publication rights;
source terms remain https://ichigos.com/legal.

## Ghibli additions · 1.0.20

Retrieved on 2026-12-31 from Ichigo's Sheet Music for the requested private local
Mini App. These are attributed piano arrangements, not soundtrack recordings:

| Piece / film | Arranger | Source page / entry | Notes | MIDI duration |
| --- | --- | --- | --- | --- |
| Innocent / Castle in the Sky | musescore_guyze | https://ichigos.com/sheets/l · 3621 | 533 | 143.292046 s |
| Itsumo Nando Demo (Always With Me) / Spirited Away | W. C. Schleicher | https://ichigos.com/sheets/s · 1072 | 1,053 | 208.457572 s |
| Merry-Go-Round of Life / Howl's Moving Castle | musescore_guyze | https://ichigos.com/sheets/h · 3624 | 2,488 | 274.988752 s |

Joe Hisaishi composed Innocent and Merry-Go-Round of Life; Youmi Kimura composed
Itsumo Nando Demo. Original MIDI files are stored under `sources/ghibli/`, and
`scores/castle.mid`, `scores/always.mid`, `scores/howl.mid` are byte-identical copies.
Per-source SHA-256, raw notes, tick resolution, tempo events, controllers and
hand mapping are recorded in the adjacent `*-import.json` files.

The two musescore_guyze files retain their authored right/left piano tracks.
W. C. Schleicher's file has one piano track with no authored hand labels: it is
explicitly presented as lower/upper registers split at middle C. No notes are
transposed, repeated or assigned invented tempo curves. Source CC64 releases
extend sounding tails while the original key releases remain available to the
keyboard/notation display. As of 1.0.23, channel volume/expression at attack is
stored separately from sample-selection velocity. Only notation meter/key boundaries are rounded to 1/24 beat;
source note and tempo positions remain unchanged.

Source terms: https://ichigos.com/legal. Keep these downloads for private,
noncommercial use. No permission for public redistribution of these arrangements
is asserted, and this local update is not a Workshop publication. No printed
PDF/MUS/GIF downloads are redistributed here. The app generates approximate
notation from the MIDI rather than claiming to reproduce a printed edition.

## Piano sources · 1.0.18

Three scores were redone from existing piano sheets and their accompanying
performances. **Komm, süsser Tod and Butterfly Lovers remain unresolved legacy
scores, not completed replacements.** Their old files are preserved, and the
selector/help explicitly identify that status. No soundtrack or rendered song
audio is bundled; playback triggers individual piano samples in real time.
Synchronized notation is approximate engraving, not the printed source pages.

### Ocean Waves / 海がきこえる / 海潮之声

Composer **Shigeru Nagata**. Public piano transcription published by **Aquaral**:
https://aquaralss.blogspot.com/2014/10/download-ocean-waves-piano-solo-sheet.html
Original files: `sources/ocean-aquaral.mid` and `sources/ocean-aquaral.pdf`.

All 1,501 notes, authored hands, velocities, attacks/releases, key changes and
meter changes are retained. The sole source tempo is **731706 microseconds per
quarter note**, about 82 BPM. Playback ends at **250.333391 seconds (4:10.33)**;
the original MIDI file including its end marker lasts 250.334915 seconds.
Its 86 measures and G/B-flat/G, 4/4–2/4–4/4 changes are unchanged.

Version 1.0.18 **removes the former 820 recording-alignment anchors**. No recording
time stretching, invented tempo curve or duration target is applied.
`scores/ocean.mid` is byte-identical to the source. Per-note records, the source
hash and original tempo are in `sources/ocean-import.json`.
The unused `ocean-timing.json` remains only as a historical record.

### The Crave · Everyone Piano Music-1794

Composer **Ferdinand “Jelly Roll” Morton**.
Published title: *The Crave-海上钢琴师插曲爵士版*.
https://www.everyonepiano.com/Music-1794.html
Four published sheets:
https://www.everyonepiano.com/Stave-1794-1.html
through https://www.everyonepiano.com/Stave-1794-4.html

The accompanying public EOP 2.01 file is
`sources/crave-everyonepiano-1794.eop`.
SHA-256: `c9772f9a627a623f1aab2e58207388227ae1573a6771629391942b8f4da91f3f`.
Sheets: `sources/crave-1794-reference-1.png` through `-4.png`.
The 68-measure score uses a one-flat signature (D minor). Its first left-hand
note is D4 (MIDI 62), and the opening right-hand chord is D5/F5 (74/77).
The EOP keyboard map stores A3/A4/C5 (57/69/72); **+5 semitones** restores the
printed pitches. This correction is based on the sheet, not a guessed key.

The file supplies 1,382 paired key presses, two of which have zero velocity.
Those silent strokes are paired with their own releases and omitted from
playback; **1,380 sounding notes**, 540 left / 840 right, remain.
The source's 140 BPM and millisecond timing are retained. Only its two-second
empty lead-in is removed. Final release: **116.092857 seconds (1:56.09)**.
No repeats, sustain or speed changes are added. This is the complete published
68-measure edition, not a claim to reproduce the film soundtrack recording.
It replaces the former Bill Edwards rendition and removes the pitch-register
partition; hands now come from the source itself.
`sources/crave-import.json` stores raw events, note provenance and sheet hashes.

### A Laugh in the Sea / 沧海一声笑 · 林文信版

Composer **James Wong (黄霑 / 黄沾)**. The score page credits **mac6868** and states
that it follows **Lin Wenxin (林文信)**:
https://www.everyonepiano.com/Music-11020.html
https://www.everyonepiano.com/Stave-11020-1.html
https://www.everyonepiano.com/Stave-11020-2.html

Original EOP 2.01: `sources/canghai-everyonepiano-11020.eop`.
SHA-256: `dc709154ee4d30315956eee7856f20e5c915c93a50b7b1563e9724d5902e64c6`.
Original sheets: `sources/canghai-11020-reference-1.png` and `-2.png`.
All **755 notes**, 321 left / 434 right, preserve the source pitches, hand
assignments, per-note velocities and millisecond timings. No transposition is
needed: the printed opening A2/A3/A4/C5/D5/E5 matches the EOP.
The 72 BPM header describes the notation grid; expressive timing stays in the
source milliseconds. The published repeat and ending are already in the EOP,
so the importer does not copy sections. Only the two-second empty lead-in is
removed. Final release: **158.323984 seconds (2:38.32)**, 48 approximate performed
measures. This replaces the older unnamed Music-255 performance.
`sources/canghai-import.json` records source events, provenance and sheet hashes.

### Unresolved legacy scores

- **Komm, süsser Tod** still uses the rejected AuraDj ensemble reduction from
  https://musescore.com/user/5048781/scores/3164791, archived from
  https://github.com/guchang233/muse-repo/blob/598b3bd7af96c34faff9a4b82b3c25cfd9e4b2dd/mscz/Komm%20Susser%20Tod%20(COMPLETE).mscz.
  It is **not an acceptable ready-made two-hand piano source for this redo**.
  Its existing files are retained until a suitable full piano source is obtained.
- **Butterfly Lovers** still uses the old three-minute Clayderman-style MIDI:
  https://github.com/luoshenshi/MidiEngine/blob/f2efba05c994d2a3d41a0984cdf50813af4657fe/app/src/main/assets/learning/Butterfly%20lovers.mid.
  `sources/liangzhu-piano.mid` is unchanged; the separate printed reference
  `sources/liangzhu-piano-reference.pdf` came from https://pianosnap.com/sheet/26015-liang-zhu-the-butterfly-lovers-piano.
  The requested Wu Yili/Piano3D performance is identified at
  https://www.midishow.com/midi/205719.html (9:51, 4,561 notes), also shown by its
  uploader at https://www.bilibili.com/video/BV1jhY7eHE37/.
  **That MIDI has not been downloaded or installed.** No short score is passed
  off as that edition.

Historical Bill Edwards MIDI, old Everyone Piano sources, orchestra scores and
timing audits remain archived but do not supply the three corrected tracks.
`scripts/prepare_assets.py --scores-only` now regenerates only Ocean Waves,
The Crave and A Laugh in the Sea. The unresolved tracks are not regenerated.

Retrieved on 2026-12-30 for the requested personal Mini App. No license grant
for public redistribution of these compositions/transcriptions was found.
Software/sample licenses below do not cover the scores.
Static integrity/schema checks are separate from musical acceptance; no
desktop audition or claim of note-perfect recording reproduction is made.

## Piano instrument

**Salamander Grand Piano**, Yamaha C5, by **Alexander Holm**.
License: **Creative Commons Attribution 3.0**.
https://creativecommons.org/licenses/by/3.0/

Version 1.0.22 uses the full **Salamander Grand Piano V3** sample set from:
https://github.com/sfzinstruments/SalamanderGrandPiano
Pinned revision: `3382bf9496bba2486f5ab0de55a264d1dfc38404`.
Recordings: Alexander Holm. SFZ mapping reconstruction: kinwie.
Retuned mapping: Markus Fiedler, as recorded in the upstream SFZ.

The package contains **641 stereo samples**: 480 main samples (30 root pitches
at each of 16 recorded velocity layers), 88 chromatic hammer releases, 69
string-resonance releases and four pedal on/off samples. The upstream velocity
zones, note-specific start offsets, retuning cents, auxiliary gains and decay
values are preserved in `audio/samples.json`. Adjacent keys still use pitch
transposition, but now select the correct recorded velocity layer.

Source FLAC files are converted to 44.1 kHz stereo MP3 VBR quality 2, without
per-layer normalization. Main-note source start offsets are trimmed and receive
a 1 ms de-click fade. The converted samples total 81,335,772 bytes. SHA-256 hashes
of each source and converted file, mapping revision and conversion details are
in `audio/salamander/source.json`; upstream mapping files are retained under
`audio/salamander/mapping/`. Full license: `audio/salamander/LICENSE`.
Upstream documentation: `audio/salamander/UPSTREAM-README.md`.

The Web Audio implementation is an adaptation, not a complete SFZ engine:
original key release triggers the recorded release components; main notes decay
at sounding release, with longer releases for undamped upper keys. Manual sustain
holds released notes, supports a short re-pedal catch window, and triggers the
recorded pedal samples. Automatic pieces retain their source note/pedal timing;
manual pedal noises are not invented for scores without pedal events. Natural
song completion lets already-scheduled releases finish. Quiet MIDI sources
remain quiet; no humanization or extra velocity variation is invented.

Assets are loaded from the package with a three-second lookahead. Idle decoded
PCM has a 192 MiB LRU budget; active voices and lookahead samples are separately
pinned until no longer needed. A cache miss pauses preparation rather than
substituting a different layer or silently skipping an attack.

The former single-layer Tone.js samples are historical:
https://github.com/Tonejs/audio/tree/master/salamander
https://tonejs.github.io/audio/salamander/
Their original README/license is retained in `audio/SALAMANDER-LICENSE.txt`.

## Notation renderer

**VexFlow 4.2.5**, Copyright Mohit Muthanna Cheppudira and contributors, **MIT**.
https://github.com/0xfe/vexflow
The bundled distribution includes its notation font data.
License: `vendor/VEXFLOW-LICENSE.txt`.

## Design reference and host contract

Synthesia's piano-roll / falling-note presentation, colored registers, speed
control and notation informed the interaction design: https://www.synthesiagame.com/

### Hollow neon visual recreation · 1.0.15 (current)

Visual reference chosen by the user: the **right-hand hollow neon notes** in
Embers' official home illustration, https://embers.app/img/home_bg.png
(product site: https://embers.app/). Its closed-source renderer was not obtained
or ported. The reference image is not bundled as an app asset.

`src/shaders/neon.vert`, `src/shaders/neon.frag` and `src/neon-effects.js` are our
own procedural implementation: rounded distance-field outlines with transparent
interiors, a vertical cyan/ice-blue/violet gradient, exterior halos, a fine strike
line and deterministic curling sparks. Premultiplied alpha preserves the desktop
background; no reference backdrop, image textures or texture upload is used.
Automatic emission follows score seconds and playback speed; manual emission
starts only after the piano voice starts. Effects are bounded and reset on
transport discontinuities. Reduce Motion suppresses sparks.

The existing Zenith-derived keyboard offsets remain shared by notes and DOM
keys. The old Zenith textures/palette/shaders and MIDIVisualizer renderer below
are retained only as attributed historical files. This recreates the selected
appearance; it is not a source-identical Embers implementation or a claim of
completed desktop visual acceptance.

### Zenith Textured source port · 1.0.14 (historical; keyboard geometry retained)

The notes below describe 1.0.14. In 1.0.15 only `keyboardLayout` / `isBlack` are
used from this port; its note textures, palette and rendering path are inactive.

**Zenith MIDI / Textured**, copyright (C) 2020 **Arduano**, DBAD 1.1.
Pinned revision: `36f8ba3c06a6b26b9616f31a6d973d0d676e2747`.
https://github.com/arduano/Zenith-MIDI/tree/36f8ba3c06a6b26b9616f31a6d973d0d676e2747/TexturedRender

`vendor/zenith/source.json` records SHA-256 hashes for 12 unchanged upstream
files: Render.cs, Pack.cs, Settings.cs, the resource-pack settings loader and
XAML, plugin README, pack.json, note.png, noteEdge.png, the palette picker
C#/XAML, and the license. The original license is also present at the vendor root.
The two runtime PNGs are byte-for-byte copies of the default pack textures.

`scripts/port_zenith.py` extracts the normal vertex/fragment shaders from
Render.cs and changes only the GLSL version/precision, texture2D spelling and
float literal suffixes for GLSL ES 3.00. The texture-times-color fragment
equation and twelve-sampler dispatch are retained.

`src/zenith-textured.js` translates RenderFrame's separate white/black key
geometry, the 0.6 black width, 0.3/0.5 group offsets, and the note's middle and
two end-cap quads with their original UVs. Caps use the actual image aspect,
zero oversize and squeezeEndCaps=true. The sole note texture covers every
length, matching the loader's final maxSize=Infinity assignment. Whites render
before blacks. Texture sampling is NEAREST, with repeating middles and clamped
caps; alpha uses the original MAX blend equation.

The original Random.png HSV sequence (i × 0.12345f, full saturation/value),
System.Random shuffle and track/channel lookup are translated from the palette
picker. Its initially checked randomize control advances the seed to 1. The
score format exposes two piano registers, so these map to two tracks at channel
0; manual playing uses the upper register. No pitch-class rainbow is invented.

Host adaptations: C# arrays become WebGL triangle buffers; the existing piano
audio clock supplies seconds in place of MIDI ticks; the previous scroll speed
is retained; the viewport and 88/61 range come from the existing app. A scissor
at the DOM keyboard's top replaces the original drawn keyboard's occlusion.
The DOM keys retain their appearance and input handling while sharing the
original horizontal geometry and palette. Anonymous CORS texture loading,
transparent compositing and context-loss cleanup remain required by Elya.
This is the default Textured note renderer, not Zenith's Windows application
or an arbitrary third-party resource pack. No desktop visual acceptance was run.

### MIDIVisualizer source port · 1.0.11–1.0.13 (historical, inactive)

The files below remain as an attributed archive. The current renderer and
waterfall no longer import this state, shaders, flash atlas, particles or blur.
References below to renderer/visuals describe those earlier package versions.

Version 1.0.12 sets anonymous CORS before loading the three package PNGs.
Elya uses an opaque-origin sandbox and serves package assets with CORS headers;
the images must opt into CORS to remain origin-clean for WebGL texture upload.
The original shaders, textures and rendering parameters remain unchanged.

Version 1.0.11 replaces the previous partial renderer with the original note,
flash, particle and blur shaders and their original image assets from
**MIDIVisualizer**, copyright (c) 2020 **Simon Rodriguez**, **MIT**.
Pinned revision: `1c942137679bc1846fd278d1e57ff91c71e94b72`.
https://github.com/kosua20/MIDIVisualizer/tree/1c942137679bc1846fd278d1e57ff91c71e94b72

The following original files are preserved byte-for-byte; individual SHA-256
hashes and repository paths are recorded in `vendor/midivisualizer/source.json`:
- Five vertex/fragment shader pairs: `notes`, `flashes`, `particles`,
  `particlesblur`, `screenquad`, retained under `upstream/`.
- `resources/flash.png`: original 256×256 two-column/four-row animated atlas.
- `resources/particles.png`: original 337×24 particle trajectory data.
- `resources/noise.png`: original 256×256 turbulence data.

`scripts/port_midivisualizer.py` mechanically converts the original GLSL 330
syntax to GLSL ES 3.00: precision declarations, flattened interface blocks,
uniform defaults moved into JavaScript, and explicit float literals/casts.
It does not replace the note geometry, colors, texture sampling, particle
trajectories, flash composition or Gaussian blur with newly designed formulas.
The MIT notice is bundled alongside both shader versions and the images.

`src/midivisualizer-state.js` retains the values from `State::reset`:
major color `1.35 × (0.57, 0.19, 0.98)`, minor color at 0.8× that value,
major note width 0.9× white-key spacing, minor width at 0.8× major width,
main speed 0.5, corner radius `0.09 × 0.12`, edge width 0.1 and brightness 1.05.
The previous equal-width lanes, chromatic debug palette and custom color
controls have been removed. Colors above 1.0 reach the shaders unchanged.

`src/note-renderer.js` ports the host side of `Renderer.cpp` / `Viewer.cpp`:
128 indexed flash instances, the 15 fps atlas and default halo settings,
256 particles per system, original repeat/mipmap sampling, and the white
4×4 particle texture-array layer generated by `ResourcesManager`.
The original particle prepass uses double size and color scale 0.6, followed
by two separable five-tap Gaussian passes at attenuation 0.99. The final
order is blur → particles (color scale 1.6) → notes → additive flashes.
The default medium-quality prepass is half resolution; blur is full resolution.
Note blur remains disabled, matching the original default.

`src/visuals.js` adapts `MIDISceneFile`'s note instances, major/minor ordering,
256-system pool and particle duration `max(noteDuration × 2, noteDuration + 1.2)`
to the existing piano event timeline. Particle elapsed time retains the 0.25 s
head start and playback-speed divisor. Manual attacks use `MIDISceneLive`'s
10 s duration. New systems start at phase zero, as in the original scene.

Host adaptations are limited to GLSL/WebGL plumbing, the existing app's
keyboard boundary and 88/61-key range, sampled-piano timing, transparent
desktop compositing, lifecycle cleanup, a bounded idle blur tail, and the
system Reduced Motion preference. The UI, scores and instrument are the
existing Elya app; the C++ application itself is not bundled.
Shader compilation and source/assets checks do not constitute desktop visual
acceptance; no pixel-for-pixel visual verification has been performed.

Elya public Mini App authoring contract:
https://github.com/wendyLoverQ/elya-mini-app-skill
Revision: `c24d043e42261ad105cb75d1c53bb40c7d482c34`.

The official logo layer is preserved unchanged from
https://www.ghibli.jp/img/totoro.png, as linked on https://www.ghibli.jp/.
The website's https://www.ghibli.jp/css/cover.css specifies the #slide-ghibli
background as #109CEB. The package preview restores that background behind the
transparent layer, without cropping, resizing, recoloring or changing its text.
The source PNG and opaque preview are both 1200 × 800; separate hashes are in
`covers/LOGO_SOURCE.json`. The logo remains Studio Ghibli's property; this Mini App
is not an official studio release.
