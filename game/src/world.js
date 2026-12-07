// Gol Kilat — the simulation: players, ball, AI, and the rules.
// Everything here runs on a fixed 1/60 step from one seeded RNG,
// so the same seed always plays the same match.

import {
  BALL_FRICTION,
  BALL_R,
  BALL_WALL_BOUNCE,
  CROSSBAR_Z,
  FORMATION,
  GOAL_CELEBRATION,
  GOAL_DEPTH,
  GOAL_MOUTH,
  GRAVITY_Z,
  KEEPER_DIVE_SPEED,
  KEEPER_REACT,
  MATCH_SECONDS,
  PASS_SPEED,
  PASS_TRAP_RADIUS,
  PITCH,
  PLAYER_R,
  SHOOT_SPEED,
  SHOT_RISE,
  SHOT_SPREAD_DEG,
  SPEED_FIELD,
  SPEED_KEEPER,
  SPRINT_MULT,
  DRIBBLE_MULT,
  LOW_STAMINA_MULT,
  STAMINA_DRAIN,
  STAMINA_LOW,
  STAMINA_MAX,
  STAMINA_REGEN,
  STAMINA_REGEN_IDLE,
  STEAL_DIST,
  STEAL_TIME,
  TACKLE_COOLDOWN,
  TEAMS,
  clamp,
  dist,
} from './config.js';
import { makeRng } from './random.js';

const DT = 1 / 60;
const CENTER_Y = PITCH.y + PITCH.h / 2;
const HOME_NUMBERS = { gk: 1, f1: 9, f2: 7 };
const AWAY_NUMBERS = { gk: 1, f1: 10, f2: 8 };

function formationSpot(team, role) {
  const anchor = FORMATION[role];
  const fx = team.attackDir === 1 ? anchor.fx : 1 - anchor.fx;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + anchor.fy * PITCH.h,
  };
}

function makePlayer(id, team, role) {
  const spot = formationSpot(team, role);
  return {
    id,
    team: team.key,
    role,
    num: team.key === 'home' ? HOME_NUMBERS[role] : AWAY_NUMBERS[role],
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    face: team.attackDir,
    stamina: STAMINA_MAX,
    tackle: 0,
    lock: 0, // cannot retake the ball while this counts down
    dive: null, // { x, y, until } while the keeper is diving
    divePlan: null, // { at, y } — a shot the keeper will react to
    homeX: spot.x,
    homeY: spot.y,
    swerve: 0, // per-player dribble wobble phase (seeded)
  };
}

export function createWorld(seed = 1, opts = {}) {
  const rng = makeRng(seed);
  const players = [];
  for (const team of [TEAMS.home, TEAMS.away]) {
    for (const role of ['gk', 'f1', 'f2']) {
      const p = makePlayer(`${team.key}-${role}`, team, role);
      p.swerve = rng.range(0, Math.PI * 2);
      players.push(p);
    }
  }
  const world = {
    seed,
    rng,
    phase: 'title', // title | playing | paused | goal | fulltime
    pausedFrom: null,
    time: 0, // match seconds elapsed while playing
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: CENTER_Y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, passTo: null },
    goalTimer: 0,
    goalScorer: null,
    goalText: '',
    confetti: [],
    controlledId: null,
    autopilot: !!opts.autopilot,
    events: [],
    stats: { steals: { home: 0, away: 0 }, shots: { home: 0, away: 0 } },
  };
  resetKickoff(world);
  world.controlledId = nearestFieldPlayer(world, 'home', world.ball.x, world.ball.y).id;
  return world;
}

export function teamOf(world, key) {
  return TEAMS[key];
}

