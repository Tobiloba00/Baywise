"use client";

import { useRef, useState, useTransition } from "react";
import { Act } from "@/components/act";
import { Badge, EmptyState, Panel } from "@/components/ui";
import { clock, shortDate } from "@/lib/format";
import { money } from "@/lib/money";
import { billLogPart, logNote, logPart, waiveLogPart } from "../../actions";

export type LogEntry = {
  id: string;
  kind: "note" | "part";
  body: string;
  partName: string | null;
  qty: number | null;
  author: string;
  at: string; // the shop's wall clock, YYYY-MM-DDTHH:mm
  billed?: "billed" | "waived" | "open"; // only the front desk sees this
  priceCents?: number | null;
};
export type StockItem = { id: string; name: string; sku: string; onHand: number };

function NoteForm({ orderId }: { orderId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <form
      ref={ref}
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        start(async () => {
          const result = await logNote(orderId, form);
          setError(result.error ?? "");
          if (!result.error) ref.current?.reset();
        });
      }}
    >
      <label className="block text-sm font-semibold">What did you do?
        <textarea name="note" rows={3} maxLength={1000} required className="input mt-1.5" placeholder="Replaced the left front tire and balanced it" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn btn-secondary">{busy ? "Saving" : "Log note"}</button>
        {error && <span role="alert" className="text-sm text-bad">{error}</span>}
      </div>
    </form>
  );
}

/** Pick a part and a count. The count cannot go above what the owner has on the shelf. */
function PartForm({ orderId, stock, unapproved }: { orderId: string; stock: StockItem[]; unapproved: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const available = stock.filter((s) => s.onHand > 0);
  const [partId, setPartId] = useState(available[0]?.id ?? "");
  const [count, setCount] = useState(1);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const part = available.find((s) => s.id === partId);
  const max = part?.onHand ?? 0;
  const used = Math.min(count, Math.max(max, 1));
  const save = () => start(async () => { const result = await logPart(orderId, partId, used); setError(result.error ?? ""); setCount(1); setConfirming(false); });

  if (!stock.length) return <p className="text-sm text-muted">No parts are on the shelves yet. The front desk adds them under Inventory.</p>;
  if (!available.length) return <p className="text-sm text-muted">Everything on the shelves is out of stock.</p>;
  return (
    <div className="space-y-2">
      <label className="block text-sm font-semibold">Part used
        <select className="input mt-1.5 font-normal" value={partId} onChange={(e) => { setPartId(e.target.value); setCount(1); setConfirming(false); }}>
          {available.map((s) => <option key={s.id} value={s.id}>{s.name}{s.sku ? ` (${s.sku})` : ""}, {s.onHand} on the shelf</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap">
        <span role="group" aria-label="How many" className="inline-flex items-center overflow-hidden rounded-lg border border-line-strong bg-surface">
          <button type="button" aria-label="One fewer" disabled={used <= 1} onClick={() => setCount(used - 1)} className="grid size-11 place-items-center text-xl hover:bg-sunken disabled:opacity-40">&minus;</button>
          <output aria-live="polite" className="grid min-w-12 place-items-center text-lg font-semibold tabular-nums">{used}</output>
          <button type="button" aria-label="One more" disabled={used >= max} onClick={() => setCount(used + 1)} className="grid size-11 place-items-center text-xl hover:bg-sunken disabled:opacity-40">+</button>
        </span>
        <span className="one-line text-sm text-muted">of {max} on the shelf</span>
        <button
          type="button"
          disabled={busy || !part}
          className="btn btn-secondary ml-auto"
          onClick={() => (unapproved && !confirming ? setConfirming(true) : save())}
        >
          {busy ? "Saving" : "Log part used"}
        </button>
      </div>
      {confirming && (
        <div role="alertdialog" aria-label="Customer has not approved this yet" className="space-y-2 rounded-lg border border-warn bg-warn-soft p-3 text-sm">
          <p className="font-semibold">Customer hasn&rsquo;t approved this yet</p>
          <p>You can log the part now. The front desk will see that the work was not approved when they bill it.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} className="btn btn-secondary" onClick={save}>Log it anyway</button>
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}

function Entry({ entry, desk, jobs }: { entry: LogEntry; desk: boolean; jobs: { id: string; title: string }[] }) {
  const [job, setJob] = useState(jobs[0]?.id ?? "");
  return (
    <li className="px-4 py-3 text-sm">
      <p className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-medium">{entry.kind === "part" ? `Used ${entry.qty} × ${entry.partName}` : entry.body}</span>
        <span className="text-xs text-muted">{entry.author} &middot; {shortDate(entry.at)} {clock(entry.at.slice(11))}</span>
      </p>
      {desk && entry.kind === "part" && (
        <p className="mt-2 flex flex-wrap items-center gap-2">
          {entry.billed === "billed" && <Badge tone="ok">On a job</Badge>}
          {entry.billed === "waived" && <Badge tone="neutral">No charge</Badge>}
          {entry.billed === "open" && (
            <>
              <Badge tone="warn">Not billed yet</Badge>
              {entry.priceCents != null && <span className="text-muted">{money(entry.priceCents * (entry.qty ?? 1))}</span>}
              {jobs.length > 0 ? (
                <>
                  <select aria-label="Add to job" className="input w-auto max-w-56" value={job} onChange={(e) => setJob(e.target.value)}>
                    {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
                  </select>
                  <Act className="btn btn-secondary" run={() => billLogPart(entry.id, job)}>Add to job</Act>
                </>
              ) : (
                <span className="text-muted">Add a job still waiting for approval to bill it.</span>
              )}
              <Act run={() => waiveLogPart(entry.id)}>No charge</Act>
            </>
          )}
        </p>
      )}
    </li>
  );
}

export function WorkLog({ orderId, entries, stock, jobs, desk, closed, unapproved }: { orderId: string; entries: LogEntry[]; stock: StockItem[]; jobs: { id: string; title: string }[]; desk: boolean; closed: boolean; unapproved: boolean }) {
  return (
    <div data-tour="worklog">
      <Panel title={desk ? "What the technician did" : "Log your work"}>
        {entries.length === 0 ? (
          <EmptyState title="Nothing logged yet">{desk ? "Notes and parts used show up here as the technician logs them." : "Write what you did and pick the parts you used."}</EmptyState>
        ) : (
          <ul className="divide-y divide-line">{entries.map((e) => <Entry key={e.id} entry={e} desk={desk} jobs={jobs} />)}</ul>
        )}
        {!closed && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 border-t border-line bg-sunken p-4 sm:p-5">
            <NoteForm orderId={orderId} />
            <div className="border-t border-line pt-5" />
            <PartForm orderId={orderId} stock={stock} unapproved={unapproved} />
          </div>
        )}
      </Panel>
    </div>
  );
}
