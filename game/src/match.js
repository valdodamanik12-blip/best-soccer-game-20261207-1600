// Siantar Street Cup — match: the state machine, score and clock.
// One job: kickoff, play, goal, full time — and who owns the ball.

import {
  BALL, GOAL, GOAL_CELEBRATION_SECONDS, KICKOFF_COUNTDOWN_SECONDS,
  MATCH_SECONDS, PITCH, PLAYER, TEAMS,
} from './config.js';
import { createBall, kickBall, passBall, stepBall } from './ball.js';
import {
  bestPassTarget, createPlayers, dist, kickoffTaker, nearestToBall, placeKickoff,
  stepAI, stepHuman,
} from './players.js';

export function createMatch() {
  const match = {
    phase: 'countdown', // countdown | play | goal | fulltime
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    scorer: null, // team that scored the last goal
    lastEvent: 'Kickoff!',
    ball: createBall(),
    players: createPlayers(),
    controlled: null, // the human's player (home team)
    crowdExcite: 0, // 0..1, crowd jumping after a goal
    muted: false,
  };
  placeKickoff(match.players, match.ball, 'home');
  match.controlled = kickoffTaker(match.players, 'home');
  return match;
}

export function startMatch(match, audio) {
  match.phase = 'countdown';
  match.phaseT = 0;
  match.clock = MATCH_SECONDS;
  match.score.home = 0; match.score.away = 0;
  match.scorer = null;
  match.crowdExcite = 0;
  match.lastEvent = 'Kickoff!';
  placeKickoff(match.players, match.ball, 'home');
  match.controlled = kickoffTaker(match.players, 'home');
  if (audio) audio.whistle(1);
}

