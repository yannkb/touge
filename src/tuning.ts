import GUI from 'lil-gui';
import { defaultParams, type Params } from './sim/params';
import { inputParams } from './input/input';

const KEY = 'aito-touge-params';

export const renderParams = { renderScale: 1 };

export function loadParams(): Params {
  const p = structuredClone(defaultParams);
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved) {
      Object.assign(p, saved.car ?? {});
      Object.assign(inputParams, saved.input ?? {});
      Object.assign(renderParams, saved.render ?? {});
    }
  } catch {
    /* bad save: use defaults */
  }
  return p;
}

const RANGES: Partial<Record<keyof Params, [number, number, number]>> = {
  mass: [700, 1400, 10],
  inertia: [600, 2500, 10],
  cgHeight: [0.3, 0.8, 0.01],
  weightTransfer: [0, 2.5, 0.05],
  muFront: [0.6, 1.6, 0.01],
  muRear: [0.6, 1.6, 0.01],
  peakSlipDeg: [3, 15, 0.5],
  slideRatio: [0.4, 1, 0.01],
  slideEndDeg: [10, 45, 1],
  spinLatGrip: [0, 1, 0.01],
  maxLockDeg: [20, 45, 1],
  highSpeedSteerDeg: [3, 25, 0.5],
  casterAssist: [0, 1.5, 0.05],
  maxDriftDeg: [30, 90, 1],
  driftCatch: [0, 20, 0.5],
  torqueScale: [0.5, 3, 0.05],
  arcadeGrip: [0.6, 1.6, 0.01],
  understeerScrub: [0, 1, 0.01],
  driftLoadTime: [0, 1.5, 0.05],
  powerOversteer: [1, 3, 0.05],
  driftKick: [0, 4, 0.1],
  driftBaseDeg: [10, 45, 1],
  driftIntoRate: [5, 100, 1],
  driftCounterRate: [10, 150, 1],
  driftLiftRate: [0, 60, 1],
  driftMaxDeg: [25, 70, 1],
  driftResponse: [1, 12, 0.1],
  driftDamping: [0.6, 2, 0.05],
  driftGrip: [0.4, 1.5, 0.01],
  driftScrub: [0, 1.2, 0.01],
  brakeForce: [4000, 20000, 100],
  brakeBiasFront: [0.3, 0.8, 0.01],
  absFront: [0.3, 1.2, 0.01],
  absRear: [0.2, 1.2, 0.01],
  handbrakeForce: [0, 15000, 100],
};

export function buildTuningGui(p: Params): GUI {
  const gui = new GUI({ title: 'Tuning (saved automatically)' });
  const save = () => localStorage.setItem(KEY, JSON.stringify({ car: p, input: inputParams, render: renderParams }));
  const car = gui.addFolder('Car');
  for (const [k, [lo, hi, st]] of Object.entries(RANGES) as [keyof Params, [number, number, number]][]) {
    car.add(p, k, lo, hi, st).onChange(save);
  }
  const inp = gui.addFolder('Input');
  inp.add(inputParams, 'steerRise', 0.03, 0.5, 0.01).onChange(save);
  inp.add(inputParams, 'steerReturn', 0.02, 0.4, 0.01).onChange(save);
  inp.add(inputParams, 'pedalRise', 0.01, 0.4, 0.01).onChange(save);
  inp.add(inputParams, 'deadzone', 0, 0.3, 0.01).onChange(save);
  inp.add(inputParams, 'steerCurve', 1, 3, 0.05).onChange(save);
  gui.addFolder('Render').add(renderParams, 'renderScale', 0.5, 2, 0.05).onChange(save);
  gui.add({ copy: () => navigator.clipboard.writeText(JSON.stringify({ car: p, input: inputParams }, null, 2)) }, 'copy').name('📋 copy params');
  gui.add({ reset: () => { localStorage.removeItem(KEY); location.reload(); } }, 'reset').name('↺ reset to defaults');
  gui.close();
  return gui;
}
