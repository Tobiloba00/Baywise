import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateSummary, lineProfit, lineTotal, lossNotice, marginTenths, parseCents, totals } from "../src/lib/money.ts";
import { customerView } from "../src/lib/customer-view.ts";
import { invoices, orderById, shop } from "../src/lib/data.ts";

test("line totals stay in whole cents", () => {
  assert.equal(lineTotal({ qtyHundredths: 160, unitPriceCents: 14500 }), 23200);
  assert.equal(lineTotal({ qtyHundredths: 33, unitPriceCents: 999 }), 330);
});

test("tax applies to parts only when labor is not taxable", () => {
  const t = totals(orderById("ro-1045")!.jobs.filter((j) => j.approval === "approved"), shop);
  assert.equal(t.tax, Math.round((t.parts * 750) / 10_000));
  assert.equal(t.total, t.subtotal + t.tax);
});

test("parseCents rejects junk and avoids float drift", () => {
  assert.equal(parseCents("1,234.5"), 123450);
  assert.equal(parseCents("0.29"), 29);
  assert.equal(parseCents("1.234"), null);
  assert.equal(parseCents("-4"), null);
});

test("sample paid invoice is paid in full", () => {
  const inv = invoices.find((i) => i.number === 2204)!;
  assert.equal(inv.payments[0].amountCents, totals(inv.jobs, shop).total);
});

const leaky = {
  shop: { name: "Best Way Auto", phone: "555-0100", address: "1 Main St, Dayton", cost: 1 },
  tax: { taxRateBps: 750, taxParts: true, taxLabor: false, internalNote: "x" },
  number: 1050,
  firstName: "Dana",
  vehicle: "2019 Honda Civic",
  concern: "Brakes squeak",
  promised: "2030-01-02T16:00",
  expiresAt: "2030-01-09T00:00:00Z",
  email: "dana@example.com",
  jobs: [
    {
      id: "j1", title: "Front brakes", note: "Pads are thin", approval: "pending", holdNote: "waiting",
      lines: [
        { id: "l1", kind: "labor", description: "Brake labor", qtyHundredths: 150, unitPriceCents: 14000, unitCostCents: 6000 },
        { id: "l2", kind: "part", description: "Pad set", qtyHundredths: 100, unitPriceCents: 9000, unitCostCents: 4500, margin: 50 },
      ],
    },
  ],
} as never;

test("customer view carries no cost, notes or contact details, even if the source does", () => {
  const view = customerView(leaky);
  const json = JSON.stringify(view);
  assert.doesNotMatch(json, /cost|internal|holdNote|email|margin/i);
  assert.deepEqual(Object.keys(view).sort(), ["concern", "firstName", "invoices", "jobs", "number", "promised", "promisedPassed", "shop", "tax", "vehicle"]);
  assert.deepEqual(Object.keys(view.jobs[0].lines[0]).sort(), ["amount", "description", "id", "kind", "qtyHundredths", "unitPriceCents"]);
});

test("customer view totals use prices only", () => {
  const job = customerView(leaky).jobs[0];
  assert.equal(job.total, 21000 + 9000);
  assert.deepEqual(job.lines.map((l) => l.amount), [21000, 9000]);
});

test("a rounded line and tax add up to the cent", () => {
  const t = totals(
    [{ id: "j", title: "t", note: "", approval: "approved", lines: [
      { id: "a", kind: "labor", description: "", qtyHundredths: 150, unitCostCents: 0, unitPriceCents: 14000 },
      { id: "b", kind: "part", description: "", qtyHundredths: 33, unitCostCents: 0, unitPriceCents: 999 },
      { id: "c", kind: "fee", description: "", qtyHundredths: 100, unitCostCents: 0, unitPriceCents: 1500 },
    ] }],
    { taxRateBps: 750, taxParts: true, taxLabor: false },
  );
  // The same job is checked in the database tests: subtotal 22830, tax 25, total 22855.
  assert.deepEqual([t.subtotal, t.tax, t.total], [22830, 25, 22855]);
});

test("a line that costs more than it charges is a loss", () => {
  const line = { qtyHundredths: 200, unitCostCents: 3800, unitPriceCents: 3000 };
  assert.equal(lineProfit(line), -1600);
  assert.equal(lossNotice("2", "38.00", "30.00"), "You lose $16.00 on this line. The cost is higher than the price.");
  assert.equal(lossNotice("2", "30.00", "38.00"), null);
  assert.equal(lossNotice("2", "30.00", "30.00"), null);
  assert.equal(lossNotice("", "38", "30"), null);
});

test("margin is profit over price", () => {
  assert.equal(marginTenths(1000, 600), 400);
  assert.equal(marginTenths(1000, 1200), -200);
  assert.equal(marginTenths(0, 100), null);
});

test("the estimate groups jobs by answer and shows profit, negative when a loss", () => {
  const rules = { taxRateBps: 1000, taxParts: true, taxLabor: false };
  const line = (price: number, cost: number, kind: "labor" | "part" = "part") => ({ id: "l", kind, description: "x", qtyHundredths: 100, unitCostCents: cost, unitPriceCents: price });
  const jobs = [
    { id: "a", title: "A", note: "", approval: "approved" as const, lines: [line(10000, 6000)] },
    { id: "b", title: "B", note: "", approval: "pending" as const, lines: [line(3000, 3800)] },
    { id: "c", title: "C", note: "", approval: "declined" as const, lines: [line(5000, 1000)] },
    { id: "d", title: "Draft", note: "", approval: "pending" as const, lines: [] },
  ];
  const sum = estimateSummary(jobs, rules);
  assert.equal(sum.approved.total, 11000);
  assert.equal(sum.approved.profit, 4000);
  assert.equal(sum.waiting.profit, -800);
  assert.equal(sum.waiting.count, 1);
  assert.equal(sum.declined.total, 5500);
  assert.equal(sum.all.count, 3);
  assert.equal(sum.ifAll.subtotal, 13000);
  assert.equal(sum.ifAll.profit, 3200);
});
