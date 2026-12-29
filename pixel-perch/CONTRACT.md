# Public contract

- Repository: https://github.com/wendyLoverQ/elya-mini-app-skill
- Revision: `49836c98cd7dbd44acd8959a0ad70783db5e8280`
- Contract: protocol v2, five permission categories, public `desktop` resource API,
  `desktop.importFiles`, `files.drag`, viewport-local `setBackdrop`, and declared
  HTTPS browser handoff through `system.openUrl`
- Host source delivery: Elya `2026.12.30.3.2756`

`sdk/elya-mini-app.d.ts` and both `schema/` files are copied from this revision.
The running host's capability catalog remains authoritative. Import success
does not establish runtime availability or functional verification.

Native desktop backdrops require macOS or Windows 11 build 22000+. The macOS
native module was compiled locally; the Windows native module has not been
compiled on a Windows toolchain in this delivery. No runtime or visual
verification was performed.
