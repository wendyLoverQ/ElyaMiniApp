# PixelPerch for Elya

A desktop island Mini App using Elya's public resource APIs. The app contains
the interface, business rules, history and tools; Elya owns native operations,
permissions, connections, quotas and cleanup. No executable or unrestricted
command interface is included. The library cover is the original PixelPerch
application icon. Original brand SVGs and Segoe Fluent control glyphs are bundled.

## Build and import

Run `npm ci`, `npm run build`, then `npm run check`. Import **`dist/`**, which
contains only runtime files. The author sources, copied public SDK and schema
are adjacent to it. Never import `node_modules` or the repository root.
Use `coverMode: "package"` in the CLI import request. `none` ignores the declared
preview and causes the library to display Elya's default cover.

The exact public SDK revision is recorded in `CONTRACT.md`. This version uses
native file transfer, polygon desktop backdrops, controlled external page
opening (`system.openUrl`), `audio.spectrum` and transparent conversion formats, requiring the corresponding
Elya host capabilities.
Older hosts are not adapted or silently supported. Static checks cover types,
manifest, paths and restricted source APIs; no runtime or visual checks were run.

## Use

Hover for **80 ms** or click to expand; leave for **150 ms** to collapse.
**Esc** collapses, and **Ctrl/Command+K** opens search. Drag the closed island
or unused space around the tab icons to move. Transparent corners and margins
use the island's actual contour for click-through. Scroll the icon strip to
switch panels. Display placement controls are in the control panel.
Resource settings control appearance, motion, history, status popups, feed URLs
and the auxiliary display ID. Choose **Appearance → Dark / Light** in the Mini App's
settings. Dark is the default; Elya saves the selection and applies changes
immediately to the island and its auxiliary windows.

The UI is rebuilt from upstream `c466f14` layout constants and reference images:
554×256 expanded with rounded corners, 172×38 closed and 210×38 with media. The 40px icon strip
and 504×198 content area retain the original compact hierarchy. Music, search,
calendar, tasks, notes, widgets, conversion, shelf and controls use their own
upstream panel compositions instead of a dashboard card grid.

The translucent contour uses Elya's native `setBackdrop` layer, synchronized
with the CSS shape throughout expansion. macOS uses NSVisualEffectView;
Windows requires Windows 11 build 22000 or later. It is clipped per instance,
including auxiliary windows; it does not blur Elya's entire pet window.

The interface uses Chinese for Chinese host locales and English for all other
locales. Permission categories follow the public five-category contract.
Revocation stops subscriptions and native leases; use **Resume subscriptions**
after changing permissions. Failed sources do not stop unrelated listeners.
Alt+Shift+Space and Alt+Shift+V can be enabled explicitly; conflicts are reported.

## Included modules

- Music: native session selection, artwork, transport and supported seek. Island
  bars and the played progress line use actual system audio, clearing after
  250 ms without a sample. Capture runs while a media session is playing; a
  source failure stops it without retrying. macOS System Audio Recording access
  is independent of Mini App permission. This is the whole system mix, not an
  isolated selected player or microphone.
- AI: 14 original brand tiles in their original order and seven-column layout,
  spring drag-to-reorder, persisted order, and declared HTTPS browser handoff.
- Search, Dock and Start: installed apps and icons, 32 pins, selected files,
  windows and supported window actions; separate auxiliary windows. Start and
  Music load native track artwork with bounded image lifetimes.
- Calendar and reminders: three user-approved HTTPS feeds or local ICS;
  optional URL-bound protected bearer tokens; event reminders and recurring
  daily/weekly reminders. Calendar displays up to 512 events over 90 days.
- Tasks and notes: up to 100 tasks and 24 notes, with explicit storage bounds.
  Reminder changes compensate when the matching task/timer save fails.
- File shelf: native file/directory drop or picker, drag cards out to other apps,
  pin, browse, reveal, copy and move. Dragging onto the closed island offers
  shelf and conversion destinations; a successful move removes its shelf entry.
- Widgets: disk usage, persistent countdown, stopwatch, arithmetic calculator, keep-awake.
  The running countdown shares state with the closed island; expanding it opens
  the timer. Pausing, resetting or finishing restores the normal header.
- Conversions: images, audio, MP4, HAP Alpha MOV, VP9 Alpha WebM, PDF extraction/rendering and Office
  conversions through the host's available tools; native file drop, progress,
  cancel, output opening and native drag-out.
  Transparent formats preserve source alpha, not remove backgrounds; output
  remains bounded to 512 MiB per job. WebM has quality/size presets; HAP uses
  its fixed alpha codec. Selected inputs survive panel switches.
- Processes and usage: paged metrics, explicit termination, opt-in usage
  recording, UTC date range and per-app time totals.
- Clipboard: text, PNG and file history, search, pin, copy and targeted paste.
  Native file history cards can also be dragged out.
  Up to 200 entries, 16 KiB per text, 384 KiB total text and up to 160 MiB images,
  constrained further by the resource's actual binary quota. Sensitive items
  are excluded; PNG deduplication uses the committed blob SHA-256.
- Notifications and controls: read-only system notification inbox with local
  read markers, sound, writable device controls, battery and settings shortcuts.
- Account and power: only the actions the host reports; destructive session
  actions require the host's own trusted confirmation.

## Persistence and platform limits

JSON state is instance scoped. Auxiliary windows share their owning instance's
pins and are read-only consumers of them. Binary objects, selected file handles,
protected secrets and schedules remain resource scoped under the host contract.
Timer and calendar schedule IDs are namespaced per instance. Removing an item
from a shelf/history does not revoke a file handle another view may still use.

Windows media uses GSMTC; macOS media currently covers running Music and
Spotify with OS Automation requirements. macOS app volume is unavailable.
Hardware controls depend on the real device and platform. Opening settings is
shown separately from applying a native action. Usage and reminders require
Elya to be running; reminders can catch up on the next host start.

Dock and Start are additional tools, not OS-shell replacements. System taskbar,
Dock or tray takeover, standalone Win-key interception, third-party notification
dismiss/open, night-mode/DND writes, wallpaper, screenshots, standalone file
preview/Alt+Tab and a full settings/backup suite are outside this delivery.

ICS supports date/UTC/floating/IANA-zone values, DTEND/DURATION, DAILY/WEEKLY/
MONTHLY/YEARLY recurrence, interval/count/until, BYDAY/BYMONTHDAY/BYYEARDAY/
BYMONTH/BYSETPOS, EXDATE/RDATE and individual overrides. Unknown zones, custom
timezone definitions that differ from IANA rules, subdaily recurrence, BYWEEKNO,
EXRULE, multiple RRULEs, PERIOD RDATE and RANGE overrides are unsupported.
Input is bounded to 2 MiB and 250,000 expansion steps; invalid rules fail visibly.

Office conversion requires detected LibreOffice. PDF text extraction has no
OCR; PDF-to-Word extracts text and does not retain page layout. Missing tools
and unsupported formats fail explicitly. No feature here implies runtime
verification or complete parity with the original Windows application.

Search activates an already-running application when a matching window is
available. Recent apps show up to ten entries, each removable, with a clear
action. Ctrl/Command+Enter reveals a selected file in its folder.

See [NOTICE.md](NOTICE.md) for the upstream source and license.

## Delivery record

Version 1.4.0 is built against Elya 2026.12.30.13.2766. App type/schema/path
checks, host TypeScript/protocol/localization gates and the macOS Core/native
build passed. Applying the new host and the in-place update is pending; the
target remains resource `1d3880f1-8464-49db-be6c-28fe8e3e9431`.
Desktop interactions and visual parity remain unverified.
