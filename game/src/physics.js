// Car physics — one arcade model shared by the player and the rivals.
// A car has a heading and a velocity vector; grip pulls the velocity
// toward the heading, the handbrake loosens that pull so the tail steps
// out, and grass drags the car down. Collisions are soft circle pushes
// so a bump costs speed instead of ending the race.
import { TUNING } from './config.js';
import { nearestOnTrack, gateIndexForSample, GATE_COUNT } from './track.js';

export function createCar(spec, pose, trackIndex) {
  return {
    spec,
    x: pose.x,
    y: pose.y,
    angle: pose.angle,
    vx: 0,
    vy: 0,
    speed: 0,
    drifting: false,
    offTrack: false,
    scrape: 0,
    trackIndex,
    prevIndex: trackIndex,
    travelled: 0,
    lap: 1,
    nextGate: 1,
    progress: 0,
    finished: false,
    finishMs: 0,
    lapStartMs: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    skid: 0,
  };
}

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// One fixed step. input: { throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool }. dt in seconds. nowMs is the race clock.
export function stepCar(car, input, dt, track, nowMs) {
  const top = car.offTrack ? TUNING.offTrackTopSpeed : car.spec.topSpeed;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;

  if (input.throttle > 0 && forwardSpeed < top) {
    car.vx += forwardX * car.spec.accel * input.throttle * dt;
    car.vy += forwardY * car.spec.accel * input.throttle * dt;
  }
  if (input.brake > 0) {
    if (forwardSpeed > 30) {
      car.vx -= forwardX * TUNING.brake * input.brake * dt;
      car.vy -= forwardY * TUNING.brake * input.brake * dt;
    } else {
      car.vx -= forwardX * car.spec.accel * 0.5 * input.brake * dt;
      car.vy -= forwardY * car.spec.accel * 0.5 * input.brake * dt;
    }
  }

  // Steering bites harder at speed, less at a standstill; the handbrake
  // trades grip for rotation so a drift reads on screen.
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 240);
  const steerAmount = input.steer * TUNING.steerRate * speedFactor
    * (input.handbrake ? TUNING.driftSteerBoost : 1)
    * (forwardSpeed >= 0 ? 1 : -1);
  car.angle += steerAmount * dt;
  car.drifting = input.handbrake && Math.abs(forwardSpeed) > 180 && Math.abs(input.steer) > 0.25;

  // Grip: split velocity into forward and sideways parts, damp the
  // sideways part. A drift keeps more of it, so the car slides.
  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const fwd = car.vx * nx + car.vy * ny;
  const sideX = car.vx - fwd * nx;
  const sideY = car.vy - fwd * ny;
  const grip = car.drifting ? TUNING.driftGrip : car.spec.grip;
  const keep = Math.exp(-grip * dt);
  car.vx = fwd * nx + sideX * keep;
  car.vy = fwd * ny + sideY * keep;

  // Drag, heavier on grass.
  const drag = car.offTrack ? TUNING.grassDrag : TUNING.drag;
  const dragKeep = Math.exp(-drag * dt * Math.abs(fwd) / 400);
  car.vx *= dragKeep;
  car.vy *= dragKeep;

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  if (car.drifting) car.skid = Math.min(1, car.skid + dt * 4);
  else car.skid = Math.max(0, car.skid - dt * 3);

  // Where am I on the track, and am I still on the asphalt?
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = Math.abs(near.lateral) > TUNING.trackHalfWidth + 6;
  car.scrape = car.offTrack ? 0 : Math.max(0, Math.abs(near.lateral) - (TUNING.trackHalfWidth - 14)) / 14;

  // Lap progress: accumulate forward motion along the centreline. The
  // delta is only trusted while the car is on the asphalt and the jump
  // is small, so cutting across the infield (or a wild nearest-sample
  // jump) cannot bank lap distance. Gates must be visited in order
  // before the start line will close a lap.
  if (!car.finished) {
    let delta = near.index - car.prevIndex;
    if (delta > track.count / 2) delta -= track.count;
    if (delta < -track.count / 2) delta += track.count;
    if (!car.offTrack && Math.abs(delta) < 40) {
      car.travelled += delta / track.count;
    }
    car.prevIndex = near.index;
    const gate = gateIndexForSample(track, near.index);
    if (gate === car.nextGate % GATE_COUNT) car.nextGate += 1;
    const lapsDone = Math.floor(car.travelled + 0.0001);
    if (lapsDone >= car.lap && car.nextGate - 1 >= GATE_COUNT) {
      completeLap(car, nowMs);
    }
    car.progress = car.travelled;
  }
  return near;
}

function completeLap(car, nowMs) {
  const lapMs = nowMs - car.lapStartMs;
  car.lastLapMs = lapMs;
  if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
  car.lap += 1;
  car.lapStartMs = nowMs;
  car.nextGate = 1;
}

// Soft bumper-car push between two cars so the field can touch without
// a pile-up freezing the race.
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const damp = 0.86;
  a.vx *= damp; a.vy *= damp;
  b.vx *= damp; b.vy *= damp;
}

export function speedKmh(car) {
  return Math.round(car.speed * TUNING.kmhPerPps);
}

export { wrapAngle };
