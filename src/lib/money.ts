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

/** Profit on a line before tax: price minus cost, times the quantity. Negative when the shop loses money. */
export function lineProfit(line: Pick<Line, "qtyHundredths" | "unitCostCents" | "unitPriceCents">) {
  return lineTotal(line) - lineCost(line);
}

/** Profit as a share of the price, in tenths of a percent (253 = 25.3%). Null when nothing is charged. */
export function marginTenths(priceCents: number, costCents: number) {
  return priceCents > 0 ? Math.round(((priceCents - costCents) * 1000) / priceCents) : null;
}

/** "You lose $12.50 on this line", or null when the line makes money. Takes what was typed in the form. */
export function lossNotice(qty: string, cost: string, price: string) {
  const q = Number(qty.replace(/,/g, ""));
  const c = parseCents(cost);
  const p = parseCents(price);
  if (!Number.isFinite(q) || q <= 0 || c === null || p === null || c <= p) return null;
  const lost = lineProfit({ qtyHundredths: Math.round(q * 100), unitCostCents: c, unitPriceCents: p });
  return lost < 0 ? `You lose ${money(-lost)} on this line. The cost is higher than the price.` : null;
}

export type Estimate = ReturnType<typeof totals> & { profit: number; count: number };

/** The estimate card's numbers: every job grouped by what the customer has said. Totals include tax. */
export function estimateSummary(jobs: Job[], rules: TaxRules) {
  const group = (list: Job[]): Estimate => {
    const t = totals(list, rules);
    return { ...t, profit: t.subtotal - t.cost, count: list.length };
  };
  const live = jobs.filter((j) => j.lines.length > 0);
  const approved = group(live.filter((j) => j.approval === "approved"));
  const waiting = group(live.filter((j) => j.approval === "pending"));
  const declined = group(live.filter((j) => j.approval === "declined"));
  const all = group(live);
  const ifAll = group(live.filter((j) => j.approval !== "declined"));
  return { approved, waiting, declined, all, ifAll };
}
