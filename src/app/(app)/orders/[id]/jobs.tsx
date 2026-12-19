"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { FormDialog, type FieldSpec } from "@/components/form-dialog";
import { ApprovalBadge, EmptyState, Panel } from "@/components/ui";
import { hours, longDate } from "@/lib/format";
import { lineCost, lineTotal, money, totals } from "@/lib/money";
import type { WorkJob } from "@/lib/records";
import type { Shop } from "@/lib/types";
import { addJob, addLine, decideJob, makeLink, removeLine, revokeLink, sendInvoice } from "../../actions";

const lineFields: FieldSpec[] = [
  { name: "kind", label: "Type", options: ["Labor", "Part", "Fee"] },
  { name: "description", label: "Description" },
  { name: "qty", label: "Hours or quantity", value: "1" },
  { name: "cost", label: "Cost each", placeholder: "0.00" },
  { name: "price", label: "Price each", placeholder: "0.00" },
];

/** A button that runs a server action and shows what went wrong, if anything. */
function Act({ run, children, className = "btn btn-quiet" }: { run: () => Promise<{ error?: string; to?: string }>; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => start(async () => { const result = await run(); setError(result.error ?? ""); if (result.to) router.push(result.to); })}>
        {busy ? "Working…" : children}
      </button>
      {error && <span role="alert" className="basis-full text-sm text-bad">{error}</span>}
    </>
  );
}

