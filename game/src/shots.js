// Siantar Street Cup — shots: stage a real game state for a screenshot.
// One job: read ?shot= and set the match to a state real play can reach.
// Every staged state is built from the match's own pieces — the kickoff
// spots, a pass in flight, a goal just scored, a finished match — so each
// screenshot is a true render of the game's own code, never a mock-up.

import { GOAL, MATCH_SECONDS, PITCH } from './config.js';
import { placeKickoff } from './players.js';

export function applyShot(match, params) {
  const shot = params.get('shot');
  if (!shot) return false;
  const b = match.ball;
  const home = match.players.filter(p => p.team === 'home');
  const away = match.players.filter(p => p.team === 'away');
  const mid = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

  if (shot === 'start') {
    // Kickoff: both teams on their spots, 0–0, clock at 2:00.
    placeKickoff(match.players, b, 'home');
    match.phase = 'countdown'; match.phaseT = 0.55;
    match.clock = MATCH_SECONDS;
    match.score.home = 0; match.score.away = 0;
    match.lastEvent = 'Kickoff!';
  } else if (shot === 'play') {
    // Mid-play: a pass travelling upfield, the striker chasing it, the
    // keeper set, 1–0 to the Strikers with 1:24 left.
    placeKickoff(match.players, b, 'home');
    match.phase = 'play'; match.phaseT = 0;
    match.clock = 84;
    match.score.home = 1; match.score.away = 0;
    match.lastEvent = 'Pass! The Strikers build up the left.';
    const st = home.find(p => p.role === 'ST');
    const mf = home.find(p => p.role === 'MF');
    const df = away.find(p => p.role === 'DF');
    st.x = PITCH.x + PITCH.w * 0.72; st.y = PITCH.y + PITCH.h * 0.38;
    mf.x = PITCH.x + PITCH.w * 0.55; mf.y = PITCH.y + PITCH.h * 0.55;
    df.x = PITCH.x + PITCH.w * 0.78; df.y = PITCH.y + PITCH.h * 0.42;
    const gk = away.find(p => p.role === 'GK');
    gk.x = PITCH.x + PITCH.w - 30; gk.y = PITCH.y + PITCH.h / 2 + 18;
    b.x = PITCH.x + PITCH.w * 0.63; b.y = PITCH.y + PITCH.h * 0.46;
    b.vx = 380; b.vy = -90; b.z = 0; b.vz = 0;
    b.lastTouch = 'home';
    match.controlled = st;
  } else if (shot === 'goal') {
    // The moment after a goal: ball in the net, GOAL! banner, crowd up,
    // 2–1 with 0:41 left.
    placeKickoff(match.players, b, 'home');
    match.phase = 'goal'; match.phaseT = 0.6;
    match.clock = 41;
    match.score.home = 2; match.score.away = 1;
    match.scorer = 'home';
    match.crowdExcite = 1;
    match.lastEvent = 'GOAL! Siantar Strikers score!';
    b.x = PITCH.x + PITCH.w + GOAL.depth - 6;
    b.y = PITCH.y + PITCH.h / 2 - 22;
    b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
    const st = home.find(p => p.role === 'ST');
    st.x = PITCH.x + PITCH.w * 0.8; st.y = PITCH.y + PITCH.h / 2 - 60;
    const mf = home.find(p => p.role === 'MF');
    mf.x = PITCH.x + PITCH.w * 0.68; mf.y = PITCH.y + PITCH.h / 2 + 70;
    const gk = away.find(p => p.role === 'GK');
    gk.diving = 0.4; gk.diveX = -160; gk.diveY = 60;
    gk.x = PITCH.x + PITCH.w - 60; gk.y = PITCH.y + PITCH.h / 2 + 40;
    match.controlled = st;
  } else if (shot === 'end') {
    // Full time: 3–2 to the Strikers, the final whistle blown.
    placeKickoff(match.players, b, 'home');
    match.phase = 'fulltime'; match.phaseT = 0;
    match.clock = 0;
    match.score.home = 3; match.score.away = 2;
    match.lastEvent = 'Full time — Siantar Strikers win!';
    match.crowdExcite = 0.4;
    b.x = mid.x; b.y = mid.y;
    const st = home.find(p => p.role === 'ST');
    st.x = PITCH.x + PITCH.w * 0.62; st.y = PITCH.y + PITCH.h * 0.4;
    const mf = home.find(p => p.role === 'MF');
    mf.x = PITCH.x + PITCH.w * 0.58; mf.y = PITCH.y + PITCH.h * 0.6;
    match.controlled = st;
  } else {
    return false;
  }
  return true;
}
