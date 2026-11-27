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

  // arcade handling (Initial D Arcade Stage-style). Angles in degrees.
  arcadeGrip: 1.0, // max cornering accel in grip, in g (beyond = understeer)
  gripYawLag: 0.08, // s, how fast the nose follows the wheel in grip
  gripRecover: 6, // 1/s, leftover slip angle fades after a drift
  understeerScrub: 0.25, // g of speed lost when asking for more turn than grip allows
  driftMinSpeed: 8, // m/s, below this no drift starts
  driftLoadTime: 0.4, // s the wheel must be held to one side before lift-off/power can slide it
  powerOversteer: 1.4, // wheelspin ratio (drive force / rear grip) needed for a power slide
  driftKick: 1.6, // rad/s, how briskly the rear steps out on entry
  driftBaseDeg: 28, // angle the car kicks out to on entry
  // in a drift the stick moves the angle: into = more, centred = hold, counter = less
  driftIntoRate: 35, // °/s at full steer into the corner
  driftCounterRate: 80, // °/s at full countersteer
  driftLiftRate: 25, // °/s lost with the throttle fully off (accel-off straightens)
  driftHandbrakeRate: 30, // °/s added by the handbrake
  driftMaxDeg: 45,
  driftResponse: 5, // rad/s, angle response speed
  driftDamping: 1.05, // ≥1 = critically damped: the angle never bounces past its target
  driftGrip: 0.95, // g of lateral accel at full angle (how hard the line bends)
  driftFullLatDeg: 25, // angle where the line bends at full driftGrip
  driftDrive: 0.9, // share of engine force kept while sideways
  driftScrub: 0.45, // g of drag at 90° (speed cost of drifting)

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
