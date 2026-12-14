"use client";

import { useState } from "react";
import { FormDialog, type FieldSpec } from "@/components/form-dialog";
import { ApprovalBadge, EmptyState, Panel } from "@/components/ui";
import { hours } from "@/lib/format";
import { lineCost, lineTotal, money, parseCents, totals } from "@/lib/money";
import type { Approval, Job, LineKind, Shop } from "@/lib/types";

const lineFields: FieldSpec[] = [
  { name: "kind", label: "Type", options: ["Labor", "Part", "Fee"] },
  { name: "description", label: "Description" },
  { name: "qty", label: "Hours or quantity", value: "1" },
  { name: "cost", label: "Cost each", placeholder: "0.00" },
  { name: "price", label: "Price each", placeholder: "0.00" },
];

export function Jobs({ initial, rules, invoiced }: { initial: Job[]; rules: Shop; invoiced: boolean }) {
  const [jobs, setJobs] = useState(initial);
  const approved = totals(jobs.filter((j) => j.approval === "approved"), rules);
  const pending = totals(jobs.filter((j) => j.approval === "pending"), rules);

  const decide = (id: string, approval: Approval) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, approval } : j)));

  function addLine(jobId: string, v: Record<string, string>) {
    const qty = parseCents(v.qty); // same two-decimal rule as money
    const cost = parseCents(v.cost);
    const price = parseCents(v.price);
    if (!qty || cost === null || price === null) return "Enter quantity, cost and price as numbers, like 1.5 or 42.00.";
    const line = { id: crypto.randomUUID(), kind: v.kind.toLowerCase() as LineKind, description: v.description, qtyHundredths: qty, unitCostCents: cost, unitPriceCents: price };
    setJobs((all) => all.map((j) => (j.id === jobId ? { ...j, lines: [...j.lines, line] } : j)));
  }

  function addJob(v: Record<string, string>) {
    setJobs((all) => [...all, { id: crypto.randomUUID(), title: v.title, note: v.note, approval: "pending", lines: [] }]);
  }

  const newJob = (
    <FormDialog
      trigger={invoiced ? "Add supplement" : "Add job"}
      title={invoiced ? "Add supplement" : "Add job"}
      fields={[{ name: "title", label: "Job" }, { name: "note", label: "Explanation for the customer", type: "textarea", optional: true }]}
      onSave={addJob}
    />
  );

  return (
    <div className="space-y-4">
      {jobs.length === 0 && (
        <div className="panel">
          <EmptyState title="No jobs yet" action={newJob}>Add the first job to start an estimate.</EmptyState>
        </div>
      )}

      {jobs.map((job) => (
        <section key={job.id} className="panel overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-3 pb-2">
            <div className="min-w-0">
              <h2 className="font-semibold">{job.title}</h2>
              <p className="text-sm text-muted">{job.note}</p>
            </div>
            <ApprovalBadge approval={job.approval} />
          </div>

          <table className="data-table hidden sm:table">
            <thead>
              <tr>
                <th>Line</th>
                <th className="num">Qty</th>
                <th className="num">Cost</th>
                <th className="num">Price</th>
                <th className="num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {job.lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    {l.description}
                    <span className="ml-2 text-xs text-muted capitalize">{l.kind}</span>
                  </td>
                  <td className="num">{hours(l.qtyHundredths)}{l.kind === "labor" ? " h" : ""}</td>
                  <td className="num text-muted">{money(lineCost(l))}</td>
                  <td className="num">{money(l.unitPriceCents)}</td>
                  <td className="num font-medium">{money(lineTotal(l))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line border-t border-line sm:hidden">
            {job.lines.map((l) => (
              <li key={l.id} className="flex justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  {l.description}
                  <span className="block text-xs text-muted">{hours(l.qtyHundredths)}{l.kind === "labor" ? " h" : ""} × {money(l.unitPriceCents)} · cost {money(lineCost(l))}</span>
                </span>
                <span className="font-medium tabular-nums">{money(lineTotal(l))}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-sunken px-4 py-2">
            <div className="flex flex-wrap gap-2">
              {!invoiced && job.approval === "pending" && (
                <>
                  <button type="button" className="btn btn-secondary" onClick={() => decide(job.id, "approved")}>Mark approved</button>
                  <button type="button" className="btn btn-quiet" onClick={() => decide(job.id, "declined")}>Mark declined</button>
                </>
              )}
              {!invoiced && job.approval !== "pending" && (
                <button type="button" className="btn btn-quiet" onClick={() => decide(job.id, "pending")}>Undo decision</button>
              )}
              {!invoiced && <FormDialog trigger="Add line" title={`Add line to ${job.title}`} fields={lineFields} onSave={(v) => addLine(job.id, v)} variant="quiet" />}
              {invoiced && <span className="text-sm text-muted">Sent on an invoice, so it can no longer change.</span>}
            </div>
            <p className="ml-auto text-sm">Job total <strong className="tabular-nums">{money(totals([job], rules).subtotal)}</strong></p>
          </div>
        </section>
      ))}

      {jobs.length > 0 && (
        <>
          <div>{newJob}</div>
          <Panel title="Estimate">
            <dl className="ml-auto w-full max-w-sm space-y-1 px-4 py-3 text-sm tabular-nums">
              {[["Labor", approved.labor], ["Parts", approved.parts], ["Fees", approved.fees], [`Tax (${rules.taxRateBps / 100}%)`, approved.tax]].map(([label, value]) => (
                <div key={label} className="flex justify-between"><dt className="text-muted">{label}</dt><dd>{money(value as number)}</dd></div>
              ))}
              <div className="flex justify-between border-t border-line-strong pt-2 text-base font-semibold"><dt>Approved total</dt><dd>{money(approved.total)}</dd></div>
              {pending.total > 0 && <div className="flex justify-between text-accent-strong"><dt>Waiting on customer</dt><dd>{money(pending.total)}</dd></div>}
              <div className="flex justify-between text-muted"><dt>Gross profit before tax</dt><dd>{money(approved.subtotal - approved.cost)}</dd></div>
            </dl>
          </Panel>
        </>
      )}
    </div>
  );
}
