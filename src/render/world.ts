import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { asphaltTexture, grassTexture, roadTexture } from './textures';

const ROAD_W = 9;
const TILE = 8; // m of road per texture repeat

/** Late-afternoon sun, 20° above the horizon (lower = more glare). */
export const SUN_DIR = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(70), THREE.MathUtils.degToRad(205));

/** Clockwise oval: straights on x=0 and x=-40 (z 0..180), right-hand hairpins at both ends. */
function ovalCenterline(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const R = 20;
  for (let z = 0; z < 180; z += 4) pts.push(new THREE.Vector2(0, z));
  for (let a = 0; a < Math.PI; a += Math.PI / 24) pts.push(new THREE.Vector2(-R + R * Math.cos(a), 180 + R * Math.sin(a)));
  for (let z = 180; z > 0; z -= 4) pts.push(new THREE.Vector2(-40, z));
  for (let a = Math.PI; a < 2 * Math.PI; a += Math.PI / 24) pts.push(new THREE.Vector2(-R + R * Math.cos(a), R * Math.sin(a)));
  return pts;
}

/** Closed road ribbon with u across (0..1) and v along (metres / TILE). */
function roadRibbon(pts: THREE.Vector2[], halfW: number, y: number): THREE.BufferGeometry {
  const n = pts.length;
  const pos: number[] = [];
  const uv: number[] = [];
  const edge = (i: number) => {
    const a = pts[(i - 1 + n) % n];
    const b = pts[(i + 1) % n];
    const t = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const c = pts[i % n];
    return [c.x + t.y * halfW, c.y - t.x * halfW, c.x - t.y * halfW, c.y + t.x * halfW];
  };
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const [lx0, lz0, rx0, rz0] = edge(i);
    const [lx1, lz1, rx1, rz1] = edge(i + 1);
    const seg = pts[i].distanceTo(pts[(i + 1) % n]);
    const v0 = dist / TILE;
    const v1 = (dist + seg) / TILE;
    dist += seg;
    pos.push(lx0, y, lz0, rx0, y, rz0, lx1, y, lz1, rx0, y, rz0, rx1, y, rz1, lx1, y, lz1);
    uv.push(0, v0, 1, v0, 0, v1, 1, v0, 1, v1, 0, v1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function plane(w: number, h: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

/** Galvanised W-beam guardrail along an arc (touge staple). */
function guardrail(scene: THREE.Scene, cx: number, cz: number, R: number, a0: number, a1: number): void {
  const step = 2 / R;
  const count = Math.ceil((a1 - a0) / step);
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 0.75, roughness: 0.35 });
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.75, 0.12), metal, count + 1);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.32, 1), metal, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= count; i++) {
    const a = a0 + i * step;
    const x = cx + R * Math.cos(a);
    const z = cz + R * Math.sin(a);
    posts.setMatrixAt(i, m.makeTranslation(x, 0.375, z));
    if (i === count) break;
    const x1 = cx + R * Math.cos(a + step);
    const z1 = cz + R * Math.sin(a + step);
    const len = Math.hypot(x1 - x, z1 - z);
    q.setFromAxisAngle(up, Math.atan2(x1 - x, z1 - z));
    m.compose(new THREE.Vector3((x + x1) / 2, 0.6, (z + z1) / 2), q, new THREE.Vector3(1, 1, len));
    rails.setMatrixAt(i, m);
  }
  posts.castShadow = rails.castShadow = true;
  scene.add(posts, rails);
}

