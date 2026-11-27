import * as THREE from 'three';
import type { Car } from '../sim/car';
import { puffTexture } from './textures';

const MAX_SEG = 6000;

/** Ring buffer of tyre-mark quads on the ground. */
export class SkidMarks {
  readonly mesh: THREE.Mesh;
  private pos = new Float32Array(MAX_SEG * 18);
  private attr: THREE.BufferAttribute;
  private next = 0;
  private last: ([number, number, number, number] | null)[] = [null, null];

  constructor() {
    const g = new THREE.BufferGeometry();
    this.attr = new THREE.BufferAttribute(this.pos, 3);
    this.attr.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.attr);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ color: 0x141414, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
  }

  update(car: Car): void {
    const sh = Math.sin(car.heading);
    const ch = Math.cos(car.heading);
    const active = car.rearSliding && car.speed > 3;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 0.7 : -0.7;
      // rear wheel contact: CG − f·b + left·side ; left = (cos h, −sin h)
      const cx = car.x - sh * car.p.cgToRear + ch * side;
      const cz = car.z - ch * car.p.cgToRear - sh * side;
      const hw = 0.1;
      const edge: [number, number, number, number] = [cx + ch * hw, cz - sh * hw, cx - ch * hw, cz + sh * hw];
      const prev = this.last[i];
      if (active && prev) {
        const o = this.next * 18;
        const y = 0.1;
        const q = [prev[0], y, prev[1], prev[2], y, prev[3], edge[0], y, edge[1], prev[2], y, prev[3], edge[2], y, edge[3], edge[0], y, edge[1]];
        this.pos.set(q, o);
        this.next = (this.next + 1) % MAX_SEG;
        this.attr.needsUpdate = true;
      }
      this.last[i] = active ? edge : null;
    }
  }

  clear(): void {
    this.pos.fill(0);
    this.attr.needsUpdate = true;
    this.last = [null, null];
  }
}

const N = 160;
export class Smoke {
  readonly group = new THREE.Group();
  private sprites: THREE.Sprite[] = [];
  private life = new Float32Array(N);
  private vel: THREE.Vector3[] = [];
  private i = 0;
  private acc = 0;

  constructor() {
    const tex = puffTexture();
    for (let k = 0; k < N; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd9d5cf, transparent: true, depthWrite: false, opacity: 0, fog: true }));
      s.visible = false;
      this.sprites.push(s);
      this.vel.push(new THREE.Vector3());
      this.group.add(s);
    }
  }

  update(car: Car, dt: number): void {
    const intensity = car.rearSliding && car.speed > 4 ? Math.min(1, Math.abs(car.slipRear) * 2 + (car.wheelspin ? 0.5 : 0)) : 0;
    this.acc += intensity * 22 * dt;
    const sh = Math.sin(car.heading);
    const ch = Math.cos(car.heading);
    while (this.acc >= 1) {
      this.acc -= 1;
      const side = this.i % 2 ? 0.7 : -0.7;
      const s = this.sprites[this.i];
      s.position.set(car.x - sh * car.p.cgToRear + ch * side, 0.3, car.z - ch * car.p.cgToRear - sh * side);
      this.vel[this.i].set(car.vx * 0.15 + (Math.random() - 0.5), 0.6 + Math.random() * 0.6, car.vz * 0.15 + (Math.random() - 0.5));
      this.life[this.i] = 1;
      s.visible = true;
      this.i = (this.i + 1) % N;
    }
    for (let k = 0; k < N; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt / 1.8;
      const s = this.sprites[k];
      if (this.life[k] <= 0) {
        s.visible = false;
        continue;
      }
      s.position.addScaledVector(this.vel[k], dt);
      const age = 1 - this.life[k];
      s.scale.setScalar(0.8 + age * 3.2);
      s.material.opacity = 0.2 * this.life[k] * this.life[k];
    }
  }
}
