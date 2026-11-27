import type { CarInput } from '../sim/car';

export const inputParams = {
  steerRise: 0.14, // s, keyboard: 0 → full lock
  steerReturn: 0.07, // s, keyboard: back to centre / reversing direction
  pedalRise: 0.08, // s, keyboard throttle/brake ramp
  deadzone: 0.1, // pad stick
  steerCurve: 1.4, // pad stick exponent (>1 = finer near centre)
};

export function deadzone(v: number, dz: number): number {
  const a = Math.abs(v);
  return a < dz ? 0 : (Math.sign(v) * (a - dz)) / (1 - dz);
}

export function shapeSteer(v: number, exp: number): number {
  return Math.sign(v) * Math.abs(v) ** exp;
}

/** Move `cur` toward `target`; returning toward 0 (or flipping side) uses the faster `ret` time. */
export function ramp(cur: number, target: number, dt: number, rise: number, ret: number): number {
  const returning = Math.abs(target) < Math.abs(cur) || (cur !== 0 && Math.sign(target) !== Math.sign(cur));
  const stepSize = dt / (returning ? ret : rise);
  const d = target - cur;
  return Math.abs(d) <= stepSize ? target : cur + Math.sign(d) * stepSize;
}

export type Action = 'camera' | 'reset' | 'shiftUp' | 'shiftDown' | 'menu' | 'nextTrack';

const KEY_ACTIONS: Record<string, Action> = {
  KeyC: 'camera',
  KeyR: 'reset',
  KeyE: 'shiftUp',
  KeyQ: 'shiftDown',
  Escape: 'menu',
  KeyN: 'nextTrack',
};
// standard gamepad buttons: Y camera, Start reset, RB up, LB down, Back/Select menu
const PAD_ACTIONS: [number, Action][] = [[3, 'camera'], [9, 'reset'], [5, 'shiftUp'], [4, 'shiftDown'], [8, 'menu']];

/** Keyboard + standard-mapping gamepad → CarInput. Steer + = left. */
export class Input {
  private keys = new Set<string>();
  private kb: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
  private prevButtons: boolean[] = [];
  private actions = new Set<Action>();

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = KEY_ACTIONS[e.code];
      if (a) this.actions.add(a);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  /** One-shot actions since last call. */
  consume(action: Action): boolean {
    return this.actions.delete(action);
  }

  update(dt: number): CarInput {
    const k = (...codes: string[]) => codes.some((c) => this.keys.has(c));
    const P = inputParams;
    const steerT = (k('ArrowLeft', 'KeyA') ? 1 : 0) - (k('ArrowRight', 'KeyD') ? 1 : 0);
    this.kb.steer = ramp(this.kb.steer, steerT, dt, P.steerRise, P.steerReturn);
    this.kb.throttle = ramp(this.kb.throttle, k('ArrowUp', 'KeyW') ? 1 : 0, dt, P.pedalRise, P.pedalRise / 2);
    this.kb.brake = ramp(this.kb.brake, k('ArrowDown', 'KeyS') ? 1 : 0, dt, P.pedalRise, P.pedalRise / 2);
    this.kb.handbrake = k('Space') ? 1 : 0;

    const out = { ...this.kb };
    const pad = navigator.getGamepads?.().find((g) => g && g.connected);
    if (pad) {
      const b = (i: number) => pad.buttons[i]?.value ?? 0;
      const padSteer = shapeSteer(deadzone(-(pad.axes[0] ?? 0), P.deadzone), P.steerCurve);
      if (out.steer === 0) out.steer = padSteer;
      out.throttle = Math.max(out.throttle, b(7));
      out.brake = Math.max(out.brake, b(6));
      out.handbrake = Math.max(out.handbrake, b(0));
      const pressed = pad.buttons.map((x) => x.pressed);
      for (const [i, a] of PAD_ACTIONS) if (pressed[i] && !this.prevButtons[i]) this.actions.add(a);
      this.prevButtons = pressed;
    }
    return out;
  }
}
