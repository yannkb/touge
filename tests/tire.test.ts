import { describe, it, expect } from 'vitest';
import { tireCurve } from '../src/sim/tire';

const D = Math.PI / 180;
const f = (deg: number) => tireCurve(deg * D, 7 * D, 22 * D, 0.72);

describe('tireCurve', () => {
  it('peaks at 1 at the peak slip angle', () => {
    expect(f(7)).toBeCloseTo(1, 6);
    expect(f(5)).toBeLessThan(1);
    expect(f(9)).toBeLessThan(1);
  });
  it('is odd-symmetric', () => {
    for (const d of [1, 4, 7, 15, 40]) expect(f(-d)).toBeCloseTo(-f(d), 9);
  });
  it('falls off after the peak to the slide ratio', () => {
    expect(f(15)).toBeLessThan(f(7));
    expect(f(30)).toBeCloseTo(0.72, 6);
    expect(f(80)).toBeCloseTo(0.72, 6);
  });
});
