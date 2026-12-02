// Senja Sprint — tuning and car roster. One place for every number the
// race is tuned from, so lap length, grip and rival pace can be argued
// about here without touching the simulation.
export const TUNING = {
  viewWidth: 1280,
  viewHeight: 720,
  worldWidth: 2600,
  worldHeight: 1800,
  lapsToWin: 3,
  trackHalfWidth: 62,
  carLength: 46,
  carWidth: 24,
  accel: 560,
  brake: 900,
  reverseMax: 140,
  topSpeed: 660,
  offTrackTopSpeed: 260,
  steerRate: 2.9,
  grip: 7.5,
  driftGrip: 2.1,
  driftSteerBoost: 1.45,
  drag: 0.22,
  grassDrag: 1.6,
  // Speed shown on the HUD: pixels per second mapped to km/h.
  kmhPerPps: 0.36,
  countdownSeconds: 3,
  rubberBand: 0.07,
  aiLookAhead: 0.55,
};

// Six cars on the grid. The player drives the amber coupe "Kancil GT";
// each rival has its own silhouette, colour and pace so the field reads
// at a glance on the minimap and in a screenshot.
export const CARS = [
  { name: 'Kancil GT', driver: 'You', color: '#ffb02e', dark: '#c47a00', body: 'coupe', topSpeed: 660, accel: 560, grip: 7.5 },
  { name: 'Ombak S1', driver: 'Rani', color: '#2ec4b6', dark: '#0e7c72', body: 'hatch', topSpeed: 648, accel: 545, grip: 7.8 },
  { name: 'Bulan RX', driver: 'Dimas', color: '#9b5de5', dark: '#5f2ea6', body: 'coupe', topSpeed: 655, accel: 552, grip: 7.4 },
  { name: 'Pasir Pickup', driver: 'Budi', color: '#7ec850', dark: '#3f7a1e', body: 'pickup', topSpeed: 630, accel: 570, grip: 7.0 },
  { name: 'Langit F1', driver: 'Sinta', color: '#f1faee', dark: '#8d99ae', body: 'formula', topSpeed: 668, accel: 540, grip: 8.1 },
  { name: 'Mawar Buggy', driver: 'Tono', color: '#ef476f', dark: '#a11a3d', body: 'buggy', topSpeed: 640, accel: 565, grip: 7.2 },
];

export const COLORS = {
  grassA: '#3d6b2f',
  grassB: '#356028',
  sand: '#c9a86a',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  kerbRed: '#d64545',
  kerbWhite: '#f2ede4',
  lineWhite: '#e8e6df',
  lineYellow: '#e9c46a',
  hudPanel: 'rgba(10, 14, 24, 0.72)',
  hudText: '#fff7e0',
  hudDim: '#b9c0e8',
  hudAmber: '#ffb02e',
  hudGreen: '#7dffb0',
  hudRed: '#ff5a6e',
  skyDusk: '#2b1d4e',
  sea: '#1d4e6b',
};

export const BEST_KEY = 'senja-sprint-best-ms';
