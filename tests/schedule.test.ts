import assert from "node:assert/strict";
import test from "node:test";
import { isLate, isPromisedToday, promisedList } from "../src/lib/schedule.ts";
import { formatPhone, tidyPhone } from "../src/lib/phone.ts";

const now = "2026-12-21T10:00";
const order = (stage: "estimate" | "ready" | "closed" | "in_progress", promised: string) => ({ stage, promised });

test("late means past its promised time and not ready or closed", () => {
  assert.equal(isLate(order("in_progress", "2026-12-21T09:00"), now), true);
  assert.equal(isLate(order("in_progress", "2026-12-21T11:00"), now), false);
  assert.equal(isLate(order("ready", "2026-12-20T09:00"), now), false);
  assert.equal(isLate(order("closed", "2026-12-01T09:00"), now), false);
});

test("the promised list has each order once, late first, closed never", () => {
  const list = promisedList([order("in_progress", "2026-12-21T15:00"), order("in_progress", "2026-12-20T16:00"), order("closed", "2026-12-21T09:00"), order("estimate", "2026-12-22T09:00"), order("ready", "2026-12-21T12:00")], now);
  assert.deepEqual(list.map((o) => o.promised), ["2026-12-20T16:00", "2026-12-21T12:00", "2026-12-21T15:00"]);
  assert.equal(isPromisedToday(order("closed", "2026-12-21T09:00"), "2026-12-21"), false);
});

test("phones read (555) 123-4567", () => {
  assert.equal(formatPhone("5551234567"), "(555) 123-4567");
  assert.equal(formatPhone("1-555-123-4567"), "(555) 123-4567");
  assert.equal(formatPhone("55512"), "(555) 12");
  assert.equal(tidyPhone("555.123.4567"), "(555) 123-4567");
  assert.equal(tidyPhone("+44 20 7946 0958"), "+44 20 7946 0958");
  assert.equal(tidyPhone("555-123-4567 ext 12"), "555-123-4567 ext 12");
});

import { clashWith, nextFree, type Slot } from "../src/lib/schedule.ts";

const slot = (start: number, minutes: number, tech: string | null = "Marcus", date = "2026-12-21"): Slot => ({ date, start, minutes, tech });

test("a booking clashes only with the same technician at the same time", () => {
  const booked = [slot(9 * 60, 60)];
  assert.ok(clashWith(booked, slot(9 * 60 + 30, 60)));
  assert.equal(clashWith(booked, slot(10 * 60, 60)), null); // back to back is fine
  assert.equal(clashWith(booked, slot(9 * 60, 60, "Dana")), null);
  assert.ok(clashWith([slot(9 * 60, 60, null)], slot(9 * 60, 30, null))); // two unassigned visits clash
});

test("the next free slot skips what is booked and Sundays", () => {
  const booked = [slot(9 * 60, 60), slot(10 * 60, 120)];
  assert.deepEqual(nextFree(booked, slot(9 * 60, 60)), slot(12 * 60, 60));
  const full = [slot(8 * 60, 9 * 60, "Marcus", "2026-12-26")]; // Saturday is full all day
  const next = nextFree(full, slot(9 * 60, 60, "Marcus", "2026-12-26"));
  assert.equal(next?.date, "2026-12-28"); // Sunday skipped
  assert.equal(next?.start, 8 * 60);
});
