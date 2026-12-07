// Siantar Street Cup — configuration: pitch, teams, tuning.
// One job: every number the game runs on, in one place.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch lives inside the stands. Logical pitch units == canvas pixels.
export const PITCH = {
  x: 150, y: 96, w: 980, h: 528,
  line: '#f4f6ee', stripeA: '#3f9e4d', stripeB: '#379147',
  surround: '#2c6e35',
};

export const GOAL = {
  // goal mouth half-width and depth, in pitch units
  halfW: 78, depth: 26,
};

// A match lasts two minutes of play.
export const MATCH_SECONDS = 120;
export const GOAL_CELEBRATION_SECONDS = 3.0;
export const KICKOFF_COUNTDOWN_SECONDS = 1.2;

export const BALL = {
  radius: 9,
  friction: 0.985,      // velocity kept per frame at 60fps
  stopSpeed: 6,         // below this the ball rolls to a stop
  maxShotSpeed: 780,    // px/s
  passSpeed: 460,
  dribbleSpeed: 250,
  gravityZ: 1500,       // px/s^2 pulling a lifted ball back down
  shotLift: 260,        // initial upward speed of a shot, px/s
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 205,
  sprintSpeed: 300,
  accel: 2600,
  staminaMax: 100,
  sprintDrain: 34,      // per second while sprinting
  staminaRegen: 16,     // per second while not sprinting
  tiredSpeed: 165,       // speed while stamina is empty
  kickCooldown: 0.45,   // seconds between kicks
  controlRadius: 30,    // ball counts as "mine" inside this
};

// Two original neighbourhood teams. No real club, no commercial name.
export const TEAMS = {
  home: {
    key: 'home', name: 'Siantar Strikers', short: 'SST',
    shirt: '#d92626', shorts: '#ffffff', socks: '#d92626',
    trim: '#ffffff', number: '#ffffff',
    attacksRight: true, // home shoots at the right-hand goal
  },
  away: {
    key: 'away', name: 'Kampung United', short: 'KMU',
    shirt: '#2456d8', shorts: '#101828', socks: '#2456d8',
    trim: '#ffd23f', number: '#ffffff',
    attacksRight: false,
  },
};

// 5-a-side formations: [goalkeeper, defender, defender, midfielder, striker]
// x/y are fractions of the pitch (0..1), from the team's own left.
export const FORMATION = [
  { role: 'GK',  x: 0.055, y: 0.50 },
  { role: 'DF',  x: 0.28,  y: 0.24 },
  { role: 'DF',  x: 0.28,  y: 0.76 },
  { role: 'MF',  x: 0.52,  y: 0.50 },
  { role: 'ST',  x: 0.74,  y: 0.50 },
];

export const SHIRT_NUMBERS = [1, 4, 5, 8, 9];

// Seeded random so a staged screenshot renders the same crowd every time.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
