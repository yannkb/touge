/** Fixed-timestep accumulator. Sim always advances in exact `step` increments. */
export class FixedLoop {
  readonly step: number;
  private acc = 0;
  constructor(hz: number, private maxSteps = 5) {
    this.step = 1 / hz;
  }
  /** Feed real elapsed seconds; calls `tick(step)` 0..maxSteps times. Returns steps run. */
  advance(dt: number, tick: (step: number) => void): number {
    this.acc = Math.min(this.acc + dt, this.step * this.maxSteps);
    let n = 0;
    // small epsilon so float drift doesn't drop a step at exact multiples
    while (this.acc >= this.step - 1e-9) {
      tick(this.step);
      this.acc -= this.step;
      n++;
    }
    return n;
  }
}
