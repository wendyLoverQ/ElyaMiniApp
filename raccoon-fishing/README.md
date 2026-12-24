# 河畔拾遗 · Raccoon Fishing

A transparent, miniature 3D riverbank for Elya. The raccoon casts on its own; **Space only pulls the rod when a fish bites**. The game observes an explicitly granted global Space key, so it does not need focus and does not consume the key in another application.

## Play

- Allow **Space** in the resource permissions. On macOS, also grant Elya **Input Monitoring**. Use **Reconnect keyboard** after changing system access if the listener remains unavailable.
- Wait through the little nibbles. When the float dives and the bite cue appears, press Space once. The highlighted timing interval yields a perfect catch. Holding Space never reels repeatedly.
- Automatic casting continues after a catch or a missed bite. **Take a break** while typing; the foreground application still receives Space.
- Open the journal or right-click for twenty illustrated fish and keepsakes, personal weight records, six river stamps and the four-part last-ferry story. Reading pauses fishing.
- Spend earned experience on three rod improvements. Stamps gradually decorate the camp with a basket, lantern and pennants.
- Drag the tail to move. Host wheel/hold gestures scale the scene. Transparent margins remain click-through.
- Sounds start only after clicking the sound button. Reduced motion follows the system and the resource setting.

## Storage and weather

The complete current snapshot (`schema: 2`) is stored through `window.elyaPet.storage` using instance scope. Only a successful storage write awards a catch. Failed writes stop fishing and offer an explicit retry of that same snapshot; failed reads never overwrite saved data. No old save conversion or compatibility path is implemented. Unfinished casts are not awarded on reopening.

Weather is optional. With a city and network permission, the city and its coordinates are sent to Open-Meteo. Failed weather requests are shown explicitly and are not automatically retried. Every collectible remains available without a network connection.

## Author project

- Runtime folder: `app/` (manifest, HTML, stylesheet, bundle, model and real preview).
- `app/pond.js`: host integration, automatic-cast clock, global pull edges, journal, audio and storage transactions.
- `app/river-state.js`: current snapshot validation, discoveries, rods and rewards.
- `scene.js`, `rig.js`, `bank.js`, `garden.js`, `lighting.js`: articulated raccoon, river rendering and growing campsite.
- Build: `node raccoon-fishing/build.cjs` from the MiniApp repository. Uses the installed Three.js/esbuild dependencies in the sibling Elya checkout; no runtime CDN or startup download.
- Author contract read: `wendyLoverQ/elya-mini-app-skill` at `920cffe`. Space uses only the public `onKeyboard` / `keyboardSpace` contract.

Import the complete `app/` folder through the currently running Elya's bundled CLI. The CLI import document must include `type: "web-pet"`, `filePaths: [absoluteAppFolder]`, `coverMode: "package"` and `muteAudio: false`; the last two fields are required by the Core import contract. For an installed version, validate the replacement before confirming and deleting that exact old resource, then import the new version. A delete-and-import update has a new resource ID and fresh managed storage; it does not retain old saves or bindings.
