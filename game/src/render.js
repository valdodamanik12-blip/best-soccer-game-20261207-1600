// Siantar Street Cup — render: everything the eye sees, drawn in code.
// One job: paint the stadium, the pitch, the players, the ball and the HUD.

import { BALL, CANVAS_H, CANVAS_W, GOAL, KICKOFF_COUNTDOWN_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Crowd dots are seeded once per page load so staged shots are stable.
let crowdDots = null;
function getCrowdDots(random) {
  if (crowdDots) return crowdDots;
  crowdDots = [];
  const stands = [
    { x: 8, y: 8, w: CANVAS_W - 16, h: 66 },      // top stand
    { x: 8, y: CANVAS_H - 74, w: CANVAS_W - 16, h: 66 }, // bottom stand
    { x: 8, y: 96, w: 118, h: PITCH.h },          // left stand
    { x: CANVAS_W - 126, y: 96, w: 118, h: PITCH.h },    // right stand
  ];
  const palette = ['#f2c94c', '#e2583e', '#4c8bf5', '#f5f0e6', '#7bc96f', '#e88bb1', '#f5f0e6'];
  for (const s of stands) {
    for (let y = s.y + 8; y < s.y + s.h - 6; y += 11) {
      for (let x = s.x + 8; x < s.x + s.w - 6; x += 9) {
        if (random() < 0.78) {
          crowdDots.push({
            x: x + random() * 3, y: y + random() * 3,
            c: palette[Math.floor(random() * palette.length)],
            ph: random() * Math.PI * 2, sp: 6 + random() * 6,
          });
        }
      }
    }
  }
  return crowdDots;
}

function drawCrowd(ctx, match, random, now) {
  const dots = getCrowdDots(random);
  const excite = match.crowdExcite;
  for (const d of dots) {
    const jump = excite > 0 ? Math.abs(Math.sin(now * d.sp + d.ph)) * 9 * excite : 0;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - jump, 6, 6);
  }
  // (The page's own heading names the cup above the canvas; the stands
  // stay full of crowd and the scoreboard sits on top of them.)
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.fillStyle = PITCH.surround;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Mowing stripes.
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? PITCH.stripeA : PITCH.stripeB;
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = PITCH.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = PITCH.line;
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const left of [true, false]) {
    const bx = left ? x : x + w;
    const dir = left ? 1 : -1;
    ctx.strokeRect(left ? x : x + w - 132, y + h / 2 - 148, 132, 296);
    ctx.strokeRect(left ? x : x + w - 58, y + h / 2 - 84, 58, 168);
    ctx.beginPath(); ctx.arc(bx + dir * 96, y + h / 2, 4, 0, Math.PI * 2); ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(left ? x : x + w, y, 14, left ? 0 : Math.PI / 2, left ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(left ? x : x + w, y + h, 14, left ? -Math.PI / 2 : Math.PI, left ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x, y, w, h } = PITCH;
  const cy = y + h / 2;
  for (const left of [true, false]) {
    const gx = left ? x : x + w;
    const dir = left ? -1 : 1;
    // Net: white mesh behind the mouth.
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(left ? gx - GOAL.depth : gx, cy - GOAL.halfW, GOAL.depth, GOAL.halfW * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const nx = left ? gx - (GOAL.depth / 4) * i : gx + (GOAL.depth / 4) * i;
      ctx.beginPath(); ctx.moveTo(nx, cy - GOAL.halfW); ctx.lineTo(nx, cy + GOAL.halfW); ctx.stroke();
    }
    for (let i = 0; i <= 6; i++) {
      const ny = cy - GOAL.halfW + (GOAL.halfW * 2 / 6) * i;
      ctx.beginPath(); ctx.moveTo(left ? gx - GOAL.depth : gx, ny); ctx.lineTo(left ? gx : gx + GOAL.depth, ny); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx + dir * GOAL.depth, cy - GOAL.halfW); ctx.lineTo(gx, cy - GOAL.halfW); ctx.lineTo(gx, cy + GOAL.halfW); ctx.lineTo(gx + dir * GOAL.depth, cy + GOAL.halfW);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, isControlled, now) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + PLAYER.radius * 0.8, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Dive: the keeper stretches out.
  if (p.diving > 0) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.diveY, p.diveX));
    ctx.fillStyle = team.shirt;
    roundRect(ctx, -18, -9, 36, 18, 9); ctx.fill();
    ctx.fillStyle = '#f5f0e6';
    ctx.beginPath(); ctx.arc(16, 0, 8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  // Body: shirt circle with trim ring, shorts, number.
  ctx.fillStyle = team.shorts;
  ctx.beginPath(); ctx.arc(p.x, p.y + 7, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius - 1.5, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = team.number;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Head, tucked onto the shoulders so the player reads as one figure.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(p.x, p.y - PLAYER.radius - 1, 8, 0, Math.PI * 2); ctx.fill();
  // Stamina ring under the controlled player, and the control marker.
  if (isControlled) {
    const pulse = 2 + Math.sin(now * 5) * 1;
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER.radius + 7 + pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(p.x - 7, p.y - PLAYER.radius - 22);
    ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 22);
    ctx.lineTo(p.x, p.y - PLAYER.radius - 12);
    ctx.closePath(); ctx.fill();
  }
  // Tired players sag: a small sweat mark when stamina is low.
  if (p.stamina < 25) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText('…', p.x + 16, p.y - 14);
  }
}

