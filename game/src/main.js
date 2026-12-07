// Gol Kilat — boot, fixed-step loop, and the live handle the
// play-tests drive. The loop renders every animation frame but only
// steps the simulation in 1/60 slices, so the match plays the same
// on any machine. A frozen shot scene renders without stepping.

import { VIEW_H, VIEW_W } from './config.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { applyShot } from './shots.js';
import { createSound } from './sound.js';
import { createWorld, restartAfterFullTime, startFromTitle, stepWorld, togglePause } from './world.js';

const DT = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shotName = params.get('shot');
const autopilot = params.has('autoplay');

const world = createWorld(seed, { autopilot });
const input = createInput();
const sound = createSound();
input.attach(window);
input.attachMouse(canvas);

// A shot scene is applied once and the world stays frozen there.
if (shotName) applyShot(world, shotName);

// Sounds follow the match: kicks on shots, whistles at the
// boundaries, cheers on goals. The previous phase is the trigger.
let lastPhase = world.phase;
let lastScoreHome = world.score.home;
let lastScoreAway = world.score.away;
function playPhaseSounds() {
  if (world.phase !== lastPhase) {
    if (world.phase === 'playing' && lastPhase === 'title') sound.whistle();
    if (world.phase === 'fulltime') sound.whistle(true);
    lastPhase = world.phase;
  }
  if (world.score.home !== lastScoreHome || world.score.away !== lastScoreAway) {
    sound.cheer();
    lastScoreHome = world.score.home;
    lastScoreAway = world.score.away;
  }
}

// The handle the smoke test and the autopilot checks drive.
window.__golKilat = {
  world,
  input,
  sound,
  start() {
    if (world.phase === 'title') startFromTitle(world);
  },
  state() {
    return {
      phase: world.phase,
      clock: world.clock,
      time: world.time,
      score: { ...world.score },
      ball: { x: world.ball.x, y: world.ball.y, owner: world.ball.owner },
      controlledId: world.controlledId,
      events: [...world.events],
    };
  },
};

let last = performance.now();
let acc = 0;
function frame(now) {
  const elapsed = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (!world.frozen) {
    acc += elapsed;
    let guard = 0;
    while (acc >= DT && guard < 8) {
      // Menu-level keys are handled here, once per frame — but only
      // on the menu screens, so a Space during play still reaches
      // the simulation as a shot.
      if (world.phase === 'title' || world.phase === 'fulltime') {
        if (input.consume('shoot')) {
          sound.click();
          if (world.phase === 'title') startFromTitle(world);
          else restartAfterFullTime(world);
        }
      }
      if (input.consume('pause')) togglePause(world);
      stepWorld(world, input, DT);
      playPhaseSounds();
      acc -= DT;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
  }
  render(ctx, world);
  requestAnimationFrame(frame);
}

// A click anywhere starts the match from the title screen.
canvas.addEventListener('mousedown', () => {
  if (world.phase === 'title') {
    sound.ensure();
    sound.click();
    startFromTitle(world);
  } else if (world.phase === 'fulltime') {
    sound.ensure();
    restartAfterFullTime(world);
  }
});
window.addEventListener('keydown', () => sound.ensure(), { once: true });

document.title = 'Gol Kilat. Tekan Spasi atau klik untuk mulai.';
render(ctx, world);
requestAnimationFrame(frame);
