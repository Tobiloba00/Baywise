import { test } from "node:test";
import assert from "node:assert/strict";
import { lineTotal, parseCents, totals } from "../src/lib/money.ts";
import { customerView } from "../src/lib/customer-view.ts";
import { customerById, invoices, orderById, shop, vehicleById } from "../src/lib/data.ts";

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

test("customer view carries no cost or internal notes", () => {
  const order = orderById("ro-1048")!;
  const json = JSON.stringify(customerView(shop, order, customerById(order.customerId), vehicleById(order.vehicleId)));
  assert.doesNotMatch(json, /cost|internalNote|Caliper slides|email|vin/i);
});
