# Senja Sprint — Dusk Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/HirokiAkihiko/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/HirokiAkihiko/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Senja Sprint is an original top-down sunset circuit racer: 3 laps around the Teluk Senja coastal track against 5 rival drivers, each with their own car silhouette and pace. Brake early for the Tanjung hairpin, drift the Kelok Naga S-curves with Space, and hold the line on the beach straight — grass slows you down, kerbs bite, and the field rubber-bands to stay close for the whole race.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — ↑ / W accelerate, ↓ / S brake, ← → steer, Space handbrake drift, P pause, R restart, M mute. Mouse works too: click the menus, or hold the button and steer toward the pointer.

## What is in the race

- A closed spline circuit with a long straight, a hairpin, S-curves and a kink — lap counting only after every checkpoint gate, so cutting the infield never banks a lap
- 6 distinct cars (coupe, hatch, pickup, formula, buggy) with different top speed, acceleration and grip
- Countdown lights, lap counter, speed readout in km/h, position, race timer, best lap, minimap and a results table
- Synthesized WebAudio engine, skid and countdown sounds — no audio files
- Deterministic screenshot scenes: `?shot=title|race|overtake|finish` with `&seed=N`

---

<sub>Entered on [make.fun](https://make.fun/?ref=t7pf7df2&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
