import { describe, it, expect } from 'vitest';
import { drive, newCar, cruise, KMH, DEG } from './helpers';

describe('Car — straight line', () => {
  it('0-100 km/h in 6.5-11 s (AE86 ballpark, arcade-quick)', () => {
    const car = newCar();
    const t = drive(car, 20, () => ({ throttle: 1 }), (c) => c.speed >= 100 * KMH);
    expect(t).toBeGreaterThan(6.5);
    expect(t).toBeLessThan(11);
  });

  it('top speed 170-230 km/h, ends in 5th', () => {
    const car = newCar();
    drive(car, 90, () => ({ throttle: 1 }));
    expect(car.speed / KMH).toBeGreaterThan(170);
    expect(car.speed / KMH).toBeLessThan(230);
    expect(car.gear).toBe(5);
  });

  it('brakes from 100 to 0 and stays put', () => {
    const car = newCar();
    drive(car, 20, () => ({ throttle: 1 }), (c) => c.speed >= 100 * KMH);
    const t = drive(car, 10, () => ({ brake: 1 }), (c) => c.speed < 0.1);
    expect(t).toBeLessThan(5);
    drive(car, 1, () => ({}));
    expect(car.speed).toBeLessThan(0.05);
  });
});

describe('Car — handling', () => {
  it('gentle steer at 40 km/h = grip circle, no slide', () => {
    const car = newCar();
    drive(car, 15, cruise(40 * KMH), (c) => c.speed >= 40 * KMH);
    let maxBeta = 0;
    drive(car, 10, (c) => {
      maxBeta = Math.max(maxBeta, Math.abs(c.driftAngle));
      return { ...cruise(40 * KMH)(c), steer: 0.3 };
    });
    expect(car.yawRate).toBeGreaterThan(0.2); // turning left
    expect(maxBeta).toBeLessThan(5 * DEG);
    expect(car.rearSliding).toBe(false);
  });

  it('braking moves load to the front (brake-tap turn-in)', () => {
    const car = newCar();
    drive(car, 20, () => ({ throttle: 1 }), (c) => c.speed >= 80 * KMH);
    drive(car, 0.1, () => ({}));
    const staticFront = car.loadFront;
    drive(car, 0.3, () => ({ brake: 0.8 }));
    expect(car.loadFront).toBeGreaterThan(staticFront * 1.15);
  });

  it('full throttle mid-corner breaks the rear loose (power oversteer)', () => {
    const car = newCar();
    drive(car, 15, cruise(45 * KMH), (c) => c.speed >= 45 * KMH);
    drive(car, 1, (c) => ({ ...cruise(45 * KMH)(c), steer: 0.6 }));
    const t = drive(car, 3, () => ({ throttle: 1, steer: 0.6 }), (c) => c.rearSliding && Math.abs(c.driftAngle) > 10 * DEG);
    expect(t).toBeLessThan(3);
  });

  it('wheelspin eats rear lateral grip', () => {
    const car = newCar();
    drive(car, 15, cruise(30 * KMH), (c) => c.speed >= 30 * KMH);
    drive(car, 0.5, cruise(30 * KMH));
    expect(car.gear).toBe(1);
    expect(car.latGripRear).toBeGreaterThan(0.9);
    drive(car, 0.03, () => ({ throttle: 1 }));
    expect(car.wheelspin).toBe(true);
    expect(car.latGripRear).toBeLessThan(0.5);
  });

  it('a slide is recoverable: lift + countersteer straightens the car', () => {
    const car = newCar();
    drive(car, 15, cruise(45 * KMH), (c) => c.speed >= 45 * KMH);
    drive(car, 1, (c) => ({ ...cruise(45 * KMH)(c), steer: 0.6 }));
    drive(car, 3, () => ({ throttle: 1, steer: 0.6 }), (c) => Math.abs(c.driftAngle) > 15 * DEG);
    // recover: no throttle, countersteer proportional to slip
    drive(car, 3, (c) => ({ steer: Math.max(-1, Math.min(1, c.driftAngle * 3)) }));
    expect(Math.abs(car.driftAngle)).toBeLessThan(5 * DEG);
    expect(Math.abs(car.yawRate)).toBeLessThan(0.3);
  });
});