/** Builds sky, lights and the practice ground. Returns the sun so it can follow the car (shadows). */
export function buildWorld(scene: THREE.Scene, renderer: THREE.WebGLRenderer): THREE.DirectionalLight {
  // sky + matching image-based lighting
  const sky = new Sky();
  sky.scale.setScalar(4000);
  const u = sky.material.uniforms;
  u.turbidity.value = 4;
  u.rayleigh.value = 2.0;
  u.mieCoefficient.value = 0.0008; // haze halo around the sun (higher = big white glare)
  u.mieDirectionalG.value = 0.7;
  // stock shader draws the sun disc ~760× brighter than the sky: a white hole when you look at it
  const DISC = '760.0 * sundisc';
  if (!sky.material.fragmentShader.includes(DISC)) throw new Error('Sky shader changed: sun disc patch no longer applies');
  sky.material.fragmentShader = sky.material.fragmentShader.replace(DISC, '40.0 * sundisc');
  u.sunPosition.value.copy(SUN_DIR);
  const envScene = new THREE.Scene();
  envScene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene).texture;
  scene.environmentIntensity = 0.55;
  scene.add(sky);
  scene.fog = new THREE.Fog(0xa9aab0, 160, 1700);

  scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x4a3e2c, 0.45));
  const sun = new THREE.DirectionalLight(0xffd2a8, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 1, far: 400 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  const grass = grassTexture();
  grass.repeat.set(250, 250);
  scene.add(plane(2000, 2000, new THREE.MeshStandardMaterial({ map: grass, roughness: 1 }), 0, 0, 0));
  // small paved lot for donuts, east of the oval
  const asphalt = asphaltTexture();
  asphalt.repeat.set(5, 5);
  scene.add(plane(50, 50, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92 }), 40, 0.03, 90));

  const road = new THREE.Mesh(roadRibbon(ovalCenterline(), ROAD_W / 2, 0.06), new THREE.MeshStandardMaterial({ map: roadTexture(), roughness: 0.88 }));
  road.receiveShadow = true;
  scene.add(road);

  // outer guardrails on both hairpins
  guardrail(scene, -20, 180, 20 + ROAD_W / 2 + 0.8, 0, Math.PI);
  guardrail(scene, -20, 0, 20 + ROAD_W / 2 + 0.8, Math.PI, 2 * Math.PI);

  // cones: hairpin apexes + donut circle
  const conePts: [number, number][] = [];
  for (let a = 0.2; a < Math.PI; a += Math.PI / 6) {
    conePts.push([-20 + 15 * Math.cos(a), 180 + 15 * Math.sin(a)], [-20 + 15 * Math.cos(a + Math.PI), 15 * Math.sin(a + Math.PI)]);
  }
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) conePts.push([40 + 3 * Math.cos(a), 90 + 3 * Math.sin(a)]);
  const coneGeo = new THREE.ConeGeometry(0.22, 0.7, 12);
  coneGeo.translate(0, 0.35, 0);
  const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: 0xff5a10, roughness: 0.55 }), conePts.length);
  const m = new THREE.Matrix4();
  conePts.forEach(([x, z], i) => cones.setMatrixAt(i, m.makeTranslation(x, 0.03, z)));
  cones.castShadow = true;
  scene.add(cones);

  // Japanese cedar forest outside the pad
  const N = 1400;
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 3, 6);
  trunkGeo.translate(0, 1.5, 0);
  const leafGeo = new THREE.ConeGeometry(1.7, 11, 7);
  leafGeo.translate(0, 7.5, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 1 }), N);
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), N);
  const rand = rng(86);
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let x = 0;
    let z = 0;
    do {
      x = -260 + rand() * 520;
      z = -200 + rand() * 580;
    } while ((x > -58 && x < 18 && z > -38 && z < 218) || (x > 8 && x < 72 && z > 58 && z < 122));
    const s = 0.8 + rand() * 0.9;
    m.makeRotationY(rand() * 6.28).scale(new THREE.Vector3(s, s * (0.9 + rand() * 0.4), s)).setPosition(x, 0, z);
    trunks.setMatrixAt(i, m);
    leaves.setMatrixAt(i, m);
    leaves.setColorAt(i, col.setHSL(0.38 + rand() * 0.06, 0.3 + rand() * 0.15, 0.06 + rand() * 0.045));
  }
  scene.add(trunks, leaves);

  // distant mountain ring, hazed by fog
  const MT = 46;
  const mtGeo = new THREE.ConeGeometry(1, 1, 5);
  mtGeo.translate(0, 0.5, 0);
  const mts = new THREE.InstancedMesh(mtGeo, new THREE.MeshStandardMaterial({ color: 0x31443f, roughness: 1, flatShading: true }), MT);
  for (let i = 0; i < MT; i++) {
    const a = (i / MT) * Math.PI * 2 + rand() * 0.1;
    const d = 950 + rand() * 350;
    const r = 220 + rand() * 200;
    m.makeRotationY(rand() * 6.28).scale(new THREE.Vector3(r, 60 + rand() * 130, r * (0.7 + rand() * 0.6))).setPosition(-20 + Math.cos(a) * d, -2, 90 + Math.sin(a) * d);
    mts.setMatrixAt(i, m);
  }
  scene.add(mts);
  return sun;
}
