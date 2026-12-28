import assert from "node:assert/strict";
import { test } from "node:test";
import { fromLocalInput, parseStock, saveError, toLocalInput } from "./admin.js";

test("opening time converts both ways in the person's time zone", () => {
  const cases = [
    ["Africa/Lagos", "2027-01-05T13:00", "2027-01-05T12:00:00.000Z"],
    ["America/New_York", "2027-01-05T07:00", "2027-01-05T12:00:00.000Z"],
    // Summer time, one hour closer to UTC.
    ["America/New_York", "2027-07-05T08:00", "2027-07-05T12:00:00.000Z"],
    // The date differs from the UTC date.
    ["Asia/Kolkata", "2027-01-01T03:00", "2026-12-31T21:30:00.000Z"],
  ];
  const before = process.env.TZ;
  try {
    for (const [zone, local, utc] of cases) {
      process.env.TZ = zone;
      assert.equal(fromLocalInput(local), utc, zone);
      assert.equal(toLocalInput(utc), local, zone);
    }
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
  assert.equal(fromLocalInput(""), null);
});

test("stock is a whole number, 0 or more", () => {
  assert.equal(parseStock("0"), 0);
  assert.equal(parseStock("90"), 90);
  for (const bad of ["", "-1", "1.5", "1e3", "ten", "2147483648"]) {
    assert.equal(parseStock(bad), null, bad);
  }
});

test("stock below reserved is explained", (t) => {
  t.mock.method(console, "error", () => {});
  const rule = 'new row violates check constraint "reserved_within_stock"';
  assert.match(saveError({ code: "23514", message: rule }), /already reserved/);
  assert.match(saveError({ message: "TypeError: Failed to fetch" }), /connection/);
});
