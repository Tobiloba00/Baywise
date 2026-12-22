import type { Metadata } from "next";
import { ReportSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { Suspense } from "react";
import { EmptyState, PageHeader, Panel } from "@/components/ui";
import { hours, shortDate } from "@/lib/format";
import { getReport, shopContext } from "@/lib/records";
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
  const r = await getReport(from, today);
  const profit = r.sales - r.cost;
  const figures = [
    ["Sales before tax", money(r.sales)],
    ["Gross profit", money(profit)],
    ["Margin", r.sales ? `${Math.round((profit / r.sales) * 100)}%` : "0%"],
    ["Average invoice", money(r.invoices.length ? Math.round(r.sales / r.invoices.length) : 0)],
  ];
  const mix = [["Labor", r.labor], ["Parts", r.parts], ["Fees", r.fees]] as const;

  return (
    <>
      <PageHeader title="Reports" meta={`Invoices sent ${shortDate(from)} to ${shortDate(today)}`}>
        {ranges.map(([d, label]) => (
          <Link key={d} href={`/reports?days=${d}`} aria-current={d === days ? "true" : undefined} className="btn btn-secondary aria-[current=true]:bg-chrome aria-[current=true]:text-surface">{label}</Link>
        ))}
      </PageHeader>
      {r.invoices.length === 0 ? (
        <div className="panel"><EmptyState art="chart" title="No invoices sent in this period">Reports fill in as invoices go out. Try a longer range.</EmptyState></div>
      ) : (
        <>
          <dl className="figures mb-6 grid-cols-2 lg:grid-cols-4">
            {figures.map(([label, value], i) => (
              <div key={label} className={`figure ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i ? "lg:border-l" : ""}`}>
                <dd>{value}</dd>
                <dt>{label}</dt>
              </div>
            ))}
          </dl>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Panel title="Sales by type">
              <ul className="space-y-3 px-4 py-4">
                {mix.map(([label, value]) => (
                  <li key={label}>
                    <span className="flex justify-between text-sm"><span>{label}</span><span className="tabular-nums">{money(value)}</span></span>
                    <span className="mt-1.5 block h-3 rounded-sm bg-sunken ring-1 ring-line ring-inset"><span className="block h-3 rounded-sm bg-chrome" style={{ width: `${r.sales ? (value / r.sales) * 100 : 0}%` }} /></span>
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
