// Teluk Senja circuit — the track itself. A closed Catmull-Rom spline
// through control points that give the lap its memory: a long beach
// straight, the Tanjung hairpin, the Kelok Naga S-curves and a kink back
// onto the straight. Sampled once into a dense centreline; every other
// system (physics, rivals, laps, minimap) reads the samples, never the
// raw control points.

// The start/finish line sits on the bottom straight, heading east:
// sample 48 is the first sample of the straight's second segment, so
// the grid behind it is all on asphalt, not in the curve entry.
// Control points in world space. The lap runs clockwise.
export const START_INDEX = 48;
export const CONTROL_POINTS = [
  [420, 1420],
  [900, 1420],
  [1380, 1390],
  [1780, 1260],
  [2030, 1010],
  [1980, 720],
  [1720, 520],
  [1330, 470],
  [1010, 400],
  [700, 470],
  [480, 700],
  [330, 980],
  [300, 1220],
];

const SAMPLES_PER_SEGMENT = 48;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build the sampled centreline: points, tangent angle and curvature at
// every sample, plus cumulative distance so a lap position is a length.
export function buildTrack() {
  const pts = CONTROL_POINTS;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const count = samples.length;
  const dist = new Array(count).fill(0);
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    total += d;
    dist[(i + 1) % count] = total;
  }
  // Curvature from the angle change between neighbouring tangents.
  const curve = new Array(count).fill(0);
  for (let i = 0; i < count; i += 1) {
    const a = samples[(i - 1 + count) % count];
    const b = samples[(i + 1) % count];
    const a1 = Math.atan2(samples[i][1] - a[1], samples[i][0] - a[0]);
    const a2 = Math.atan2(b[1] - samples[i][1], b[0] - samples[i][0]);
    let diff = a2 - a1;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    curve[i] = diff;
  }
  return { samples, dist, curve, total, count };
}

// Nearest centreline sample to a point. A coarse scan every 4th sample
// then a local refine keeps this cheap enough to call every frame for
// six cars. Returns { index, distance, lateral } where lateral is signed
// distance from the centreline (positive = left of travel direction).
export function nearestOnTrack(track, x, y, hintIndex) {
  const { samples, count } = track;
  let best = hintIndex ?? 0;
  let bestD2 = Infinity;
  const step = 4;
  for (let i = 0; i < count; i += step) {
    const dx = samples[i][0] - x;
    const dy = samples[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  for (let k = -step; k <= step; k += 1) {
    const i = (best + k + count) % count;
    const dx = samples[i][0] - x;
    const dy = samples[i][1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const p = samples[best];
  const q = samples[(best + 1) % count];
  const tx = q[0] - p[0];
  const ty = q[1] - p[1];
  const len = Math.hypot(tx, ty) || 1;
  const lateral = ((x - p[0]) * (-ty) + (y - p[1]) * tx) / len;
  return { index: best, distance: Math.sqrt(bestD2), lateral };
}

// Lap gates: twelve checkpoints around the lap, evenly spaced by sample
// index. A car must pass them in order; crossing the start line only
// counts a lap once every gate has been visited.
export const GATE_COUNT = 12;

export function gateIndexForSample(track, sampleIndex) {
  return Math.floor(sampleIndex / track.count * GATE_COUNT) % GATE_COUNT;
}

export function startPose(track, gridSlot) {
  // Grid slots: two columns behind the start line, player at the back
  // of the grid so the race starts with cars to chase.
  const startIndex = START_INDEX;
  const p = track.samples[startIndex];
  const q = track.samples[(startIndex + 1) % track.count];
  const angle = Math.atan2(q[1] - p[1], q[0] - p[0]);
  const col = gridSlot % 2;
  const row = Math.floor(gridSlot / 2);
  const back = 55 + row * 62;
  const side = (col === 0 ? -1 : 1) * 30;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  return {
    x: p[0] - Math.cos(angle) * back + nx * side,
    y: p[1] - Math.sin(angle) * back + ny * side,
    angle,
  };
}
