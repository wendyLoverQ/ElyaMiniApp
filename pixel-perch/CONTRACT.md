# Public contract

- Repository: https://github.com/wendyLoverQ/elya-mini-app-skill
- Revision: `c24d043e42261ad105cb75d1c53bb40c7d482c34`
- Contract: protocol v2, five permission categories, public `desktop` resource API,
  `desktop.importFiles`, `files.drag`, viewport-local `setBackdrop`, and declared
  HTTPS browser handoff through `system.openUrl`, shared `audio.spectrum`,
  HAP Alpha (`hap`) and VP9 Alpha (`webm`) conversion
- Required host source: Elya `2026.12.30.13.2766`

`sdk/elya-mini-app.d.ts` and both `schema/` files are copied from this revision.
The running host's capability catalog remains authoritative. Import success
does not establish runtime availability or functional verification.

Native desktop backdrops require macOS or Windows 11 build 22000+. The macOS
native module was compiled locally; the Windows native module has not been
compiled on a Windows toolchain in this delivery. No runtime or visual
verification was performed.

The macOS CoreAudio capture library is built with Core and requires OS System
Audio Recording access. The system mix is not isolated to the selected player.
No generated waveform substitutes for missing samples. Transparent conversion
preserves existing alpha; it does not remove backgrounds.
