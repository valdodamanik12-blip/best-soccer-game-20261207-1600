// Siantar Street Cup — main: the game loop and wiring.
// One job: boot the match, run frames, hand each frame to render.

import { CANVAS_H, CANVAS_W, mulberry32 } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch, stepMatch } from './match.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7');
const random = mulberry32(seed);

const audio = createAudio();
const input = createInput(canvas);
const match = createMatch();

const staged = applyShot(match, params);
if (!staged && params.get('shot')) {
  document.getElementById('hint').textContent = 'Unknown shot: ' + params.get('shot');
}

// First gesture unlocks audio (browsers block it before one).
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

let last = performance.now();
let now = 0;

function frame(t) {
  const dt = Math.min(0.05, Math.max(0.0001, (t - last) / 1000));
  last = t;
  now = t / 1000;
  const pressed = input.consume();
  const move = input.move();
  stepMatch(match, pressed, move, input.sprinting(), audio, dt);
  render(ctx, match, random, now);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Expose the match for play-testing from the console.
window.__match = match;
