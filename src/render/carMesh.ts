import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Car } from '../sim/car';
import { tofuDecal } from './textures';

// "Toyota AE86" by IvOfficial (poly.pizza/m/ZEFWmOPSgh), CC-BY 3.0
const MODEL_URL = `${import.meta.env.BASE_URL}models/ae86.glb`;

/**
 * AE86 Trueno. The glTF is baked into world space and normalised so its axles
 * line up exactly with the sim (front axle at +cgToFront, rear at −cgToRear).
 */
export class CarMesh {
  readonly root = new THREE.Group();
  private body = new THREE.Group();
  private frontPivots: THREE.Object3D[] = [];
  private wheels: THREE.Object3D[] = [];
  private spin = 0;
  private lastU = 0;
  private pitch = 0;
  private roll = 0;

  static async load(car: Car): Promise<CarMesh> {
    const gltf = await new GLTFLoader().loadAsync(MODEL_URL);
    return new CarMesh(car, gltf.scene);
  }

  private constructor(car: Car, model: THREE.Object3D) {
    model.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    const bake = (m: THREE.Mesh) => m.geometry.clone().applyMatrix4(m.matrixWorld);
    const wheelSrc = meshes.filter((m) => /wheel/i.test(m.name));
    const bodySrc = meshes.filter((m) => !/wheel/i.test(m.name));
    const wheelGeos = wheelSrc.map(bake);
    const bodyGeos = bodySrc.map(bake);

    const centers = wheelGeos.map((g) => {
      g.computeBoundingBox();
      return g.boundingBox!.getCenter(new THREE.Vector3());
    });
    const byZ = [...centers].sort((a, b) => b.z - a.z);
    const frontZ = (byZ[0].z + byZ[1].z) / 2;
    const rearZ = (byZ[2].z + byZ[3].z) / 2;
    const cx = centers.reduce((s, c) => s + c.x, 0) / centers.length;
    const all = new THREE.Box3();
    for (const g of [...wheelGeos, ...bodyGeos]) {
      g.computeBoundingBox();
      all.union(g.boundingBox!);
    }
    const s = (car.p.cgToFront + car.p.cgToRear) / (frontZ - rearZ);
    const norm = new THREE.Matrix4()
      .makeTranslation(0, 0, car.p.cgToFront)
      .multiply(new THREE.Matrix4().makeScale(s, s, s))
      .multiply(new THREE.Matrix4().makeTranslation(-cx, -all.min.y, -frontZ));

    const map = (bodySrc[0].material as THREE.MeshStandardMaterial).map;
    const paint = new THREE.MeshStandardMaterial({ map, roughness: 0.38, metalness: 0.08 });
    const rubber = new THREE.MeshStandardMaterial({ map, roughness: 0.7, metalness: 0.2 });

    let bodyMesh: THREE.Mesh | null = null;
    for (const g of bodyGeos) {
      g.applyMatrix4(norm);
      const m = new THREE.Mesh(g, paint);
      m.castShadow = true;
      this.body.add(m);
      bodyMesh ??= m;
    }
    for (const g of wheelGeos) {
      g.applyMatrix4(norm);
      g.computeBoundingBox();
      const c = g.boundingBox!.getCenter(new THREE.Vector3());
      g.translate(-c.x, -c.y, -c.z);
      const w = new THREE.Mesh(g, rubber);
      w.castShadow = true;
      const pivot = new THREE.Group();
      pivot.position.copy(c);
      pivot.add(w);
      this.root.add(pivot);
      this.wheels.push(w);
      if (c.z > 0) this.frontPivots.push(pivot);
    }
    this.root.add(this.body);
    if (bodyMesh) this.addDecals(bodyMesh);
  }

  /** Stick the tofu-shop lettering onto both doors by raycasting the body surface. */
  private addDecals(body: THREE.Mesh): void {
    body.updateMatrixWorld(true);
    const mat = new THREE.MeshStandardMaterial({ map: tofuDecal(), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 });
    const geo = new THREE.PlaneGeometry(1.3, 0.163);
    const ray = new THREE.Raycaster();
    for (const side of [1, -1]) {
      ray.set(new THREE.Vector3(side * 3, 0.79, -0.05), new THREE.Vector3(-side, 0, 0));
      const hit = ray.intersectObject(body)[0];
      if (!hit) continue;
      const n = new THREE.Vector3(side, 0, 0);
      const d = new THREE.Mesh(geo, mat);
      d.position.copy(hit.point).addScaledVector(n, 0.006);
      d.lookAt(d.position.clone().add(n));
      this.body.add(d);
    }
  }

  update(car: Car, dt: number): void {
    this.root.position.set(car.x, 0, car.z);
    this.root.rotation.y = car.heading;
    for (const p of this.frontPivots) p.rotation.y = car.steerAngle;
    const u = car.forwardSpeed;
    this.spin += ((car.wheelspin ? u + 8 : u) / car.p.wheelRadius) * dt;
    for (const w of this.wheels) w.rotation.x = this.spin;
    // fake suspension: nose dive under braking, lean outward in corners
    const ax = dt > 0 ? (u - this.lastU) / dt : 0;
    this.lastU = u;
    const k = Math.min(1, dt * 8);
    this.pitch += (THREE.MathUtils.clamp(-ax * 0.006, -0.045, 0.045) - this.pitch) * k;
    this.roll += (THREE.MathUtils.clamp(car.yawRate * car.speed * 0.005, -0.055, 0.055) - this.roll) * k;
    this.body.rotation.set(this.pitch, 0, this.roll);
  }
}