function drawBall(ctx, ball) {
  const bx = ball.x, by = ball.y - ball.z;
  // Shadow stays on the turf; the ball rises above it.
  const shScale = Math.max(0.4, 1 - ball.z / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(ball.x, ball.y + 4, BALL.radius * shScale, 4 * shScale, 0, 0, Math.PI * 2); ctx.fill();
  // Speed trail.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 300) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  // The ball: white with black pentagons, spun by its roll.
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(ball.spin);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, 0, BALL.radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, BALL.radius, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawScoreboard(ctx, match) {
  const w = 420, h = 52, x = (CANVAS_W - w) / 2, y = 8;
  ctx.fillStyle = 'rgba(10,16,12,0.82)';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('SST', x + 52, y + h / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${match.score.home}  –  ${match.score.away}`, x + w / 2, y + h / 2 + 1);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('KMU', x + w - 52, y + h / 2 + 1);
  // Clock chip on the right of the board.
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, x + w + 10, y + 6, 76, h - 12, 8); ctx.fill();
  ctx.fillStyle = '#101828';
  ctx.font = 'bold 22px system-ui, monospace';
  ctx.fillText(fmtClock(match.clock), x + w + 48, y + h / 2 + 1);
  // Stamina bar of the controlled player, bottom-left.
  const me = match.controlled;
  if (me) {
    ctx.fillStyle = 'rgba(10,16,12,0.75)';
    roundRect(ctx, 14, CANVAS_H - 34, 220, 22, 8); ctx.fill();
    ctx.fillStyle = me.stamina > 25 ? '#7bc96f' : '#e2583e';
    const bw = 208 * (me.stamina / 100);
    if (bw > 2) { roundRect(ctx, 20, CANVAS_H - 28, bw, 10, 5); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SPRINT  #${me.number}`, 26, CANVAS_H - 22);
    ctx.textAlign = 'right';
    ctx.fillText('SHIFT to sprint', 228, CANVAS_H - 22);
    ctx.textAlign = 'center';
  }
}

function drawBanner(ctx, match, now) {
  const cx = CANVAS_W / 2, cy = CANVAS_H / 2 - 40;
  if (match.phase === 'countdown') {
    const n = Math.ceil(KICKOFF_COUNTDOWN_SECONDS - match.phaseT);
    ctx.fillStyle = 'rgba(10,16,12,0.55)';
    roundRect(ctx, cx - 130, cy - 46, 260, 92, 14); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(match.phaseT < 0.15 ? 'KICKOFF!' : String(n), cx, cy + 2);
  } else if (match.phase === 'goal') {
    const scale = 1 + Math.sin(Math.min(match.phaseT * 6, Math.PI)) * 0.06;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(10,16,12,0.6)';
    roundRect(ctx, -260, -58, 520, 116, 16); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', 0, -6);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(match.lastEvent, 0, 36);
    ctx.restore();
  } else if (match.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    roundRect(ctx, cx - 300, cy - 78, 600, 156, 16); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('FULL TIME', cx, cy - 34);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`Siantar Strikers ${match.score.home} – ${match.score.away} Kampung United`, cx, cy + 8);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(match.lastEvent, cx, cy + 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press R to play again', cx, cy + 66);
  }
}

function drawEventLine(ctx, match) {
  if (match.phase !== 'play') return;
  ctx.fillStyle = 'rgba(10,16,12,0.6)';
  roundRect(ctx, CANVAS_W / 2 - 170, CANVAS_H - 30, 340, 22, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(match.lastEvent, CANVAS_W / 2, CANVAS_H - 18);
}

export function render(ctx, match, random, now) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawPitch(ctx);
  drawGoals(ctx);
  // The crowd sits in the stands around the pitch, so it paints after
  // the pitch background (which fills the whole canvas).
  drawCrowd(ctx, match, random, now);
  // Players, sorted so lower ones paint over higher ones.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p === match.controlled, now);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  drawBanner(ctx, match, now);
  drawEventLine(ctx, match);
}
