// EMBERFALL — every tuning number and colour in one place.
// The world is a fixed 2400x1600 clearing; the renderer shows a 1280x720 window of it and the
// camera follows the survivor. No rule below depends on the screen size.
export const WORLD = { width: 2400, height: 1600 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn), in seconds of play. Night falls in the last third. */
export const DAY_LENGTH = 75;
/** Fraction of the day that is daylight (0 = dawn, 1 = next dawn). */
export const DAYLIGHT_END = 0.62;

export const PLAYER = {
  radius: 16,
  speed: 210,
  sprintSpeed: 300,
  maxHp: 100,
  maxHunger: 100,
  maxStamina: 100,
  attackRange: 78,
  attackArc: 1.9,
  attackCooldown: 0.34,
  axeDamage: 34,
  invulnerable: 0.8,
  hungerPerSecond: 0.42,
  starvePerSecond: 2.2,
  regenNearFire: 3.0,
  staminaDrain: 22,
  staminaRegen: 14,
};

export const RESOURCE = {
  treeHp: 3,
  rockHp: 4,
  berryHp: 1,
  woodPerChop: 1,
  stonePerHit: 1,
  respawnSeconds: 45,
};

export const WOLF = {
  radius: 15,
  hp: 55,
  speed: 132,
  speedPerNight: 9,
  damage: 12,
  attackCooldown: 0.9,
  senseRadius: 560,
  dropBerryChance: 0.5,
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3 },
  torch: { wood: 2, stone: 0 },
  wall: { wood: 4, stone: 0 },
  spear: { wood: 3, stone: 2 },
};
export const COOK = { berries: 1, hunger: 55 };

export const SCORE = { perDay: 100, perWolf: 25, perGather: 2, perBuild: 15 };

export const PALETTE = {
  grassA: '#4a7c3a',
  grassB: '#557f3d',
  grassC: '#3f6d33',
  dirt: '#7a5c38',
  water: '#2e6f8e',
  waterDeep: '#245a75',
  treeTrunk: '#6b4a2b',
  treeLeaf: '#2e6b2a',
  treeLeaf2: '#3d8a35',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berryBush: '#2a5d24',
  berry: '#e5484d',
  player: '#e8b64c',
  playerHood: '#7a4a21',
  wolf: '#3a3f4a',
  wolfEye: '#ffb020',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  wall: '#8a6a42',
  torch: '#c98f3d',
  panel: 'rgba(12, 16, 12, 0.72)',
  panelBorder: 'rgba(255, 255, 255, 0.16)',
  text: '#f2f0e4',
  muted: '#b9bfae',
  hp: '#e5484d',
  hunger: '#f2a33c',
  stamina: '#5ec8e5',
  night: 'rgba(6, 10, 28, 0.82)',
  dusk: 'rgba(30, 16, 48, 0.45)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';
