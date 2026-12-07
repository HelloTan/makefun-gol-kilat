// Every tuning number and colour in one place. The pitch is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// The game is "Gol Kilat": 3v3 arcade soccer, Kucing Merah (red, attacks right) against
// Hiu Biru (blue, attacks left), a 2-minute match with a clock that can end it.

export const FIELD = {
  width: 1280,
  height: 720,
  // The playable pitch, inside the stands.
  pitchX: 90,
  pitchY: 96,
  pitchW: 1100,
  pitchH: 528,
  // The goal mouth, centred on each end line.
  goalHalf: 82,
  goalDepth: 26,
  // A shot must stay under this height to count as a goal (the crossbar).
  crossbarZ: 70,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts two minutes of play. */
export const MATCH_SECONDS = 120;

/** How long the goal celebration and the out-of-bounds pause last, in seconds. */
export const GOAL_CELEBRATION = 2.6;
export const OUT_PAUSE = 1.2;

export const PLAYER = {
  radius: 16,
  /** Base running speed, pixels per second. */
  speed: 235,
  goalkeeperSpeed: 205,
  /** Sprint multiplies speed while stamina lasts. */
  sprintMultiplier: 1.35,
  /** Stamina 0..100: sprint drains, standing still refills fastest. */
  staminaDrain: 30,
  staminaRegen: 13,
  staminaRegenIdle: 24,
  /** Below this stamina a player runs slower. */
  tiredBelow: 25,
  tiredMultiplier: 0.85,
  /** Seconds of protection from a tackle after gaining the ball. */
  protectAfterGain: 0.6,
  /** Seconds a tackler must stay close to the carrier to win the ball. */
  stealHold: 0.3,
};

export const BALL = {
  radius: 11,
  /** Friction on the ground, per second. */
  friction: 0.55,
  /** A dribbled ball trails this far ahead of its carrier. */
  dribbleLead: 20,
  /** Pass speed, pixels per second. */
  passSpeed: 560,
  /** Shot speed, pixels per second, plus a rise so a shot visibly lifts. */
  shotSpeed: 660,
  shotRise: 300,
  /** Gravity on the ball's height, pixels per second squared. */
  gravity: 950,
  /** A free ball slower than this can be picked up. */
  pickupSpeed: 320,
  /** How close a player must be to pick up a slow free ball. */
  pickupRadius: 24,
  /** How close a tackler must be to the carrier to press for a steal. Must clear the
      bodies' collision distance (two radii, 32) with room for the shove of a challenge. */
  tackleRadius: 40,
};

export const AI = {
  /** Goalkeeper comes off the line when the ball is this close and coming in. */
  keeperRushDistance: 280,
  /** The pressing defender chases the carrier; the other holds a goalside spot. */
  pressDistance: 9999,
};

export const PALETTE = {
  backdrop: '#0d1f16',
  stand: '#16281d',
  standSeatA: '#2c4a35',
  standSeatB: '#24402c',
  pitchA: '#3da35d',
  pitchB: '#35954f',
  line: '#eef6ee',
  goalPost: '#f4f6f4',
  goalNet: 'rgba(238, 246, 238, 0.55)',
  homeKit: '#e63946',
  homeKitDark: '#a8232f',
  awayKit: '#2f6fd0',
  awayKitDark: '#1d4a92',
  ball: '#f8f9f8',
  ballShadow: 'rgba(0, 0, 0, 0.35)',
  ring: '#ffd60a',
  stamina: '#7dff6a',
  staminaLow: '#ff5d5d',
  hud: '#101820',
  hudText: '#f2f5f2',
  muted: '#a8b5a8',
  title: '#ffd60a',
  panel: 'rgba(13, 24, 18, 0.88)',
  confetti: ['#ffd60a', '#e63946', '#2f6fd0', '#f8f9f8', '#7dff6a'],
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'gol-kilat.best';
