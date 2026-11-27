import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Car, type CarInput } from './sim/car';
import { FixedLoop } from './sim/loop';
import { Input } from './input/input';
import { buildWorld, SUN_DIR } from './render/world';
import { CarMesh } from './render/carMesh';
import { CarCamera } from './render/camera';
import { SkidMarks, Smoke } from './render/effects';
import { Hud } from './hud';
import { buildTuningGui, loadParams, renderParams } from './tuning';
import { loadSettings, SettingsMenu } from './settings';
import { Music } from './audio/music';

const START: [number, number, number] = [0, 10, 0];

async function main(): Promise<void> {
  const params = loadParams();
  const car = new Car(params);
  car.reset(...START);

  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.45;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const sun = buildWorld(scene, renderer);
  const carMesh = await CarMesh.load(car);
  scene.add(carMesh.root);
  const skids = new SkidMarks();
  scene.add(skids.mesh);
  const smoke = new Smoke();
  scene.add(smoke.group);
  const camera = new CarCamera();
  const hud = new Hud();
  const input = new Input();
  const loop = new FixedLoop(120);
  buildTuningGui(params);

  const settings = loadSettings();
  car.transmission = settings.transmission;
  car.handling = settings.handling;
  const music = new Music();
  music.enabled = settings.music;
  music.onTrack = (t) => hud.showTrack(t.name, t.artist);
  const menu = new SettingsMenu(settings, music.available, (s, key) => {
    car.transmission = s.transmission;
    car.handling = s.handling;
    music.enabled = s.music;
    if (key === 'music') (s.music ? music.race() : music.stop());
    if (key === 'musicVolume') music.volume(s.musicVolume);
  }, () => music.next());
  // "GO" = first throttle of each run starts a fresh random Eurobeat track
  let armed = true;
  document.addEventListener('visibilitychange', () => (document.hidden ? music.pause() : music.resume()));
  if (music.available) addEventListener('pagehide', () => navigator.sendBeacon('/api/music/pause'));

  // MSAA'd HDR target → subtle bloom → tone map + sRGB
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera.cam));
  // bloom threshold sits above the sky, so only hot highlights glow (no haze around the sun)
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.06, 0.3, 3.0));
  composer.addPass(new OutputPass());

  let size = '';
  function resize(): void {
    const key = `${innerWidth}x${innerHeight}@${renderParams.renderScale}`;
    if (key === size) return;
    size = key;
    renderer.setPixelRatio(renderParams.renderScale);
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(renderParams.renderScale);
    composer.setSize(innerWidth, innerHeight);
    camera.cam.aspect = innerWidth / innerHeight;
    camera.cam.updateProjectionMatrix();
  }

  const carPos = new THREE.Vector3();
  function draw(dt: number): void {
    carMesh.update(car, dt);
    skids.update(car);
    smoke.update(car, dt);
    camera.update(car, dt);
    carMesh.root.visible = camera.mode === 'chase';
    carPos.set(car.x, 0, car.z);
    sun.position.copy(carPos).addScaledVector(SUN_DIR, 150);
    sun.target.position.copy(carPos);
    composer.render(dt);
  }

  const reset = () => {
    armed = true;
    car.reset(...START);
    skids.clear();
    camera.reset();
  };

  // test/automation hooks
  const stats = { frames: 0, fps: 0, renderer: '' };
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  stats.renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  const px = new Uint8Array(4);
  /** Frame cost without vsync/rAF throttling: n × (sim + render + GPU sync). Returns avg ms. */
  function bench(n: number): number {
    resize();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) {
      loop.advance(1 / 60, (h) => car.step(h, { throttle: 1, brake: 0, steer: -0.3, handbrake: 0 }));
      draw(1 / 60);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // forces GPU to finish
    }
    return (performance.now() - t0) / n;
  }
  const w = window as unknown as { __sim: unknown; __inputOverride?: CarInput | null };
  w.__sim = { car, params, stats, bench, reset, camera };

  let last = performance.now();
  let fpsT = 0;
  let fpsN = 0;
  function frame(now: number): void {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    resize();
    const live = input.update(dt);
    const ctl = w.__inputOverride ?? live;
    if (input.consume('reset')) reset();
    if (input.consume('camera')) camera.toggle();
    if (input.consume('menu')) menu.toggle();
    if (input.consume('nextTrack')) music.next();
    if (input.consume('shiftUp')) car.shiftUp();
    if (input.consume('shiftDown')) car.shiftDown();
    if (armed && ctl.throttle > 0.1 && !w.__inputOverride) {
      armed = false;
      if (music.enabled) music.volume(settings.musicVolume);
      music.race();
    }
    if (!menu.open) loop.advance(dt, (h) => car.step(h, ctl));
    draw(dt);
    hud.update(car);

    stats.frames++;
    fpsT += dt;
    fpsN++;
    if (fpsT >= 1) {
      stats.fps = fpsN / fpsT;
      fpsT = fpsN = 0;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

main();
