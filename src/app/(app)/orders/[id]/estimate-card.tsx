import { Badge, Panel } from "@/components/ui";
import { estimateSummary, marginTenths, money, type Estimate } from "@/lib/money";
import type { Job, Shop } from "@/lib/types";

const pct = (tenths: number | null) => (tenths === null ? "" : ` (${(tenths / 10).toFixed(1)}%)`);

function Figure({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "ok" | "warn" | "neutral" }) {
  return (
    <div className="px-4 py-4">
      <dt className="flex items-center justify-between gap-2 text-sm font-medium text-muted">
        <span className="one-line">{label}</span>
        {tone && <Badge tone={tone}>{tone === "ok" ? "Approved" : tone === "warn" ? "Waiting" : "Declined"}</Badge>}
      </dt>
      <dd className="mt-2 font-display text-[2.25rem] leading-none font-bold tabular-nums">{value}</dd>
      <dd className="mt-1 text-xs text-muted">{note}</dd>
    </div>
  );
}

const jobs = (n: number) => `${n} ${n === 1 ? "job" : "jobs"}`;

function ProfitRow({ label, group, bold = false }: { label: string; group: Estimate; bold?: boolean }) {
  const loss = group.profit < 0;
  return (
    <div className={`flex items-baseline justify-between gap-3 ${bold ? "font-semibold" : ""}`}>
      <dt className={bold ? "" : "text-muted"}>{label}</dt>
      <dd className={`tabular-nums ${loss ? "font-semibold text-bad-strong" : ""}`}>
        {loss && "Loss "}
        {money(group.profit)}
        <span className="font-normal text-muted">{pct(marginTenths(group.subtotal, group.cost))}</span>
      </dd>
    </div>
  );
}

/** Where the estimate stands: what was quoted, what is approved, what is waiting, what was declined, and what each is worth. */
export function EstimateCard({ list, rules, showProfit }: { list: Job[]; rules: Shop; showProfit: boolean }) {
  const { approved, waiting, declined, all, ifAll } = estimateSummary(list, rules);
  return (
    <Panel title="Estimate">
      <dl className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x [&>div]:border-b [&>div]:border-line sm:[&>div]:border-b-0">
        <Figure label="Total quoted" value={money(all.total)} note={`${jobs(all.count)}, with tax`} />
        <Figure label="Approved" value={money(approved.total)} note={jobs(approved.count)} tone="ok" />
        <Figure label="Waiting" value={money(waiting.total)} note={jobs(waiting.count)} tone="warn" />
        <Figure label="Declined" value={money(declined.total)} note={jobs(declined.count)} tone="neutral" />
      </dl>
      <div className="grid gap-x-10 gap-y-4 border-t border-line px-4 py-4 text-sm tabular-nums md:grid-cols-2">
        <dl className="space-y-1">
          <p className="mb-1 font-semibold">Approved work</p>
          {[["Labor", approved.labor], ["Parts", approved.parts], ["Fees", approved.fees], [`Tax (${rules.taxRateBps / 100}%)`, approved.tax]].map(([label, value]) => (
            <div key={label} className="flex justify-between"><dt className="text-muted">{label}</dt><dd>{money(value as number)}</dd></div>
          ))}
          <div className="flex justify-between border-t border-line-strong pt-2 text-base font-semibold"><dt>Approved total</dt><dd>{money(approved.total)}</dd></div>
        </dl>
        {showProfit && (
          <dl className="space-y-1 self-start">
            <p className="mb-1 font-semibold">Profit, before tax</p>
            <ProfitRow label="On approved work" group={approved} bold />
            <ProfitRow label="On work waiting for an answer" group={waiting} />
            <div className="my-2 border-t border-line" />
            <p className="mb-1 font-semibold">If everything waiting is approved</p>
            <div className="flex justify-between"><dt className="text-muted">Estimate total</dt><dd>{money(ifAll.total)}</dd></div>
            <ProfitRow label="Profit" group={ifAll} bold />
          </dl>
        )}
      </div>
    </Panel>
  );
}
