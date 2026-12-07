// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot
// (chase the ball, dribble at the goal, shoot from range), so the frame is what a short
// game really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 24;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 400;

/** The autopilot's move: chase the ball, or dribble at the goal and shoot from range.
 *  It plays like a casual human: it passes to an open teammate when the press closes
 *  in, instead of dribbling through everyone. */
function autopilot(state, world) {
  const ball = state.ball;
  const me = state.players[state.controlled];
  const goalX = state.pitch.x + state.pitch.w;
  const goalY = state.pitch.cy;
  const input = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, passX: null, passY: null };
  if (ball.owner === me.index) {
    const dx = goalX - me.x;
    const dy = goalY - me.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 330) {
      // In range: shoot at the corner away from the goalkeeper.
      const keeper = state.players[3];
      input.shoot = true;
      input.mx = dx / d;
      input.my = keeper.y > goalY ? -1 : 1;
      return input;
    }
    // Pressed and a teammate has room: pass to them instead of dribbling on.
    let nearestFoe = Infinity;
    for (const foe of state.players) {
      if (foe.team === me.team) continue;
      nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - me.x, foe.y - me.y));
    }
    if (nearestFoe < 60) {
      let bestMate = null;
      let bestRoom = 130;
      for (const mate of state.players) {
        if (mate.team !== me.team || mate === me) continue;
        let nearest = Infinity;
        for (const foe of state.players) {
          if (foe.team === me.team) continue;
          nearest = Math.min(nearest, Math.hypot(foe.x - mate.x, foe.y - mate.y));
        }
        if (nearest > bestRoom) {
          bestRoom = nearest;
          bestMate = mate;
        }
      }
      if (bestMate !== null) {
        input.pass = true;
        input.passX = bestMate.x;
        input.passY = bestMate.y;
        return input;
      }
    }
    // Dribble at the goal, with a little swerve so the run reads on screen.
    const swerve = Math.sin(state.timeLeft * 2.2) * 0.45;
    const nx = dx / d;
    const ny = dy / d;
    input.mx = nx - ny * swerve;
    input.my = ny + nx * swerve;
    input.sprint = true;
    return input;
  }
  // No ball: run at it, cutting off the carrier.
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  input.mx = dx / d;
  input.my = dy / d;
  input.sprint = d > 120;
  return input;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best goal difference to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.idleStep(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    // 24 seconds of open play: celebrations and restarts do not count toward it, so
    // the shot ends in the middle of the action, not on a goal banner.
    let playSteps = 0;
    const target = PLAY_SECONDS / STEP;
    for (let index = 0; index < 90 / STEP && playSteps < target; index += 1) {
      world.step(STEP, autopilot(state, world), false);
      if (state.phase === 'play') playSteps += 1;
      if (state.phase === 'fulltime') break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play until the home team scores — the player's team celebrating is the shot.
    for (let index = 0; index < GOAL_LIMIT_SECONDS / STEP; index += 1) {
      const events = world.step(STEP, autopilot(state, world), false);
      if ((events & EVENT_GOAL) && state.lastGoal === 'home') break;
      if (state.phase === 'fulltime') break;
    }
    if (state.phase !== 'goal') {
      // No goal came in the limit: stage one through the real goal detection — a shot from
      // close range, let the simulation carry it over the line.
      world.reset();
      const shooter = state.players[2];
      shooter.x = state.pitch.x + state.pitch.w - 300;
      shooter.y = state.pitch.cy - 30;
      state.ball.owner = shooter.index;
      state.controlled = shooter.index;
      for (let index = 0; index < 300; index += 1) {
        const events = world.step(STEP, { mx: 1, my: 0, sprint: false, pass: false, shoot: true, passX: null, passY: null }, false);
        if (events & EVENT_GOAL) break;
        if (state.phase !== 'play') break;
      }
    }
    // Let the celebration run a beat so the confetti is in the air.
    for (let index = 0; index < 0.9 / STEP; index += 1) world.step(STEP, { mx: 0, my: 0, sprint: false, pass: false, shoot: false, passX: null, passY: null }, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // End: play the whole match out, so the shot is a real full-time screen.
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    const events = world.step(STEP, autopilot(state, world), false);
    if (events & EVENT_FULLTIME) break;
  }
  return { screen: SCREEN_OVER, best: state.scoreHome - state.scoreAway };
}
