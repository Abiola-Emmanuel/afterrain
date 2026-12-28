// The movement of the bottle as plain numbers. No three.js here, so it can be tested.

export const PARTS = ["turn", "warm", "cap", "spray", "liquid"];

const clamp = (v) => Math.min(1, Math.max(0, v));
export const mix = (a, b, t) => a + (b - a) * t;

// One smooth line through all keys. It never goes past a key's value.
export function curve(keys) {
  const x = keys.map((k) => k[0]);
  const y = keys.map((k) => k[1]);
  const last = keys.length - 1;
  const rise = (i) => (y[i + 1] - y[i]) / (x[i + 1] - x[i]);
  const slope = keys.map((_, i) => {
    if (i === 0 || i === last || rise(i - 1) * rise(i) <= 0) return 0;
    const a = x[i] - x[i - 1];
    const b = x[i + 1] - x[i];
    return (3 * (a + b)) / ((2 * b + a) / rise(i - 1) + (b + 2 * a) / rise(i));
  });
  return (p) => {
    if (p <= x[0]) return y[0];
    if (p >= x[last]) return y[last];
    let i = 0;
    while (p > x[i + 1]) i++;
    const h = x[i + 1] - x[i];
    const t = (p - x[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * y[i] +
      (t3 - 2 * t2 + t) * h * slope[i] +
      (3 * t2 - 2 * t3) * y[i + 1] +
      (t3 - t2) * h * slope[i + 1]
    );
  };
}

// First draft of the timings. Opening goes cap, spray head, liquid; closing is the reverse,
// so the parts never pass through each other.
const STORY = {
  turn: curve([[0, 0], [0.5, 1]]),
  warm: curve([[0.3, 0], [0.7, 1]]),
  cap: curve([[0.42, 0], [0.66, 1], [0.8, 1], [0.98, 0]]),
  spray: curve([[0.45, 0], [0.69, 1], [0.78, 1], [0.95, 0]]),
  liquid: curve([[0.48, 0], [0.72, 1], [0.76, 1], [0.92, 0]]),
};
export const story = (p) =>
  Object.fromEntries(PARTS.map((name) => [name, STORY[name](p)]));

// Moves s.value to the target with a soft start and stop, never past it.
export function spring(s, target, dt, strength = 11.5) {
  const gap = s.value - target;
  const push = (s.speed + strength * gap) * dt;
  const fade = Math.exp(-strength * dt);
  s.speed = (s.speed - strength * push) * fade;
  s.value = target + (gap + push) * fade;
  if (gap * (s.value - target) < 0 || (Math.abs(s.value - target) < 1e-5 && Math.abs(s.speed) < 1e-4)) {
    s.value = target;
    s.speed = 0;
  }
  return s.value;
}

// One scroll number drives every part. part() takes one over until the next scroll().
export function createDriver() {
  const scroll = { value: 0, speed: 0 };
  const own = {}; // parts set by hand
  const offset = {}; // what is left of a hand-over, so nothing jumps
  const values = story(0);
  let target = 0;
  let changed = true;
  for (const name of PARTS) offset[name] = { value: 0, speed: 0 };
  const base = (name) => own[name] ?? STORY[name](scroll.value);

  return {
    values,
    scroll(p) {
      target = clamp(p);
      for (const name in own) {
        offset[name].value += own[name] - STORY[name](scroll.value);
        delete own[name];
      }
      changed = true;
    },
    part(name, value) {
      offset[name].value += base(name) - clamp(value);
      own[name] = clamp(value);
      changed = true;
    },
    // Updates values. Returns true while something moves.
    update(dt, instant = false) {
      const moved = changed;
      changed = false;
      if (instant) Object.assign(scroll, { value: target, speed: 0 });
      else spring(scroll, target, dt);
      let moving = scroll.value !== target;
      for (const name of PARTS) {
        const left = offset[name];
        if (instant) Object.assign(left, { value: 0, speed: 0 });
        else spring(left, 0, dt);
        if (left.value !== 0) moving = true;
        values[name] = clamp(base(name) + left.value);
      }
      return moved || moving;
    },
  };
}

// How far each part travels along the bottle's own axis when fully apart.
export const TRAVEL = { cap: 3.72, spray: 3.32, liquid: 2.02 };
const BOTTOM = -0.88;
const TOP = 1.58;

// Where the whole bottle sits. width and height are what the camera sees, in scene units.
export function pose({ cap, spray, liquid }, width, height) {
  const open = 1 - (1 - cap) * (1 - spray) * (1 - liquid);
  const lean = width > height * 0.95 ? 0.98 : 0; // upright on phones
  const long = TOP + TRAVEL.cap - BOTTOM;
  const fit = Math.min(
    1,
    (width * 0.94) / (long * Math.sin(lean) + 2.9 * Math.cos(lean)),
    (height * 0.9) / (long * Math.cos(lean) + 1.7 * Math.sin(lean)),
  );
  const angle = lean * open;
  const scale = mix(1, fit, open);
  const middle = ((BOTTOM + TOP + TRAVEL.cap) / 2) * scale;
  return {
    open,
    scale,
    angle, // clockwise
    x: -Math.sin(angle) * middle * open,
    y: (0.22 - Math.cos(angle) * middle) * open,
  };
}

// Lowers the sharpness when frames stay slow. Undoes a step that did not help, because then
// the screen itself is slow (a phone saving battery draws 30 frames a second at any sharpness).
export function createSharpness(ratio, lowest = 0.8) {
  let time = 0;
  let frames = 0;
  let before = null; // { ratio, ms } from before the last step
  let done = false;
  return {
    get ratio() {
      return ratio;
    },
    lower(to) {
      ratio = Math.max(Math.min(lowest, ratio), to);
    },
    // ms: time since the last frame. still: nothing is moving, so a change won't be noticed.
    // Returns true when the ratio changed.
    frame(ms, still) {
      if (done || ms > 1000) return false; // a pause, not a slow frame
      time += ms;
      frames++;
      if (time < 2000 || !still) return false;
      const average = time / frames;
      time = frames = 0;
      if (before && average > before.ms * 0.92) {
        ratio = before.ratio;
        done = true;
        return true;
      }
      before = null;
      if (average < 21 || ratio <= lowest) return false;
      before = { ratio, ms: average };
      ratio = Math.max(lowest, ratio - 0.2);
      return true;
    },
  };
}
