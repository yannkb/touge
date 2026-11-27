import { Car, type CarInput, NO_INPUT } from '../src/sim/car';
import { ramp } from '../src/input/input';
import { defaultParams } from '../src/sim/params';

export const DT = 1 / 120;
export const KMH = 1 / 3.6;
export const DEG = Math.PI / 180;

export function newCar(): Car {
  return new Car(structuredClone(defaultParams));
}

/** Run until `until` returns true or `maxS` elapses. Returns elapsed seconds. */
export function drive(car: Car, maxS: number, ctl: (c: Car, t: number) => Partial<CarInput>, until?: (c: Car, t: number) => boolean): number {
  let t = 0;
  while (t < maxS) {
    if (until?.(car, t)) return t;
    car.step(DT, { ...NO_INPUT, ...ctl(car, t) });
    t += DT;
  }
  return t;
}

/** Simple cruise control to a target speed (m/s), straight ahead. */
export function cruise(target: number) {
  return (c: Car) => {
    const e = target - c.forwardSpeed;
    return e > 0 ? { throttle: Math.min(1, e * 0.5) } : { brake: Math.min(1, -e * 0.3) };
  };
}

export type Keys = { steer: -1 | 0 | 1; gas?: 0 | 1; brake?: 0 | 1; hb?: 0 | 1 };
export const LEFT = 1 as const;
export const RIGHT = -1 as const;

/** A keyboard player: digital keys passed through the game's real steer/pedal ramps. */
export function keyboard(script: (t: number, c: Car) => Keys) {
  let s = 0;
  let th = 0;
  let br = 0;
  return (c: Car, t: number): Partial<CarInput> => {
    const k = script(t, c);
    s = ramp(s, k.steer, DT, 0.14, 0.07);
    th = ramp(th, k.gas ?? 0, DT, 0.08, 0.04);
    br = ramp(br, k.brake ?? 0, DT, 0.08, 0.04);
    return { steer: s, throttle: th, brake: br, handbrake: k.hb ?? 0 };
  };
}
