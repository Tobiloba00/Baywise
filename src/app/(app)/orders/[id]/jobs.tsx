"use client";

import { useRef, useState, useTransition } from "react";
import { Act } from "@/components/act";
import { FormDialog, type FieldSpec } from "@/components/form-dialog";
import { ApprovalBadge, EmptyState, Panel } from "@/components/ui";
import { longDate, hours } from "@/lib/format";
import { lossNotice, money, totals } from "@/lib/money";
import type { WorkJob } from "@/lib/records";
import type { Shop } from "@/lib/types";
import { jobTitles } from "@/lib/suggest";
import { LineCard, LineRow } from "./line-edit";
import { addJob, addLine, addPartLine, customerLink, decideJob, revokeLink } from "../../actions";

const lineFields: FieldSpec[] = [
  { name: "kind", label: "Type", options: ["Labor", "Part", "Fee"] },
  { name: "description", label: "Description", suggestBy: { field: "kind", lists: "lines" } },
  { name: "qty", label: "Hours or quantity", value: "1" },
  { name: "cost", label: "Cost each", placeholder: "0.00" },
  { name: "price", label: "Price each", placeholder: "0.00" },
];

function LinkTool({ orderId, link }: { orderId: string; link: { expiresAt: string; active: boolean } | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [replace, setReplace] = useState(false);
  const [busy, start] = useTransition();
  const get = (fresh: boolean) => start(async () => {
    const result = await customerLink(orderId, fresh);
    if (result.replaceable) { setError(""); return setReplace(true); }
    if (result.error || !result.path) return setError(result.error ?? "The link could not be made.");
    setError("");
    setReplace(false);
    setCopied(false);
    setUrl(`${window.location.origin}${result.path}`);
    ref.current?.showModal();
  });
  return (
    <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => get(false)}>
        {link?.active ? "Show customer link" : "Get customer link"}
      </button>
      {replace && (
        <span role="alert" className="flex basis-full flex-wrap items-center gap-2 text-sm">
          This link was made before links could be shown again. A new one turns the old one off.
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => get(true)}>New link</button>
        </span>
      )}
      {link?.active && <Act run={() => revokeLink(orderId)}>Turn link off</Act>}
      {error && <span role="alert" className="basis-full text-sm text-bad">{error}</span>}
      <dialog ref={ref} aria-label="Customer link" className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl bg-surface p-0 text-ink shadow-float backdrop:bg-black/30">
        <div className="space-y-4 p-6">
          <h2 className="font-display text-2xl font-bold tracking-tight">Customer link</h2>
          <p className="text-sm text-muted">Send this to the customer by text or email. It opens only this estimate and works for 7 days. Open this again any time to copy the same link.</p>
          <input readOnly value={url} className="input font-mono text-sm" onFocus={(e) => e.currentTarget.select()} aria-label="Link" />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-quiet mr-auto" disabled={busy} title="The link above stops working" onClick={() => { if (window.confirm("Make a new link? The link above stops working.")) get(true); }}>New link</button>
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>Close</button>
            <button type="button" className="btn btn-primary" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>{copied ? "Copied" : "Copy link"}</button>
          </div>
        </div>
      </dialog>
    </>
  );
}

export function Jobs({ orderId, jobs, rules, desk, closed, link, invoiceCount, parts = [] }: {
  parts?: { value: string; label: string }[];
  orderId: string;
  jobs: WorkJob[];
  rules: Shop;
  desk: boolean;
  closed: boolean;
  link: { expiresAt: string; active: boolean } | null;
  invoiceCount: number;
}) {
  const waiting = jobs.some((j) => j.approval === "pending" && j.lines.length > 0);

  const newJob = (
    <FormDialog
      trigger={invoiceCount ? "Add supplement job" : "Add job"}
      title={invoiceCount ? "Add a job found later" : "Add job"}
      action={addJob.bind(null, orderId)}
      fields={[{ name: "title", label: "Job", suggest: jobTitles }, { name: "note", label: "Explanation for the customer", type: "textarea", optional: true }]}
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
                {j.lines.length > 0 && (
                  <ul className="mt-2 divide-y divide-line rounded-2xl border border-line text-sm">
                    {j.lines.map((l) => (
                      <li key={l.id} data-work-line className="flex items-baseline justify-between gap-3 px-3 py-2">
                        <span>{l.description} <span className="text-xs text-muted capitalize">{l.kind}</span></span>
                        <span className="shrink-0 tabular-nums text-ink-2">{hours(l.qtyHundredths)}{l.kind === "labor" ? " h" : ""}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    );
  }

  return (
    <div data-tour="jobs" className="space-y-4">
      {jobs.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[1.75rem] leading-none">Jobs</h2>
          {!closed && <div className="flex flex-wrap items-center gap-2">{waiting && <LinkTool orderId={orderId} link={link} />}{newJob}</div>}
        </div>
      )}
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
                    <tr><th>Line</th><th className="num">Qty</th><th className="num">Cost</th><th className="num">Price</th><th className="num">Amount</th>{editable && <th className="w-0"><span className="sr-only">Edit or remove</span></th>}</tr>
                  </thead>
                  <tbody>
                    {job.lines.map((l) => <LineRow key={l.id} line={l} editable={editable} />)}
                  </tbody>
                </table>
                <ul className="divide-y divide-line border-t border-line sm:hidden">
                  {job.lines.map((l) => <LineCard key={l.id} line={l} editable={editable} />)}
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
                {editable && parts.length > 0 && <FormDialog trigger="Add from stock" title={`Add a part from stock to ${job.title}`} submit="Add" action={addPartLine.bind(null, job.id)} fields={[{ name: "part", label: "Part", options: parts }, { name: "qty", label: "How many", type: "number", value: "1" }]} variant="quiet" />}
                {editable && <FormDialog trigger="Add line" title={`Add line to ${job.title}`} action={addLine.bind(null, job.id)} fields={lineFields} variant="quiet" notice={(v) => lossNotice(v.qty, v.cost, v.price)} />}
                {job.invoiceId && <span className="text-sm text-muted">Sent on an invoice, so it can no longer change.</span>}
              </div>
              <p className="ml-auto text-sm tabular-nums">Job total <strong>{money(totals([job], rules).subtotal)}</strong><span className="ml-3 text-muted">Profit </span><span className={totals([job], rules).subtotal - totals([job], rules).cost < 0 ? "font-semibold text-bad-strong" : ""}>{money(totals([job], rules).subtotal - totals([job], rules).cost)}</span></p>
            </div>
          </section>
        );
      })}

      {jobs.length > 0 && (
        <>
          {link && (
            <p className="text-sm text-muted">
              {link.active ? `A customer link is live until ${longDate(link.expiresAt.slice(0, 10))}.` : "The last customer link has expired or was turned off."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
