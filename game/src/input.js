// Siantar Street Cup — input: keyboard + mouse, in one place.
// One job: turn raw events into a stable per-frame control state.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
  let anyKey = false;

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Space: 'shoot',
    KeyX: 'pass', KeyJ: 'pass',
    KeyM: 'mute',
    KeyR: 'restart',
  };

  function onKeyDown(e) {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (action === 'shoot' || action === 'pass') e.preventDefault();
    if (!e.repeat) {
      keys.add(action);
      anyKey = true;
      if (action === 'shoot') input.shootPressed = true;
      if (action === 'pass') input.passPressed = true;
      if (action === 'mute') input.mutePressed = true;
      if (action === 'restart') input.restartPressed = true;
    }
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  }
  function onMouseMove(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    mouse.down = true;
    mouse.clicked = true;
    mouse.clickX = mouse.x; mouse.clickY = mouse.y;
    anyKey = true;
  }
  function onMouseUp() { mouse.down = false; }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  const input = {
    shootPressed: false,
    passPressed: false,
    mutePressed: false,
    restartPressed: false,
    mouse,

    // Movement vector, normalised, from whatever keys are held.
    move() {
      let x = 0, y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      const len = Math.hypot(x, y);
      if (len > 0) { x /= len; y /= len; }
      return { x, y };
    },
    sprinting() { return keys.has('sprint'); },
    hadAnyKey() { return anyKey; },

    // Edge-triggered presses are consumed once per frame by the game loop.
    consume() {
      const out = {
        shoot: input.shootPressed, pass: input.passPressed,
        mute: input.mutePressed, restart: input.restartPressed,
        click: mouse.clicked, clickX: mouse.clickX, clickY: mouse.clickY,
      };
      input.shootPressed = false;
      input.passPressed = false;
      input.mutePressed = false;
      input.restartPressed = false;
      mouse.clicked = false;
      return out;
    },
  };
  return input;
}
