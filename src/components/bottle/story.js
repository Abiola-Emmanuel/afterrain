// The movement of the bottle as plain numbers. No three.js here, so it can be tested.

export const clamp = (v) => Math.min(1, Math.max(0, v));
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

// The four scenes rest at 0, 1/3, 2/3 and 1. Opening goes cap, spray head, liquid; closing is
// the reverse, so the parts never pass through each other.
export const REST = [0, 1 / 3, 2 / 3, 1];
const STORY = {
  flaps: curve([[0, 0], [0.12, 1]]), // the box opens
  lift: curve([[0, 0], [0.15, 1]]), // the bottle rises out of it
  sink: curve([[0.07, 0], [0.26, 1]]), // the box leaves
  settle: curve([[0.12, 0], [0.31, 1]]), // the bottle takes its full size
  turn: curve([[0.12, 0], [0.34, 0.95], [0.48, 1]]),
  word: curve([[0.38, 1], [0.5, 0]]),
  warm: curve([[0.42, 0], [0.64, 1]]),
  cap: curve([[0.44, 0], [0.62, 1], [0.72, 1], [0.94, 0]]),
  spray: curve([[0.46, 0], [0.64, 1], [0.71, 1], [0.92, 0]]),
  liquid: curve([[0.48, 0], [0.66, 1], [0.7, 1], [0.9, 0]]),
  ring: curve([[0.76, 0], [0.97, 1]]), // the bottle shrinks to fit the ring
};
export const story = (p) =>
  Object.fromEntries(Object.entries(STORY).map(([name, at]) => [name, at(p)]));

// Which scene's text shows, 0 to 3. null between scenes, while the bottle moves.
// A still picture has no movement to watch, so there one text follows the next directly.
export function sceneAt(p, still) {
  const scene = Math.round(p * 3);
  return still || Math.abs(p - REST[scene]) < 0.1 ? scene : null;
}

// Where to glide when scrolling stops between two scenes: on, in the direction of travel.
// from: the last scene it rested at. null: stay, because it is at a scene or has hardly moved.
export function nextRest(p, from) {
  if (Math.abs(p - from) < 0.04 || REST.some((rest) => Math.abs(p - rest) < 0.005)) return null;
  return p > from ? REST.find((rest) => rest > p) : REST.findLast((rest) => rest < p);
}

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

// How far each part travels along the bottle's own axis when fully apart.
export const TRAVEL = { cap: 3.72, spray: 3.32, liquid: 2.02 };
const BOTTOM = -0.88;
const TOP = 1.58;

// Narrower than this gets the phone layout. Same number as the "tall" variant in globals.css.
export const TALL = 1.2;

// Where the whole bottle sits. width and height are what the camera sees, in scene units.
export function pose({ lift, settle, cap, spray, liquid, ring }, width, height) {
  const open = 1 - (1 - cap) * (1 - spray) * (1 - liquid);
  const tall = width < height * TALL;
  const lean = tall ? 0 : 0.98; // upright on phones
  const space = height * (tall ? 0.6 : 0.9); // phones keep their lower part for the text
  const long = TOP + TRAVEL.cap - BOTTOM;
  const fit = Math.min(
    1,
    (width * 0.94) / (long * Math.sin(lean) + 2.9 * Math.cos(lean)),
    space / (long * Math.cos(lean) + 1.7 * Math.sin(lean)),
  );
  // The ring is HTML; its size is set by .ring in globals.css.
  const inRing = 0.28 * (tall ? Math.min(width * 0.88, height * 0.46) : height * 0.7);
  const closed = mix(mix(0.8, 1, settle), inRing, ring);
  const closedY = mix(0.4 * lift * (1 - settle), 0.22 - 0.35 * inRing, ring);
  const angle = lean * open;
  const scale = mix(closed, fit, open);
  const middle = ((BOTTOM + TOP + TRAVEL.cap) / 2) * scale;
  return {
    open,
    scale,
    angle, // clockwise
    x: -Math.sin(angle) * middle * open,
    y: mix(closedY, 0.22 - Math.cos(angle) * middle, open),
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