export function goalLineX(team) {
  // The line a team defends: home defends the left line.
  return team.key === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

export function attackLineX(team) {
  return team.key === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}

export function playerById(world, id) {
  return world.players.find((p) => p.id === id) ?? null;
}

export function ballOwner(world) {
  return world.ball.owner ? playerById(world, world.ball.owner) : null;
}

function nearestFieldPlayer(world, teamKey, fromX, fromY) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.players) {
    if (p.team !== teamKey || p.role === 'gk') continue;
    const d = dist(p.x, p.y, fromX, fromY);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function resetKickoff(world) {
  for (const p of world.players) {
    const spot = formationSpot(TEAMS[p.team], p.role);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.face = TEAMS[p.team].attackDir;
    p.tackle = 0;
    p.lock = 0;
    p.dive = null;
    p.divePlan = null;
    p.homeX = spot.x;
    p.homeY = spot.y;
  }
  world.ball.x = PITCH.x + PITCH.w / 2;
  world.ball.y = CENTER_Y;
  world.ball.z = 0;
  world.ball.vz = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.owner = null;
  world.ball.passTo = null;
  world.confetti = [];
}

function note(world, text) {
  world.events.push(text);
  if (world.events.length > 40) world.events.shift();
}

function spawnConfetti(world, x, y, teamKey) {
  const colors = teamKey === 'home'
    ? ['#e8443a', '#ffd9d0', '#ffffff', '#ffb199']
    : ['#2f7fe0', '#cfe6ff', '#ffffff', '#9dc6ff'];
  for (let i = 0; i < 42; i++) {
    world.confetti.push({
      x,
      y,
      vx: world.rng.range(-260, 260),
      vy: world.rng.range(-320, -40),
      color: world.rng.pick(colors),
      rot: world.rng.range(0, Math.PI * 2),
      vr: world.rng.range(-9, 9),
      life: world.rng.range(0.9, 1.7),
    });
  }
}

function startMatch(world) {
  world.phase = 'playing';
  note(world, 'kickoff');
}

export function startFromTitle(world) {
  if (world.phase !== 'title') return;
  world.time = 0;
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  resetKickoff(world);
  startMatch(world);
}

export function restartAfterFullTime(world) {
  if (world.phase !== 'fulltime') return;
  world.time = 0;
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  resetKickoff(world);
  startMatch(world);
}

export function togglePause(world) {
  if (world.phase === 'playing') {
    world.pausedFrom = 'playing';
    world.phase = 'paused';
  } else if (world.phase === 'paused') {
    world.phase = world.pausedFrom ?? 'playing';
    world.pausedFrom = null;
  }
}

// ---- passing & shooting ----

function pickPassTarget(world, passer, aimX, aimY) {
  const mates = world.players.filter((p) => p.team === passer.team && p.id !== passer.id);
  let best = null;
  let bestScore = -Infinity;
  const aimDx = aimX - passer.x;
  const aimDy = aimY - passer.y;
  const aimLen = Math.hypot(aimDx, aimDy) || 1;
  for (const mate of mates) {
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx * aimDx + dy * aimDy) / (d * aimLen);
    const forward = mate.x * TEAMS[passer.team].attackDir;
    const score = align * 2 - d * 0.0012 + forward * 0.0006;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function doPass(world, passer, aimX, aimY) {
  const target = pickPassTarget(world, passer, aimX, aimY);
  if (!target) return false;
  // Lead the receiver so the ball meets them, not where they stand.
  const leadX = target.x + target.vx * 0.28;
  const leadY = target.y + target.vy * 0.28;
  const dx = leadX - world.ball.x;
  const dy = leadY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / d) * PASS_SPEED;
  world.ball.vy = (dy / d) * PASS_SPEED;
  world.ball.vz = 0;
  world.ball.z = 0;
  world.ball.owner = null;
  world.ball.passTo = target.id;
  passer.lock = 0.25;
  note(world, `pass ${passer.id}->${target.id}`);
  return true;
}

function doShoot(world, shooter, aimUp, aimDown) {
  const team = TEAMS[shooter.team];
  const goalX = attackLineX(team);
  let targetY = CENTER_Y;
  if (aimUp) targetY = CENTER_Y - GOAL_MOUTH * 0.3;
  if (aimDown) targetY = CENTER_Y + GOAL_MOUTH * 0.3;
  const dx = goalX - world.ball.x;
  const dy = targetY - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  // Long shots wander: a seeded spread that grows with distance.
  const spread = world.rng.spread(SHOT_SPREAD_DEG * clamp(d / 600, 0.4, 1.6));
  const base = Math.atan2(dy, dx) + spread;
  world.ball.vx = Math.cos(base) * SHOOT_SPEED;
  world.ball.vy = Math.sin(base) * SHOOT_SPEED;
  world.ball.vz = SHOT_RISE * clamp(0.55 + d / 1400, 0.55, 1);
  world.ball.z = 2;
  world.ball.owner = null;
  world.ball.passTo = null;
  shooter.lock = 0.3;
  world.stats.shots[shooter.team] += 1;
  note(world, `shot ${shooter.id}`);
  // The keeper gets a late reaction to the shot's crossing point.
  const keeper = world.players.find((p) => p.team !== shooter.team && p.role === 'gk');
  if (keeper && world.ball.vx !== 0) {
    const t = (goalX - world.ball.x) / world.ball.vx;
    if (t > 0 && t < 1.2) {
      keeper.divePlan = { at: world.time + KEEPER_REACT, y: world.ball.y + world.ball.vy * t };
    }
  }
  return true;
}

// ---- AI ----

function aiMove(world, p, dt) {
  const team = TEAMS[p.team];
  const ball = world.ball;
  const owner = ballOwner(world);
  const oppGoalX = attackLineX(team);
  const ownGoalX = goalLineX(team);

  if (p.role === 'gk') {
    // Hold the line near the ball, then commit late to a dive.
    if (p.divePlan && world.time >= p.divePlan.at) {
      p.dive = { x: ownGoalX + team.attackDir * 4, y: clamp(p.divePlan.y, CENTER_Y - GOAL_MOUTH / 2, CENTER_Y + GOAL_MOUTH / 2), until: world.time + 0.55 };
      p.divePlan = null;
    }
    if (p.dive) {
      moveToward(p, p.dive.x, p.dive.y, KEEPER_DIVE_SPEED, dt);
      if (world.time > p.dive.until) p.dive = null;
      return;
    }
    const guardX = ownGoalX + team.attackDir * 10;
    const guardY = clamp(ball.y, CENTER_Y - GOAL_MOUTH / 2 - 10, CENTER_Y + GOAL_MOUTH / 2 + 10);
    moveToward(p, guardX, guardY, SPEED_KEEPER * 0.7, dt);
    // A keeper who ends up with the ball clears it upfield after a beat.
    if (owner === p && world.time % 1 < dt * 2) {
      doPass(world, p, oppGoalX, CENTER_Y + (p.y > CENTER_Y ? -140 : 140));
    }
    return;
  }

  if (owner === p) {
    // Carry it: swerve toward goal, pass when double-teamed, shoot close in.
    const pressers = world.players.filter(
      (q) => q.team !== p.team && dist(q.x, q.y, p.x, p.y) < 95,
    ).length;
    if (pressers >= 2) {
      doPass(world, p, oppGoalX, CENTER_Y);
      return;
    }
    const dGoal = Math.abs(oppGoalX - p.x);
    if (dGoal < 300 && world.rng.next() < dt * 0.55) {
      doShoot(world, p, false, world.rng.next() < 0.5);
      return;
    }
    const swerve = Math.sin(world.time * 2.1 + p.swerve) * 0.55;
    const dx = oppGoalX - p.x;
    const dy = CENTER_Y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    moveDirection(p, dx / len + px * swerve, dy / len + py * swerve, sprinting(p, dx), dt, true);
    return;
  }

  if (owner && owner.team === p.team) {
    // Support the carrier: drift to open space ahead of the ball.
    const anchorX = clamp(ball.x + team.attackDir * 190, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const laneY = p.role === 'f1' ? PITCH.y + PITCH.h * 0.26 : PITCH.y + PITCH.h * 0.74;
    const anchorY = laneY + (ball.y - CENTER_Y) * 0.25;
    moveToward(p, anchorX, anchorY, SPEED_FIELD * 0.62, dt);
    return;
  }

  if (!owner) {
    // Loose ball: the nearest outfield player of each team chases it.
    const nearest = nearestFieldPlayer(world, p.team, ball.x, ball.y);
    if (nearest === p) {
      moveToward(p, ball.x, ball.y, SPEED_FIELD, dt, true);
    } else {
      moveToward(p, p.homeX, p.homeY, SPEED_FIELD * 0.5, dt);
    }
    return;
  }

  // Defending: the closest presses the carrier (sprinting when far),
  // the other drops goal-side to cover.
  const carrier = owner;
  const presser = nearestFieldPlayer(world, p.team, carrier.x, carrier.y);
  if (presser === p) {
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d > 140) {
      const dx = carrier.x - p.x;
      const dy = carrier.y - p.y;
      moveDirection(p, dx / d, dy / d, true, dt, false);
    } else {
      moveToward(p, carrier.x, carrier.y, SPEED_FIELD, dt, true);
    }
  } else {
    const coverX = clamp(carrier.x - team.attackDir * 130, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    moveToward(p, coverX, p.homeY + (carrier.y - CENTER_Y) * 0.3, SPEED_FIELD * 0.7, dt);
  }
}

function sprinting(p, dx) {
  // Sprint only while actually running at something (AI press / carry).
  return Math.abs(dx) > 60 && p.stamina > STAMINA_LOW + 5;
}

// Move toward a point, capped at a top speed, facing the movement.
function moveToward(p, tx, ty, topSpeed, dt, dribble = false) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  moveDirection(p, dx / d, dy / d, topSpeed > SPEED_FIELD, dt, dribble, topSpeed);
}

function moveDirection(p, nx, ny, sprint, dt, dribble = false, topSpeed = SPEED_FIELD) {
  const len = Math.hypot(nx, ny);
  if (len < 0.01) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  nx /= len;
  ny /= len;
  let speed = topSpeed;
  if (sprint && p.stamina > 0) speed *= SPRINT_MULT;
  if (dribble) speed *= DRIBBLE_MULT;
  if (p.stamina < STAMINA_LOW) speed *= LOW_STAMINA_MULT;
  p.vx = nx * speed;
  p.vy = ny * speed;
  if (nx !== 0 || ny !== 0) p.face = Math.atan2(ny, nx);
}

// ---- the step ----

export function stepWorld(world, input, dt = DT) {
  if (world.phase === 'goal') {
    world.goalTimer -= dt;
    updateConfetti(world, dt);
    if (world.goalTimer <= 0) {
      resetKickoff(world);
      world.phase = 'playing';
      note(world, 'kickoff');
    }
    return;
  }
  if (world.phase !== 'playing') return;

  world.time += dt;
  world.clock = Math.max(0, MATCH_SECONDS - world.time);
  if (world.clock <= 0) {
    world.phase = 'fulltime';
    note(world, 'fulltime');
    return;
  }

  const owner = ballOwner(world);

  // The human drives the home outfield player nearest the ball —
  // and when a home player has the ball, that player is the one
  // under control, so a pass or shot always comes from the carrier.
  if (!world.autopilot) {
    const carrier = ballOwner(world);
    if (carrier && carrier.team === 'home' && carrier.role !== 'gk') {
      world.controlledId = carrier.id;
    } else {
      const nearest = nearestFieldPlayer(world, 'home', world.ball.x, world.ball.y);
      if (nearest) world.controlledId = nearest.id;
    }
  }

  for (const p of world.players) {
    if (p.lock > 0) p.lock -= dt;
    if (p.tackle > 0 && !(ballOwner(world) && ballOwner(world).team !== p.team)) p.tackle = 0;
    const isControlled = !world.autopilot && p.id === world.controlledId;
    if (isControlled) {
      const mv = input.moveVector();
      const sprint = input.held.has('sprint');
      if (mv.x !== 0 || mv.y !== 0) {
        moveDirection(p, mv.x, mv.y, sprint, dt, ballOwner(world) === p);
      } else {
        p.vx = 0;
        p.vy = 0;
      }
    } else {
      aiMove(world, p, dt);
    }
    // Stamina: sprinting drains, standing still recovers fastest.
    const moving = Math.hypot(p.vx, p.vy) > 10;
    const sprintingNow = moving && Math.hypot(p.vx, p.vy) > SPEED_FIELD * 1.15;
    if (sprintingNow) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * dt);
    else p.stamina = Math.min(STAMINA_MAX, p.stamina + (moving ? STAMINA_REGEN : STAMINA_REGEN_IDLE) * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - GOAL_DEPTH - 6, PITCH.x + PITCH.w + GOAL_DEPTH + 6);
    p.y = clamp(p.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
  }

  // Human actions, only when the controlled player has the ball.
  if (!world.autopilot) {
    const controlled = playerById(world, world.controlledId);
    if (controlled && ballOwner(world) === controlled) {
      if (input.consume('pass')) {
        const aim = input.aimPoint(controlled.x, controlled.y, TEAMS.home.attackDir);
        doPass(world, controlled, aim.x, aim.y);
      } else if (input.consume('shoot')) {
        doShoot(world, controlled, input.held.has('up'), input.held.has('down'));
      }
    } else {
      input.consume('pass');
      input.consume('shoot');
    }
  }

  updateBall(world, dt);
  updateSteals(world, dt);
  separatePlayers(world);
}

function updateBall(world, dt) {
  const ball = world.ball;
  const owner = ballOwner(world);
  if (owner) {
    // Dribble: the ball rides just ahead of its carrier.
    const fx = Math.cos(owner.face);
    const fy = Math.sin(owner.face);
    ball.x = owner.x + fx * (PLAYER_R + 6);
    ball.y = owner.y + fy * (PLAYER_R + 6);
    ball.z = 0;
    ball.vz = 0;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    // Carried over the line inside the mouth is a goal, same as a shot.
    const inMouth = Math.abs(ball.y - CENTER_Y) < GOAL_MOUTH / 2;
    if (ball.x < PITCH.x && inMouth) return scoreGoal(world, 'away');
    if (ball.x > PITCH.x + PITCH.w && inMouth) return scoreGoal(world, 'home');
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= GRAVITY_Z * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = ball.vz < -60 ? -ball.vz * 0.35 : 0;
    }
  }
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 8) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Goal or wall on the left / right lines.
  const inMouth = Math.abs(ball.y - CENTER_Y) < GOAL_MOUTH / 2;
  if (ball.x < PITCH.x) {
    if (inMouth && ball.z < CROSSBAR_Z) return scoreGoal(world, 'away');
    ball.x = PITCH.x;
    ball.vx = Math.abs(ball.vx) * BALL_WALL_BOUNCE;
  } else if (ball.x > PITCH.x + PITCH.w) {
    if (inMouth && ball.z < CROSSBAR_Z) return scoreGoal(world, 'home');
    ball.x = PITCH.x + PITCH.w;
    ball.vx = -Math.abs(ball.vx) * BALL_WALL_BOUNCE;
  }
  // Top / bottom walls always bounce (arcade rules, no throw-ins).
  if (ball.y < PITCH.y) {
    ball.y = PITCH.y;
    ball.vy = Math.abs(ball.vy) * BALL_WALL_BOUNCE;
  } else if (ball.y > PITCH.y + PITCH.h) {
    ball.y = PITCH.y + PITCH.h;
    ball.vy = -Math.abs(ball.vy) * BALL_WALL_BOUNCE;
  }

  // The keeper's save: a shot arriving under the bar within the
  // keeper's reach is smothered and deflected, not trapped — a shot
  // rides too high to trap, so without this the keeper never saves.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballSpeed > 200 && ball.z < 55) {
    const defending = ball.vx > 0 ? 'away' : 'home';
    const keeper = world.players.find((p) => p.team === defending && p.role === 'gk');
    if (keeper && dist(keeper.x, keeper.y, ball.x, ball.y) < PLAYER_R + BALL_R + 12) {
      ball.vx = -ball.vx * 0.4 + world.rng.range(-90, 90);
      ball.vy = world.rng.range(-220, 220);
      ball.vz = 150;
      keeper.dive = null;
      keeper.divePlan = null;
      note(world, `save ${keeper.id}`);
    }
  }

  // A loose ball is trapped by the first player who reaches it low.
  for (const p of world.players) {
    if (p.lock > 0) continue;
    if (ball.z > 18) continue;
    if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + PASS_TRAP_RADIUS) {
      ball.owner = p.id;
      ball.passTo = null;
      ball.vx = 0;
      ball.vy = 0;
      note(world, `trap ${p.id}`);
      return;
    }
  }
}

