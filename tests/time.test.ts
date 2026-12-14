import { test } from "node:test";
import assert from "node:assert/strict";
import { wallClock } from "../src/lib/time.ts";

test("shows an instant on the shop's clock, winter and summer", () => {
  assert.equal(wallClock("2026-01-15T21:00:00+00:00", "America/New_York"), "2026-01-15T16:00");
  assert.equal(wallClock("2026-07-15T21:00:00+00:00", "America/New_York"), "2026-07-15T17:00");
});

test("the shop's date can differ from the UTC date", () => {
  assert.equal(wallClock("2026-03-02T05:30:00Z", "America/Los_Angeles"), "2026-03-01T21:30");
  assert.equal(wallClock("2026-03-02T05:00:00Z", "America/New_York"), "2026-03-02T00:00");
});
