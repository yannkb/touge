import { Car, type CarInput, NO_INPUT } from '../src/sim/car';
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
