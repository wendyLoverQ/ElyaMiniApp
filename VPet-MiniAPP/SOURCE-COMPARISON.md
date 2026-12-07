# Original VPet action comparison

Reference: [LorisYounger/VPet](https://github.com/LorisYounger/VPet), commit `27e4fe28e76d8775e154b37f4df083f36bdf37c9`. Local source checkout: `/Users/bytedance/My/Upstream/VPet`.

The comparison covers independently audited source units in `vup.lps`, `GraphHelper.Move`, `GraphInfo`, `GraphCore`, `MainDisplay`, `MainLogic`, and controller geometry. The WPF runtime and its dependencies are not included.

- All 16 move rules retain the source flags, speed, 125ms interval, locate lengths and continuation distances. Native placement scales the original 500-unit actor geometry.
- MOVE includes 534 original PNGs in 98 sequences; the action catalog includes another 2,566 original PNGs in 258 sequences. Both provenance files record source paths and SHA-256. Both import tools reproduce the catalogs. Default, touch, lift, sleep, speech, all ten idle graph families, states, switches, side-hide and calligraphy include their original available states and variants.
- Graph selection follows the original state priority and selects variants at animation boundaries. Missing start/end phases complete without invented art; missing speech loops do not spin while audio continues. Required persistent loops report unavailable art explicitly, and Ill cannot start work. Interrupted waits also settle.
- Move ticks continue during the next compatible graph's start. Ordinary stops end movement before C, apply the original deferred reposition flag and 25% actor-boundary check, then return to the saved activity. Compatible selection retains the original direction score and 2/5 probability.
- Default completions increment the shared normal count. The 15-second event cycle uses `max(20,200-count)`, with the original work multiplier and move/idle/state/temporary-sleep branches. StateONE/StateTWO retain their increasing loop counter, shared count and source transition probability. Temporary actions return to persistent work or sleep.
- Long-press lift uses 300ms, the mode-specific `touchraised` rectangle and raise point. Three dynamic cycles precede static A/B; movement exceeding 20 original units resets the dynamic counter at the next animation boundary. The host's generic local drag anchor follows the pointer without adding another placement move per event. Release reads native geometry, clears stale side-hide state, then plays C or enters side-hide.
- Stroking uses the original head/body boundary, left/right alternations and two-second reset. Touch during persistent sleep plays its animation and returns to sleep.
- Health, mood and affection use the audited `CalMode` thresholds, including Ill. The selected needs/health subset of `FunctionSpend` advances both during runtime and restoration. Values retain fractional increments. This does not implement the original money, experience, store, buffs, other work types or complete economy.
- Speaking uses actual host speech activity and remaining playback seconds, allowing C when at most two seconds remain, or when an unknown-length stream stops. Message acceptance and chat status no longer set a fixed 1.8/2.3-second speech deadline. App/host/off text rendering and voice remain independent.

The current snapshot is version 2, with required health and interaction timestamp fields. Version 1 snapshots are explicitly unsupported; no conversion, migration, reset or live installed-data edits were performed.

Generic host capabilities include selected actor bounds, four-edge docking, explicit boundary policy, motion completion/cancellation, local drag anchors and current-instance speech timing. Character behavior stays in this author project.

Verification covers source/rule/resource checks and host type/UI/protocol checks. Actual import, desktop dragging, scaling, audio and rendered animation playback have not been performed in this task. This is an action-focused adaptation, not a claim to reproduce the complete game or plugin system.
