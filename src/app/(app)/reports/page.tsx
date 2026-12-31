import type { Metadata } from "next";
import { CountUp } from "@/components/motion/count-up";
import { Glide } from "@/components/motion/glide";
import { ReportSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { hours, shortDate } from "@/lib/format";
import { getMissedMoney, getReport, shopContext } from "@/lib/records";
import { money } from "@/lib/money";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Reports" };

const ranges = [["7", "7 days"], ["30", "30 days"], ["90", "90 days"]] as const;
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

async function Figures({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { role, today } = await shopContext();
  if (role !== "owner") redirect("/dashboard");
  const picked = (await searchParams).days;
  const days = ranges.find(([d]) => d === picked)?.[0] ?? "30";
  const from = addDays(today, 1 - Number(days));
  const monthStart = `${today.slice(0, 8)}01`;
  const [r, recovered] = await Promise.all([getReport(from, today), getMissedMoney(monthStart, today)]);
  const profit = r.sales - r.cost;
  const figures = [
    ["Sales before tax", money(r.sales)],
    ["Gross profit", money(profit)],
    ["Margin", r.sales ? `${Math.round((profit / r.sales) * 100)}%` : "0%"],
    ["Average invoice", money(r.invoices.length ? Math.round(r.sales / r.invoices.length) : 0)],
  ];
  const mix = [["Labor", r.labor], ["Parts", r.parts], ["Fees", r.fees]] as const;
  // Invoiced per day (or per week over long ranges), with tax, for the bar chart.
  const span = Number(days);
  const step = span > 31 ? 7 : 1;
  const buckets = Array.from({ length: Math.ceil(span / step) }, (_, i) => ({ start: addDays(from, i * step), total: 0 }));
  for (const inv of r.invoices) {
    const at = Math.floor((Date.parse(`${inv.sent}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 / step);
    if (buckets[at]) buckets[at].total += inv.total;
  }
  const peak = Math.max(1, ...buckets.map((b) => b.total));
  const owed = r.invoices.reduce((sum, i) => sum + Math.max(0, i.total - i.paid), 0);

  return (
    <>
      <PageHeader title="Reports" meta={`Invoices sent ${shortDate(from)} to ${shortDate(today)}`}>
        <nav aria-label="Period"><Glide className="inline-flex rounded-full bg-sunken p-1 ring-1 ring-line ring-inset">
          {ranges.map(([d, label]) => (
            <Link key={d} href={`/reports?days=${d}`} aria-current={d === days ? "true" : undefined} className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-ink-2 hover:text-ink aria-[current=true]:text-ink">{label}</Link>
          ))}
        </Glide></nav>
      </PageHeader>
      <p data-missed-money className="mb-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-3xl border border-line bg-surface px-5 py-4 shadow-[var(--shadow-card)]">
        <span className="text-sm font-semibold">Money left on the table, caught this month</span>
        <span className="font-display text-[2rem] leading-none font-extrabold tabular-nums">{money(recovered)}</span>
        <span className="basis-full text-xs text-muted">Lines added from Did you forget anything? that went out on an invoice since {shortDate(monthStart)}. Suggestions you dismissed don&rsquo;t count.</span>
      </p>
      {r.invoices.length === 0 ? (
        <div className="panel"><EmptyState art="chart" title="No invoices sent in this period">Reports fill in as invoices go out. Try a longer range.</EmptyState></div>
      ) : (
        <>
          <dl className="figures mb-6 grid-cols-2 lg:grid-cols-4">
            {figures.map(([label, value], i) => (
              <div key={label} className={`figure ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i ? "lg:border-l" : ""}`}>
                <dd><CountUp value={value} /></dd>
                <dt>{label}</dt>
              </div>
            ))}
          </dl>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title={step === 7 ? "Invoiced each week" : "Invoiced each day"} className="lg:col-span-2" action={owed > 0 ? <span className="text-sm text-muted">Still owed <strong className="text-bad-strong tabular-nums">{money(owed)}</strong></span> : <span className="text-sm text-muted">Everything is paid</span>}>
              <figure className="px-5 pt-6 pb-4">
                <div className="flex h-44 items-end gap-[3px]" role="img" aria-label={`${step === 7 ? "Weekly" : "Daily"} invoiced totals, highest ${money(peak)}`}>
                  {buckets.map((b) => (
                    <span key={b.start} title={`${shortDate(b.start)}: ${money(b.total)}`} className="group relative flex h-full flex-1 items-end">
                      <span className={`block w-full rounded-t-md transition-colors ${b.total ? "bg-chrome group-hover:bg-brand" : "bg-line"}`} style={{ height: b.total ? `${Math.max(4, (b.total / peak) * 100)}%` : "3px" }} />
                    </span>
                  ))}
                </div>
                <figcaption className="mt-2 flex justify-between text-xs text-muted"><span>{shortDate(from)}</span><span>Highest {money(peak)}</span><span>{shortDate(today)}</span></figcaption>
              </figure>
            </Panel>
            <Panel title="Sales by type">
              <ul className="space-y-3 px-4 py-4">
                {mix.map(([label, value]) => (
                  <li key={label}>
                    <span className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums">{money(value)}</span></span>
                    <span className="mt-1.5 block h-3 rounded-full bg-sunken ring-1 ring-line ring-inset"><span className="block h-3 rounded-full bg-chrome" style={{ width: `${r.sales ? (value / r.sales) * 100 : 0}%` }} /></span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Billed hours by technician">
              {r.technicians.length === 0 ? (
                <EmptyState title="No labor billed">Assign a technician to an order to see hours here.</EmptyState>
              ) : (
                <table className="data-table">
                  <thead><tr><th>Technician</th><th className="num">Hours</th></tr></thead>
                  <tbody>{r.technicians.map((t) => <tr key={t.name}><td>{t.name}</td><td className="num">{hours(t.hundredths)}</td></tr>)}</tbody>
                </table>
              )}
            </Panel>
            <Panel title="Invoices" className="lg:col-span-2">
              <table className="data-table hidden sm:table">
                <thead><tr><th>Invoice</th><th>Customer</th><th>Sent</th><th className="num">Total</th><th className="num">Paid</th><th className="num">Balance</th></tr></thead>
                <tbody>
                  {r.invoices.map((i) => (
                    <tr key={i.number}>
                      <td className="font-mono text-[0.8125rem] font-semibold">#{i.number}{i.kind === "supplement" && " (supplement)"}</td>
                      <td>{i.customer}</td>
                      <td>{shortDate(i.sent)}</td>
                      <td className="num">{money(i.total)}</td>
                      <td className="num">{money(i.paid)}</td>
                      <td className={`num font-medium ${i.total > i.paid ? "text-bad" : ""}`}>{money(i.total - i.paid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="divide-y divide-line sm:hidden">
                {r.invoices.map((i) => (
                  <li key={i.number} className="flex justify-between gap-3 px-4 py-3 text-sm">
                    <span>{i.customer}<span className="block text-muted">#{i.number} &middot; {shortDate(i.sent)}</span></span>
                    <span className="text-right tabular-nums">{money(i.total)}<span className={`block ${i.total > i.paid ? "text-warn" : "text-muted"}`}>{i.total > i.paid ? `${money(i.total - i.paid)} due` : "Paid"}</span></span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </>
  );
}

export default function ReportsPage(props: { searchParams: Promise<{ days?: string }> }) {
  return (
    <Suspense fallback={<ReportSkeleton />}>
      <Figures {...props} />
    </Suspense>
  );
}
