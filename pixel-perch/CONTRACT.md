# Public contract

- Repository: https://github.com/wendyLoverQ/elya-mini-app-skill
- Revision: `45177b95a2a1e9c6319053770bdc673e96c90acd`
- Contract: protocol v2, five permission categories, public `desktop` resource API,
  `desktop.importFiles`, `files.drag`, and viewport-local `setBackdrop`
- Host source delivery: Elya `2026.12.29.24.2752`

`sdk/elya-mini-app.d.ts` and both `schema/` files are copied from this revision.
The running host's capability catalog remains authoritative. Import success
does not establish runtime availability or functional verification.

Native desktop backdrops require macOS or Windows 11 build 22000+. The macOS
native module was compiled locally; the Windows native module has not been
compiled on a Windows toolchain in this delivery. No runtime or visual
verification was performed.
