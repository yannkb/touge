import { describe, it, expect } from 'vitest';
import { drive, newCar, cruise, KMH, DEG } from './helpers';

const clamp = (v: number, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v));

/**
 * Scripted Takumi-style entry at 80 km/h: brake-tap + turn-in, flick + throttle,
 * then a simple PD "driver" holds the angle with countersteer + throttle.
 * Proves a drift is initiable, holdable and doesn't spin with plausible inputs.
 */
describe('Drift', () => {
  it('brake-tap entry holds >20° for ≥1.5 s without spinning, then recovers', () => {
    const car = newCar();
    drive(car, 30, cruise(80 * KMH), (c) => c.speed >= 80 * KMH);
    const target = 0.45; // ~26°
    let prev = 0;
    let held = 0;
    let best = 0;
    let maxBeta = 0;
    drive(car, 5, (c, t) => {
      if (t < 0.25) return { brake: 0.8, steer: -0.5 };
      if (t < 0.6) return { throttle: 1, steer: -1 };
      const b = c.driftAngle;
      const db = (b - prev) * 120;
      prev = b;
      return { steer: clamp(2 * (b - target) + 0.3 * db), throttle: clamp(0.8 - 3 * (b - target), 0, 1) };
    }, (c) => {
      const b = Math.abs(c.driftAngle);
      maxBeta = Math.max(maxBeta, b);
      held = b > 20 * DEG ? held + 1 / 120 : 0;
      best = Math.max(best, held);
      return false;
    });
    expect(best).toBeGreaterThanOrEqual(1.5);
    expect(maxBeta).toBeLessThan(70 * DEG);
    expect(car.speed).toBeGreaterThan(40 * KMH); // still moving, not a spin-and-stop

    // exit: straighten up
    drive(car, 3, (c) => ({ steer: clamp(c.driftAngle * 3), throttle: 0.3 }));
    expect(Math.abs(car.driftAngle)).toBeLessThan(5 * DEG);
  });
});
