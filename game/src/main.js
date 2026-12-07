// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_STEAL, EVENT_WHISTLE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// A live handle for play-testing from the console (the score, the clock, the ball):
// window.__golKilat.scoreHome, .scoreAway, .timeLeft, .phase, .ball, .players.
window.__golKilat = world.state;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and the goals.
  function announce(message) {
    status.textContent = message;
  }

  /** The human's control input for one step, with the mouse aim converted to pitch pixels. */
  function readControl(actions) {
    const move = input.moveVector();
    const pointer = input.pointer();
    const scale = canvas.clientWidth > 0 ? FIELD.width / canvas.clientWidth : 1;
    return {
      mx: move.x,
      my: move.y,
      sprint: input.sprinting(),
      pass: Boolean(actions & ACTION_PASS),
      shoot: Boolean(actions & ACTION_SHOOT),
      passX: pointer === null ? null : pointer.x * scale,
      passY: pointer === null ? null : pointer.y * scale,
    };
  }

  function startGame() {
    sound.resume();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Bermain. Kucing Merah melawan Hiu Biru, 2 menit.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const diff = world.state.scoreHome - world.state.scoreAway;
    if (diff > best) {
      best = diff;
      saveBest(best);
    }
    sound.whistle();
    announce(`Waktu habis. Skor akhir ${world.state.scoreHome} lawan ${world.state.scoreAway}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      sound.cheer();
      const scorer = world.state.lastGoal === 'home' ? 'Kucing Merah' : 'Hiu Biru';
      announce(`Gol! ${scorer} mencetak gol. Skor ${world.state.scoreHome} lawan ${world.state.scoreAway}.`);
    } else if (events & EVENT_KICK) {
      sound.kick();
    } else if (events & EVENT_STEAL) {
      sound.kick();
    }
    if (events & EVENT_WHISTLE) sound.whistle();
    if (events & EVENT_FULLTIME) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Bermain.');
    }
    return actions;
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.idleStep(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, readControl(actions), false);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Gol Kilat. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
