import { describe, it, expect } from 'vitest';
import { drive, newCar, cruise, keyboard, KMH, DEG, LEFT, RIGHT, type Keys } from './helpers';
import type { Car } from '../src/sim/car';

/** Approach at `kmh`, run a keyboard script, record the drift trace. */
function play(kmh: number, script: (t: number, c: Car) => Keys, secs = 5) {
  const car = newCar();
  drive(car, 30, cruise(kmh * KMH), (c) => c.speed >= kmh * KMH);
  const trace: { t: number; beta: number; r: number; drifting: boolean; kmh: number }[] = [];
  drive(car, secs, keyboard(script), (c, t) => {
    trace.push({ t, beta: c.driftAngle, r: c.yawRate, drifting: c.drifting, kmh: c.speed / KMH });
    return false;
  });
  return { car, trace };
}
// brake-tap into a right-hander, then power + steer right
const entry = (t: number): Keys | null => (t < 0.25 ? { steer: RIGHT, brake: 1 } : t < 1.2 ? { steer: RIGHT, gas: 1 } : null);

describe('Arcade drift — no bounce', () => {
  it('releasing every key: straightens on the same side, no swing to the other side', () => {
    const { trace } = play(70, (t) => entry(t) ?? { steer: 0 });
    const after = trace.filter((s) => s.t > 1.2);
    expect(Math.max(...trace.map((s) => s.beta))).toBeGreaterThan(25 * DEG); // it did drift (right = +β)
    expect(Math.min(...after.map((s) => s.beta))).toBeGreaterThan(-2 * DEG); // never past straight
    expect(Math.max(...after.map((s) => s.r))).toBeLessThan(0.15); // nose never whips back left
    const end = after.find((s) => !s.drifting);
    expect(end && end.t - 1.2).toBeLessThan(3); // straight again within 3 s
  });

  it('full countersteer tap then centre: angle drops and holds, no pendulum', () => {
    const { trace } = play(70, (t) => entry(t) ?? (t < 1.5 ? { steer: LEFT, gas: 1 } : { steer: 0, gas: 1 }));
    const hold = trace.filter((s) => s.t > 2.2 && s.t < 4);
    const betas = hold.map((s) => s.beta / DEG);
    expect(Math.max(...betas) - Math.min(...betas)).toBeLessThan(3); // steady
    expect(Math.min(...betas)).toBeGreaterThan(10);
  });

  it('holding the turn key: angle capped, car never spins', () => {
    const { trace, car } = play(70, (t) => entry(t) ?? { steer: RIGHT, gas: 1 });
    expect(Math.max(...trace.map((s) => s.beta))).toBeLessThan(46 * DEG);
    expect(car.speed).toBeGreaterThan(30 * KMH);
  });

  it('drifting costs speed when off the throttle', () => {
    const { trace } = play(70, (t) => entry(t) ?? { steer: 0 }, 2.5);
    expect(trace.at(-1)!.kmh).toBeLessThan(trace.find((s) => s.t > 1.2)!.kmh - 5);
  });
});

describe('Arcade drift — direction changes stay in grip', () => {
  const drifts = (script: (t: number, c: Car) => Keys, kmh = 70, secs = 2) => play(kmh, script, secs).trace.some((s) => s.drifting);
  it('S-bend on full throttle', () => expect(drifts((t) => ({ steer: t < 0.7 ? LEFT : RIGHT, gas: 1 }))).toBe(false));
  it('S-bend lifting while switching sides', () => expect(drifts((t) => (t < 0.7 ? { steer: LEFT, gas: 1 } : t < 0.9 ? { steer: RIGHT } : { steer: RIGHT, gas: 1 }))).toBe(false));
  it('quick lane change at 90 km/h', () => expect(drifts((t) => ({ steer: t < 0.2 ? LEFT : t < 0.4 ? RIGHT : 0, gas: 1 }), 90)).toBe(false));
  it('slow S-bend in 1st gear on full throttle', () => expect(drifts((t) => ({ steer: t < 0.8 ? LEFT : RIGHT, gas: 1 }), 35)).toBe(false));
  it('exiting a drift with countersteer does not flip into a drift the other way', () => {
    const { trace } = play(70, (t) => entry(t) ?? { steer: LEFT, gas: 1 }, 4);
    const firstEnd = trace.findIndex((s, i) => i > 0 && trace[i - 1].drifting && !s.drifting);
    expect(firstEnd).toBeGreaterThan(0);
    expect(trace.slice(firstEnd).some((s) => s.drifting)).toBe(false);
    expect(Math.min(...trace.map((s) => s.beta))).toBeGreaterThan(-3 * DEG);
  });
});

describe('Arcade drift — entry techniques', () => {
  const drifts = (script: (t: number, c: Car) => Keys, kmh = 70) => play(kmh, script, 1.5).trace.some((s) => s.drifting);
  it('brake-tap + steer + throttle', () => expect(drifts((t) => (t < 0.25 ? { steer: RIGHT, brake: 1 } : { steer: RIGHT, gas: 1 }))).toBe(true));
  it('accel-off at the grip limit', () => expect(drifts((t) => (t < 0.6 ? { steer: RIGHT, gas: 1 } : { steer: RIGHT }), 90)).toBe(true));
  it('handbrake', () => expect(drifts(() => ({ steer: RIGHT, gas: 1, hb: 1 }))).toBe(true));
  it('feint + brake-tap (flick left, brake, turn right)', () => expect(drifts((t) => (t < 0.3 ? { steer: LEFT, gas: 1 } : t < 0.5 ? { steer: RIGHT, brake: 1 } : { steer: RIGHT, gas: 1 }))).toBe(true));
  it('plain cornering on throttle stays in grip', () => expect(drifts(() => ({ steer: RIGHT, gas: 1 }))).toBe(false));
  it('braking in a straight line stays in grip', () => expect(drifts(() => ({ steer: 0, brake: 1 }))).toBe(false));
});
