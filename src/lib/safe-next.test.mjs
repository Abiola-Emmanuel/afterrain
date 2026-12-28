import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNext } from "./safe-next.js";

test("keeps paths on our own site", () => {
  for (const path of ["/", "/account", "/admin?tab=2#stock"]) {
    assert.equal(safeNext(path), path);
  }
});

test("sends everything else to /account", () => {
  const bad = [
    undefined,
    "",
    "account",
    ["/a", "/b"],
    "https://evil.com",
    "javascript:alert(1)",
    "//evil.com",
    "///evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/..//evil.com",
    "//[",
  ];
  for (const value of bad) {
    assert.equal(safeNext(value), "/account", JSON.stringify(value));
  }
});