function scoreGoal(world, teamKey) {
  const team = TEAMS[teamKey];
  world.score[teamKey] += 1;
  world.phase = 'goal';
  world.goalTimer = GOAL_CELEBRATION;
  world.goalScorer = teamKey;
  world.goalText = `GOOOL! ${team.short} mencetak gol!`;
  const gx = teamKey === 'home' ? PITCH.x + PITCH.w - 40 : PITCH.x + 40;
  spawnConfetti(world, gx, CENTER_Y, teamKey);
  world.ball.vx = 0;
  world.ball.vy = 0;
  note(world, `goal ${teamKey} ${world.score.home}-${world.score.away}`);
}

function updateSteals(world, dt) {
  const owner = ballOwner(world);
  if (!owner) return;
  for (const p of world.players) {
    if (p.team === owner.team || p.lock > 0) continue;
    if (p.id === owner.id) continue;
    const d = dist(p.x, p.y, owner.x, owner.y);
    if (d < STEAL_DIST) {
      p.tackle += dt;
      if (p.tackle >= STEAL_TIME) {
        world.ball.owner = p.id;
        world.ball.passTo = null;
        owner.lock = TACKLE_COOLDOWN;
        p.tackle = 0;
        world.stats.steals[p.team] += 1;
        note(world, `steal ${p.id}`);
        return;
      }
    } else {
      p.tackle = Math.max(0, p.tackle - dt * 2);
    }
  }
}

