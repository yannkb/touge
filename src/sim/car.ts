import type { Params } from './params';
import { tireCurve } from './tire';

export interface CarInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1, positive = left
  handbrake: number; // 0..1
}
export const NO_INPUT: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };

const G = 9.81;
const DEG = Math.PI / 180;
const RPM_PER_RADS = 60 / (2 * Math.PI);

// 4A-GE-ish torque curve (Nm)
const TQ_RPM = [800, 2500, 4000, 4800, 6000, 6600, 7600];
const TQ_NM = [90, 120, 140, 149, 145, 140, 118];

export function engineTorque(rpm: number): number {
  if (rpm <= TQ_RPM[0]) return TQ_NM[0];
  for (let i = 1; i < TQ_RPM.length; i++) {
    if (rpm <= TQ_RPM[i]) {
      const t = (rpm - TQ_RPM[i - 1]) / (TQ_RPM[i] - TQ_RPM[i - 1]);
      return TQ_NM[i - 1] + t * (TQ_NM[i] - TQ_NM[i - 1]);
    }
  }
  return TQ_NM[TQ_NM.length - 1];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Planar 3-DOF car (x, z, yaw), bicycle model. World is three.js-style: y up,
 * heading 0 faces +z, forward = (sin h, cos h), left = (cos h, −sin h).
 * Positive yaw rate / steer / lateral velocity = left.
 */
export class Car {
  x = 0;
  z = 0;
  heading = 0;
  vx = 0;
  vz = 0;
  yawRate = 0;
  gear = 1;
  reverse = false;
  transmission: 'auto' | 'manual' = 'auto';
  private wheelRpm = 0;

  // telemetry (read-only for render/HUD/tests)
  steerAngle = 0;
  rpm = 900;
  driftAngle = 0; // body slip β, rad (+ = velocity left of nose)
  slipFront = 0;
  slipRear = 0;
  loadFront = 0;
  loadRear = 0;
  latGripRear = 1; // friction-circle lateral capacity left at rear (0..1)
  wheelspin = false;
  rearSliding = false;

  private ax = 0; // filtered longitudinal accel, drives weight transfer

  constructor(public p: Params) {}

  get speed(): number {
    return Math.hypot(this.vx, this.vz);
  }
  get forwardSpeed(): number {
    return this.vx * Math.sin(this.heading) + this.vz * Math.cos(this.heading);
  }

  /** Sequential manual: +1 gear. */
  shiftUp(): void {
    if (this.transmission === 'manual' && !this.reverse && this.gear < this.p.gears.length) this.gear++;
  }

  /** Sequential manual: −1 gear, refused if it would over-rev the engine. */
  shiftDown(): void {
    if (this.transmission !== 'manual' || this.reverse || this.gear <= 1) return;
    const rpm = this.wheelRpm * this.p.gears[this.gear - 2] * this.p.finalDrive;
    if (rpm < this.p.redline + 200) this.gear--;
  }

  reset(x = 0, z = 0, heading = 0): void {
    Object.assign(this, { x, z, heading, vx: 0, vz: 0, yawRate: 0, gear: 1, reverse: false, ax: 0 });
  }

  step(dt: number, input: CarInput): void {
    const p = this.p;
    const m = p.mass;
    const a = p.cgToFront;
    const b = p.cgToRear;
    const L = a + b;
    const sh = Math.sin(this.heading);
    const ch = Math.cos(this.heading);
    const u = this.vx * sh + this.vz * ch; // forward
    const w = this.vx * ch - this.vz * sh; // lateral (left)
    const r = this.yawRate;
    const speed = Math.hypot(u, w);
    const beta = speed > 1 && u > 0 ? Math.atan2(w, u) : 0;

    // --- steering: speed-limited in grip, full lock when countersteering, caster self-align
    const maxLock = p.maxLockDeg * DEG;
    const gripLimit = maxLock + (p.highSpeedSteerDeg * DEG - maxLock) * clamp(speed / 40, 0, 1);
    const counter = input.steer * beta > 0 && Math.abs(beta) > 3 * DEG;
    const delta = clamp(input.steer * (counter ? maxLock : gripLimit) + p.casterAssist * beta, -maxLock, maxLock);

    // --- axle loads with longitudinal weight transfer
    const transfer = ((m * this.ax * p.cgHeight) / L) * p.weightTransfer;
    const Nf = Math.max(0.1 * m * G, (m * G * b) / L - transfer);
    const Nr = Math.max(0.1 * m * G, (m * G * a) / L + transfer);

    // --- reverse gear: hold brake at a stop
    if (!this.reverse && speed < 0.3 && input.brake > 0.1 && input.throttle < 0.1) this.reverse = true;
    if (this.reverse && input.throttle > 0.1 && u > -0.5) this.reverse = false;
    const drive = this.reverse ? input.brake : input.throttle;
    const pedal = this.reverse ? input.throttle : input.brake;

    // --- engine + gearbox (auto shifts itself; manual = shiftUp/shiftDown only)
    const wheelRpm = (Math.abs(u) / p.wheelRadius) * RPM_PER_RADS;
    this.wheelRpm = wheelRpm;
    if (this.reverse) this.gear = 1;
    else if (this.transmission === 'auto') {
      const up = wheelRpm * p.gears[this.gear - 1] * p.finalDrive;
      if (up > p.upshiftRpm && this.gear < p.gears.length) this.gear++;
      else if (this.gear > 1 && up < p.downshiftRpm) {
        const lower = wheelRpm * p.gears[this.gear - 2] * p.finalDrive;
        if (lower < p.upshiftRpm - 600) this.gear--;
      }
    }
    const k = (this.reverse ? p.reverseRatio : p.gears[this.gear - 1]) * p.finalDrive;
    const rpm = Math.max(p.idleRpm, wheelRpm * k);
    const torque = rpm >= p.redline ? 0 : engineTorque(rpm) * p.torqueScale * drive;
    const FxDrive = ((torque * k * p.drivetrainEff) / p.wheelRadius) * (this.reverse ? -1 : 1);

    // --- brakes (smoothed sign near standstill so it doesn't jitter).
    // Foot brake is capped per axle (ABS + rear proportioning): it never locks,
    // so straight-line braking stays straight. Only the handbrake locks the rear.
    const sgn = clamp(u / 0.5, -1, 1);
    const maxF = p.muFront * Nf;
    const maxR = p.muRear * Nr;
    const footF = Math.min(pedal * p.brakeForce * p.brakeBiasFront, p.absFront * maxF);
    const footR = Math.min(pedal * p.brakeForce * (1 - p.brakeBiasFront), p.absRear * maxR);
    const FbF = -footF * sgn;
    const FbR = -(footR + input.handbrake * p.handbrakeForce) * sgn;

    // --- friction circle: longitudinal use eats lateral grip (wheelspin / lockup → slide)
    const demandR = FxDrive + FbR;
    const useR = Math.abs(demandR) / maxR;
    const FxR = clamp(demandR, -maxR, maxR);
    const latR = Math.max(p.spinLatGrip, Math.sqrt(Math.max(0, 1 - Math.min(useR, 1) ** 2)));
    const useF = Math.abs(FbF) / maxF;
    const FxF = clamp(FbF, -maxF, maxF);
    const latF = Math.max(p.spinLatGrip, Math.sqrt(Math.max(0, 1 - Math.min(useF, 1) ** 2)));

    // --- slip angles + lateral tire forces
    const uDen = Math.max(Math.abs(u), 3);
    const sU = u >= 0 ? 1 : -1;
    const alphaF = Math.atan2(w + a * r, uDen) - delta * sU;
    const alphaR = Math.atan2(w - b * r, uDen);
    const peak = p.peakSlipDeg * DEG;
    const slideEnd = p.slideEndDeg * DEG;
    const FyF = -p.muFront * Nf * latF * tireCurve(alphaF, peak, slideEnd, p.slideRatio);
    const FyR = -p.muRear * Nr * latR * tireCurve(alphaR, peak, slideEnd, p.slideRatio);

    // --- sum in body frame
    const cd = Math.cos(delta);
    const sd = Math.sin(delta);
    const resist = -p.dragCoef * u * Math.abs(u) - p.rollingCoef * m * G * clamp(u * 5, -1, 1);
    const Fx = FxR + FxF * cd - FyF * sd + resist;
    const Fy = FyR + FyF * cd + FxF * sd;
    let Mz = a * (FyF * cd + FxF * sd) - b * FyR;

    // arcade catch: past maxDriftDeg, torque the nose back toward the travel direction
    const over = Math.abs(beta) - p.maxDriftDeg * DEG;
    if (speed > 8 && over > 0) Mz += Math.sign(beta) * over * p.driftCatch * 10 * p.inertia;

    // --- integrate (semi-implicit Euler, world frame)
    this.vx += ((Fx * sh + Fy * ch) / m) * dt;
    this.vz += ((Fx * ch - Fy * sh) / m) * dt;
    this.yawRate += (Mz / p.inertia) * dt;
    this.heading += this.yawRate * dt;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.ax += (Fx / m - this.ax) * Math.min(1, dt * 10);

    // parked: kill creep
    if (speed < 0.05 && drive < 0.01) {
      this.vx = this.vz = 0;
      this.yawRate *= 0.9;
    }

    // --- telemetry
    this.steerAngle = delta;
    this.driftAngle = beta;
    this.slipFront = alphaF;
    this.slipRear = alphaR;
    this.loadFront = Nf;
    this.loadRear = Nr;
    this.latGripRear = latR;
    this.wheelspin = useR > 1 && demandR > 0;
    this.rearSliding = useR > 1 || Math.abs(alphaR) > peak * 1.4;
    this.rpm = Math.min(p.redline, rpm + (this.wheelspin ? (useR - 1) * 2500 : 0));
  }
}
