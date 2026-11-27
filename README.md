# Touge — Initial D-style drift game (Phase 0: drift feel spike)

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # sim + input unit tests (vitest)
npm run verify     # headless: boots page, drives a scripted drift, measures frame cost → artifacts/
```

Controls: ←→/AD steer · ↑/W throttle · ↓/S brake (hold at a stop = reverse) · Space handbrake · C camera · R reset.
Gamepad: left stick, RT/LT, A handbrake, Y camera, Start reset.

Music: the dev server drives the Spotify desktop app over AppleScript (macOS, Spotify Premium, no developer app). On each run, the first throttle press starts a random track from the "Initial D" playlist. N = next track; Esc menu = on/off, volume, gearbox (auto / sequential manual E/Q, RB/LB).

Tuning panel (top right) edits physics live and saves to localStorage; "copy params" puts the current tune on the clipboard.

Technique: brake-tap while turning in (loads the front), flick, then hold the angle with throttle + countersteer.

Credits: car model "Toyota AE86" by IvOfficial ([poly.pizza](https://poly.pizza/m/ZEFWmOPSgh)), CC-BY 3.0.

Layout: `src/sim` pure TS physics (no three.js, unit-tested) · `src/input` keyboard/pad · `src/render` three.js · plan in `docs/plans/`.
