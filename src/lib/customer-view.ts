// The only shape a customer link may receive. Built field by field so that
// cost, internal notes and other records can never ride along.
import { lineTotal, totals } from "./money.ts";
import type { Customer, RepairOrder, Shop, Vehicle } from "./types.ts";

export function customerView(shop: Shop, order: RepairOrder, customer: Customer, vehicle: Vehicle) {
  return {
    shop: { name: shop.name, phone: shop.phone, address: `${shop.address}, ${shop.city}` },
    number: order.number,
    firstName: customer.name.split(" ")[0],
    vehicle: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
    concern: order.concern,
    promised: order.promised,
    tax: { taxRateBps: shop.taxRateBps, taxParts: shop.taxParts, taxLabor: shop.taxLabor },
    jobs: order.jobs.map((job) => ({
      id: job.id,
      title: job.title,
      note: job.note,
      approval: job.approval,
      total: totals([job], shop).subtotal,
      lines: job.lines.map((l) => ({
        id: l.id,
        kind: l.kind,
        description: l.description,
        qtyHundredths: l.qtyHundredths,
        unitPriceCents: l.unitPriceCents,
        amount: lineTotal(l),
      })),
    })),
  };
}

export type CustomerView = ReturnType<typeof customerView>;
