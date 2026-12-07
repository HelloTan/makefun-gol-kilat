// Gol Kilat — everything the eye sees: stands, pitch, players, ball,
// scoreboard, and the screens between matches. All motion reads
// world.time, never the wall clock, so a frozen scene renders the
// same pixels every time.

import {
  BALL_R,
  CROSSBAR_Z,
  GOAL_DEPTH,
  GOAL_MOUTH,
  MATCH_SECONDS,
  PITCH,
  PLAYER_R,
  TEAMS,
  VIEW_H,
  VIEW_W,
  clamp,
} from './config.js';
import { clockText, fullTimeText, scoreText } from './world.js';

const CENTER_Y = PITCH.y + PITCH.h / 2;

const PITCH_Y = PITCH.y;
const PITCH_BOTTOM = PITCH.y + PITCH.h;
const PITCH_RIGHT = PITCH.x + PITCH.w;

// A stateless hash so the crowd is identical every frame for a seed.
function hash01(i, seed) {
  const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStands(ctx, world) {
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Two tiers of crowd dots around the pitch.
  const palette = ['#f2c14e', '#e86a6a', '#6aa8e8', '#e8e8e8', '#7ddb8a', '#f2f2f2'];
  for (let i = 0; i < 520; i++) {
    const top = hash01(i, world.seed) < 0.5;
    const x = 18 + hash01(i + 1000, world.seed) * (VIEW_W - 36);
    const y = top
      ? 10 + hash01(i + 2000, world.seed) * (PITCH_Y - 30)
      : PITCH_BOTTOM + 12 + hash01(i + 3000, world.seed) * (VIEW_H - PITCH_BOTTOM - 26);
    // Skip the scoreboard's patch at the top centre.
    if (y < 64 && x > VIEW_W / 2 - 260 && x < VIEW_W / 2 + 260) continue;
    const bounce = world.phase === 'goal'
      ? Math.abs(Math.sin(world.time * 9 + i * 1.7)) * 5
      : Math.sin(world.time * 1.6 + i) * 0.8;
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(x, y - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the crowd and the pitch.
  ctx.fillStyle = '#1d2b45';
  ctx.fillRect(0, PITCH_Y - 16, VIEW_W, 10);
  ctx.fillRect(0, PITCH_BOTTOM + 6, VIEW_W, 10);
  ctx.fillStyle = '#31456b';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('G O L   K I L A T   •   KUCING MERAH vs HIU BIRU', VIEW_W / 2, PITCH_Y - 8);
}

function drawPitch(ctx) {
  // Mow stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 10, PITCH_Y, PITCH.w / 10 + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH_Y, PITCH.w, PITCH.h);
  // Halfway line + centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH_Y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH_BOTTOM);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, CENTER_Y, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes.
  ctx.strokeRect(PITCH.x, CENTER_Y - 132, 118, 264);
  ctx.strokeRect(PITCH_RIGHT - 118, CENTER_Y - 132, 118, 264);
  ctx.strokeRect(PITCH.x, CENTER_Y - 76, 52, 152);
  ctx.strokeRect(PITCH_RIGHT - 52, CENTER_Y - 76, 52, 152);
  // Penalty spots.
  ctx.beginPath();
  ctx.arc(PITCH.x + 84, CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH_RIGHT - 84, CENTER_Y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawGoals(ctx) {
  for (const side of [-1, 1]) {
    const gx = side === -1 ? PITCH.x - GOAL_DEPTH : PITCH_RIGHT;
    const gy = CENTER_Y - GOAL_MOUTH / 2;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, gy, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL_DEPTH) / 5, gy);
      ctx.lineTo(gx + (i * GOAL_DEPTH) / 5, gy + GOAL_MOUTH);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy + (i * GOAL_MOUTH) / 8);
      ctx.lineTo(gx + GOAL_DEPTH, gy + (i * GOAL_MOUTH) / 8);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(side === -1 ? PITCH.x - 4 : PITCH_RIGHT, gy - 4, 4, 8);
    ctx.fillRect(side === -1 ? PITCH.x - 4 : PITCH_RIGHT, gy + GOAL_MOUTH - 4, 4, 8);
  }
}

function drawPlayer(ctx, world, p) {
  const team = TEAMS[p.team];
  const diving = p.dive !== null;
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, PLAYER_R - 3, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (diving) ctx.scale(1.5, 0.8);
  // Kit.
  ctx.fillStyle = team.color;
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), 0, 1);
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(p.face) * (PLAYER_R + 5), Math.sin(p.face) * (PLAYER_R + 5));
  ctx.stroke();
  ctx.restore();
  // The human's player gets a white ring; a pressing defender shows a steal arc.
  if (!world.autopilot && p.id === world.controlledId) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2);
    ctx.stroke();
    // Stamina bar.
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 8, w, 5);
    ctx.fillStyle = p.stamina < 25 ? '#ff5a4e' : '#7ddb8a';
    ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 8, (w * p.stamina) / 100, 5);
  }
  if (p.tackle > 0) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R + 8, -Math.PI / 2, -Math.PI / 2 + (p.tackle / 0.3) * Math.PI * 2);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  const lift = clamp(ball.z, 0, CROSSBAR_Z + 30);
  // Shadow stays on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 3, BALL_R + lift * 0.04, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself rises with z.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x - 2, ball.y - lift - 1, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, world) {
  const w = 470;
  const h = 52;
  const x = VIEW_W / 2 - w / 2;
  const y = 6;
  ctx.fillStyle = 'rgba(8,12,24,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff6b60';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('KUCING MERAH', x + 92, y + 18);
  ctx.fillStyle = '#6db3ff';
  ctx.fillText('HIU BIRU', x + w - 92, y + 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(scoreText(world), VIEW_W / 2, y + 19);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(clockText(world), VIEW_W / 2, y + 42);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '12px sans-serif';
  ctx.fillText('GOL KILAT', x + 92, y + 42);
  ctx.fillText(`${MATCH_SECONDS - Math.floor(world.time)} dtk lagi`, x + w - 92, y + 42);
}

