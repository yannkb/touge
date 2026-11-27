import { describe, it, expect } from 'vitest';
import { drive, newCar, cruise, KMH, DEG } from './helpers';

/** Full pedal from speed with a tiny yaw disturbance. Returns worst body slip and auto steer. */
function panicStop(kmh: number, caster: number, steer = 0) {
  const car = newCar();
  car.p.casterAssist = caster;
  drive(car, 30, cruise(kmh * KMH), (c) => c.speed >= kmh * KMH);
  if (steer) drive(car, 1.5, (c) => ({ ...cruise(kmh * KMH)(c), steer })); // settle into the bend
  car.yawRate = 0.02;
  let maxBeta = 0;
  let maxAutoSteer = 0;
  drive(car, 6, () => ({ brake: 1, steer }), (c) => {
    if (c.speed > 30 * KMH) maxBeta = Math.max(maxBeta, Math.abs(c.driftAngle)); // slow tight turns have geometric slip
    if (steer === 0) maxAutoSteer = Math.max(maxAutoSteer, Math.abs(c.steerAngle));
    return c.speed < 1;
  });
  return { maxBeta, maxAutoSteer, car };
}

describe('Braking stability (foot brake must not lock the rear)', () => {
  it('panic stop from 100 km/h stays straight, even with no caster help', () => {
    for (const caster of [0, 0.6]) {
      const { maxBeta, maxAutoSteer } = panicStop(100, caster);
      expect(maxBeta).toBeLessThan(2 * DEG);
      expect(maxAutoSteer).toBeLessThan(1 * DEG); // wheel doesn't move by itself
    }
  });

  it('foot brake keeps real rear lateral grip (no lock); handbrake still locks', () => {
    const car = newCar();
    drive(car, 30, cruise(80 * KMH), (c) => c.speed >= 80 * KMH);
    drive(car, 0.5, () => ({ brake: 1 }));
    expect(car.latGripRear).toBeGreaterThan(0.6);
    drive(car, 0.2, () => ({ handbrake: 1 }));
    expect(car.latGripRear).toBeLessThan(0.4);
  });

  it('braking in a gentle bend (R≈90 m at 80 km/h) does not snap into a slide', () => {
    for (const steer of [-0.05, -0.1]) {
      const { maxBeta } = panicStop(80, 0.6, steer);
      expect(maxBeta).toBeLessThan(8 * DEG); // slight trail-brake rotation is fine, a snap is not
    }
  });
});
