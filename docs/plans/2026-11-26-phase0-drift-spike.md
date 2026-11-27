# Phase 0 — Drift Feel Spike

> **For Hermes:** build task-by-task (subagent-driven-development). Spike = go/no-go on drift feel; code may be thrown away.

**Goal:** One AE86-style car on a flat plane that feels like Initial D to drive. Keyboard + gamepad.
**Verdict question:** Is braking into a corner → flicking into a drift → holding the angle with throttle → exiting cleanly fun and controllable?

**Stack:** Vite + TypeScript + three.js, vitest, lil-gui (live tuning), Playwright (headless verification). No physics engine in Phase 0: custom 3-DOF planar car model (x, z, yaw).
**Target machine:** Apple M1 (7-core GPU), 2560x1600 Retina → render low-res offscreen (PS1 look + perf), upscale with nearest filtering.

## Architecture
- `src/sim/` — pure TS, **no three import**, deterministic, unit-tested in Node.
  - `loop.ts` fixed 120 Hz step + accumulator
  - `car.ts` planar rigid body, bicycle model, tire curve, weight transfer, RWD + simple LSD, auto gearbox, handbrake
  - `params.ts` all tunables (one object, edited live by lil-gui)
- `src/input/` keyboard + Gamepad API → `{ throttle, brake, steer, handbrake }` (0..1 / -1..1)
- `src/render/` three scene, low-res target, toon material, chase cam, skid marks, HUD
- `src/main.ts` wires sim ↔ input ↔ render

## Tasks (each: test/verify → code → verify → commit)

1. **Scaffold** — `npm create vite` (vanilla-ts), add three, vitest, lil-gui, git init.
   Verify: `npm run build` OK, `npx vitest run` runs 1 trivial test.
2. **Fixed-step loop** — `loop.ts`. Test: 1 s of variable frame deltas → exactly 120 steps; clamps huge deltas (tab-out) to max 5 steps.
3. **Input mapping** — keyboard (arrows/WASD, Space = handbrake), steer smoothing for digital keys (ramp ~0.12 s, faster return to centre), gamepad (left stick steer w/ deadzone 0.1, RT/LT throttle/brake, A = handbrake). Test: pure mapping fns.
4. **Tire curve** — lateral force vs slip angle: rises to peak (~6–8°), then falls off to ~70% (the falloff is what makes drifts possible and holdable). Test: peak location, sign symmetry, post-peak falloff.
5. **Car body** — bicycle model: mass ~950 kg, wheelbase 2.4 m, CG split 53/47, yaw inertia. Longitudinal weight transfer (braking loads front → more front grip = brake-tap turn-in). Tests:
   - straight-line 0–100 km/h in 7–10 s, plausible top speed
   - low speed steady steer → grip circle, no spin
   - full throttle mid-corner at speed → rear slip angle exceeds peak (oversteer)
   - countersteer + throttle lift → yaw rate returns to ~0 (recoverable)
6. **Drivetrain** — 5-speed auto, rev limiter, rear-wheel torque. Rear grip drops with wheelspin (combined slip: friction circle) → throttle steers the drift. Test: wheelspin reduces lateral capacity.
7. **Render** — ground plane w/ grid + cones in a hairpin layout, low-poly AE86 placeholder (boxes, panda two-tone), toon/flat shading, 480p render target upscaled, chase cam with lag + bumper cam (C to toggle).
8. **Feel layer** — skid marks + simple smoke particles when rear slip > threshold; HUD: km/h, RPM bar, gear, drift angle.
9. **Live tuning** — lil-gui panel bound to `params.ts`, "copy params" button to save a good tune.
10. **Headless verification** — Playwright: load page, inject scripted input (approach at 80 km/h, brake tap, steer, throttle), read sim state via `window.__sim`; assert drift angle >20° held ≥1.5 s without spinning; measure avg FPS; screenshot.

## Done when
- `npx vitest run` green, Playwright drift script passes, ≥60 FPS on the M1.
- The player drives it (`npm run dev`) on keyboard + pad and gives the verdict.

## Risks
- Feel is subjective → live tuning panel is mandatory, not optional.
- Keyboard drifting is harder than pad → steer smoothing + mild countersteer assist (tunable, can be off).
- Phase 1 adds slopes (Haruna is a downhill) → body becomes 3D on a heightfield; sim API kept planar-agnostic where cheap, nothing more.
