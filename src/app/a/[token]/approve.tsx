"use client";

import { useState, useTransition } from "react";
import { Check, CircleCheck, Eye, MapPin, OctagonAlert, Phone, ShieldCheck } from "lucide-react";
import { CarPhoto, PhotoCredit } from "@/components/car-photo";
import { ApprovalBadge } from "@/components/ui";
import type { CustomerView } from "@/lib/customer-view";
import { due, hours, shortDate } from "@/lib/format";
import { formatPhone, phoneLink, tidyPhone } from "@/lib/phone";
import { money, totals } from "@/lib/money";
import type { Approval, Job } from "@/lib/types";
import { answerEstimate, explainJob, type Explained } from "./actions";

export type CustomerInspection = { name: string; items: { id: string; section: string; name: string; status: "good" | "watch" | "needs_work"; note: string; photos: number; jobId: string | null }[] };

const look = {
  needs_work: { label: "Needs work", icon: OctagonAlert, tone: "bg-bad-soft text-bad-strong ring-bad/40" },
  watch: { label: "Keep an eye on", icon: Eye, tone: "bg-accent-soft text-accent-strong ring-accent/50" },
  good: { label: "Good", icon: CircleCheck, tone: "bg-ok-soft text-ok-strong ring-ok/40" },
} as const;

function Status({ status }: { status: keyof typeof look }) {
  const { label, icon: Icon, tone } = look[status];
  return <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${tone}`}><Icon size={13} aria-hidden="true" />{label}</span>;
}

/** What the technician found on one item, with its photos. Read-only. */
function Finding({ token, item }: { token: string; item: CustomerInspection["items"][number] }) {
  return (
    <div>
      <p className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{item.name}</span><Status status={item.status} /></p>
      {item.note && <p className="mt-1 text-sm text-ink-2">{item.note}</p>}
      {item.photos > 0 && (
        <div className="mt-2 flex gap-2">
          {Array.from({ length: item.photos }, (_, n) => (
            <a key={n} href={`/a/${token}/photo/${item.id}/${n}`} target="_blank" rel="noopener">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/a/${token}/photo/${item.id}/${n}`} alt={`${item.name}, photo ${n + 1}`} loading="lazy" className="size-24 rounded-xl object-cover ring-1 ring-line" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

const urgencyWords = { now: "Get this done soon: it affects safety or could leave you stranded.", soon: "Worth doing soon, before it gets worse.", can_wait: "This can wait if you need it to." } as const;

/** "What does this mean?" A short explanation written by AI from the job title and the technician's note only. */
function Explain({ token, jobId, title }: { token: string; jobId: string; title: string }) {
  const [answer, setAnswer] = useState<Explained | null>(null);
  const [busy, run] = useTransition();
  if (answer?.body) {
    return (
      <div role="region" aria-label={`What ${title} means`} className="mt-3 rounded-2xl bg-sunken p-3 text-sm">
        <p className="text-ink-2">{answer.body}</p>
        {answer.urgency && <p className="mt-2 font-semibold">{urgencyWords[answer.urgency]}</p>}
        <p className="mt-2 text-xs text-muted">Written by AI, ask the shop if unsure.</p>
      </div>
    );
  }
  return (
    <div className="mt-2">
      <button type="button" className="btn btn-quiet -ml-3" disabled={busy} onClick={() => run(async () => setAnswer(await explainJob(token, jobId)))}>
        {busy ? "Writing it in plain words…" : "What does this mean?"}
      </button>
      {answer?.error && <p role="status" className="text-sm text-muted">{answer.error}</p>}
    </div>
  );
}

