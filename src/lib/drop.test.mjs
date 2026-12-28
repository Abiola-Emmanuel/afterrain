import assert from "node:assert/strict";
import { test } from "node:test";
import { buttonState, countdown, errorMessage } from "./drop.js";

const now = Date.parse("2026-12-28T12:00:00Z");
const open = { opens_at: "2026-12-28T11:00:00Z", stock: 2, reserved: 1 };
const later = { ...open, opens_at: "2026-12-28T13:00:00Z" };
const full = { ...open, reserved: 2 };

test("button state", () => {
  const state = (drop, mine, loggedIn, at = now) =>
    buttonState({ drop, mine, loggedIn, now: at });
  assert.equal(state(full, true, true), "reserved");
  assert.equal(state(full, false, true), "sold_out");
  assert.equal(state(later, false, false), "opens_soon");
  assert.equal(state(open, false, false), "login");
  assert.equal(state(open, false, true), "reserve");
  // The moment the countdown ends.
  assert.equal(state(later, false, true, Date.parse(later.opens_at)), "reserve");
});

test("countdown", () => {
  assert.equal(countdown(90_061_000), "1d 1h 1m 1s");
  assert.equal(countdown(1), "0d 0h 0m 1s");
  assert.equal(countdown(-5000), "0d 0h 0m 0s");
});

test("error messages", (t) => {
  t.mock.method(console, "error", () => {});
  const names = ["not_logged_in", "already_reserved", "not_open_yet", "sold_out", "drop_not_found"];
  const messages = names.map((message) => errorMessage({ message }));
  assert.equal(new Set(messages).size, names.length);
  assert.equal(errorMessage({ code: "42501", message: "permission denied" }), messages[0]);
  assert.match(errorMessage({ message: "TypeError: Failed to fetch" }), /connection/);
});
