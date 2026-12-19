import type { Metadata } from "next";
import { PageHeader, Panel } from "@/components/ui";
import { customerById, invoices, orderById, shop, staff } from "@/lib/data";
import { hours, shortDate } from "@/lib/format";
import { money, totals } from "@/lib/money";
import { requireMember } from "@/lib/session";
import { SampleNote } from "@/components/sample-note";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage() {
  await requireMember(["owner"]);
  const rows = invoices.map((i) => {
    const sums = totals(i.jobs, shop);
    const paid = i.payments.reduce((s, p) => s + p.amountCents, 0);
    return { invoice: i, order: orderById(i.orderId)!, sums, paid, balance: sums.total - paid };
  });
  const sum = (pick: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + pick(r), 0);
  const sales = sum((r) => r.sums.subtotal);
  const profit = sales - sum((r) => r.sums.cost);
  const mix = [["Labor", sum((r) => r.sums.labor)], ["Parts", sum((r) => r.sums.parts)], ["Fees", sum((r) => r.sums.fees)]] as const;
  const technicians = staff.filter((s) => s.role === "technician").map((s) => ({
    name: s.name,
    billed: rows
      .filter((r) => r.order.techId === s.id)
      .flatMap((r) => r.invoice.jobs.flatMap((j) => j.lines))
      .filter((l) => l.kind === "labor")
      .reduce((total, l) => total + l.qtyHundredths, 0),
  }));
  const figures = [
    ["Sales before tax", money(sales)],
    ["Gross profit", money(profit)],
    ["Margin", sales ? `${Math.round((profit / sales) * 100)}%` : "0%"],
    ["Average invoice", money(rows.length ? Math.round(sales / rows.length) : 0)],
  ];

  return (
    <>
      <SampleNote />
      <PageHeader title="Reports" meta="Invoices sent December 1 to 14" />
      <dl className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl bg-chrome text-white lg:grid-cols-4">
        {figures.map(([label, value], i) => (
          <div key={label} className={`px-5 py-5 lg:px-6 ${i % 2 ? "border-l border-white/10" : ""} ${i > 1 ? "border-t border-white/10 lg:border-t-0" : ""} ${i ? "lg:border-l lg:border-white/10" : ""}`}>
            <dd className="font-display text-4xl leading-none font-bold tracking-[-0.04em] tabular-nums lg:text-5xl">{value}</dd>
            <dt className="mt-2 text-sm text-white/65">{label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Sales by type">
          <ul className="space-y-3 px-4 py-4">
            {mix.map(([label, value]) => (
              <li key={label}>
                <span className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums">{money(value)}</span></span>
                <span className="mt-1.5 block h-3 rounded-sm bg-sunken ring-1 ring-line ring-inset"><span className="block h-3 rounded-sm bg-brand" style={{ width: `${sales ? (value / sales) * 100 : 0}%` }} /></span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Billed hours by technician">
          <table className="data-table">
            <thead><tr><th>Technician</th><th className="num">Hours</th></tr></thead>
            <tbody>{technicians.map((t) => <tr key={t.name}><td>{t.name}</td><td className="num">{hours(t.billed)}</td></tr>)}</tbody>
          </table>
        </Panel>
        <Panel title="Invoices" className="lg:col-span-2">
          <table className="data-table hidden sm:table">
            <thead><tr><th>Invoice</th><th>Customer</th><th>Sent</th><th className="num">Total</th><th className="num">Paid</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.invoice.id}>
                  <td className="font-mono text-[0.8125rem] font-semibold">#{r.invoice.number}</td>
                  <td>{customerById(r.order.customerId).name}</td>
                  <td>{shortDate(r.invoice.sentOn!)}</td>
                  <td className="num">{money(r.sums.total)}</td>
                  <td className="num">{money(r.paid)}</td>
                  <td className={`num font-medium ${r.balance ? "text-bad" : ""}`}>{money(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line sm:hidden">
            {rows.map((r) => (
              <li key={r.invoice.id} className="flex justify-between gap-3 px-4 py-3 text-sm">
                <span>{customerById(r.order.customerId).name}<span className="block text-muted">#{r.invoice.number} · {shortDate(r.invoice.sentOn!)}</span></span>
                <span className="text-right tabular-nums">{money(r.sums.total)}<span className={`block ${r.balance ? "text-warn" : "text-muted"}`}>{r.balance ? `${money(r.balance)} due` : "Paid"}</span></span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
