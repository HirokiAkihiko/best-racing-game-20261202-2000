// Renderer — paints the world on one canvas: dusk grass and sea, the
// asphalt ribbon with kerbs and a checkered start line, skid marks,
// six distinct cars, and a HUD that stays off the road (lap, speed,
// position, time, minimap). The camera follows the player's car.
import { TUNING, COLORS, CARS } from './config.js';
import { START_INDEX } from './track.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = TUNING.viewWidth;
  const H = TUNING.viewHeight;
  let grassDots = null;
  let skidMarks = [];

  function ensureGrass() {
    if (grassDots) return;
    grassDots = [];
    const rnd = makeRng(20261202);
    for (let i = 0; i < 900; i += 1) {
      grassDots.push({
        x: rnd() * TUNING.worldWidth,
        y: rnd() * TUNING.worldHeight,
        r: 2 + rnd() * 5,
        shade: rnd(),
      });
    }
  }

  function addSkid(x, y, angle) {
    skidMarks.push({ x, y, angle, life: 1 });
    if (skidMarks.length > 400) skidMarks.splice(0, skidMarks.length - 400);
  }

  function updateSkids(dt) {
    for (const m of skidMarks) m.life -= dt * 0.12;
    skidMarks = skidMarks.filter((m) => m.life > 0);
  }

  function drawTrack(camera, track) {
    const { samples, count } = track;
    // Asphalt ribbon, drawn as a thick polyline through the samples.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.asphaltEdge;
    ctx.lineWidth = TUNING.trackHalfWidth * 2 + 14;
    ctx.beginPath();
    ctx.moveTo(samples[0][0], samples[0][1]);
    for (let i = 1; i < count; i += 1) ctx.lineTo(samples[i][0], samples[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = COLORS.asphalt;
    ctx.lineWidth = TUNING.trackHalfWidth * 2;
    ctx.stroke();
    // Centre dashes.
    ctx.strokeStyle = COLORS.lineWhite;
    ctx.lineWidth = 3;
    ctx.setLineDash([26, 34]);
    ctx.beginPath();
    ctx.moveTo(samples[0][0], samples[0][1]);
    for (let i = 1; i < count; i += 1) ctx.lineTo(samples[i][0], samples[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    // Kerb stripes on the outside of the sharpest corners.
    for (let i = 0; i < count; i += 8) {
      if (Math.abs(track.curve[i]) < 0.012) continue;
      const p = samples[i];
      const q = samples[(i + 1) % count];
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      const side = track.curve[i] > 0 ? 1 : -1;
      ctx.fillStyle = (Math.floor(i / 8) % 2 === 0) ? COLORS.kerbRed : COLORS.kerbWhite;
      ctx.save();
      ctx.translate(p[0] + nx * side * (TUNING.trackHalfWidth + 4), p[1] + ny * side * (TUNING.trackHalfWidth + 4));
      ctx.rotate(ang);
      ctx.fillRect(-14, -7, 28, 14);
      ctx.restore();
    }
    // Checkered start/finish line across the track at the start sample.
    const s0 = samples[START_INDEX];
    const s1 = samples[(START_INDEX + 1) % count];
    const a = Math.atan2(s1[1] - s0[1], s1[0] - s0[0]);
    ctx.save();
    ctx.translate(s0[0], s0[1]);
    ctx.rotate(a);
    const rows = 2;
    const cols = 8;
    const cellW = 12;
    const cellH = (TUNING.trackHalfWidth * 2) / cols;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2e8';
        ctx.fillRect(-6 + r * cellW, -TUNING.trackHalfWidth + c * cellH, cellW, cellH);
      }
    }
    ctx.restore();
    void camera;
  }

  function drawCar(car, isPlayer) {
    const spec = car.spec;
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const L = TUNING.carLength;
    const Wd = TUNING.carWidth;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, L / 2 + 2, Wd / 2 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body silhouette, one per body type so rivals read apart.
    ctx.fillStyle = spec.color;
    ctx.strokeStyle = spec.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (spec.body === 'formula') {
      ctx.moveTo(-L / 2, -Wd / 2 + 4);
      ctx.lineTo(L / 2 - 10, -Wd / 2);
      ctx.lineTo(L / 2, -4);
      ctx.lineTo(L / 2, 4);
      ctx.lineTo(L / 2 - 10, Wd / 2);
      ctx.lineTo(-L / 2, Wd / 2 - 4);
      ctx.closePath();
    } else if (spec.body === 'pickup') {
      ctx.rect(-L / 2, -Wd / 2, L, Wd);
    } else if (spec.body === 'buggy') {
      ctx.moveTo(-L / 2 + 6, -Wd / 2);
      ctx.lineTo(L / 2 - 8, -Wd / 2 + 2);
      ctx.lineTo(L / 2, 0);
      ctx.lineTo(L / 2 - 8, Wd / 2 - 2);
      ctx.lineTo(-L / 2 + 6, Wd / 2);
      ctx.closePath();
    } else {
      // coupe and hatch: rounded nose, tapered tail.
      ctx.moveTo(-L / 2 + 4, -Wd / 2 + 2);
      ctx.quadraticCurveTo(L / 2 - 6, -Wd / 2 - 2, L / 2, 0);
      ctx.quadraticCurveTo(L / 2 - 6, Wd / 2 + 2, -L / 2 + 4, Wd / 2 - 2);
      ctx.quadraticCurveTo(-L / 2 - 2, 0, -L / 2 + 4, -Wd / 2 + 2);
    }
    ctx.fill();
    ctx.stroke();
    // Cabin glass.
    ctx.fillStyle = 'rgba(20, 30, 50, 0.85)';
    if (spec.body === 'pickup') {
      ctx.fillRect(-6, -Wd / 2 + 4, 12, Wd - 8);
      ctx.fillStyle = spec.dark;
      ctx.fillRect(-L / 2 + 4, -Wd / 2 + 3, 10, Wd - 6);
    } else if (spec.body === 'formula') {
      ctx.beginPath();
      ctx.ellipse(2, 0, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(spec.body === 'hatch' ? -2 : 2, 0, spec.body === 'hatch' ? 12 : 10, Wd / 2 - 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Headlight glow at dusk, two small beams ahead.
    ctx.fillStyle = 'rgba(255, 240, 180, 0.9)';
    ctx.fillRect(L / 2 - 2, -Wd / 2 + 3, 3, 4);
    ctx.fillRect(L / 2 - 2, Wd / 2 - 7, 3, 4);
    // Player marker: a small amber chevron above the car.
    if (isPlayer) {
      ctx.fillStyle = COLORS.hudAmber;
      ctx.beginPath();
      ctx.moveTo(0, -Wd / 2 - 16);
      ctx.lineTo(-7, -Wd / 2 - 26);
      ctx.lineTo(7, -Wd / 2 - 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Drift smoke behind a sliding car.
    if (car.drifting) {
      ctx.fillStyle = 'rgba(220, 220, 220, 0.35)';
      ctx.beginPath();
      ctx.arc(car.x - Math.cos(car.angle) * 22, car.y - Math.sin(car.angle) * 22, 7 + Math.random() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHud(state) {
    const p = state.player;
    const lapText = p.finished ? 'FINISH' : `LAP ${Math.min(p.lap, TUNING.lapsToWin)}/${TUNING.lapsToWin}`;
    // Top-left: lap + position.
    panel(16, 14, 210, 86);
    hudText(lapText, 30, 46, 30, COLORS.hudAmber, 'bold');
    hudText(`POS ${state.position}/6`, 30, 78, 22, COLORS.hudText, 'bold');
    hudText(`TIME ${formatMs(state.raceMs)}`, 150, 78, 15, COLORS.hudDim, '');
    // Top-right: speed, big and unmissable.
    panel(W - 216, 14, 200, 86);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudText;
    ctx.textAlign = 'right';
    ctx.fillText(`${state.speedKmh}`, W - 78, 62);
    ctx.textAlign = 'left';
    hudText('km/h', W - 70, 62, 16, COLORS.hudDim, '');
    hudText(p.offTrack ? 'OFF TRACK' : (p.drifting ? 'DRIFT!' : 'GRIP'), W - 116, 88, 14, p.offTrack ? COLORS.hudRed : (p.drifting ? COLORS.hudAmber : COLORS.hudGreen), 'bold');
    // Best lap under the speed.
    if (p.bestLapMs > 0) hudText(`BEST ${formatMs(p.bestLapMs)}`, W - 116, 118, 14, COLORS.hudDim, '');
    // Centre banner for race moments.
    if (state.banner) {
      ctx.font = 'bold 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,14,24,0.55)';
      const bw = ctx.measureText(state.banner).width + 48;
      ctx.fillRect(W / 2 - bw / 2, 118, bw, 62);
      ctx.fillStyle = state.bannerColor || COLORS.hudAmber;
      ctx.fillText(state.banner, W / 2, 162);
      ctx.textAlign = 'left';
    }
    drawMinimap(state);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = COLORS.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
  }

  function hudText(text, x, y, size, color, weight) {
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.fillText(text, x, y);
  }

  function drawMinimap(state) {
    const mw = 190;
    const mh = 132;
    const mx = W - mw - 16;
    const my = H - mh - 16;
    panel(mx, my, mw, mh);
    const sx = mw / TUNING.worldWidth;
    const sy = mh / TUNING.worldHeight;
    ctx.strokeStyle = COLORS.lineWhite;
    ctx.lineWidth = 3;
    ctx.beginPath();
    state.track.samples.forEach((pt, i) => {
      const px = mx + pt[0] * sx;
      const py = my + pt[1] * sy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.spec.color;
      ctx.beginPath();
      ctx.arc(mx + car.x * sx, my + car.y * sy, car === state.player ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(16, 10, 38, 0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hudAmber;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('SENJA SPRINT', W / 2, 190);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '28px system-ui, sans-serif';
    ctx.fillText('Dusk Coast Grand Prix  ·  Teluk Senja Circuit', W / 2, 236);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('3 laps  ·  6 cars  ·  brake early, drift the hairpin', W / 2, 272);
    // The grid, so the title already shows the cars and the track.
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudText;
    CARS.forEach((c, i) => {
      ctx.fillStyle = c.color;
      ctx.fillRect(W / 2 - 220, 320 + i * 34, 18, 18);
      ctx.fillStyle = COLORS.hudText;
      ctx.textAlign = 'left';
      ctx.fillText(`${i + 1}.  ${c.name} — ${c.driver}`, W / 2 - 190, 335 + i * 34);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#ffb02e';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(state.blink ? '▶  CLICK OR PRESS ENTER TO RACE' : 'CLICK OR PRESS ENTER TO RACE', W / 2, 580);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('↑ / W accelerate   ↓ / S brake   ← → steer   SPACE drift   P pause   M mute', W / 2, 622);
    ctx.fillText('Mouse: click the menus, or hold the button and steer toward the pointer', W / 2, 650);
    ctx.textAlign = 'left';
  }

  function drawCountdown(state) {
    drawHud(state);
    ctx.textAlign = 'center';
    const n = state.countdownNumber;
    ctx.font = 'bold 120px system-ui, sans-serif';
    ctx.fillStyle = n === 0 ? COLORS.hudGreen : COLORS.hudAmber;
    ctx.fillText(n === 0 ? 'GO!' : String(n), W / 2, H / 2 + 40);
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudText;
    ctx.fillText('Lights out in a moment — hold ↑ to launch', W / 2, H / 2 + 90);
    ctx.textAlign = 'left';
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(16, 10, 38, 0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hudAmber;
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(state.playerWon ? '🏁 YOU WIN THE SENJA SPRINT' : `FINISH — P${state.position}`, W / 2, 200);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`Total ${formatMs(state.raceMs)}   ·   Best lap ${formatMs(state.player.bestLapMs)}`, W / 2, 252);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = COLORS.hudDim;
    state.results.forEach((r, i) => {
      ctx.fillStyle = r.car === state.player ? COLORS.hudAmber : COLORS.hudText;
      ctx.fillText(`${i + 1}.  ${r.car.spec.name} — ${r.car.spec.driver}   ${formatMs(r.totalMs)}`, W / 2, 300 + i * 32);
    });
    ctx.fillStyle = COLORS.hudAmber;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('PRESS R OR CLICK TO RACE AGAIN', W / 2, 540);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 14, 24, 0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', W / 2, H / 2);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('P to resume  ·  R to restart', W / 2, H / 2 + 44);
    ctx.textAlign = 'left';
  }

  function formatMs(ms) {
    if (!ms || ms <= 0) return '--:--.--';
    const total = Math.floor(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  }

  return {
    ensureGrass,
    addSkid,
    updateSkids,
    draw(state) {
      canvas.width = W;
      canvas.height = H;
      const p = state.player;
      // Camera follows the player, clamped to the world.
      const camX = Math.max(W / 2, Math.min(TUNING.worldWidth - W / 2, p.x));
      const camY = Math.max(H / 2, Math.min(TUNING.worldHeight - H / 2, p.y));
      ctx.save();
      ctx.clearRect(0, 0, W, H);
      ctx.translate(W / 2 - camX, H / 2 - camY);
      // Dusk ground: deep green grass with the sea along the top edge.
      ctx.fillStyle = COLORS.grassA;
      ctx.fillRect(camX - W / 2 - 40, camY - H / 2 - 40, W + 80, H + 80);
      ctx.fillStyle = COLORS.sea;
      ctx.fillRect(camX - W / 2 - 40, -40, W + 80, 130);
      ctx.fillStyle = COLORS.sand;
      ctx.fillRect(camX - W / 2 - 40, 82, W + 80, 16);
      ensureGrass();
      for (const d of grassDots) {
        if (d.x < camX - W / 2 - 20 || d.x > camX + W / 2 + 20) continue;
        if (d.y < camY - H / 2 - 20 || d.y > camY + H / 2 + 20) continue;
        ctx.fillStyle = d.shade > 0.5 ? COLORS.grassB : 'rgba(255,255,255,0.05)';
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      drawTrack(null, state.track);
      // Skid marks under the cars.
      for (const m of skidMarks) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, m.life * 0.5);
        ctx.translate(m.x, m.y);
        ctx.rotate(m.angle);
        ctx.fillStyle = '#1c1c22';
        ctx.fillRect(-12, -3, 24, 3);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      // Cars furthest first so overlaps read right; player on top.
      const ordered = [...state.cars].sort((a, b) => (a === state.player ? 1 : b === state.player ? -1 : 0));
      for (const car of ordered) drawCar(car, car === state.player);
      ctx.restore();

      if (state.screen === SCREEN_TITLE) drawTitle(state);
      else if (state.screen === SCREEN_COUNTDOWN) drawCountdown(state);
      else if (state.screen === SCREEN_PLAY) drawHud(state);
      else if (state.screen === SCREEN_PAUSED) { drawHud(state); drawPaused(); }
      else if (state.screen === SCREEN_OVER) drawOver(state);
      // Speed streaks at high speed: thin lines at the screen edges.
      if (state.screen === SCREEN_PLAY && state.speedKmh > 170) {
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i += 1) {
          const y = ((i * 173 + Math.floor(state.raceMs / 40) * 7) % 720);
          ctx.beginPath();
          ctx.moveTo(8, y);
          ctx.lineTo(58, y);
          ctx.moveTo(W - 8, (y + 360) % 720);
          ctx.lineTo(W - 58, (y + 360) % 720);
          ctx.stroke();
        }
      }
    },
  };
}

export { TUNING as RENDER_TUNING };