function drawConfetti(ctx, world) {
  for (const c of world.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
}

function overlayPanel(ctx, lines, sub) {
  ctx.fillStyle = 'rgba(6,10,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let y = VIEW_H / 2 - (lines.length - 1) * 34;
  for (const [text, size, color] of lines) {
    ctx.fillStyle = color;
    ctx.font = `bold ${size}px sans-serif`;
    ctx.fillText(text, VIEW_W / 2, y);
    y += size + 26;
  }
  if (sub) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '16px sans-serif';
    ctx.fillText(sub, VIEW_W / 2, y + 8);
  }
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  // The ball under the players reads better when it is loose.
  const owner = world.ball.owner;
  if (!owner) drawBall(ctx, world.ball);
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, world, p);
  if (owner) drawBall(ctx, world.ball);
  drawConfetti(ctx, world);
  drawScoreboard(ctx, world);

  if (world.phase === 'title') {
    overlayPanel(ctx, [
      ['GOL KILAT', 64, '#ffd23e'],
      ['Kucing Merah vs Hiu Biru  •  3 lawan 3  •  2 menit', 22, '#ffffff'],
      ['WASD / Panah gerak  •  Shift sprint  •  J / klik umpan  •  K / Spasi tembak  •  P jeda', 16, '#cfe6ff'],
      ['Tahan Atas / Bawah saat menembak untuk mengarahkan ke sudut gawang', 16, '#cfe6ff'],
    ], 'Tekan Spasi atau klik untuk mulai.');
  } else if (world.phase === 'paused') {
    overlayPanel(ctx, [['Jeda.', 52, '#ffffff']], 'Tekan P atau Esc untuk lanjut.');
  } else if (world.phase === 'goal') {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(world.goalText, VIEW_W / 2, 250);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(scoreText(world), VIEW_W / 2, 300);
  } else if (world.phase === 'fulltime') {
    overlayPanel(ctx, [
      [fullTimeText(world), 40, '#ffd23e'],
      ['Kucing Merah ' + world.score.home + ' – ' + world.score.away + ' Hiu Biru', 22, '#ffffff'],
    ], 'Tekan Spasi untuk main lagi.');
  } else if (world.phase === 'playing') {
    const hint = 'WASD gerak  •  Shift sprint  •  J umpan  •  K tembak  •  P jeda';
    ctx.font = '13px sans-serif';
    const hintW = ctx.measureText(hint).width;
    ctx.fillStyle = 'rgba(8,12,24,0.72)';
    roundRect(ctx, 10, VIEW_H - 40, hintW + 20, 26, 8);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(hint, 20, VIEW_H - 27);
  }
}
