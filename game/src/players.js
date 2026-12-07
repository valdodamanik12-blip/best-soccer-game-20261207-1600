// Siantar Street Cup — players: movement, stamina, AI.
// One job: how every footballer moves, chases, supports and defends.

import { FORMATION, GOAL, PITCH, PLAYER, SHIRT_NUMBERS, TEAMS } from './config.js';

export function createPlayers() {
  const players = [];
  for (const teamKey of ['home', 'away']) {
    const team = TEAMS[teamKey];
    FORMATION.forEach((slot, i) => {
      players.push({
        team: teamKey, role: slot.role, number: SHIRT_NUMBERS[i],
        homeX: 0, homeY: 0, // formation spot, set by placeKickoff
        x: 0, y: 0, vx: 0, vy: 0,
        stamina: PLAYER.staminaMax,
        kickTimer: 0,
        faceX: team.attacksRight ? 1 : -1, faceY: 0,
        diving: 0, diveX: 0, diveY: 0, // goalkeeper dive, seconds left
        hasBall: false,
      });
    });
  }
  return players;
}

// Put both teams on their formation spots for a kickoff.
// concedingTeam takes the kickoff: its striker stands on the ball.
export function placeKickoff(players, ball, concedingTeam) {
  for (const p of players) {
    const team = TEAMS[p.team];
    const slot = FORMATION[players.filter(q => q.team === p.team).indexOf(p)];
    const fx = team.attacksRight ? slot.x : 1 - slot.x;
    p.homeX = PITCH.x + fx * PITCH.w;
    p.homeY = PITCH.y + slot.y * PITCH.h;
    p.x = p.homeX; p.y = p.homeY;
    p.vx = 0; p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.diving = 0;
    p.faceX = team.attacksRight ? 1 : -1; p.faceY = 0;
    p.hasBall = false;
  }
  const kickoffTeam = concedingTeam || 'home';
  const striker = players.find(p => p.team === kickoffTeam && p.role === 'ST');
  striker.x = PITCH.x + PITCH.w / 2 - (TEAMS[kickoffTeam].attacksRight ? 26 : -26);
  striker.y = PITCH.y + PITCH.h / 2;
  striker.hasBall = true;
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.lastTouch = kickoffTeam;
}

// The controlled player: the kickoff taker starts with the ball, and the
// human switches to the home player nearest the ball as play moves.
export function kickoffTaker(players, teamKey) {
  return players.find(p => p.team === teamKey && p.role === 'ST');
}

export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function clampToPitch(p) {
  const m = PLAYER.radius;
  p.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.w - m, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return 0;
  const s = Math.min(speed, d / dt);
  p.x += (dx / d) * s * dt;
  p.y += (dy / d) * s * dt;
  p.faceX = dx / d; p.faceY = dy / d;
  return s;
}

// Human control: move with the keys, sprint on Shift (stamina drains).
export function stepHuman(p, move, sprinting, dt) {
  let speed = PLAYER.walkSpeed;
  const wantSprint = sprinting && (move.x !== 0 || move.y !== 0) && p.stamina > 0;
  if (wantSprint) {
    speed = PLAYER.sprintSpeed;
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
  } else {
    p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  }
  if (p.stamina <= 0) speed = PLAYER.tiredSpeed;
  p.x += move.x * speed * dt;
  p.y += move.y * speed * dt;
  if (move.x !== 0 || move.y !== 0) { p.faceX = move.x; p.faceY = move.y; }
  p.kickTimer = Math.max(0, p.kickTimer - dt);
  clampToPitch(p);
}

