"use client";

import { useState, useTransition } from "react";
import { Phone } from "lucide-react";
import { ApprovalBadge } from "@/components/ui";
import type { CustomerView } from "@/lib/customer-view";
import { due, hours, shortDate } from "@/lib/format";
import { formatPhone, phoneLink } from "@/lib/phone";
import { money, totals } from "@/lib/money";
import type { Approval, Job } from "@/lib/types";
import { answerEstimate } from "./actions";

export function Approve({ token, view }: { token: string; view: CustomerView }) {
  const [choices, setChoices] = useState<Record<string, Approval>>({});
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, startSending] = useTransition();
  const asked = view.jobs.filter((j) => j.approval === "pending");
  const statusOf = (id: string, current: Approval) => choices[id] ?? current;
  const answered = asked.length > 0 && asked.every((j) => choices[j.id]);

  // Totals use only prices; cost never reaches this page.
  const approvedJobs: Job[] = view.jobs
    .filter((j) => statusOf(j.id, j.approval) === "approved")
    .map((j) => ({ id: j.id, title: j.title, note: j.note, approval: "approved", lines: j.lines.map((l) => ({ ...l, unitCostCents: 0 })) }));
  const sum = totals(approvedJobs, view.tax);
  const allApproved = asked.length > 0 && asked.every((j) => choices[j.id] === "approved");
  const phone = formatPhone(view.shop.phone);

  return (
    <div className="mx-auto max-w-xl px-4 pt-6 pb-40">
      <header className="flex items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-lg font-semibold">{view.shop.name}</p>
          {view.shop.address && <p className="text-sm text-muted">{view.shop.address}</p>}
          {phone && <p className="text-sm text-muted">{phone}</p>}
        </div>
        {phone && <a href={`tel:${phoneLink(view.shop.phone)}`} className="btn btn-secondary"><Phone size={16} aria-hidden="true" />Call</a>}
      </header>

      <h1 className="mt-6 text-2xl font-semibold">{view.firstName}, here is your estimate for the {view.vehicle}</h1>
      <p className="mt-2 text-muted">You told us: {view.concern} This is estimate #{view.number}.</p>
      <p className="mt-1 font-medium">{view.promisedPassed ? "We'll confirm a ready time once you approve." : `We expect it ready ${due(view.promised).replace(/^T/, "t")} once you approve.`}</p>
      {view.invoices.length > 0 && (
        <ul className="mt-4 space-y-1 text-sm text-muted">
          {view.invoices.map((i) => (
            <li key={i.number}>{i.kind === "supplement" ? "Added work bill" : "Bill"} #{i.number}, sent {shortDate(i.sentOn)}: {money(i.totalCents)}{i.paidCents >= i.totalCents ? ", paid" : `, ${money(i.totalCents - i.paidCents)} left to pay`}</li>
          ))}
        </ul>
      )}
      {asked.length > 1 && !sent && (
        <button type="button" onClick={() => setChoices(Object.fromEntries(asked.map((j) => [j.id, allApproved ? undefined : "approved"]).filter(([, v]) => v)) as Record<string, Approval>)} className="btn btn-secondary mt-5 min-h-12 w-full">
          {allApproved ? "Clear my choices" : "Approve everything"}
        </button>
      )}

      <ul className="mt-6 space-y-4">
        {view.jobs.map((job) => {
          const status = statusOf(job.id, job.approval);
          const open = job.approval === "pending" && !sent;
          return (
            <li key={job.id} className="panel overflow-hidden">
              <div className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold">{job.title}</h2>
                  <span className="text-lg font-semibold tabular-nums">{money(job.total)}</span>
                </div>
                <p className="mt-1 text-sm text-ink-2">{job.note}</p>
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer py-1 text-muted">Parts and labor</summary>
                  <ul className="mt-1 divide-y divide-line">
                    {job.lines.map((l) => (
                      <li key={l.id} className="flex justify-between gap-3 py-1.5">
                        <span>{l.description} <span className="text-muted">× {hours(l.qtyHundredths)}</span></span>
                        <span className="tabular-nums">{money(l.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
              {open ? (
                <div role="group" aria-label={`Decision for ${job.title}`} className="grid grid-cols-2 gap-2 border-t border-line bg-sunken p-3">
                  <button type="button" aria-pressed={status === "approved"} onClick={() => setChoices({ ...choices, [job.id]: "approved" })} className="btn btn-secondary min-h-12 aria-pressed:border-ok aria-pressed:bg-ok aria-pressed:text-surface">
                    {status === "approved" ? "Approved" : "Approve"}
                  </button>
                  <button type="button" aria-pressed={status === "declined"} onClick={() => setChoices({ ...choices, [job.id]: "declined" })} className="btn btn-secondary min-h-12 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper">
                    Not now
                  </button>
                </div>
              ) : (
                <div className="border-t border-line bg-sunken px-4 py-2"><ApprovalBadge approval={status} /></div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="fixed inset-x-0 bottom-0 border-t border-line-strong bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          {sent || asked.length === 0 ? (
            <p role="status" className="py-2 text-center text-sm">
              <strong>Thank you.</strong> The shop has your answer.
            </p>
          ) : (
            <>
              <p className="mb-2 flex justify-between text-sm">
                <span className="text-muted">Approved, with {money(sum.tax)} tax</span>
                <strong className="text-base tabular-nums">{money(sum.total)}</strong>
              </p>
              {error && <p role="alert" className="mb-2 text-sm text-bad">{error}</p>}
              <button type="button" disabled={!answered || sending} onClick={() => startSending(async () => { const result = await answerEstimate(token, Object.fromEntries(asked.map((j) => [j.id, choices[j.id] as "approved" | "declined"]))); if (result.error) setError(result.error); else setSent(true); })} className="btn btn-primary min-h-12 w-full disabled:border-line-strong disabled:bg-sunken disabled:text-muted">
                {sending ? "Sending…" : answered ? "Send my answer" : "Choose Approve or Not now for each item"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
