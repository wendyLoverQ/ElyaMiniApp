# Original VPet action comparison

Reference: [LorisYounger/VPet](https://github.com/LorisYounger/VPet), commit `27e4fe28e76d8775e154b37f4df083f36bdf37c9`. Local source checkout: `/Users/bytedance/My/Upstream/VPet`.

The comparison covers `vup.lps`, `GraphHelper.Move`, `MainDisplay`, `MainLogic`, and the original controller's body-relative geometry.

- All 16 movement rules now retain the source flags, speeds, intervals, locate lengths and continuation distances. Actor size scales native movement and edge thresholds from the original 500-unit coordinate system.
- The original MOVE art is packaged locally: 534 PNGs in 98 sequences. `movement-sources.json` records each source path and SHA-256. `tools/import-movement-assets.py` reproduces the catalog from the source checkout.
- Host-managed movement runs independently of animation loops and stops before the ending animation. Eligible direction changes use the original compatibility scoring and 2/5 selection probability.
- StateONE/StateTWO use the original increasing loop counter and `1/(2+CountNomal)` transition probability. StateTWO returns to StateONE without replaying its start. Boring/squat use the original duration 20.
- Replacing animations settles interrupted waits. Repeated touch extends the loop instead of restarting the start phase. Temporary interactions retain work state.
- Lift anchors use the original `(290,128)` position; dynamic lift plays three times before the static sequence. Side hide uses the actor's edge distances and original visible extent. Wheel scaling remains available; hold scaling is excluded from the lift regions.
- The optional Elya message display and independent voice setting remain available.

Elya protocol additions are generic: selected local placement bounds, four-edge docking, explicit boundary policy, and completed/cancelled motion results. VPet's character rules remain in this author project. The original WPF runtime is not included.

Verification is static source/rule/resource comparison and host compilation. Actual desktop dragging, scaling and animation playback have not been visually verified in this task. This is an action-focused adaptation; it does not claim to reproduce the original game's complete economy, settings or plugin system.
