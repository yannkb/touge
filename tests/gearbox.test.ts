import { describe, it, expect } from 'vitest';
import { drive, newCar, KMH } from './helpers';

describe('Sequential manual gearbox', () => {
  it('stays in the selected gear and sits on the limiter', () => {
    const car = newCar();
    car.transmission = 'manual';
    drive(car, 10, () => ({ throttle: 1 }));
    expect(car.gear).toBe(1);
    expect(car.speed / KMH).toBeGreaterThan(45);
    expect(car.speed / KMH).toBeLessThan(58); // 1st tops out ~54 km/h at 7600 rpm
  });

  it('shiftUp / shiftDown move one gear, within range', () => {
    const car = newCar();
    car.transmission = 'manual';
    for (let i = 0; i < 8; i++) car.shiftUp();
    expect(car.gear).toBe(5);
    car.step(1 / 120, { throttle: 0, brake: 0, steer: 0, handbrake: 0 });
    for (let i = 0; i < 8; i++) car.shiftDown();
    expect(car.gear).toBe(1);
  });

  it('refuses a downshift that would over-rev', () => {
    const car = newCar();
    car.transmission = 'manual';
    drive(car, 6, () => ({ throttle: 1 }));
    car.shiftUp(); // 2nd
    drive(car, 15, () => ({ throttle: 1 }), (c) => c.speed > 85 * KMH);
    car.shiftDown(); // 1st at 85 km/h ≈ 12 000 rpm → refused
    expect(car.gear).toBe(2);
  });

  it('auto mode ignores manual shift requests', () => {
    const car = newCar();
    car.shiftUp();
    expect(car.gear).toBe(1);
  });
});