export function Approve({ token, view, inspection, explain = false }: { token: string; view: CustomerView; inspection: CustomerInspection | null; explain?: boolean }) {
  const found = inspection?.items ?? [];
  const byJob = (jobId: string) => found.filter((i) => i.jobId === jobId && i.status === "needs_work");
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
    <div className="mx-auto max-w-xl pb-44 sm:px-4 sm:pt-6">
      {/* The shop, in ink: the one dark band on this page. */}
      <header className="bg-chrome px-5 pt-6 pb-5 text-surface sm:rounded-3xl">
        <p className="font-display text-[2rem] leading-none font-extrabold">{view.shop.name}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1 text-sm text-surface/80">
            {view.shop.address && <p className="flex items-center gap-1.5"><MapPin size={14} aria-hidden="true" />{view.shop.address}</p>}
            {phone && <p className="flex items-center gap-1.5"><Phone size={14} aria-hidden="true" />{tidyPhone(phone)}</p>}
          </div>
          {phone && <a href={`tel:${phoneLink(view.shop.phone)}`} className="btn bg-surface text-ink hover:bg-sunken"><Phone size={16} aria-hidden="true" />Call the shop</a>}
        </div>
      </header>

      <div className="px-4 pt-6 sm:px-0">
        <p className="font-mono text-sm font-medium text-ink-2">Estimate #{view.number}</p>
        <h1 className="mt-2 text-[2.5rem] leading-[0.95] font-extrabold">{view.firstName}, here is your estimate</h1>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-lg font-semibold"><span>{view.vehicle}</span></p>
        {/* A photo of the model so the customer knows at a glance which car this is about. */}
        {(() => { const [year, make, ...rest] = view.vehicle.split(" "); return make && rest.length ? <><CarPhoto car={{ year, make, model: rest.join(" ") }} priority className="mt-5 aspect-[16/9] w-full shadow-[var(--shadow-float)]" rounded="rounded-3xl" /><PhotoCredit car={{ year, make, model: rest.join(" ") }} note="A photo of the model, not your car." className="mt-2 text-muted" /></> : null; })()}
        <a href={`/a/${token}/car`} className="btn btn-secondary mt-3">Your car: past visits and next service <span aria-hidden="true">&rarr;</span></a>
        <p className="mt-2 text-muted">You told us: {view.concern}</p>
        <p className="mt-3 rounded-lg border border-line-strong bg-surface px-4 py-3 text-sm font-medium">
          {view.promisedPassed ? "We'll confirm a ready time once you approve." : `We expect it ready ${due(view.promised).replace(/^T/, "t")} once you approve.`}
        </p>
        {view.invoices.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm text-muted">
            {view.invoices.map((i) => (
              <li key={i.number}>{i.kind === "supplement" ? "Added work bill" : "Bill"} #{i.number}, sent {shortDate(i.sentOn)}: {money(i.totalCents)}{i.paidCents >= i.totalCents ? ", paid" : `, ${money(i.totalCents - i.paidCents)} left to pay`}</li>
            ))}
          </ul>
        )}

        {asked.length > 1 && !sent && (
          <button type="button" onClick={() => setChoices(allApproved ? {} : Object.fromEntries(asked.map((j) => [j.id, "approved" as Approval])))} className="btn btn-secondary mt-5 min-h-12 w-full">
            {allApproved ? "Clear my choices" : "Approve everything"}
          </button>
        )}

        <ul className="mt-5 space-y-4">
          {view.jobs.map((job) => {
            const status = statusOf(job.id, job.approval);
            const open = job.approval === "pending" && !sent;
            return (
              <li key={job.id} className="panel overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-[1.75rem] leading-none">{job.title}</h2>
                    <span className="text-xl font-semibold tabular-nums">{money(job.total)}</span>
                  </div>
                  {job.note && <p className="mt-2 text-ink-2">{job.note}</p>}
                  {explain && <Explain token={token} jobId={job.id} title={job.title} />}
                  {byJob(job.id).length > 0 && (
                    <div className="mt-3 space-y-3 rounded-2xl bg-sunken p-3">
                      <p className="text-xs font-semibold text-muted">From the inspection</p>
                      {byJob(job.id).map((i) => <Finding key={i.id} token={token} item={i} />)}
                    </div>
                  )}
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer py-1 font-medium text-ink-2 underline underline-offset-4">See parts and labor</summary>
                    <ul className="mt-2 divide-y divide-line">
                      {job.lines.map((l) => (
                        <li key={l.id} className="flex justify-between gap-3 py-2">
                          <span>{l.description} <span className="text-muted">× {hours(l.qtyHundredths)}</span></span>
                          <span className="tabular-nums">{money(l.amount)}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
                {open ? (
                  <div role="group" aria-label={`Decision for ${job.title}`} className="grid grid-cols-2 gap-2 border-t border-line bg-sunken p-3">
                    <button type="button" aria-pressed={status === "approved"} onClick={() => setChoices({ ...choices, [job.id]: "approved" })} className="btn btn-secondary min-h-12 aria-pressed:bg-ok aria-pressed:text-surface aria-pressed:shadow-none">
                      {status === "approved" && <Check size={18} aria-hidden="true" />}{status === "approved" ? "Approved" : "Approve"}
                    </button>
                    <button type="button" aria-pressed={status === "declined"} onClick={() => setChoices({ ...choices, [job.id]: "declined" })} className="btn btn-secondary min-h-12 aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:shadow-none">
                      {status === "declined" ? "Not now, noted" : "Not now"}
                    </button>
                  </div>
                ) : (
                  <div className="border-t border-line bg-sunken px-4 py-2"><ApprovalBadge approval={status} /></div>
                )}
              </li>
            );
          })}
        </ul>

        {found.length > 0 && (
          <section aria-labelledby="inspection" className="mt-8">
            <h2 id="inspection" className="text-[2rem] leading-none">Inspection</h2>
            <p className="mt-2 text-sm text-muted">What the technician checked on your {view.vehicle}. {(() => { const n = found.filter((i) => i.status === "needs_work").length; const w = found.filter((i) => i.status === "watch").length; return `${n} ${n === 1 ? "needs" : "need"} work, ${w} to keep an eye on.`; })()}</p>
            <ul className="mt-4 space-y-3">
              {found.filter((i) => i.status !== "good").sort((a, b) => (a.status === b.status ? 0 : a.status === "needs_work" ? -1 : 1)).map((i) => (
                <li key={i.id} className="panel p-4"><p className="mb-1 text-xs text-muted">{i.section}</p><Finding token={token} item={i} /></li>
              ))}
            </ul>
            {found.some((i) => i.status === "good") && (
              <details className="panel mt-3 p-4 text-sm">
                <summary className="cursor-pointer font-medium">{found.filter((i) => i.status === "good").length} items checked and good</summary>
                <ul className="mt-3 space-y-3">{found.filter((i) => i.status === "good").map((i) => <li key={i.id}><Finding token={token} item={i} /></li>)}</ul>
              </details>
            )}
          </section>
        )}

        <p className="mt-6 flex items-start gap-2 text-sm text-muted"><ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />You only pay for the work you approve. Nothing is started until you answer, and this link shows only your own estimate.</p>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-line-strong bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-xl">
          {sent || asked.length === 0 ? (
            <p role="status" className="py-2 text-center text-sm">
              <strong>Thank you.</strong> The shop has your answer.
            </p>
          ) : (
            <>
              <dl className="mb-2 space-y-0.5 text-sm tabular-nums">
                <div className="flex justify-between text-muted"><dt>Approved work</dt><dd>{money(sum.subtotal)}</dd></div>
                <div className="flex justify-between text-muted"><dt>Sales tax</dt><dd>{money(sum.tax)}</dd></div>
                <div className="flex justify-between text-base font-semibold"><dt>Your total</dt><dd>{money(sum.total)}</dd></div>
              </dl>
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
