# Cloud Isles Leap · 云岛跃迁

An offline Elya Mini App: a hand-crafted cloud-sea platformer with eight original
isles, a small hooded traveler, moving rafts, spring bells, crumbling slabs,
lit checkpoints, optional glimmer routes and per-isle star records.

Import this complete directory into Elya. The entry is `index.html`; there is no
server, installation step, runtime download or third-party script.

## Controls

- `← →` or `A D` run; `Space`, `↑`, `W` or `Z` jumps. Hold jump for a higher leap.
- The on-screen arrow pad and jump button support holding and multi-touch.
- `R` returns to the latest checkpoint; `Esc` or `P` pauses.
- `Enter` confirms the primary action on the title, pause and result screens.
- Drag the title bar to move the window. The play area only receives game input.

Losing focus, hiding the window, or a system pause automatically pauses the run.
Reopening a paused game asks the player to resume before time continues.

## Structure of the journey

| Isle | Name | Introduces |
| --- | --- | --- |
| 1 | First Light · 微光起步 | running, jumping, gaps |
| 2 | Drifting Steps · 浮屿轻踪 | horizontal and vertical stone rafts |
| 3 | Bellspring · 风铃跃点 | springs and high routes |
| 4 | Fading Path · 褪色长阶 | crumbling slabs |
| 5 | Beacon Gallery · 灯塔回廊 | checkpoints and vertical climbing |
| 6 | Thornwind Pass · 荆棘风道 | spike runs and patrolling saws |
| 7 | Between Bridges · 双桥之间 | alternating lifts and a detour |
| 8 | The Far Sky · 云海尽头 | every mechanic joined together |

Each isle has three glimmers, one optional route and a par time. A completion
earns one star; gathering all three glimmers earns another; arriving within par
time earns the third. Best stars, best time and fewest falls are kept per isle.

## Physics and level integrity

The simulation runs at a fixed 1/120 s step with clamped frame time. Collision
is axis-separated against a tile grid, one-way ledges, kinematic rafts and
crumbling slabs; moving platforms carry the traveler exactly. Jumping includes
coyote time (0.10 s), an input buffer (0.12 s), variable jump height and a
terminal fall speed capped below the tunnelling threshold.

`tools/level-audit.mjs` drives the real physics to search every reachable
standing position for each isle, including riding moving rafts, and asserts that
the goal and all three glimmers can be reached. `npm run audit:levels` prints the
report; `--map` prints an ASCII layout of each isle.

## Runtime and persistence

- Public protocol: `web-embedded-v2`.
- Skill revision: `4e034492bc179163a8225de767e690f4375488d8`.
- Skill source: https://github.com/wendyLoverQ/elya-mini-app-skill
- Fixed viewport: 600 × 720; host visual scale 0.7–1.5 using the wheel gesture.
- Storage scope: `instance`; no optional permissions, no network access.
- `window.elyaPet.storage` holds one compressed snapshot with per-isle stars,
  best time, fewest falls, glimmer count, last isle and completed runs. Writes
  are serialized, failures stay visible with a retry action, and dispose performs
  a final flush when needed.
- A missing key starts a fresh journey. Read failures block the game instead of
  overwriting the archive; clearing progress requires an explicit confirmation.
- No `localStorage`, filesystem access, host internals or replacement handshake.

The preview is a rendered representation of the game window, not a screenshot of
a running Elya instance.

`npm run check` validates the manifest, resource paths, element ids, both
interface languages, all eight isle layouts, the real-physics reachability
audit, physics regressions, save normalization and the preview file. Desktop
interaction and visual acceptance remain with the app owner.
