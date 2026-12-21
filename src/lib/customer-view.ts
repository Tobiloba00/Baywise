// The only shape a customer link may receive. Built field by field from what the
// database function returns, so that cost, internal notes and other records can
// never ride along, even if a column were added to the source later.
import { lineTotal, totals } from "./money.ts";
import type { Approval, LineKind } from "./types.ts";

type Raw = {
  shop: { name: string; phone: string; address: string };
  tax: { taxRateBps: number; taxParts: boolean; taxLabor: boolean };
  number: number;
  firstName: string;
  vehicle: string;
  concern: string;
  promised: string;
  promisedPassed?: boolean;
  invoices?: { number: number; kind: "invoice" | "supplement"; sentOn: string; totalCents: number; paidCents: number }[];
  expiresAt: string;
  jobs: { id: string; title: string; note: string; approval: Approval; lines: { id: string; kind: LineKind; description: string; qtyHundredths: number; unitPriceCents: number }[] }[];
};

export function customerView(raw: Raw) {
  const rules = { taxRateBps: raw.tax.taxRateBps, taxParts: raw.tax.taxParts, taxLabor: raw.tax.taxLabor };
  return {
    shop: { name: raw.shop.name, phone: raw.shop.phone, address: raw.shop.address },
    number: raw.number,
    firstName: raw.firstName,
    vehicle: raw.vehicle,
    concern: raw.concern,
    promised: raw.promised,
    promisedPassed: raw.promisedPassed === true,
    invoices: (raw.invoices ?? []).map((i) => ({ number: i.number, kind: i.kind, sentOn: i.sentOn, totalCents: i.totalCents, paidCents: i.paidCents })),
    tax: rules,
    jobs: raw.jobs.map((job) => {
      const lines = job.lines.map((l) => ({
        id: l.id,
        kind: l.kind,
        description: l.description,
        qtyHundredths: l.qtyHundredths,
        unitPriceCents: l.unitPriceCents,
        amount: lineTotal(l),
      }));
      const priced = job.lines.map((l) => ({ ...l, unitCostCents: 0 }));
      return {
        id: job.id,
        title: job.title,
        note: job.note,
        approval: job.approval,
        total: totals([{ id: job.id, title: job.title, note: job.note, approval: job.approval, lines: priced }], rules).subtotal,
        lines,
      };
    }),
  };
}

export type CustomerView = ReturnType<typeof customerView>;
