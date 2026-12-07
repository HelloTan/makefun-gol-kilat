// Gol Kilat — the four fixed scenes the screenshots are taken from.
// Each one puts the world into a hand-placed, fully deterministic
// state and freezes it, so the same shot always renders the same
// pixels. Times and scores match the match's own story:
// a 1–0 lead at 1:37, the goal at 1:40, 3–1 at the whistle.

import { GOAL_CELEBRATION, MATCH_SECONDS, PITCH } from './config.js';

const CENTER_Y = PITCH.y + PITCH.h / 2;
const RIGHT = PITCH.x + PITCH.w;
const LEFT = PITCH.x;

function place(world, spots) {
  for (const p of world.players) {
    const s = spots[p.id];
    if (!s) continue;
    p.x = s[0];
    p.y = s[1];
    p.vx = 0;
    p.vy = 0;
    p.face = s[2] ?? 0;
    p.tackle = 0;
    p.dive = null;
    p.divePlan = null;
  }
}

function setClock(world, remaining) {
  world.time = MATCH_SECONDS - remaining;
  world.clock = remaining;
}

function setBall(world, x, y, ownerId = null) {
  world.ball.x = x;
  world.ball.y = y;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = ownerId;
  world.ball.passTo = null;
}

function confettiBurst(world, x, y, teamKey) {
  // A frozen burst: fixed offsets, no randomness, no motion.
  const colors = teamKey === 'home'
    ? ['#e8443a', '#ffd9d0', '#ffffff', '#ffb199']
    : ['#2f7fe0', '#cfe6ff', '#ffffff', '#9dc6ff'];
  world.confetti = [];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const r = 30 + (i % 5) * 26;
    world.confetti.push({
      x: x + Math.cos(a) * r,
      y: y + Math.sin(a) * r * 0.7 - 40,
      vx: 0,
      vy: 0,
      color: colors[i % colors.length],
      rot: (i * 0.7) % (Math.PI * 2),
      vr: 0,
      life: 1.5,
    });
  }
}

export const SHOT_SCENES = {
  start(world) {
    world.phase = 'title';
    world.score = { home: 0, away: 0 };
    setClock(world, MATCH_SECONDS);
    setBall(world, PITCH.x + PITCH.w / 2, CENTER_Y);
    world.goalText = '';
    world.confetti = [];
  },
  play(world) {
    world.phase = 'playing';
    world.score = { home: 1, away: 0 };
    setClock(world, 97); // 1:37, open play, Kucing Merah ahead
    place(world, {
      'home-gk': [LEFT + 30, CENTER_Y, 0],
      'home-f1': [PITCH.x + 430, PITCH.y + 150, 0.2],
      'home-f2': [PITCH.x + 560, PITCH.y + 380, -0.3],
      'away-gk': [RIGHT - 30, CENTER_Y, Math.PI],
      'away-f1': [PITCH.x + 700, PITCH.y + 190, Math.PI],
      'away-f2': [PITCH.x + 640, PITCH.y + 420, Math.PI],
    });
    setBall(world, PITCH.x + 590, PITCH.y + 300, 'home-f2');
    world.controlledId = 'home-f2';
  },
  goal(world) {
    world.phase = 'goal';
    world.score = { home: 1, away: 0 };
    setClock(world, 100); // 1:40, just after the goal
    world.goalTimer = GOAL_CELEBRATION - 1.1;
    world.goalScorer = 'home';
    world.goalText = 'GOOOL! KUCING MERAH mencetak gol!';
    place(world, {
      'home-gk': [LEFT + 30, CENTER_Y, 0],
      'home-f1': [RIGHT - 260, PITCH.y + 200, 0.4],
      'home-f2': [RIGHT - 170, PITCH.y + 330, 0.1],
      'away-gk': [RIGHT - 46, CENTER_Y + 40, Math.PI],
      'away-f1': [PITCH.x + 760, PITCH.y + 180, Math.PI],
      'away-f2': [PITCH.x + 700, PITCH.y + 430, Math.PI],
    });
    // The ball is in the net, just under the bar.
    setBall(world, RIGHT - 12, CENTER_Y + 12);
    world.ball.z = 12;
    confettiBurst(world, RIGHT - 60, CENTER_Y, 'home');
    world.controlledId = 'home-f2';
  },
  end(world) {
    world.phase = 'fulltime';
    world.score = { home: 3, away: 1 };
    setClock(world, 0);
    place(world, {
      'home-gk': [LEFT + 30, CENTER_Y, 0],
      'home-f1': [PITCH.x + 420, PITCH.y + 170, 0],
      'home-f2': [PITCH.x + 520, PITCH.y + 390, 0],
      'away-gk': [RIGHT - 30, CENTER_Y, Math.PI],
      'away-f1': [PITCH.x + 780, PITCH.y + 200, Math.PI],
      'away-f2': [PITCH.x + 700, PITCH.y + 410, Math.PI],
    });
    setBall(world, PITCH.x + PITCH.w / 2, CENTER_Y);
    world.goalText = '';
    world.confetti = [];
  },
};

// Apply a scene by name and freeze the world so the loop renders
// but never steps it. Returns true when the scene exists.
export function applyShot(world, name) {
  const scene = SHOT_SCENES[name];
  if (!scene) return false;
  scene(world);
  world.frozen = true;
  return true;
}
