import { describe, it, expect } from 'vitest';
import { FixedLoop } from '../src/sim/loop';

describe('FixedLoop', () => {
  it('runs exactly 120 steps over 1s of jittery frames', () => {
    const loop = new FixedLoop(120);
    let n = 0;
    const frames = [0.016, 0.017, 0.0167, 0.015, 0.018];
    let t = 0;
    let i = 0;
    while (t < 1 - 1e-9) {
      const dt = Math.min(frames[i++ % frames.length], 1 - t);
      t += dt;
      loop.advance(dt, () => n++);
    }
    expect(n).toBe(120);
  });

  it('clamps a huge delta (tab-out) to maxSteps', () => {
    const loop = new FixedLoop(120, 5);
    let n = 0;
    loop.advance(3, () => n++);
    expect(n).toBe(5);
  });
});
