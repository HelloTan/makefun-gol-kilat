// Gol Kilat — tuning & constants for the 3v3 derby.
// One place for every number the game balances on, so a tweak never
// means hunting through the simulation or the renderer.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The pitch sits inside the stands; the crowd lives in the margin.
export const PITCH = { x: 70, y: 96, w: 1140, h: 528 };
export const GOAL_DEPTH = 30;
export const GOAL_MOUTH = 170; // height of the opening on the goal line
export const CROSSBAR_Z = 46; // a shot must stay under this to count

export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION = 2.6; // seconds the goal banner stays up

export const PLAYER_R = 14;
export const BALL_R = 7;
export const BALL_FRICTION = 0.55; // per-second damping on a loose ball
export const BALL_WALL_BOUNCE = 0.62;

export const SPEED_FIELD = 238; // px/s, outfield base speed
export const SPEED_KEEPER = 205;
export const SPRINT_MULT = 1.35;
export const DRIBBLE_MULT = 0.82; // carrying the ball costs pace
export const LOW_STAMINA_MULT = 0.85;

export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 30; // per second while sprinting
export const STAMINA_REGEN = 13; // per second while moving
export const STAMINA_REGEN_IDLE = 24; // per second while standing still
export const STAMINA_LOW = 25; // below this a player runs slower

export const PASS_SPEED = 545;
export const SHOOT_SPEED = 660;
export const SHOT_RISE = 250; // initial vertical speed of a shot
export const GRAVITY_Z = 620; // px/s^2 pulling the ball back down
export const SHOT_SPREAD_DEG = 7; // long shots wander this much (seeded)

export const STEAL_DIST = 40; // a defender this close starts a steal
export const STEAL_TIME = 0.3; // seconds pressed before the ball is won
export const TACKLE_COOLDOWN = 0.6; // seconds before the same player can steal again
export const PASS_TRAP_RADIUS = 26; // receiver traps a ball this close

export const KEEPER_REACT = 0.24; // seconds before the keeper commits to a dive
export const KEEPER_DIVE_SPEED = 430;

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Kucing Merah',
    short: 'KUCING MERAH',
    color: '#e8443a',
    dark: '#8f1d16',
    trim: '#ffd9d0',
    attackDir: 1, // attacks the right-hand goal
    startX: PITCH.x + 150,
  },
  away: {
    key: 'away',
    name: 'Hiu Biru',
    short: 'HIU BIRU',
    color: '#2f7fe0',
    dark: '#173f7d',
    trim: '#cfe6ff',
    attackDir: -1, // attacks the left-hand goal
    startX: PITCH.x + PITCH.w - 150,
  },
};

// Formation anchors, as fractions of the pitch, per role. The keeper
// stands on his line; the two outfield players start staggered.
export const FORMATION = {
  gk: { fx: 0.03, fy: 0.5 },
  f1: { fx: 0.32, fy: 0.3 },
  f2: { fx: 0.32, fy: 0.7 },
};

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const TAU = Math.PI * 2;
