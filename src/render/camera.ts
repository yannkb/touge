import * as THREE from 'three';
import type { Car } from '../sim/car';

/** Chase cam follows a blend of nose and travel direction so the drift angle reads on screen. */
export class CarCamera {
  readonly cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.3, 2500);
  mode: 'chase' | 'bumper' = 'chase';
  private dir = new THREE.Vector3(0, 0, 1);
  private pos = new THREE.Vector3();
  private snap = true;

  toggle(): void {
    this.mode = this.mode === 'chase' ? 'bumper' : 'chase';
    this.snap = true;
  }

  reset(): void {
    this.snap = true;
  }

  update(car: Car, dt: number): void {
    const nose = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
    const carPos = new THREE.Vector3(car.x, 0, car.z);
    if (this.mode === 'bumper') {
      this.cam.position.copy(carPos).addScaledVector(nose, 0.5).setY(1.15);
      this.cam.lookAt(carPos.clone().addScaledVector(nose, 20).setY(1.0));
      this.cam.fov = 75;
      this.cam.updateProjectionMatrix();
      return;
    }
    const travel = car.speed > 3 ? new THREE.Vector3(car.vx, 0, car.vz).normalize() : nose;
    const want = nose.clone().lerp(travel, 0.75).normalize(); // mostly follow the path: the drift angle reads, the camera doesn't swing with the nose
    const k = this.snap ? 1 : 1 - Math.exp(-dt * 5);
    this.dir.lerp(want, k).normalize();
    const target = carPos.clone().addScaledVector(this.dir, -5.8).setY(2.3);
    this.pos.lerp(target, this.snap ? 1 : 1 - Math.exp(-dt * 10));
    this.snap = false;
    this.cam.position.copy(this.pos);
    this.cam.lookAt(carPos.clone().addScaledVector(this.dir, 3).setY(0.9));
    this.cam.fov = 62 + Math.min(18, car.speed * 0.35);
    this.cam.updateProjectionMatrix();
  }
}
