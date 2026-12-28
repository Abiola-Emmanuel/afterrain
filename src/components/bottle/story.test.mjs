import assert from "node:assert/strict";
import { test } from "node:test";
import { REST, createSharpness, nextRest, pose, sceneAt, spring, story } from "./story.js";

test("each scene rests in the right state", () => {
  const boxed = { flaps: 0, lift: 0, sink: 0, settle: 0 };
  const unboxed = { flaps: 1, lift: 1, sink: 1, settle: 1 };
  const closed = { cap: 0, spray: 0, liquid: 0 };
  assert.deepEqual(story(REST[0]), { ...boxed, ...closed, turn: 0, word: 1, warm: 0, ring: 0 });
  const { turn, ...glass } = story(REST[1]);
  assert.ok(turn > 0.9);
  assert.deepEqual(glass, { ...unboxed, ...closed, word: 1, warm: 0, ring: 0 });
  assert.deepEqual(story(REST[2]), { ...unboxed, cap: 1, spray: 1, liquid: 1, turn: 1, word: 0, warm: 1, ring: 0 });
  assert.deepEqual(story(REST[3]), { ...unboxed, ...closed, turn: 1, word: 0, warm: 1, ring: 1 });
});

test("text shows at each rest and goes between them, except with a still picture", () => {
  assert.deepEqual(REST.map((p) => sceneAt(p, false)), [0, 1, 2, 3]);
  assert.equal(sceneAt(0.5, false), null);
  assert.equal(sceneAt(0.45, true), 1);
  assert.equal(sceneAt(0.55, true), 2);
});

test("the glide goes on in the direction of travel and never pulls back", () => {
  assert.equal(nextRest(0.03, REST[0]), null);
  assert.equal(nextRest(0.05, REST[0]), REST[1]);
  assert.equal(nextRest(0.29, REST[1]), REST[0]);
  assert.equal(nextRest(0.5, REST[0]), REST[2]);
  assert.equal(nextRest(0.95, REST[3]), REST[2]);
  for (const rest of REST) assert.equal(nextRest(rest + 0.001, 0), null);
});

test("upper parts always lead, so they never pass through each other", () => {
  for (let p = 0; p <= 1; p += 0.005) {
    const { cap, spray, liquid } = story(p);
    assert.ok(cap >= spray && spray >= liquid && liquid >= 0 && cap <= 1, `at ${p}`);
  }
});

test("the spring arrives and never passes its target", () => {
  const s = { value: 0, speed: 0 };
  for (let i = 0; i < 30; i++) assert.ok(spring(s, 1, 1 / 60) <= 1);
  // Turned around at full speed.
  for (let i = 0; i < 300; i++) assert.ok(spring(s, 0.2, 1 / 60) >= 0.2);
  assert.equal(s.value, 0.2);
});

test("the bottle fits in every scene on wide and tall screens", () => {
  const apart = story(REST[2]);
  const closed = pose(story(REST[1]), 6, 3.7);
  assert.equal(closed.scale, 1);
  assert.equal(Math.hypot(closed.angle, closed.x, closed.y), 0);
  assert.equal(pose(apart, 3.3, 7.2).angle, 0);
  assert.ok(pose(apart, 3.3, 7.2).scale > 0.6);
  assert.ok(pose(apart, 6, 3.7).scale > 0.5);
  // Its corners stay inside the ring.
  assert.ok(pose(story(1), 6, 3.7).scale * 1.65 < (3.7 * 0.7) / 2);
});

test("sharpness drops only while still, and a useless drop is undone", () => {
  const run = (s, ms, still = true) => {
    for (let t = 0; t < 2100; t += ms) s.frame(ms, still);
  };
  const s = createSharpness(1.5);
  run(s, 16);
  assert.equal(s.ratio, 1.5);
  run(s, 60, false);
  assert.equal(s.ratio, 1.5);
  s.frame(60, true);
  assert.equal(s.ratio, 1.3);
  run(s, 40);
  assert.equal(s.ratio, 1.1);
  run(s, 40);
  assert.equal(s.ratio, 1.3);
});
