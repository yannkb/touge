/** Every tunable in one place. lil-gui edits this object live. */
export const defaultParams = {
  // body (AE86-ish)
  mass: 950, // kg
  inertia: 1250, // yaw inertia kg·m²
  cgToFront: 1.13, // m
  cgToRear: 1.27, // m  (wheelbase 2.40)
  cgHeight: 0.5, // m
  weightTransfer: 1.0, // scale on longitudinal load transfer (brake-tap turn-in lives here)

  // tires
  muFront: 1.05,
  muRear: 1.0,
  peakSlipDeg: 7, // slip angle of max grip
  slideRatio: 0.72, // grip left when fully sliding (lower = looser drifts)
  slideEndDeg: 22, // slip angle where grip has fallen to slideRatio
  spinLatGrip: 0.3, // min rear lateral grip left when wheels spin / lock

  // steering
  maxLockDeg: 34,
  highSpeedSteerDeg: 9, // grip-steer limit at 40 m/s (countersteer is never limited)
  casterAssist: 0.6, // 0..1 front wheels self-align to travel direction (real caster effect)
  maxDriftDeg: 55, // beyond this an arcade catch torque pulls the car back
  driftCatch: 6, // strength of that catch

  // drivetrain (4A-GE + T50)
  torqueScale: 1.0,
  gears: [3.587, 2.022, 1.384, 1.0, 0.861],
  finalDrive: 4.3,
  reverseRatio: 3.484,
  wheelRadius: 0.29,
  drivetrainEff: 0.85,
  redline: 7600,
  upshiftRpm: 7300,
  downshiftRpm: 3200,
  idleRpm: 900,

  // brakes & resistance
  brakeForce: 11000, // N total at full pedal
  brakeBiasFront: 0.62,
  absFront: 0.85, // max share of front grip the foot brake may use (ABS)
  absRear: 0.4, // rear proportioning: rear never brakes past 40% of its grip
  handbrakeForce: 7000, // N rear
  dragCoef: 0.38, // ½ρ·Cd·A
  rollingCoef: 0.015,
};
export type Params = typeof defaultParams;
