// Everything the player sees: the stands and crowd, the marked pitch, the goals, the
// players and the ball, the scoreboard and clock, and the title, pause, goal and full-time
// screens. The canvas is a fixed 1280x720 logical area; the page scales it to the window.

import { BALL, FIELD, FONT, PALETTE, PLAYER } from './config.js';
import { TEAM_AWAY, TEAM_HOME } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function crowdSeed(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;

  // The crowd: fixed dots in the stands, so every screenshot of the same scene matches.
  const crowd = [];
  const random = crowdSeed(20261207);
  const seatColors = [PALETTE.standSeatA, PALETTE.standSeatB, '#3d6b4a', '#54452a', '#6b3d4a'];
  for (let index = 0; index < 520; index += 1) {
    const side = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = 24 + random() * (W - 48); y = 16 + random() * 62; }
    else if (side === 1) { x = 24 + random() * (W - 48); y = H - 78 + random() * 62; }
    else if (side === 2) { x = 16 + random() * 58; y = 96 + random() * (H - 192); }
    else { x = W - 74 + random() * 58; y = 96 + random() * (H - 192); }
    crowd.push({ x, y, color: seatColors[Math.floor(random() * seatColors.length)], phase: random() * Math.PI * 2, size: 3 + random() * 2.5 });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(8, 8, W - 16, H - 16);
    const bounce = state.crowd;
    for (const dot of crowd) {
      const lift = bounce > 0 ? Math.abs(Math.sin(dot.phase + performance.now() / 90)) * bounce * 7 : 0;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - lift, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    const p = { x: FIELD.pitchX, y: FIELD.pitchY, w: FIELD.pitchW, h: FIELD.pitchH };
    // Mowing stripes.
    for (let index = 0; index < 11; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
      ctx.fillRect(p.x + (p.w / 11) * index, p.y, p.w / 11 + 1, p.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(p.x + p.w / 2, p.y);
    ctx.lineTo(p.x + p.w / 2, p.y + p.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? p.x : p.x + p.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? p.x : p.x + p.w - 150, p.y + 96, 150, p.h - 192);
      ctx.strokeRect(side === 0 ? p.x : p.x + p.w - 62, p.y + 176, 62, p.h - 352);
      ctx.beginPath();
      ctx.arc(x0 + dir * 104, p.y + p.h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      for (const corner of [0, 1]) {
        const cy = corner === 0 ? p.y : p.y + p.h;
        ctx.beginPath();
        ctx.arc(side === 0 ? p.x : p.x + p.w, cy, 16, corner === 0 ? 0 : -Math.PI / 2, corner === 0 ? Math.PI / 2 : Math.PI);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const p = { x: FIELD.pitchX, y: FIELD.pitchY, w: FIELD.pitchW, h: FIELD.pitchH };
    const cy = p.y + p.h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? p.x : p.x + p.w;
      const depth = side === 0 ? -FIELD.goalDepth : FIELD.goalDepth;
      // Net.
      ctx.strokeStyle = PALETTE.goalNet;
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i += 1) {
        const y = cy - FIELD.goalHalf + (FIELD.goalHalf * 2 * i) / 4;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + depth, y);
        ctx.stroke();
      }
      for (let i = 0; i <= 3; i += 1) {
        const x = gx + (depth * i) / 3;
        ctx.beginPath();
        ctx.moveTo(x, cy - FIELD.goalHalf);
        ctx.lineTo(x, cy + FIELD.goalHalf);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = PALETTE.goalPost;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, cy - FIELD.goalHalf);
      ctx.lineTo(gx, cy + FIELD.goalHalf);
      ctx.stroke();
      ctx.fillStyle = PALETTE.goalPost;
      ctx.beginPath();
      ctx.arc(gx, cy - FIELD.goalHalf, 5, 0, Math.PI * 2);
      ctx.arc(gx, cy + FIELD.goalHalf, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayers(state) {
    for (const player of state.players) {
      const home = player.team === TEAM_HOME;
      // Shadow.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + PLAYER.radius * 0.7, PLAYER.radius * 0.9, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled player: a gold ring and a stamina bar.
      if (player.index === state.controlled) {
        ctx.strokeStyle = PALETTE.ring;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        const barW = 40;
        const ratio = player.stamina / 100;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(player.x - barW / 2, player.y - PLAYER.radius - 16, barW, 6);
        ctx.fillStyle = ratio < 0.25 ? PALETTE.staminaLow : PALETTE.stamina;
        ctx.fillRect(player.x - barW / 2, player.y - PLAYER.radius - 16, barW * ratio, 6);
      }
      // Kit.
      ctx.fillStyle = home ? PALETTE.homeKit : PALETTE.awayKit;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = home ? PALETTE.homeKitDark : PALETTE.awayKitDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + player.facingX * (PLAYER.radius - 3), player.y + player.facingY * (PLAYER.radius - 3));
      ctx.stroke();
      // Number.
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.number), player.x, player.y + 1);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z;
    // Shadow stays on the ground and shrinks as the ball rises.
    const shadowScale = Math.max(0.45, 1 - lift / 260);
    ctx.fillStyle = PALETTE.ballShadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius * shadowScale, BALL.radius * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, lifted by its height so a shot visibly rises.
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#20242a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#20242a';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - lift - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      if (!particle.active) continue;
      ctx.globalAlpha = Math.max(0, 1 - particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }

  function clockText(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${minutes}:${String(secs).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 560;
    const h = 52;
    const x = (W - w) / 2;
    const y = 10;
    ctx.fillStyle = PALETTE.hud;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = PALETTE.homeKit;
    ctx.textAlign = 'right';
    ctx.fillText('KUCING MERAH', x + 168, y + 19);
    ctx.fillStyle = PALETTE.awayKit;
    ctx.textAlign = 'left';
    ctx.fillText('HIU BIRU', x + w - 168, y + 19);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.scoreHome} — ${state.scoreAway}`, W / 2, y + 19);
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = state.timeLeft <= 10 ? '#ff8a8a' : PALETTE.muted;
    ctx.fillText(`⏱ ${clockText(state.timeLeft)}`, W / 2, y + 42);
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal') return;
    const team = state.lastGoal === 'home' ? 'KUCING MERAH' : 'HIU BIRU';
    const color = state.lastGoal === 'home' ? PALETTE.homeKit : PALETTE.awayKit;
    ctx.fillStyle = 'rgba(10, 16, 12, 0.45)';
    ctx.fillRect(0, H / 2 - 92, W, 184);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.title;
    ctx.font = `900 92px ${FONT}`;
    ctx.fillText('GOOOL!', W / 2, H / 2 - 28);
    ctx.fillStyle = color;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(`${team} mencetak gol!`, W / 2, H / 2 + 52);
  }

  function drawPanel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 14, 10, 0.62)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.title;
    ctx.font = `900 96px ${FONT}`;
    ctx.fillText('GOL KILAT', W / 2, 118);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Derby Kucing Merah vs Hiu Biru  •  3 lawan 3  •  2 menit', W / 2, 178);
    drawPanel(W / 2 - 330, 218, 660, 252, 14);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('CARA MAIN', W / 2, 248);
    ctx.font = `20px ${FONT}`;
    ctx.textAlign = 'left';
    const lines = [
      ['WASD / Panah', 'gerak — pemain terdekat bola ikut kamu'],
      ['Shift', 'sprint (menguras stamina)'],
      ['J / klik', 'umpan ke arah kursor'],
      ['K / Spasi', 'tembak ke gawang lawan'],
      ['P / Esc', 'jeda'],
    ];
    lines.forEach(([key, text], index) => {
      const y = 282 + index * 32;
      ctx.fillStyle = PALETTE.title;
      ctx.font = `bold 19px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(key, W / 2 - 175, y);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = `20px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(text, W / 2 - 155, y);
    });
    ctx.textAlign = 'center';
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Gol terbanyak dalam 2 menit menang. Rebut bola, atur serangan, tembak!', W / 2, 442);
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('Tekan Spasi atau klik untuk mulai', W / 2, 512);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `19px ${FONT}`;
      ctx.fillText(`Selisih gol terbaikmu: ${best > 0 ? '+' : ''}${best}`, W / 2, 556);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 14, 10, 0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('JEDA', W / 2, H / 2 - 20);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Tekan P atau Spasi untuk lanjut', W / 2, H / 2 + 36);
  }

  function drawFullTime(state, best) {
    ctx.fillStyle = 'rgba(8, 14, 10, 0.66)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.title;
    ctx.font = `900 72px ${FONT}`;
    ctx.fillText('WAKTU HABIS!', W / 2, 150);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`${state.scoreHome} — ${state.scoreAway}`, W / 2, 268);
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('KUCING MERAH  •  HIU BIRU', W / 2, 326);
    const result = state.scoreHome > state.scoreAway
      ? 'Kucing Merah menang! 🏆'
      : state.scoreHome < state.scoreAway
        ? 'Hiu Biru menang — balas dendam di laga berikutnya!'
        : 'Seri! Sama kuat hari ini.';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText(result, W / 2, 392);
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText('Tekan Spasi atau klik untuk main lagi', W / 2, 478);
    if (best !== 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `19px ${FONT}`;
      ctx.fillText(`Selisih gol terbaikmu: ${best > 0 ? '+' : ''}${best}`, W / 2, 528);
    }
  }

  function draw(state, screen, best) {
    drawStands(state);
    drawPitch();
    drawGoals();
    drawPlayers(state);
    drawBall(state);
    drawParticles(state);
    drawScoreboard(state);
    drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawFullTime(state, best);
  }

  return { draw };
}
