// Shots — deterministic staged scenes for the screenshots. The same
// query always renders the same frame: `?shot=title`, `?shot=race`,
// `?shot=overtake` and `?shot=finish`, each with an optional `&seed=N`.
// These are real renders of the game's own code, with the live HUD,
// never composites: the scene builder places the cars on the track and
// hands the normal renderer a state to paint.
import { TUNING } from './config.js';
import { startPose, START_INDEX } from './track.js';
import { createCar } from './physics.js';
import { CARS } from './config.js';

function placeOnTrack(cars, track, progress, lateral, speed, angleOffset = 0) {
  // Progress is a fraction of the lap from the start line.
  const index = (START_INDEX + Math.floor(progress * track.count)) % track.count;
  const p = track.samples[index];
  const q = track.samples[(index + 1) % track.count];
  const angle = Math.atan2(q[1] - p[1], q[0] - p[0]) + angleOffset;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return {
    x: p[0] + nx * lateral,
    y: p[1] + ny * lateral,
    angle,
    speed,
    index,
  };
}

export function buildShotScene(shot, seed, track) {
  // Seeded wobble so each shot has its own car placement.
  let s = seed * 2654435761 % 4294967296;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const cars = [];
  const mk = (specIndex, gridSlot, progress, lateral, speed, lap, angleOffset = 0) => {
    const pose = progress === null ? startPose(track, gridSlot) : placeOnTrack(null, track, progress, lateral, speed, angleOffset);
    const car = createCar(CARS[specIndex], pose, pose.index ?? 0);
    car.x = pose.x;
    car.y = pose.y;
    car.angle = pose.angle;
    car.speed = speed;
    car.vx = Math.cos(pose.angle) * speed;
    car.vy = Math.sin(pose.angle) * speed;
    car.lap = lap;
    car.travelled = (lap - 1) + (progress ?? 0);
    car.progress = car.travelled;
    car.prevIndex = pose.index ?? 0;
    car.trackIndex = pose.index ?? 0;
    car.drifting = angleOffset !== 0;
    return car;
  };

  if (shot === 'title') {
    for (let i = 0; i < 6; i += 1) cars.push(mk(i, 5 - i, null, 0, 0, 1));
    return {
      screen: 'title', cars, raceMs: 0, speedKmh: 0, position: 6,
      banner: null, blink: true, countdownNumber: 3,
    };
  }
  if (shot === 'finish') {
    cars.push(mk(0, 0, 0.985, -18, 610, 3));
    cars.push(mk(1, 0, 0.972, 22, 585, 3));
    cars.push(mk(2, 0, 0.960, -30, 570, 3));
    cars.push(mk(4, 0, 0.940, 12, 560, 3));
    cars.push(mk(3, 0, 0.920, -8, 540, 3));
    cars.push(mk(5, 0, 0.905, 26, 530, 3));
    const player = cars[0];
    player.finished = true;
    player.finishMs = 184230;
    player.bestLapMs = 59210;
    player.lastLapMs = 60120;
    return {
      screen: 'over', cars, raceMs: 184230, speedKmh: 0, position: 1,
      banner: null, playerWon: true,
      results: cars.map((c, i) => ({ car: c, totalMs: i === 0 ? 184230 : 184230 + 2500 + Math.round(rnd() * 7000) }))
        .sort((a, b) => a.totalMs - b.totalMs),
    };
  }
  if (shot === 'overtake') {
    // Hairpin battle: the player dives inside two rivals, drifting.
    cars.push(mk(0, 0, 0.36, -26, 480, 2, -0.35));
    cars.push(mk(1, 0, 0.365, 18, 470, 2));
    cars.push(mk(2, 0, 0.372, -6, 455, 2));
    cars.push(mk(4, 0, 0.345, 24, 430, 2));
    cars.push(mk(3, 0, 0.330, -20, 420, 2));
    cars.push(mk(5, 0, 0.318, 10, 410, 2));
    const player = cars[0];
    player.bestLapMs = 60480;
    player.lastLapMs = 61200;
    return {
      screen: 'play', cars, raceMs: 98400, speedKmh: 173, position: 3,
      banner: 'HAIRPIN — BRAKE LATE', bannerColor: '#ffb02e',
    };
  }
  // 'race': busy mid-race on the S-curves, lap 2, the pack still close.
  // The player sits second, one rival just ahead, the rest strung out
  // behind along the curve so each car reads on its own.
  cars.push(mk(0, 0, 0.58, -14, 590, 2));
  cars.push(mk(1, 0, 0.60, 20, 585, 2));
  cars.push(mk(4, 0, 0.565, -32, 575, 2));
  cars.push(mk(2, 0, 0.55, 4, 580, 2));
  cars.push(mk(3, 0, 0.535, 16, 560, 2));
  cars.push(mk(5, 0, 0.52, -24, 550, 2));
  const player = cars[0];
  player.bestLapMs = 59880;
  player.lastLapMs = 60500;
  return {
    screen: 'play', cars, raceMs: 123450, speedKmh: 212, position: 2,
    banner: null,
  };
}
