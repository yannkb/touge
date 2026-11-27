import { describe, it, expect } from 'vitest';
import { deadzone, shapeSteer, ramp } from '../src/input/input';

describe('input shaping', () => {
  it('deadzone zeroes small values and rescales to full range', () => {
    expect(deadzone(0.05, 0.1)).toBe(0);
    expect(deadzone(-0.05, 0.1)).toBe(0);
    expect(deadzone(1, 0.1)).toBeCloseTo(1);
    expect(deadzone(-1, 0.1)).toBeCloseTo(-1);
    expect(deadzone(0.55, 0.1)).toBeCloseTo(0.5);
  });
  it('steer curve keeps sign and endpoints', () => {
    expect(shapeSteer(1, 1.4)).toBe(1);
    expect(shapeSteer(-1, 1.4)).toBe(-1);
    expect(shapeSteer(0.5, 1.4)).toBeLessThan(0.5);
    expect(shapeSteer(-0.5, 1.4)).toBeGreaterThan(-0.5);
  });
  it('keyboard ramp: rise in ~rise time, return faster', () => {
    const dt = 1 / 120;
    let v = 0;
    let n = 0;
    while (v < 1) { v = ramp(v, 1, dt, 0.14, 0.07); n++; }
    expect(n * dt).toBeCloseTo(0.14, 1);
    n = 0;
    while (v > 0) { v = ramp(v, 0, dt, 0.14, 0.07); n++; }
    expect(n * dt).toBeCloseTo(0.07, 1);
  });
  it('flipping direction uses the fast return rate', () => {
    const dt = 1 / 120;
    const fast = ramp(1, -1, dt, 0.14, 0.07);
    expect(1 - fast).toBeCloseTo(dt / 0.07, 6);
  });
});
