// Senja Sprint — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between five screens: title, countdown, play,
// paused and race over.
//
// ?seed=N fixes the world. ?shot=title|race|overtake|finish (with
// &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot. ?autoplay=1
// drives the player's car with the rival AI. ?selftest=1 runs 900
// fixed steps headlessly and writes the result into the page text.
import { TUNING, CARS, BEST_KEY } from './config.js';
import { buildTrack, startPose, START_INDEX } from './track.js';
import { createCar, stepCar, collideCars, speedKmh } from './physics.js';
import { driveRival, driveAutoplay } from './rivals.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { buildShotScene } from './shots.js';
import { createRandom } from './random.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autoplay = params.get('autoplay') === '1';
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const track = buildTrack();
const rng = createRandom(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

// The race state: six cars, the clock, and which screen we are on.
const race = {
  screen: SCREEN_TITLE,
  cars: [],
  player: null,
  raceMs: 0,
  raceStartMs: 0,
  countdownLeft: TUNING.countdownSeconds,
  countdownAcc: 0,
  banner: null,
  bannerUntil: 0,
  blink: true,
  blinkAcc: 0,
  results: [],
  playerWon: false,
  muted: false,
  finishedCount: 0,
};

function resetRace() {
  race.cars = CARS.map((spec, i) => {
    const pose = startPose(track, 5 - i);
    const car = createCar(spec, pose, (START_INDEX - 20 + track.count) % track.count);
    car.lapStartMs = 0;
    return car;
  });
  // Player starts last on the grid, so there is always a field to chase.
  race.player = race.cars[0];
  race.cars[0].x = startPose(track, 5).x;
  race.cars[0].y = startPose(track, 5).y;
  race.raceMs = 0;
  race.countdownLeft = TUNING.countdownSeconds;
  race.countdownAcc = 0;
  race.banner = null;
  race.results = [];
  race.playerWon = false;
  race.finishedCount = 0;
}

function positionOf(car) {
  const sorted = [...race.cars].sort((a, b) => b.progress - a.progress);
  return sorted.indexOf(car) + 1;
}

function currentSpeedKmh() {
  return speedKmh(race.player);
}

function announce(message) {
  status.textContent = message;
}

function startCountdown() {
  resetRace();
  race.screen = SCREEN_COUNTDOWN;
  race.countdownLeft = TUNING.countdownSeconds;
  race.countdownAcc = 0;
  audio.unlock();
  audio.countdown(false);
  announce('Get ready. Three, two, one, go.');
}

function finishRace() {
  race.screen = SCREEN_OVER;
  // Any car still racing is placed behind the finishers, by progress.
  const placed = new Set(race.results.map((r) => r.car));
  const rest = [...race.cars].filter((c) => !placed.has(c)).sort((a, b) => b.progress - a.progress);
  for (const car of rest) {
    if (!car.finished) { car.finished = true; car.finishMs = race.raceMs; }
    race.results.push({ car, totalMs: race.raceMs + Math.round((1 - (car.progress % 1)) * 45000) });
  }
  race.results.sort((a, b) => a.totalMs - b.totalMs);
  race.playerWon = positionOf(race.player) === 1;
  const best = readBest();
  if (race.raceMs < best || best === 0) saveBest(race.raceMs);
  audio.finish();
  announce(`Race over. You finished position ${positionOf(race.player)}.`);
}

function renderState() {
  return {
    screen: race.screen,
    track,
    cars: race.cars,
    player: race.player,
    raceMs: race.raceMs,
    speedKmh: race.player ? currentSpeedKmh() : 0,
    position: race.player ? positionOf(race.player) : 6,
    banner: race.banner,
    bannerColor: '#ffb02e',
    blink: race.blink,
    countdownNumber: race.countdownLeft,
    results: race.results,
    playerWon: race.playerWon,
    rng,
  };
}

function stepWorld(dt, nowMs) {
  const player = race.player;
  const input = autoplay
    ? driveAutoplay(player, track)
    : window.__input.readDrive(player.angle, TUNING.viewWidth / 2);
  for (const car of race.cars) {
    const drive = car === player ? input : driveRival(car, track, player.progress, dt);
    const prevLap = car.lap;
    stepCar(car, drive, dt, track, nowMs);
    if (car === player && car.lap > prevLap) {
      audio.lap();
      race.banner = car.lap > TUNING.lapsToWin ? 'FINISH' : (car.lap === TUNING.lapsToWin ? 'FINAL LAP' : `LAP ${car.lap}`);
      race.bannerUntil = nowMs + 2200;
    }
    if (car.lap > TUNING.lapsToWin && !car.finished) {
      car.finished = true;
      car.finishMs = nowMs;
      race.finishedCount += 1;
      race.results.push({ car, totalMs: nowMs });
      race.results.sort((a, b) => a.totalMs - b.totalMs);
    }
    if (car.drifting) {
      renderer.addSkid(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20, car.angle);
    }
  }
  // Pairwise bumps.
  for (let i = 0; i < race.cars.length; i += 1) {
    for (let j = i + 1; j < race.cars.length; j += 1) {
      collideCars(race.cars[i], race.cars[j]);
    }
  }
  race.raceMs = nowMs;
  if (race.banner && nowMs > race.bannerUntil) race.banner = null;
  audio.update(player.speed / TUNING.topSpeed, player.drifting, race.screen === SCREEN_PLAY);
  if (race.player.finished && race.screen === SCREEN_PLAY) {
    // Let the player cruise to the line, then show the results once the
    // field has mostly finished or 20 seconds have passed.
    if (race.finishedCount >= 4 || nowMs - race.player.finishMs > 20000) finishRace();
  }
}

function runShot(name) {
  const scene = buildShotScene(name, seed, track);
  const player = scene.cars[0];
  const state = {
    screen: scene.screen,
    track,
    cars: scene.cars,
    player,
    raceMs: scene.raceMs,
    speedKmh: scene.speedKmh,
    position: scene.position,
    banner: scene.banner || null,
    bannerColor: scene.bannerColor || '#ffb02e',
    blink: scene.blink ?? true,
    countdownNumber: 3,
    results: scene.results || [],
    playerWon: scene.playerWon || false,
    rng,
  };
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runSelftest() {
  // Headless check: autoplay N fixed steps (?steps=, default 900) and
  // report laps, position and speed into the page so --dump-dom can
  // read the verdict.
  const stepsParam = Number.parseInt(params.get('steps') ?? '', 10);
  const steps = Number.isInteger(stepsParam) && stepsParam > 0 ? stepsParam : 900;
  resetRace();
  race.screen = SCREEN_PLAY;
  let nowMs = 0;
  for (let i = 0; i < steps; i += 1) {
    nowMs += 1000 / 60;
    const player = race.player;
    for (const car of race.cars) {
      const drive = car === player ? driveAutoplay(player, track) : driveRival(car, track, player.progress, STEP);
      stepCar(car, drive, STEP, track, nowMs);
    }
    for (let a = 0; a < race.cars.length; a += 1) {
      for (let b = a + 1; b < race.cars.length; b += 1) collideCars(race.cars[a], race.cars[b]);
    }
    race.raceMs = nowMs;
  }
  const p = race.player;
  const verdict = `SELFTEST laps=${p.lap} travelled=${p.travelled.toFixed(2)} progress=${p.progress.toFixed(2)} speed=${Math.round(p.speed)} pos=${positionOf(p)} offTrack=${p.offTrack} cars=${race.cars.map((c) => `${c.spec.name}:${c.lap}:${c.progress.toFixed(2)}`).join(',')}`;
  status.textContent = verdict;
  document.title = verdict;
  window.__shotReady = true;
  renderer.draw(renderState());
}

function runGame() {
  window.__input = createInput(canvas);
  const input = window.__input;
  resetRace();
  race.screen = SCREEN_TITLE;

  input.handlers.confirm = () => {
    audio.unlock();
    if (race.screen === SCREEN_TITLE) startCountdown();
    else if (race.screen === SCREEN_OVER) startCountdown();
  };
  input.handlers.pause = () => {
    if (race.screen === SCREEN_PLAY) { race.screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (race.screen === SCREEN_PAUSED) { race.screen = SCREEN_PLAY; announce('Resumed.'); }
  };
  input.handlers.restart = () => {
    if (race.screen !== SCREEN_TITLE) startCountdown();
  };
  input.handlers.mute = () => {
    race.muted = !race.muted;
    audio.setMuted(race.muted);
  };

  let last = performance.now();
  let accumulator = 0;
  let raceClock = 0;

  function frame(now) {
    const frameDt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    race.blinkAcc += frameDt;
    if (race.blinkAcc > 0.5) { race.blink = !race.blink; race.blinkAcc = 0; }

    if (race.screen === SCREEN_COUNTDOWN) {
      race.countdownAcc += frameDt;
      const left = TUNING.countdownSeconds - Math.floor(race.countdownAcc);
      if (left !== race.countdownLeft) {
        race.countdownLeft = Math.max(0, left);
        audio.countdown(race.countdownLeft === 0);
        if (race.countdownLeft === 0) {
          race.screen = SCREEN_PLAY;
          raceClock = 0;
          for (const car of race.cars) car.lapStartMs = 0;
          announce('Go! Race!');
        }
      }
    } else if (race.screen === SCREEN_PLAY) {
      accumulator += frameDt;
      while (accumulator >= STEP) {
        raceClock += STEP * 1000;
        stepWorld(STEP, raceClock);
        accumulator -= STEP;
      }
      renderer.updateSkids(frameDt);
    }
    renderer.draw(renderState());
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (selftest) runSelftest();
else if (shot) runShot(shot);
else runGame();