function LinkTool({ orderId, link }: { orderId: string; link: { expiresAt: string; active: boolean } | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={busy}
        onClick={() =>
          start(async () => {
            const result = await makeLink(orderId);
            if (result.error) return setError(result.error);
            setError("");
            setCopied(false);
            setUrl(`${window.location.origin}${result.path}`);
            ref.current?.showModal();
          })
        }
      >
        {link?.active ? "New customer link" : "Get customer link"}
      </button>
      {link?.active && <Act run={() => revokeLink(orderId)}>Turn link off</Act>}
      {error && <span role="alert" className="basis-full text-sm text-bad">{error}</span>}
      <dialog ref={ref} aria-label="Customer link" className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-[20px] bg-surface p-0 text-ink shadow-float backdrop:bg-black/30">
        <div className="space-y-4 p-6">
          <h2 className="font-display text-2xl font-bold tracking-tight">Customer link</h2>
          <p className="text-sm text-muted">Send this to the customer by text or email. It opens only this estimate, works for 7 days, and any older link for this order stops working. It is shown once, so copy it now.</p>
          <input readOnly value={url} className="input font-mono text-sm" onFocus={(e) => e.currentTarget.select()} aria-label="Link" />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>Close</button>
            <button type="button" className="btn btn-primary" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>{copied ? "Copied" : "Copy link"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function Jobs({ orderId, jobs, rules, desk, closed, link, invoiceCount }: {
  orderId: string;
  jobs: WorkJob[];
  rules: Shop;
  desk: boolean;
  closed: boolean;
  link: { expiresAt: string; active: boolean } | null;
  invoiceCount: number;
}) {
  const open = (j: WorkJob) => !j.invoiceId;
  const approved = totals(jobs.filter((j) => j.approval === "approved" && open(j)), rules);
  const pending = totals(jobs.filter((j) => j.approval === "pending"), rules);
  const unbilled = jobs.some((j) => j.approval === "approved" && open(j) && j.lines.length > 0);
  const waiting = jobs.some((j) => j.approval === "pending" && j.lines.length > 0);

  const newJob = (
    <FormDialog
      trigger={invoiceCount ? "Add supplement job" : "Add job"}
      title={invoiceCount ? "Add a job found later" : "Add job"}
      action={addJob.bind(null, orderId)}
      fields={[{ name: "title", label: "Job" }, { name: "note", label: "Explanation for the customer", type: "textarea", optional: true }]}
      variant={jobs.length ? "secondary" : "primary"}
    />
  );

  if (!desk) {
    return (
      <Panel title="Work to do">
        {jobs.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted">No approved work yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {jobs.map((j) => (
              <li key={j.id} className="px-4 py-3">
                <p className="font-semibold">{j.title}</p>
                {j.note && <p className="text-sm text-muted">{j.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      {jobs.length === 0 && (
        <div className="panel">
          <EmptyState title="No jobs yet" action={closed ? undefined : newJob}>Add the first job to start the estimate. Each job is approved on its own.</EmptyState>
        </div>
      )}

      {jobs.map((job) => {
        const editable = job.approval === "pending" && !job.invoiceId;
        return (
          <section key={job.id} className="panel overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-3 pb-2">
              <div className="min-w-0">
                <h2 className="text-[1.75rem] leading-none">{job.title}</h2>
                {job.note && <p className="text-sm text-muted">{job.note}</p>}
              </div>
              <div className="text-right">
                <ApprovalBadge approval={job.approval} />
                {job.decidedBy && <p className="mt-1 text-xs text-muted">{job.decidedBy === "customer" ? "Answered by the customer" : "Recorded by staff"}</p>}
              </div>
            </div>

            {job.lines.length === 0 ? (
              <p className="border-t border-line px-4 py-4 text-sm text-muted">No lines yet. Add labor, parts or fees.</p>
            ) : (
              <>
                <table className="data-table hidden sm:table">
                  <thead>
                    <tr><th>Line</th><th className="num">Qty</th><th className="num">Cost</th><th className="num">Price</th><th className="num">Amount</th>{editable && <th className="w-0"><span className="sr-only">Remove</span></th>}</tr>
                  </thead>
                  <tbody>
                    {job.lines.map((l) => (
                      <tr key={l.id}>
                        <td>{l.description}<span className="ml-2 text-xs text-muted capitalize">{l.kind}</span></td>
                        <td className="num">{hours(l.qtyHundredths)}{l.kind === "labor" ? " h" : ""}</td>
                        <td className="num text-muted">{money(lineCost(l))}</td>
                        <td className="num">{money(l.unitPriceCents)}</td>
                        <td className="num font-medium">{money(lineTotal(l))}</td>
                        {editable && <td><Act run={() => removeLine(l.id)}>Remove</Act></td>}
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
                        {editable && <span className="mt-1 flex"><Act run={() => removeLine(l.id)}>Remove</Act></span>}
                      </span>
                      <span className="font-medium tabular-nums">{money(lineTotal(l))}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-sunken px-4 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {job.approval === "pending" && job.lines.length > 0 && (
                  <>
                    <Act className="btn btn-secondary" run={() => decideJob(job.id, "approved")}>Customer approved</Act>
                    <Act run={() => decideJob(job.id, "declined")}>Customer declined</Act>
                  </>
                )}
                {job.approval !== "pending" && !job.invoiceId && <Act run={() => decideJob(job.id, "pending")}>Reopen</Act>}
                {editable && <FormDialog trigger="Add line" title={`Add line to ${job.title}`} action={addLine.bind(null, job.id)} fields={lineFields} variant="quiet" />}
                {job.invoiceId && <span className="text-sm text-muted">Sent on an invoice, so it can no longer change.</span>}
              </div>
              <p className="ml-auto text-sm">Job total <strong className="tabular-nums">{money(totals([job], rules).subtotal)}</strong></p>
            </div>
          </section>
        );
      })}

      {jobs.length > 0 && (
        <>
          {!closed && <div className="flex flex-wrap items-center gap-2">{newJob}{waiting && <LinkTool orderId={orderId} link={link} />}</div>}
          {link && (
            <p className="text-sm text-muted">
              {link.active ? `A customer link is live until ${longDate(link.expiresAt.slice(0, 10))}.` : "The last customer link has expired or was turned off."}
            </p>
          )}
          <Panel title="Estimate">
            <dl className="ml-auto w-full max-w-sm space-y-1 px-4 py-3 text-sm tabular-nums">
              {[["Labor", approved.labor], ["Parts", approved.parts], ["Fees", approved.fees], [`Tax (${rules.taxRateBps / 100}%)`, approved.tax]].map(([label, value]) => (
                <div key={label} className="flex justify-between"><dt className="text-muted">{label}</dt><dd>{money(value as number)}</dd></div>
              ))}
              <div className="flex justify-between border-t border-line-strong pt-2 text-base font-semibold"><dt>Approved, not yet invoiced</dt><dd>{money(approved.total)}</dd></div>
              {pending.total > 0 && <div className="flex justify-between text-accent-strong"><dt>Waiting on customer</dt><dd>{money(pending.total)}</dd></div>}
              <div className="flex justify-between text-muted"><dt>Gross profit before tax</dt><dd>{money(approved.subtotal - approved.cost)}</dd></div>
            </dl>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
              {invoiceCount > 0 ? <Link href={`/orders/${orderId}/invoice`} className="link text-sm">{invoiceCount === 1 ? "Open the invoice" : `Open ${invoiceCount} invoices`}</Link> : <span />}
              {unbilled && <Act className="btn btn-primary" run={() => sendInvoice(orderId)}>{invoiceCount ? "Send supplement" : "Send invoice"}</Act>}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
