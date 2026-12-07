// Siantar Street Cup — ball: physics, lift, goals and posts.
// One job: where the ball goes, and whether it crossed the line.

import { BALL, GOAL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0, // z: height above the pitch (a shot rises)
    spin: 0, rolling: 0, // rolling: distance rolled, spins the pattern
    lastTouch: null, // 'home' | 'away' — who touched it last
  };
}

export function resetBallToCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.lastTouch = null;
}

// Kick the ball in a direction. power 0..1 scales the speed; lift adds height.
export function kickBall(ball, angle, power, lift, teamKey, audio) {
  const speed = 180 + (BALL.maxShotSpeed - 180) * power;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = lift ? BALL.shotLift * power : 0;
  ball.lastTouch = teamKey;
  if (audio) audio.kick(power);
}

// A pass: flat, fast enough to reach the receiver, no lift.
export function passBall(ball, fromX, fromY, toX, toY, teamKey, audio) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const dist = Math.hypot(toX - fromX, toY - fromY);
  const speed = Math.min(BALL.passSpeed, 200 + dist * 0.9);
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = 0;
  ball.lastTouch = teamKey;
  if (audio) audio.pass();
}

// Step the ball one frame. Returns an event: null, or
// { type: 'goal', team } / { type: 'post' } / { type: 'out' }.
export function stepBall(ball, dt, audio) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.rolling += speed * dt;
    const f = Math.pow(BALL.friction, dt * 60);
    ball.vx *= f; ball.vy *= f;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }
  }
  // Height: a lifted ball rises, then falls back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravityZ * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -260 && audio) audio.bounce();
      ball.vz = 0;
    }
  }
  ball.spin += speed * dt * 0.02;

  const top = PITCH.y, bottom = PITCH.y + PITCH.h;
  const left = PITCH.x, right = PITCH.x + PITCH.w;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.halfW;

  // Goal mouths: the ball crosses the line inside the posts — a goal.
  // The line itself decides it, the net depth is only visual.
  if (ball.x - BALL.radius < left && inMouth && ball.z < 26) {
    return { type: 'goal', team: 'away' }; // away attacks the left goal
  }
  if (ball.x + BALL.radius > right && inMouth && ball.z < 26) {
    return { type: 'goal', team: 'home' };
  }
  // The ball is behind the line but outside the mouth — or over the bar
  // (z >= 26) while in the mouth: it went wide.
  if (ball.x < left - 4 || ball.x > right + 4) {
    if (!inMouth || ball.z >= 26) return { type: 'out' };
    // Inside the mouth and under the bar: still travelling into the net.
  }

  // Posts: the ball clips a post and pings away.
  for (const px of [left, right]) {
    for (const py of [cy - GOAL.halfW, cy + GOAL.halfW]) {
      const dx = ball.x - px, dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < BALL.radius + 4 && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7; ball.vy *= 0.7;
          ball.x = px + nx * (BALL.radius + 4);
          ball.y = py + ny * (BALL.radius + 4);
          return { type: 'post' };
        }
      }
    }
  }

  // Touchlines: the ball bounces back in (street rules — no throw-ins,
  // the game never stalls). Top and bottom walls only; goals handled above.
  if (ball.y - BALL.radius < top) { ball.y = top + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y + BALL.radius > bottom) { ball.y = bottom - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.6; }
  if (ball.x - BALL.radius < left && !inMouth) { ball.x = left + BALL.radius; ball.vx = Math.abs(ball.vx) * 0.6; }
  if (ball.x + BALL.radius > right && !inMouth) { ball.x = right - BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.6; }
  return null;
}
