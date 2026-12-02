// Rival drivers — five AI cars that race the same spline the player
// does. Each one aims at a point ahead on the centreline, brakes for
// corners it can see coming, and gets a small rubber-band nudge so the
// field stays close for a whole race instead of spreading out.
import { wrapAngle } from './physics.js';
import { TUNING } from './config.js';

// Target speed from the sharpest corner in the look-ahead window: a
// hairpin ahead means lift now, a straight means flat out.
export function cornerSpeedAhead(track, car, lookAheadSamples) {
  let worst = 0;
  const start = car.trackIndex;
  for (let i = 0; i < lookAheadSamples; i += 1) {
    const c = Math.abs(track.curve[(start + i) % track.count]);
    if (c > worst) worst = c;
  }
  // Curvature per sample is small on straights (~0.001) and large in
  // the hairpin (~0.03): map it onto a speed the car can actually hold.
  const t = Math.min(1, worst / 0.028);
  return car.spec.topSpeed * (1 - 0.62 * t);
}

export function driveRival(car, track, playerProgress, dt) {
  const lookSamples = Math.max(10, Math.floor(car.speed * TUNING.aiLookAhead / 12));
  const targetIndex = (car.trackIndex + lookSamples) % track.count;
  const tx = track.samples[targetIndex][0];
  const ty = track.samples[targetIndex][1];
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const diff = wrapAngle(desired - car.angle);

  // Rubber-band: a rival far behind the player gets a little extra
  // pace, one far ahead gets a little less, so the pack never splits.
  const gap = playerProgress - car.progress;
  const band = 1 + Math.max(-TUNING.rubberBand, Math.min(TUNING.rubberBand, gap * 0.12));
  const cornerSpeed = cornerSpeedAhead(track, car, lookSamples * 2);
  let targetSpeed = Math.min(car.spec.topSpeed * band, cornerSpeed * band);
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, TUNING.offTrackTopSpeed);

  const forwardSpeed = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
  const throttle = forwardSpeed < targetSpeed ? 1 : 0;
  // Brake hard when the corner demands much less speed than we carry,
  // or when we are pointed well away from the target.
  const brake = (forwardSpeed > targetSpeed + 90 || Math.abs(diff) > 1.1) ? 1 : 0;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // A rival that has spun around (or been shoved) reverses briefly
  // instead of driving the wrong way down the track.
  const reversing = Math.abs(diff) > 2.4 && forwardSpeed < 60;
  return {
    throttle: reversing ? 0 : throttle,
    brake: reversing ? 1 : brake,
    steer: reversing ? -steer : steer,
    handbrake: false,
  };
}

// The player's car under autopilot: same driver, used by the ?autoplay
// playtest and by the title-screen demo cars.
export function driveAutoplay(car, track) {
  return driveRival(car, track, car.progress, 0);
}
