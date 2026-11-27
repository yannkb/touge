// Headless end-to-end check: page boots clean, renders, and the scripted
// brake-tap drift holds through the real input/loop wiring. Writes artifacts/.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('artifacts', { recursive: true });
const server = await createServer({ server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chromium', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

try {
  await page.goto('http://localhost:5199/');
  await page.waitForFunction(() => window.__sim?.stats.frames > 30, null, { timeout: 15000 });
  await page.waitForTimeout(2000);
  // headless throttles rAF (~15 fps even on a blank page), so measure real frame cost instead
  const idle = await page.evaluate(() => {
    const ms = window.__sim.bench(300);
    window.__sim.reset();
    return { frameMs: ms, maxFps: 1000 / ms, renderer: window.__sim.stats.renderer };
  });
  await page.screenshot({ path: 'artifacts/01-idle.png' });

  // Same Takumi-style entry as tests/drift.test.ts, but driven through the live page loop.
  const result = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const sim = window.__sim;
        const car = sim.car;
        const clamp = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));
        const target = 0.45;
        let phase = 'approach';
        let t0 = 0;
        let prev = 0;
        let held = 0;
        let best = 0;
        let maxBeta = 0;
        let lastT = performance.now();
        let fpsFrames = 0;
        const start = performance.now();
        sim.reset();
        function tick(now) {
          const dt = (now - lastT) / 1000;
          lastT = now;
          fpsFrames++;
          const kmh = car.speed * 3.6;
          let ctl = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
          if (phase === 'approach') {
            ctl = { ...ctl, throttle: 1 };
            if (kmh >= 80) { phase = 'entry'; t0 = now; }
            if (now - start > 20000) { resolve({ error: 'never reached 80 km/h', kmh }); return; }
          } else if (phase === 'entry') {
            const t = (now - t0) / 1000;
            ctl = t < 0.25 ? { ...ctl, brake: 0.8, steer: -0.5 } : { ...ctl, throttle: 1, steer: -1 };
            if (t >= 0.6) { phase = 'hold'; t0 = now; }
          } else {
            const b = car.driftAngle;
            const db = dt > 0 ? (b - prev) / dt : 0;
            prev = b;
            ctl = { ...ctl, steer: clamp(2 * (b - target) + 0.3 * db), throttle: clamp(0.8 - 3 * (b - target), 0, 1) };
            const ab = Math.abs(b);
            maxBeta = Math.max(maxBeta, ab);
            held = ab > 20 * Math.PI / 180 ? held + dt : 0;
            best = Math.max(best, held);
          }
          window.__inputOverride = ctl;
          if (phase === 'hold' && (now - t0) / 1000 > 4) {
            window.__inputOverride = null;
            const secs = (now - start) / 1000;
            resolve({ bestHoldS: best, maxBetaDeg: maxBeta * 57.3, endKmh: kmh, avgFps: fpsFrames / secs });
            return;
          }
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }),
  );
  // the drift is over by now; re-run a short hold for a mid-drift screenshot
  await page.evaluate(() => window.__sim.reset());
  await page.evaluate(() => {
    const car = window.__sim.car;
    car.vz = 22; car.heading = -0.5; car.yawRate = -0.6; // mid-drift pose, right-hander
    window.__inputOverride = { throttle: 0.8, brake: 0, steer: 0.1, handbrake: 0 };
  });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'artifacts/02-drift.png' });
  await page.evaluate(() => {
    const s = window.__sim;
    s.reset();
    s.car.x = -1; s.car.z = 150; s.car.vz = 15; s.car.heading = 0;
    window.__inputOverride = { throttle: 0.4, brake: 0, steer: -0.35, handbrake: 0 };
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'artifacts/03-hairpin.png' });
  await page.evaluate(() => (window.__inputOverride = null));

  // settings menu: Esc opens, switch to manual, E shifts up, Esc closes; music bridge answers
  await page.evaluate(() => window.__sim.reset());
  await page.keyboard.press('Escape');
  // the game toggles the menu on its next frame (headless rAF ≈ 15 fps), so wait for it
  const menuOpen = await page.waitForSelector('#menu', { state: 'visible', timeout: 3000 }).then(() => true, () => false);
  await page.selectOption('#menu select[name=transmission]', 'manual');
  await page.screenshot({ path: 'artifacts/06-menu.png' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(200);
  const ui = await page.evaluate(async () => {
    const r = await fetch('/api/music/now').then((x) => x.json()).catch((e) => ({ ok: false, error: String(e) }));
    const c = window.__sim.car;
    return { transmission: c.transmission, gearAfterE: c.gear, hudGear: document.getElementById('gear').textContent, bridge: r };
  });
  ui.menuOpen = menuOpen;
  await page.evaluate(() => localStorage.clear());

  const report = { idle, drift: result, ui, errors };
  writeFileSync('artifacts/verify.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  const uiOk = ui.menuOpen && ui.transmission === 'manual' && ui.gearAfterE === 2 && ui.bridge.ok === true;
  const ok = uiOk && errors.length === 0 && result.bestHoldS >= 1.5 && result.maxBetaDeg < 70 && idle.maxFps >= 60;
  console.log(ok ? 'VERIFY PASS' : 'VERIFY FAIL');
  process.exitCode = ok ? 0 : 1;
} finally {
  await browser.close();
  await server.close();
}