function separatePlayers(world) {
  const list = world.players;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 1;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
  // A loose ball is blocked by bodies, not passed through.
  const ball = world.ball;
  if (!ball.owner && ball.z < 20) {
    for (const p of world.players) {
      const dx = ball.x - p.x;
      const dy = ball.y - p.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R + BALL_R;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = p.x + nx * min;
        ball.y = p.y + ny * min;
        const into = ball.vx * nx + ball.vy * ny;
        if (into < 0) {
          ball.vx -= into * nx * 1.4;
          ball.vy -= into * ny * 1.4;
        }
      }
    }
  }
}

function updateConfetti(world, dt) {
  for (const c of world.confetti) {
    c.vy += 420 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    c.life -= dt;
  }
  world.confetti = world.confetti.filter((c) => c.life > 0 && c.y < PITCH.y + PITCH.h + 90);
}

export function scoreText(world) {
  return `${world.score.home} - ${world.score.away}`;
}

export function clockText(world) {
  const s = Math.ceil(world.clock);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function fullTimeText(world) {
  const { home, away } = world.score;
  if (home === away) return `WAKTU HABIS! ${home}–${away}, hasil imbang!`;
  const winner = home > away ? TEAMS.home : TEAMS.away;
  return `WAKTU HABIS! ${home}–${away}, ${winner.name} menang!`;
}