// Who is dribbling right now: a player close to a slow, grounded ball.
export function ballOwner(match) {
  const b = match.ball;
  if (b.z > 14) return null; // a lifted ball belongs to nobody
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > BALL.dribbleSpeed) return null;
  let best = null, bestD = PLAYER.controlRadius;
  for (const p of match.players) {
    if (p.diving > 0) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function goalTargetX(teamKey) {
  return TEAMS[teamKey].attacksRight ? PITCH.x + PITCH.w : PITCH.x;
}

function shootAtGoal(match, shooter, audio) {
  const gx = goalTargetX(shooter.team);
  const cy = PITCH.y + PITCH.h / 2;
  // Aim at the far post, away from the keeper's spot.
  const keeper = match.players.find(p => p.team !== shooter.team && p.role === 'GK');
  const aimY = keeper && keeper.y > cy ? cy - GOAL.halfW * 0.72 : cy + GOAL.halfW * 0.72;
  const angle = Math.atan2(aimY - match.ball.y, gx - match.ball.x);
  const d = dist(match.ball.x, match.ball.y, gx, aimY);
  const power = Math.min(1, 0.55 + d / 900);
  kickBall(match.ball, angle, power, true, shooter.team, audio);
  shooter.kickTimer = PLAYER.kickCooldown;
  match.lastEvent = shooter.team === 'home' ? 'Shot on goal!' : 'Away shoots!';
}

function tryPass(match, passer, audio) {
  const target = bestPassTarget(match.players, passer);
  if (!target) return false;
  passBall(match.ball, passer.x, passer.y, target.x, target.y, passer.team, audio);
  passer.kickTimer = PLAYER.kickCooldown;
  match.lastEvent = 'Pass!';
  return true;
}

// One frame of the match. input is the consumed edge-triggered state.
export function stepMatch(match, input, move, sprinting, audio, dt) {
  if (input.mute && audio) match.muted = audio.toggleMute();
  if (input.restart && match.phase === 'fulltime') { startMatch(match, audio); return; }

  match.crowdExcite = Math.max(0, match.crowdExcite - dt * 0.25);

  if (match.phase === 'countdown') {
    match.phaseT += dt;
    if (match.phaseT >= KICKOFF_COUNTDOWN_SECONDS) {
      match.phase = 'play';
      match.phaseT = 0;
      match.lastEvent = 'Play!';
    }
    return;
  }

  if (match.phase === 'goal') {
    match.phaseT += dt;
    // Players drift back toward their spots during the celebration.
    for (const p of match.players) stepAI(p, match.players, match.ball, null, dt);
    if (match.phaseT >= GOAL_CELEBRATION_SECONDS) {
      const kickoffTeam = match.scorer === 'home' ? 'away' : 'home';
      placeKickoff(match.players, match.ball, kickoffTeam);
      match.controlled = kickoffTeam === 'home'
        ? kickoffTaker(match.players, 'home')
        : nearestToBall(match.players, 'home', match.ball);
      match.phase = 'countdown';
      match.phaseT = 0;
      match.lastEvent = 'Kickoff!';
    }
    return;
  }

  if (match.phase === 'fulltime') return;

  // --- phase: play ---
  match.clock = Math.max(0, match.clock - dt);
  const owner = ballOwner(match);

  // The human controls the home player nearest the ball; switch on the fly.
  if (!match.controlled || match.controlled.team !== 'home') {
    match.controlled = nearestToBall(match.players, 'home', match.ball);
  } else {
    const nearest = nearestToBall(match.players, 'home', match.ball);
    if (nearest && nearest !== match.controlled && dist(nearest.x, nearest.y, match.ball.x, match.ball.y) <
        dist(match.controlled.x, match.controlled.y, match.ball.x, match.ball.y) - 60) {
      match.controlled = nearest;
    }
  }

  for (const p of match.players) {
    if (p === match.controlled) stepHuman(p, move, sprinting, dt);
    else stepAI(p, match.players, match.ball, owner, dt);
  }

  // The controlled player owns the ball: it sticks to their feet.
  const me = match.controlled;
  if (me && owner === me) {
    const b = match.ball;
    b.x = me.x + me.faceX * 20;
    b.y = me.y + me.faceY * 20;
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    b.lastTouch = 'home';
    if (input.shoot && me.kickTimer <= 0) shootAtGoal(match, me, audio);
    else if (input.pass && me.kickTimer <= 0) tryPass(match, me, audio);
  } else if (owner && owner.team === 'home' && owner !== me) {
    // A home AI player has it: it passes upfield after a beat.
    if (owner.kickTimer <= 0 && Math.random() < dt * 1.4) tryPass(match, owner, audio);
  } else if (owner && owner.team === 'away') {
    // Away AI: dribble toward goal, shoot when close, pass when pressed.
    const gx = goalTargetX('away');
    const dGoal = dist(match.ball.x, match.ball.y, gx, PITCH.y + PITCH.h / 2);
    if (owner.kickTimer <= 0 && dGoal < 260) shootAtGoal(match, owner, audio);
    else if (owner.kickTimer <= 0 && Math.random() < dt * 0.9) tryPass(match, owner, audio);
  }

  // Mouse click: shoot toward the clicked spot when I own the ball.
  if (input.click && me && owner === me && me.kickTimer <= 0) {
    const angle = Math.atan2(input.clickY - match.ball.y, input.clickX - match.ball.x);
    const d = dist(match.ball.x, match.ball.y, input.clickX, input.clickY);
    kickBall(match.ball, angle, Math.min(1, 0.4 + d / 700), true, 'home', audio);
    me.kickTimer = PLAYER.kickCooldown;
    match.lastEvent = 'Shot on goal!';
  }

  const ev = stepBall(match.ball, dt, audio);
  if (ev && ev.type === 'goal') {
    const team = ev.team;
    match.score[team] += 1;
    match.scorer = team;
    match.phase = 'goal';
    match.phaseT = 0;
    match.crowdExcite = 1;
    match.lastEvent = team === 'home' ? 'GOAL! Siantar Strikers score!' : 'GOAL! Kampung United score!';
    if (audio) audio.goalCheer();
  } else if (ev && ev.type === 'post') {
    match.lastEvent = 'Off the post!';
    if (audio) audio.post();
  } else if (ev && ev.type === 'out') {
    // Wide or over: back to a kickoff for the other team.
    const kickoffTeam = match.ball.lastTouch === 'home' ? 'away' : 'home';
    placeKickoff(match.players, match.ball, kickoffTeam);
    match.controlled = kickoffTeam === 'home'
      ? kickoffTaker(match.players, 'home')
      : nearestToBall(match.players, 'home', match.ball);
    match.lastEvent = 'Wide! Back to kickoff.';
    if (audio) audio.ooh();
  }

  if (match.clock <= 0) {
    match.phase = 'fulltime';
    match.phaseT = 0;
    match.lastEvent = match.score.home === match.score.away ? 'Full time — a draw!'
      : match.score.home > match.score.away ? 'Full time — Siantar Strikers win!' : 'Full time — Kampung United win!';
    if (audio) audio.fullTime();
  }
}
