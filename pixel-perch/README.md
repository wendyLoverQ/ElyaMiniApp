# PixelPerch for Elya

A desktop island Mini App using Elya's public resource APIs. The app contains
the interface, business rules, history and tools; Elya owns native operations,
permissions, connections, quotas and cleanup. No executable or unrestricted
command interface is included. The preview is an illustration, not a screenshot.

## Build and import

Run `npm ci`, `npm run build`, then `npm run check`. Import **`dist/`**, which
contains only runtime files. The author sources, copied public SDK and schema
are adjacent to it. Never import `node_modules` or the repository root.

The SDK baseline was read from public Skill commit `d1daac2` and updated with
this delivery's desktop resource contract; the exact published revision is
recorded in `CONTRACT.md`. Requires the corresponding Elya host capabilities.
Older hosts are not adapted or silently supported. Static checks cover types,
manifest, paths and restricted source APIs; no runtime or visual checks were run.

## Use

Press **+** to expand, **Esc** to collapse, and drag the header to move.
**Ctrl/Command+K** opens search. Overview offers four-edge docking, undocking
and movement to a reported display. Transparent margins pass clicks through.
Resource settings control motion, history, fullscreen avoidance, status popups,
initial top docking, feed URLs and the auxiliary display ID.

The interface uses Chinese for Chinese host locales and English for all other
locales. Permission categories follow the public five-category contract.
Revocation stops subscriptions and native leases; use **Resume subscriptions**
after changing permissions. Failed sources do not stop unrelated listeners.
Alt+Shift+Space and Alt+Shift+V can be enabled explicitly; conflicts are reported.

## Included modules

- Music: native session selection, artwork, transport and supported seek.
- Search, Dock and Start: installed apps and icons, 32 pins, selected files,
  windows and supported window actions; separate auxiliary windows.
- Calendar and reminders: three user-approved HTTPS feeds or local ICS;
  optional URL-bound protected bearer tokens; event reminders and recurring
  daily/weekly reminders. Calendar displays up to 512 events over 90 days.
- Tasks and notes: up to 100 tasks and 24 notes, with explicit storage bounds.
  Reminder changes compensate when the matching task/timer save fails.
- File shelf: choose files/directories, pin, browse, reveal and copy.
- Widgets: persistent countdown, stopwatch, arithmetic calculator, keep-awake.
- Conversions: images, audio, MP4 encoding, PDF extraction/rendering and Office
  conversions through the host's available tools; progress, cancel and outputs.
- Processes and usage: paged metrics, explicit termination, opt-in usage
  recording, UTC date range and per-app time totals.
- Clipboard: text, PNG and file history, search, pin, copy and targeted paste.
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

See [NOTICE.md](NOTICE.md) for the upstream source and license.

## Delivery record

Imported into the existing local Elya process on 2026-12-29 with its bundled
CLI, then confirmed through `get skin` as resource
`08b13edd-124f-4285-ac3e-87fbb8aebb9b`, type `web-pet`.
No existing pet was rebound. Import and static checks are complete; desktop
interaction and platform behavior remain unverified.
