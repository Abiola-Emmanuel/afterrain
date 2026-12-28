import assert from "node:assert/strict";
import { test } from "node:test";
import { createDriver, createSharpness, pose, spring, story } from "./story.js";

const settle = (driver) => {
  for (let i = 0; i < 300; i++) driver.update(1 / 60);
};

test("the story starts and ends closed, and opens in between", () => {
  assert.deepEqual(story(0), { turn: 0, warm: 0, cap: 0, spray: 0, liquid: 0 });
  assert.deepEqual(story(1), { turn: 1, warm: 1, cap: 0, spray: 0, liquid: 0 });
  assert.deepEqual(story(0.74), { turn: 1, warm: 1, cap: 1, spray: 1, liquid: 1 });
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

test("taking over a part and giving it back never jumps", () => {
  const driver = createDriver();
  driver.scroll(0.74);
  settle(driver);
  assert.equal(driver.values.cap, 1);

  driver.part("cap", 0.2);
  driver.update(1 / 60);
  assert.ok(driver.values.cap > 0.9);
  settle(driver);
  assert.equal(driver.values.cap, 0.2);
  assert.equal(driver.values.spray, 1);

  driver.scroll(0.75);
  driver.update(1 / 60);
  assert.ok(driver.values.cap < 0.3);
  settle(driver);
  assert.equal(driver.values.cap, 1);
  assert.equal(driver.update(1 / 60), false);
});

test("reduced motion goes straight to the target", () => {
  const driver = createDriver();
  driver.scroll(1);
  assert.equal(driver.update(0, true), true);
  assert.equal(driver.values.warm, 1);
  assert.equal(driver.update(0, true), false);
});

test("the opened bottle fits on wide and tall screens", () => {
  const apart = { cap: 1, spray: 1, liquid: 1 };
  const closed = pose({ cap: 0, spray: 0, liquid: 0 }, 6, 3.7);
  assert.equal(closed.scale, 1);
  assert.equal(Math.hypot(closed.angle, closed.x, closed.y), 0);
  assert.equal(pose(apart, 3.3, 7.2).angle, 0);
  assert.ok(pose(apart, 3.3, 7.2).scale > 0.8);
  assert.ok(pose(apart, 6, 3.7).scale > 0.5);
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
