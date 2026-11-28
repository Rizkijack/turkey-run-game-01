// Gobble Run — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Where the turkey runs on screen; the world scrolls past it. */
export const TURKEY_X = 300;

/** Metres of run that win the game: reach the forest gate and the turkey escapes. */
export const ESCAPE_DISTANCE = 1000;

/** Pixels of run that make one metre. */
export const PX_PER_METRE = 50;

export const PLAYER = {
  width: 96,
  height: 76,
  slideHeight: 40,
  jumpVelocity: 1080,
  gravity: 2400,
  slideSeconds: 0.5,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** The farmer starts this far behind the turkey, in pixels. A hit costs 55. */
export const FARMER = {
  startGap: 150,
  maxGap: 180,
  hitCost: 55,
  recoverPerSecond: 10,
  cornBonus: 12,
};

/** Run speed in px/s: starts here, grows with distance, stops here. */
export const SPEED = { start: 430, perMetre: 0.32, max: 760 };

/** Seconds between spawns at the start; shrinks as the run goes on. */
export const SPAWN = { interval: 1.05, minInterval: 0.55, shrinkPerMetre: 0.00045 };

export const CORN = { points: 10, goldPoints: 50, size: 26 };

/** Stages of the escape: the farmyard, then the barnyard, then the kitchen. */
export const STAGES = [
  { from: 0, name: 'The Farmyard', until: 300 },
  { from: 300, name: 'The Barnyard', until: 650 },
  { from: 650, name: 'The Kitchen', until: Infinity },
];

export const PALETTE = {
  skyTop: '#2b1a4d',
  skyMid: '#7a2d5e',
  skyLow: '#c65d21',
  horizon: '#f2a541',
  sun: '#ffd97a',
  sunGlow: 'rgba(255, 190, 90, 0.35)',
  far: '#4a2b52',
  mid: '#5d2f3a',
  ground: '#3d2b1f',
  groundTop: '#6b4a2f',
  grass: '#7a9a3f',
  turkey: '#8a5230',
  turkeyBelly: '#c98a4b',
  tail: ['#d2691e', '#e8a33c', '#a0522d', '#c0392b', '#e67e22'],
  head: '#d96a5f',
  beak: '#f2c94c',
  wattle: '#e5534b',
  farmerShirt: '#b03a2e',
  farmerOveralls: '#2e5a88',
  farmerSkin: '#e8b98a',
  farmerHat: '#d9b36c',
  oven: '#23232b',
  ovenGlow: '#ff7a1a',
  knife: '#dfe6ee',
  knifeHandle: '#5d3a1a',
  corn: '#f2c94c',
  goldCorn: '#ffe27a',
  feather: '#f5efe0',
  text: '#fff3dd',
  muted: '#e8c9a0',
  panel: 'rgba(30, 16, 32, 0.72)',
  danger: '#ff5346',
  good: '#7ed957',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score and distance are kept between visits (this browser only). */
export const BEST_KEY = 'gobble-run.best';
