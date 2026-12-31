# Sources and credits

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

30 MP3 sample notes, at minor-third intervals A0–C8, copied unchanged from:
https://github.com/Tonejs/audio/tree/master/salamander
https://tonejs.github.io/audio/salamander/

The original README/license is in `audio/SALAMANDER-LICENSE.txt`. This app
interpolates pitch between adjacent samples and controls amplitude from event
velocity. It includes one sampled velocity layer, not the full 16-layer soundfont.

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

The library cover is original programmatically drawn keyboard artwork, generated
by `scripts/prepare_assets.py`. It is the actual package preview, not a fallback.
