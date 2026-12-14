import type { Job, Line, Shop } from "./types.ts";

type TaxRules = Pick<Shop, "taxRateBps" | "taxParts" | "taxLabor">;

export function lineTotal(line: Pick<Line, "qtyHundredths" | "unitPriceCents">) {
  return Math.round((line.qtyHundredths * line.unitPriceCents) / 100);
}

export function lineCost(line: Pick<Line, "qtyHundredths" | "unitCostCents">) {
  return Math.round((line.qtyHundredths * line.unitCostCents) / 100);
}

/** Tax is rounded once on the taxable subtotal. Fees are not taxed. */
export function totals(jobs: Job[], rules: TaxRules) {
  const sum = { labor: 0, parts: 0, fees: 0, cost: 0 };
  for (const line of jobs.flatMap((job) => job.lines)) {
    const amount = lineTotal(line);
    if (line.kind === "labor") sum.labor += amount;
    else if (line.kind === "part") sum.parts += amount;
    else sum.fees += amount;
    sum.cost += lineCost(line);
  }
  const subtotal = sum.labor + sum.parts + sum.fees;
  const taxable = (rules.taxParts ? sum.parts : 0) + (rules.taxLabor ? sum.labor : 0);
  const tax = Math.round((taxable * rules.taxRateBps) / 10_000);
  return { ...sum, subtotal, tax, total: subtotal + tax };
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function money(cents: number) {
  return usd.format(cents / 100);
}

/** Parses "1,234.50" into cents without floating point drift. Returns null if invalid. */
export function parseCents(input: string): number | null {
  const match = /^\$?\s*(\d{1,7})(?:\.(\d{1,2}))?$/.exec(input.trim().replace(/,/g, ""));
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
