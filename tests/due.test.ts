import { test } from "node:test";
import assert from "node:assert/strict";
import { dueSoon, nextServices, type Interval } from "../src/lib/due.ts";

const intervals: Interval[] = [
  { name: "Oil change", match: "oil, lube", months: 6, miles: 5000 },
  { name: "Brake fluid", match: "brake fluid", months: 24, miles: 30000 },
];
const work = [
  { title: "Oil and filter change", date: "2026-06-20", mileage: 40000 },
  { title: "Oil change", date: "2025-12-01", mileage: 35000 },
  { title: "Brake fluid flush", date: "2026-01-10", mileage: 36000 },
];

test("next due from the latest matching job, by months and miles", () => {
  const [oil, fluid] = nextServices(work, intervals, 41000);
  assert.deepEqual([oil.service, oil.dueOn, oil.dueMiles], ["Oil change", "2026-12-20", 45000]);
  assert.deepEqual([fluid.service, fluid.dueOn, fluid.dueMiles], ["Brake fluid", "2028-01-10", 66000]);
});

test("month ends clamp: Aug 31 plus 6 months is Feb 28", () => {
  const [oil] = nextServices([{ title: "Oil", date: "2025-08-31", mileage: 0 }], intervals, 0);
  assert.equal(oil.dueOn, "2026-02-28");
});

test("due soon by date or by miles; overdue flagged", () => {
  const car = { work, mileage: 41000, lastVisit: "2026-06-20", inShop: false, booked: false };
  assert.deepEqual(dueSoon(car, intervals, "2026-12-01").map((d) => d.service), ["Oil change"]);
  assert.equal(dueSoon(car, intervals, "2027-01-05")[0].overdue, true);
  assert.deepEqual(dueSoon({ ...car, mileage: 44600 }, intervals, "2026-08-01").map((d) => d.service), ["Oil change"]);
  assert.deepEqual(dueSoon(car, intervals, "2026-08-01"), []);
});

test("cars seen recently, in the shop or booked are left out", () => {
  const car = { work, mileage: 41000, lastVisit: "2026-11-20", inShop: false, booked: false };
  assert.deepEqual(dueSoon(car, intervals, "2026-12-01"), []);
  assert.deepEqual(dueSoon({ ...car, lastVisit: "2026-06-20", inShop: true }, intervals, "2026-12-01"), []);
  assert.deepEqual(dueSoon({ ...car, lastVisit: "2026-06-20", booked: true }, intervals, "2026-12-01"), []);
});

test("no past job, nothing due", () => {
  assert.deepEqual(nextServices([{ title: "Brake pads", date: "2026-01-01", mileage: 1 }], intervals, 1), []);
});
