// The game's rules and state, with no drawing and no browser in it: two teams of three,
// the ball, dribbling, passing, shooting, tackles, stamina, the clock and the score.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound. The
// human plays Kucing Merah (home, red, attacks right); Hiu Biru (away, blue) is the AI.

import { AI, BALL, FIELD, GOAL_CELEBRATION, MATCH_SECONDS, OUT_PAUSE, PLAYER } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OUT = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_KICK = 8;
export const EVENT_STEAL = 16;
export const EVENT_WHISTLE = 32;

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

const PARTICLE_POOL = 140;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function createWorld(random) {
  const pitch = {
    x: FIELD.pitchX,
    y: FIELD.pitchY,
    w: FIELD.pitchW,
    h: FIELD.pitchH,
    cx: FIELD.pitchX + FIELD.pitchW / 2,
    cy: FIELD.pitchY + FIELD.pitchH / 2,
    goalTop: FIELD.pitchY + FIELD.pitchH / 2 - FIELD.goalHalf,
    goalBottom: FIELD.pitchY + FIELD.pitchH / 2 + FIELD.goalHalf,
  };

  // Six players: home goalkeeper, midfielder, forward, then the away three.
  const players = [];
  const numbers = [1, 7, 9, 1, 8, 10];
  for (let index = 0; index < 6; index += 1) {
    players.push({
      index,
      team: index < 3 ? TEAM_HOME : TEAM_AWAY,
      role: index % 3 === 0 ? 'gk' : index % 3 === 1 ? 'mid' : 'fwd',
      number: numbers[index],
      x: 0, y: 0, vx: 0, vy: 0,
      facingX: index < 3 ? 1 : -1, facingY: 0,
      stamina: 100,
      protect: 0,
      stealTimer: 0,
      targetX: 0, targetY: 0,
    });
  }

  const ball = { x: pitch.cx, y: pitch.cy, z: 0, vx: 0, vy: 0, vz: 0, owner: -1, target: -1 };
  const particles = [];
  for (let index = 0; index < PARTICLE_POOL; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#fff' });
  }

  const state = {
    pitch,
    players,
    ball,
    particles,
    scoreHome: 0,
    scoreAway: 0,
    timeLeft: MATCH_SECONDS,
    phase: 'play',
    phaseTimer: 0,
    controlled: 1,
    lastTouch: 1,
    lastGoal: null,
    kickoffTeam: TEAM_HOME,
    crowd: 0,
    // Where each team attacks: home shoots right, away shoots left.
    goalX: [pitch.x + pitch.w, pitch.x],
  };

  function formationSpot(player) {
    const left = player.team === TEAM_HOME;
    const fx = left ? 0 : 1;
    if (player.role === 'gk') return { x: pitch.x + (left ? 46 : pitch.w - 46), y: pitch.cy };
    if (player.role === 'mid') return { x: pitch.x + pitch.w * (left ? 0.38 : 0.62), y: pitch.cy + (left ? 96 : -96) };
    return { x: pitch.x + pitch.w * (left ? 0.56 : 0.44), y: pitch.cy + (left ? -78 : 78) };
  }

  function placePlayers() {
    for (const player of players) {
      const spot = formationSpot(player);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.stamina = 100;
      player.protect = 0;
      player.stealTimer = 0;
      player.facingX = player.team === TEAM_HOME ? 1 : -1;
      player.facingY = 0;
    }
  }

  function kickoff(team) {
    state.kickoffTeam = team;
    placePlayers();
    const kicker = players[team === TEAM_HOME ? 1 : 4];
    ball.x = pitch.cx;
    ball.y = pitch.cy;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = kicker.index;
    ball.target = -1;
    kicker.protect = 1.2;
    state.lastTouch = kicker.index;
    state.controlled = team === TEAM_HOME ? kicker.index : nearestHomeToBall();
    state.phase = 'play';
    state.phaseTimer = 0;
  }

  function reset() {
    state.scoreHome = 0;
    state.scoreAway = 0;
    state.timeLeft = MATCH_SECONDS;
    state.lastGoal = null;
    state.crowd = 0;
    for (const particle of particles) particle.active = false;
    kickoff(TEAM_HOME);
  }

  function nearestHomeToBall() {
    let best = 0;
    let bestDistance = Infinity;
    for (let index = 0; index < 3; index += 1) {
      const d = distance(players[index].x, players[index].y, ball.x, ball.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = index;
      }
    }
    return best;
  }

  function spawnConfetti(x, y, team) {
    const colors = team === TEAM_HOME ? ['#e63946', '#ffd60a', '#f8f9f8'] : ['#2f6fd0', '#ffd60a', '#f8f9f8'];
    let made = 0;
    for (const particle of particles) {
      if (particle.active) continue;
      particle.active = true;
      particle.x = x + (random() - 0.5) * 120;
      particle.y = y + (random() - 0.5) * 90;
      particle.vx = (random() - 0.5) * 260;
      particle.vy = -120 - random() * 260;
      particle.life = 0;
      particle.maxLife = 1.4 + random() * 0.9;
      particle.size = 4 + random() * 5;
      particle.color = colors[Math.floor(random() * colors.length)];
      made += 1;
      if (made >= 70) break;
    }
  }

  function updateParticles(dt) {
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life += dt;
      if (particle.life >= particle.maxLife) {
        particle.active = false;
        continue;
      }
      particle.vy += 420 * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
  }

  function moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 2) {
      player.vx = 0;
      player.vy = 0;
      return;
    }
    const s = Math.min(speed, d / dt);
    player.vx = (dx / d) * s;
    player.vy = (dy / d) * s;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.facingX = dx / d;
    player.facingY = dy / d;
  }

  function playerSpeed(player, sprinting) {
    let speed = player.role === 'gk' ? PLAYER.goalkeeperSpeed : PLAYER.speed;
    if (sprinting && player.stamina > 0) speed *= PLAYER.sprintMultiplier;
    if (player.stamina < PLAYER.tiredBelow) speed *= PLAYER.tiredMultiplier;
    return speed;
  }

  function spendStamina(player, moving, sprinting, dt) {
    if (sprinting && moving && player.stamina > 0) {
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    } else if (!moving) {
      player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegenIdle * dt);
    } else {
      player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * dt);
    }
  }

  function clampToPitch(player) {
    player.x = clamp(player.x, pitch.x + PLAYER.radius, pitch.x + pitch.w - PLAYER.radius);
    player.y = clamp(player.y, pitch.y + PLAYER.radius, pitch.y + pitch.h - PLAYER.radius);
  }

  /** Where the goalkeeper stands: on the line between the ball and the middle of its goal. */
  function keeperSpot(player) {
    const goalX = player.team === TEAM_HOME ? pitch.x : pitch.x + pitch.w;
    const t = clamp(0.12 + (distance(ball.x, ball.y, goalX, pitch.cy) / 900) * 0.1, 0.08, 0.24);
    const x = goalX + (player.team === TEAM_HOME ? 34 : -34);
    const y = clamp(pitch.cy + (ball.y - pitch.cy) * t, pitch.goalTop + 20, pitch.goalBottom - 20);
    return { x, y };
  }

  function aiTarget(player) {
    const carrier = ball.owner >= 0 ? players[ball.owner] : null;
    const attackX = player.team === TEAM_HOME ? pitch.x + pitch.w : pitch.x;
    if (player.role === 'gk') {
      const goalX = player.team === TEAM_HOME ? pitch.x : pitch.x + pitch.w;
      // Dive: a fast ball heading for this goal — get to where it crosses the line. The
      // dive only starts late, so a shot to the far corner beats a wrong-footed keeper.
      const towardGoal = player.team === TEAM_HOME ? ball.vx < -80 : ball.vx > 80;
      if (ball.owner < 0 && towardGoal && ball.z < 50) {
        const timeToLine = (goalX - ball.x) / ball.vx;
        if (timeToLine > 0 && timeToLine <= 0.35) {
          const crossY = ball.y + ball.vy * timeToLine;
          if (Math.abs(crossY - pitch.cy) < FIELD.goalHalf + 20) {
            return { x: goalX + (player.team === TEAM_HOME ? 24 : -24), y: clamp(crossY, pitch.goalTop + 8, pitch.goalBottom - 8), rush: true, dive: true };
          }
        }
      }
      const spot = keeperSpot(player);
      // Rush out when the ball is close and coming at the goal.
      if (ball.owner < 0 && distance(ball.x, ball.y, goalX, pitch.cy) < AI.keeperRushDistance) {
        return { x: ball.x, y: ball.y, rush: true };
      }
      return { x: spot.x, y: spot.y, rush: false };
    }
    if (carrier !== null && carrier.team === player.team) {
      // Our team has it: spread out. The forward pushes toward goal, the mid holds support.
      if (player.role === 'fwd') return { x: attackX - (player.team === TEAM_HOME ? 170 : -170), y: pitch.cy + (carrier.y > pitch.cy ? -130 : 130), rush: false };
      return { x: clamp(carrier.x - (player.team === TEAM_HOME ? 150 : -150), pitch.x + 60, pitch.x + pitch.w - 60), y: pitch.cy + (carrier.y > pitch.cy ? 150 : -150), rush: false };
    }
    if (carrier !== null) {
      // They have it: press the carrier. Near our goal both outfielders step up — the
      // nearest goes at the carrier, the other cuts the lane to the goal.
      const mates = players.filter((p) => p.team === player.team && p.role !== 'gk');
      const other = mates.find((p) => p !== player);
      const myDist = distance(player.x, player.y, carrier.x, carrier.y);
      const otherDist = distance(other.x, other.y, carrier.x, carrier.y);
      if (myDist <= otherDist) return { x: carrier.x, y: carrier.y, rush: true };
      return { x: (carrier.x + attackX) / 2, y: carrier.y, rush: false };
    }
    // Loose ball: the nearest outfielder chases, the other holds shape.
    const mates = players.filter((p) => p.team === player.team && p.role !== 'gk');
    const chaser = distance(player.x, player.y, ball.x, ball.y) <= distance(mates.find((p) => p !== player).x, mates.find((p) => p !== player).y, ball.x, ball.y);
    if (chaser) return { x: ball.x, y: ball.y, rush: true };
    const spot = formationSpot(player);
    return { x: spot.x, y: spot.y, rush: false };
  }

  function aiAct(player, dt) {
    const carrier = ball.owner >= 0 ? players[ball.owner] : null;
    player.sprinting = false;
    if (carrier !== null && carrier === player && player.role === 'gk') {
      // A keeper who catches it distributes at once, to the midfielder.
      const mid = players[player.team === TEAM_HOME ? 1 : 4];
      passBall(player, mid.x, mid.y);
      return;
    }
    if (carrier !== null && carrier.team === TEAM_AWAY && carrier === player) {
      // The AI carrier plays like a winger: dribble at the goal with a swerve, shoot
      // from range at the corner away from the keeper, and only pass when double-teamed.
      const goalX = pitch.x;
      const d = distance(player.x, player.y, goalX, pitch.cy);
      if (d < 330) {
        const keeper = players[0];
        shootBall(player, pitch.cy + (keeper.y > pitch.cy ? -58 : 58));
        return;
      }
      let closeFoes = 0;
      for (const foe of players) {
        if (foe.team === player.team) continue;
        if (distance(foe.x, foe.y, player.x, player.y) < 55) closeFoes += 1;
      }
      if (closeFoes >= 2) {
        let bestMate = null;
        let bestRoom = -1;
        for (const mate of players) {
          if (mate.team !== player.team || mate === player) continue;
          let nearestFoe = Infinity;
          for (const foe of players) {
            if (foe.team === player.team) continue;
            nearestFoe = Math.min(nearestFoe, distance(mate.x, mate.y, foe.x, foe.y));
          }
          if (nearestFoe > bestRoom) {
            bestRoom = nearestFoe;
            bestMate = mate;
          }
        }
        if (bestMate !== null && passBall(player, bestMate.x, bestMate.y)) return;
      }
      const dx = goalX - player.x;
      const dy = pitch.cy - player.y;
      const dist = Math.max(1, Math.sqrt(dx * dx + dy * dy));
      const swerve = Math.sin(state.timeLeft * 2.2 + player.index) * 0.45;
      const nx = dx / dist;
      const ny = dy / dist;
      const tx = player.x + (nx - ny * swerve) * 100;
      const ty = player.y + (ny + nx * swerve) * 100;
      const chaser = players[state.controlled];
      const pressed = distance(chaser.x, chaser.y, player.x, player.y) < 90;
      player.sprinting = !pressed;
      moveToward(player, tx, ty, playerSpeed(player, !pressed) * 0.94 * 0.82, dt);
      return;
    }
    const target = aiTarget(player);
    // A rushing defender sprints — a dribbler is slower than a free runner, so a press
    // that starts behind can still catch up, at the cost of stamina.
    player.sprinting = target.rush === true;
    const speed = target.dive ? 240 : playerSpeed(player, target.rush === true) * (target.rush ? 0.98 : 0.9);
    moveToward(player, target.x, target.y, speed, dt);
  }

  function gainPossession(player) {
    ball.owner = player.index;
    ball.target = -1;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    player.protect = PLAYER.protectAfterGain;
    player.stealTimer = 0;
    state.lastTouch = player.index;
  }

  function passBall(passer, aimX, aimY) {
    // Pick the teammate best aligned with the aim point (or the furthest forward).
    let best = null;
    let bestScore = -Infinity;
    const dx = (aimX ?? passer.x + passer.facingX * 300) - passer.x;
    const dy = (aimY ?? passer.y + passer.facingY * 300) - passer.y;
    const aimLength = Math.max(1, Math.sqrt(dx * dx + dy * dy));
    for (const mate of players) {
      if (mate.team !== passer.team || mate === passer) continue;
      const mx = mate.x - passer.x;
      const my = mate.y - passer.y;
      const along = (mx * dx + my * dy) / aimLength;
      const across = Math.abs(mx * (dy / aimLength) - my * (dx / aimLength));
      const score = along - across * 0.6 + (mate.role === 'fwd' ? 30 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best === null) return false;
    const lead = 0.35;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const d = Math.max(1, distance(passer.x, passer.y, tx, ty));
    ball.owner = -1;
    ball.target = best.index;
    ball.x = passer.x + passer.facingX * (PLAYER.radius + BALL.radius + 2);
    ball.y = passer.y + passer.facingY * (PLAYER.radius + BALL.radius + 2);
    ball.z = 0;
    ball.vx = ((tx - ball.x) / d) * BALL.passSpeed;
    ball.vy = ((ty - ball.y) / d) * BALL.passSpeed;
    ball.vz = 0;
    state.lastTouch = passer.index;
    return true;
  }

  function shootBall(shooter, aimY) {
    const goalX = shooter.team === TEAM_HOME ? pitch.x + pitch.w : pitch.x;
    // A longer shot is less accurate: the aim wanders, so working the ball close matters.
    const distanceToGoal = distance(shooter.x, shooter.y, goalX, pitch.cy);
    const spread = (distanceToGoal / 700) * 26;
    const targetY = clamp(aimY + (random() - 0.5) * 2 * spread, pitch.goalTop + 14, pitch.goalBottom - 14);
    const d = Math.max(1, distance(shooter.x, shooter.y, goalX, targetY));
    ball.owner = -1;
    ball.target = -1;
    ball.x = shooter.x + shooter.facingX * (PLAYER.radius + BALL.radius + 2);
    ball.y = shooter.y + shooter.facingY * (PLAYER.radius + BALL.radius + 2);
    ball.z = 0;
    ball.vx = ((goalX - ball.x) / d) * BALL.shotSpeed;
    ball.vy = ((targetY - ball.y) / d) * BALL.shotSpeed;
    ball.vz = BALL.shotRise;
    state.lastTouch = shooter.index;
  }

  function stepBall(dt) {
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      ball.x = owner.x + owner.facingX * BALL.dribbleLead;
      ball.y = owner.y + owner.facingY * BALL.dribbleLead;
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      return 0;
    }
    // Free ball: friction, height, and the lines.
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 120 ? -ball.vz * 0.45 : 0;
    }
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    // A fast, low ball meets the players it passes: the pass's receiver traps it, a
    // goalkeeper catches a shot coming at their goal, anyone else blocks it and the ball
    // drops dead. A shot straight at the keeper is saved; one aimed at a corner scores.
    if (speed >= BALL.pickupSpeed && ball.z < 40) {
      for (const player of players) {
        const d = distance(player.x, player.y, ball.x, ball.y);
        if (d >= PLAYER.radius + BALL.radius + 6) continue;
        if (player.index === ball.target) {
          gainPossession(player);
          return 0;
        }
        const ownGoalX = player.team === TEAM_HOME ? pitch.x : pitch.x + pitch.w;
        const comingIn = player.team === TEAM_HOME ? ball.vx < 0 : ball.vx > 0;
        if (player.role === 'gk' && comingIn && Math.abs(ball.x - ownGoalX) < 190) {
          gainPossession(player);
          return 0;
        }
        // Block: reflect the ball off the player and kill most of its pace.
        const nx = (ball.x - player.x) / Math.max(1, d);
        const ny = (ball.y - player.y) / Math.max(1, d);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx = (ball.vx - 2 * dot * nx) * 0.4;
          ball.vy = (ball.vy - 2 * dot * ny) * 0.4;
          ball.target = -1;
          state.lastTouch = player.index;
          return Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        }
      }
    }
    // A slow, low ball is picked up by the nearest player in reach.
    if (speed < BALL.pickupSpeed && ball.z < 30) {
      let best = null;
      let bestDistance = BALL.pickupRadius;
      for (const player of players) {
        const d = distance(player.x, player.y, ball.x, ball.y);
        if (d < bestDistance) {
          bestDistance = d;
          best = player;
        }
      }
      if (best !== null) gainPossession(best);
    }
    return speed;
  }

  function checkLines() {
    // Returns 'home-goal' | 'away-goal' | 'out' | null.
    const inMouth = ball.y > pitch.goalTop && ball.y < pitch.goalBottom;
    if (ball.x < pitch.x) {
      if (inMouth && ball.z < FIELD.crossbarZ) return 'away-goal';
      return 'out';
    }
    if (ball.x > pitch.x + pitch.w) {
      if (inMouth && ball.z < FIELD.crossbarZ) return 'home-goal';
      return 'out';
    }
    if (ball.y < pitch.y || ball.y > pitch.y + pitch.h) return 'out';
    return null;
  }

  function onGoal(team) {
    if (team === TEAM_HOME) state.scoreHome += 1;
    else state.scoreAway += 1;
    state.lastGoal = team === TEAM_HOME ? 'home' : 'away';
    state.phase = 'goal';
    state.phaseTimer = GOAL_CELEBRATION;
    state.crowd = 1;
    ball.owner = -1;
    const gx = team === TEAM_HOME ? pitch.x + pitch.w : pitch.x;
    spawnConfetti(gx, pitch.cy, team);
    return EVENT_GOAL;
  }

  function onOut() {
    state.phase = 'out';
    state.phaseTimer = OUT_PAUSE;
    ball.owner = -1;
    return EVENT_OUT;
  }

  /**
   * One fixed step. `input` is { mx, my, sprint, pass, shoot, passX, passY } for the human's
   * controlled player; with `harmless` set (the title screen's backdrop) the match idles: the
   * clock never runs and nobody scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    updateParticles(dt);
    state.crowd = Math.max(0, state.crowd - dt * 0.25);

    if (state.phase === 'fulltime') return 0;
    if (state.phase === 'goal' || state.phase === 'out') {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (state.timeLeft <= 0) {
          state.phase = 'fulltime';
          events |= EVENT_FULLTIME;
        } else if (state.phase === 'goal') {
          kickoff(state.lastGoal === 'home' ? TEAM_AWAY : TEAM_HOME);
          events |= EVENT_WHISTLE;
        } else {
          // After an out, the team that did not touch it last kicks off.
          kickoff(players[state.lastTouch].team === TEAM_HOME ? TEAM_AWAY : TEAM_HOME);
          events |= EVENT_WHISTLE;
        }
      }
      return events;
    }

    if (!harmless) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        state.phase = 'fulltime';
        return EVENT_FULLTIME;
      }
    }

    // Who the human controls: the carrier, or the nearest player to the ball.
    if (ball.owner >= 0 && players[ball.owner].team === TEAM_HOME) state.controlled = ball.owner;
    else state.controlled = nearestHomeToBall();

    // The human's player.
    const controlled = players[state.controlled];
    const moveLength = Math.sqrt(input.mx * input.mx + input.my * input.my);
    const moving = moveLength > 0;
    if (moving) {
      const nx = input.mx / moveLength;
      const ny = input.my / moveLength;
      // Dribbling with the ball is slower than running free.
      const dribbling = ball.owner === controlled.index;
      const speed = playerSpeed(controlled, input.sprint) * (dribbling ? 0.82 : 1);
      controlled.x += nx * speed * dt;
      controlled.y += ny * speed * dt;
      controlled.vx = nx * speed;
      controlled.vy = ny * speed;
      controlled.facingX = nx;
      controlled.facingY = ny;
    } else {
      controlled.vx = 0;
      controlled.vy = 0;
    }
    spendStamina(controlled, moving, input.sprint, dt);
    clampToPitch(controlled);

    // Everyone else plays by the AI.
    for (const player of players) {
      if (player === controlled) continue;
      if (player.protect > 0) player.protect -= dt;
      aiAct(player, dt);
      spendStamina(player, true, player.sprinting === true, dt);
      clampToPitch(player);
    }
    if (controlled.protect > 0) controlled.protect -= dt;

    // Bodies collide: no one runs through anyone else, so a defender standing in the
    // lane really stops a dribble and the press behind can catch up.
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const min = PLAYER.radius * 2;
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
    for (const player of players) clampToPitch(player);

    // The carrier's actions.
    if (ball.owner === controlled.index) {
      if (input.pass && passBall(controlled, input.passX, input.passY)) events |= EVENT_KICK;
      else if (input.shoot) {
        // Aim with the movement keys: hold up or down while shooting for a corner.
        shootBall(controlled, pitch.cy + input.my * 55);
        events |= EVENT_KICK;
      }
    }

    // Tackles: an opponent pressing the carrier wins the ball after a short hold.
    if (ball.owner >= 0) {
      const carrier = players[ball.owner];
      if (carrier.protect <= 0) {
        for (const player of players) {
          if (player.team === carrier.team) continue;
          if (distance(player.x, player.y, carrier.x, carrier.y) < BALL.tackleRadius) {
            player.stealTimer += dt;
            if (player.stealTimer >= PLAYER.stealHold) {
              gainPossession(player);
              events |= EVENT_STEAL;
              break;
            }
          } else {
            // A press that slips off for a step loses its hold gradually, not at once.
            player.stealTimer = Math.max(0, player.stealTimer - dt * 2);
          }
        }
      }
    }

    stepBall(dt);

    const line = checkLines();
    if (line === 'home-goal') events |= onGoal(TEAM_HOME);
    else if (line === 'away-goal') events |= onGoal(TEAM_AWAY);
    else if (line === 'out') events |= onOut();

    return events;
  }

  /** The title screen's living backdrop: players drift to formation, the ball rests centre. */
  function idleStep(dt) {
    updateParticles(dt);
    for (const player of players) {
      const spot = formationSpot(player);
      moveToward(player, spot.x, spot.y, PLAYER.speed * 0.35, dt);
    }
    ball.x = pitch.cx;
    ball.y = pitch.cy;
    ball.z = 0;
    ball.owner = -1;
  }

  return { state, reset, kickoff, step, idleStep, nearestHomeToBall };
}