// AI: chase the ball, hold shape, press the carrier, guard the goal.
// ballOwner: the player currently dribbling, or null. controlledHome: the
// human's player, so the AI never fights the human for the same ball.
export function stepAI(p, players, ball, ballOwner, dt) {
  p.kickTimer = Math.max(0, p.kickTimer - dt);
  const team = TEAMS[p.team];
  const myGoalX = team.attacksRight ? PITCH.x : PITCH.x + PITCH.w;
  const oppGoalX = team.attacksRight ? PITCH.x + PITCH.w : PITCH.x;
  const cy = PITCH.y + PITCH.h / 2;
  const ballLoose = !ballOwner;
  const myTeamHasIt = ballOwner && ballOwner.team === p.team;
  const dBall = dist(p.x, p.y, ball.x, ball.y);

  // Goalkeeper: hold the line, shuffle with the ball, dive at close shots.
  if (p.role === 'GK') {
    if (p.diving > 0) {
      p.diving -= dt;
      p.x += p.diveX * dt; p.y += p.diveY * dt;
      clampToPitch(p);
      return;
    }
    const guardX = myGoalX + (team.attacksRight ? 26 : -26);
    const guardY = cy + (ball.y - cy) * 0.28;
    const ballComing = ballOwner && ballOwner.team !== p.team &&
      Math.abs(ball.vx) > 320 && Math.sign(ball.vx) === Math.sign(myGoalX - ball.x);
    if (ballComing && dBall < 260) {
      p.diving = 0.55;
      p.diveX = (ball.x - p.x) * 2.4;
      p.diveY = (ball.y - p.y) * 2.4;
      return;
    }
    moveToward(p, guardX, guardY, PLAYER.walkSpeed * 0.85, dt);
    return;
  }

  // Who on my team should chase? The closest outfield player to the ball.
  const chasers = players.filter(q => q.team === p.team && q.role !== 'GK');
  const closest = chasers.reduce((a, b) =>
    dist(a.x, a.y, ball.x, ball.y) < dist(b.x, b.y, ball.x, ball.y) ? a : b);
  const iChase = p === closest;

  if (!myTeamHasIt && iChase && (ballLoose || ballOwner.team !== p.team)) {
    // Chase the ball, and if I get there first, I own it.
    moveToward(p, ball.x, ball.y, PLAYER.sprintSpeed * 0.92, dt);
    return;
  }

  if (myTeamHasIt) {
    // Support: push up into space ahead of the ball, off the ball.
    const ahead = team.attacksRight ? 1 : -1;
    const sx = p.homeX + ahead * 90 + (ball.x - p.homeX) * 0.25;
    const sy = p.homeY + (ball.y - p.homeY) * 0.35;
    moveToward(p, sx, sy, PLAYER.walkSpeed * 0.9, dt);
    return;
  }

  // Defending without the chase: drop between ball and my goal, mark space.
  const mx = p.homeX * 0.6 + ball.x * 0.4;
  const my = p.homeY * 0.6 + ball.y * 0.4;
  moveToward(p, mx, my, PLAYER.walkSpeed * 0.95, dt);
}

// Find the best pass target: a teammate ahead of the passer, in space.
export function bestPassTarget(players, passer) {
  const team = TEAMS[passer.team];
  const ahead = team.attacksRight ? 1 : -1;
  let best = null, bestScore = -Infinity;
  for (const q of players) {
    if (q.team !== passer.team || q === passer || q.role === 'GK') continue;
    const dx = q.x - passer.x, dy = q.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 40) continue;
    const forward = (dx * ahead) / d; // 1 = straight upfield
    const openness = 90 - nearestOpponentDist(players, q);
    const score = forward * 120 - d * 0.25 + openness;
    if (score > bestScore) { bestScore = score; best = q; }
  }
  return best;
}

function nearestOpponentDist(players, q) {
  let min = Infinity;
  for (const o of players) {
    if (o.team === q.team) continue;
    min = Math.min(min, dist(o.x, o.y, q.x, q.y));
  }
  return min === Infinity ? 200 : min;
}

// The player nearest the ball on a team (used to pick the human's player).
export function nearestToBall(players, teamKey, ball) {
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (p.team !== teamKey || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
