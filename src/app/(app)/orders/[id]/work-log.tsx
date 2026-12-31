"use client";

import { useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Mic, Square } from "lucide-react";
import { Act } from "@/components/act";
import { Badge, EmptyState, Panel } from "@/components/ui";
import { clock, shortDate } from "@/lib/format";
import { money } from "@/lib/money";
import { billLogPart, logHours, logNote, logPart, waiveLogPart } from "../../actions";

export type LogEntry = {
  id: string;
  kind: "note" | "part" | "hours";
  body: string;
  partName: string | null;
  qty: number | null;
  author: string;
  at: string; // the shop's wall clock, YYYY-MM-DDTHH:mm
  billed?: "billed" | "waived" | "open"; // only the front desk sees this
  priceCents?: number | null;
};
export type StockItem = { id: string; name: string; sku: string; onHand: number };

// The browser's own speech typing (Chrome, Edge, Safari). No audio is kept by Baywise; only the words you save.
type Recognizer = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null };
const speechApi = () => (typeof window === "undefined" ? null : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Recognizer) | null ?? null);
const noop = () => () => {};

function NoteForm({ orderId }: { orderId: string }) {
  const [note, setNote] = useState("");
  const [heard, setHeard] = useState("");
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const rec = useRef<Recognizer | null>(null);
  const supported = useSyncExternalStore(noop, () => speechApi() !== null, () => true);

  const listen = () => {
    const Api = speechApi();
    if (!Api) return;
    if (listening) { rec.current?.stop(); return; }
    const r = new Api();
    r.lang = "en-US";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let done = "";
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) done += t; else partial += t;
      }
      if (done) setNote((n) => `${n}${n && !/\s$/.test(n) ? " " : ""}${done.trim()}`);
      setHeard(partial);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" ? "Allow the microphone for this site to dictate." : "Voice typing stopped. Tap the mic to try again.");
    r.onend = () => { setListening(false); setHeard(""); };
    rec.current = r;
    setError("");
    setListening(true);
    r.start();
  };

  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        rec.current?.stop();
        const form = new FormData(e.currentTarget);
        start(async () => {
          const result = await logNote(orderId, form);
          setError(result.error ?? "");
          if (!result.error) setNote("");
        });
      }}
    >
      <label className="block text-sm font-semibold" htmlFor={`note-${orderId}`}>What did you do?</label>
      <div className="relative">
        <textarea id={`note-${orderId}`} name="note" rows={3} maxLength={1000} required className="input pr-16" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Replaced the left front tire and balanced it" />
        {supported && (
          <button type="button" onClick={listen} aria-pressed={listening} aria-label={listening ? "Stop dictating" : "Dictate a note"} className={`absolute right-2 bottom-2 grid size-11 place-items-center rounded-full ring-1 ring-inset transition-colors ${listening ? "bg-bad text-surface ring-bad" : "bg-surface text-ink ring-line-strong hover:ring-chrome"}`}>
            {listening ? <Square size={16} aria-hidden="true" /> : <Mic size={18} aria-hidden="true" />}
          </button>
        )}
      </div>
      {listening && <p role="status" className="text-sm text-muted">Listening… {heard && <span className="text-ink-2">{heard}</span>}</p>}
      <p className="text-xs text-muted">{supported ? "Tap the mic and talk; check the words before you save. Uses your browser's own speech typing; Baywise keeps only the text." : "Voice typing isn't available in this browser. The mic on your phone's keyboard works too."}</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn btn-secondary">{busy ? "Saving" : "Log note"}</button>
        {error && <span role="alert" className="text-sm text-bad">{error}</span>}
      </div>
    </form>
  );
}

function HoursForm({ orderId }: { orderId: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <form
      ref={ref}
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        start(async () => { const r = await logHours(orderId, form); setError(r.error ?? ""); if (!r.error) ref.current?.reset(); });
      }}
    >
      <label className="block w-24 text-sm font-semibold">Time (h)<input name="hours" inputMode="decimal" required className="input mt-1.5 font-normal" placeholder="1.5" /></label>
      <label className="block min-w-0 flex-1 text-sm font-semibold">On what <span className="font-normal text-muted">(optional)</span><input name="what" maxLength={200} className="input mt-1.5 font-normal" placeholder="Front brakes" /></label>
      <button type="submit" disabled={busy} className="btn btn-secondary">{busy ? "Saving" : "Log time"}</button>
      {error && <span role="alert" className="basis-full text-sm text-bad">{error}</span>}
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
        <span className="text-xs text-muted">{entry.author}, {shortDate(entry.at)} {clock(entry.at.slice(11))}</span>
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
            <HoursForm orderId={orderId} />
            <div className="border-t border-line pt-5" />
            <PartForm orderId={orderId} stock={stock} unapproved={unapproved} />
          </div>
        )}
      </Panel>
    </div>
  );
}
