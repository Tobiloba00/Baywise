"use client";

import { useState, useTransition } from "react";
import { Lightbulb } from "lucide-react";
import type { Suggestion } from "@/lib/missed";
import { acceptMissed, dismissMissed } from "../../actions";
import { hours } from "@/lib/format";

const added = (s: Suggestion) =>
  s.rule === "inspection" ? "Added as a job waiting for approval. Add its parts and prices."
  : s.rule === "stock_part" ? "Added at the shelf price."
  : s.rule === "hours" ? "Added at your labor rate."
  : s.jobId ? "Added to the job at $0.00. Set the price." : "Added as its own job at $0.00. Set the price and get it approved.";

function Row({ orderId, s }: { orderId: string; s: Suggestion }) {
  const [state, setState] = useState<"" | "added" | "dismissed">("");
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const act = (what: "added" | "dismissed") => run(async () => {
    const r = what === "added" ? await acceptMissed(orderId, s) : await dismissMissed(orderId, s);
    if (r.error) setError(r.error); else setState(what);
  });
  if (state) return <li className="px-4 py-3 text-sm text-muted">{state === "added" ? `${s.description}: ${added(s)}` : `${s.description}: dismissed${s.rule === "usual_line" || s.rule === "diagnostic" ? " for this kind of job" : ""}.`}</li>;
  return (
    <li data-missed className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{s.description}{s.qtyHundredths !== 100 && <span className="font-normal text-muted"> × {hours(s.qtyHundredths)}{s.kind === "labor" ? " h" : ""}</span>}</p>
        <p className="text-sm text-muted">{s.why}</p>
        {error && <p role="alert" className="mt-1 text-sm text-bad-strong">{error}</p>}
      </div>
      <span className="flex shrink-0 gap-2">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act("added")}>{s.rule === "inspection" ? "Add job" : "Add line"}</button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => act("dismissed")}>Dismiss</button>
      </span>
    </li>
  );
}

/** Before the invoice goes out: lines the shop usually bills, and work logged but not billed. */
export function MissedCharges({ orderId, suggestions }: { orderId: string; suggestions: Suggestion[] }) {
  if (suggestions.length === 0) return null;
  return (
    <section aria-labelledby="missed" className="overflow-hidden rounded-3xl border border-accent/60 bg-surface shadow-[var(--shadow-card)]">
      <header className="flex items-start gap-3 border-b border-line bg-accent-soft/50 px-4 py-3">
        <Lightbulb size={20} aria-hidden="true" className="mt-1 shrink-0 text-accent-strong" />
        <div>
          <h2 id="missed" className="text-[1.6rem] leading-none">Did you forget anything?</h2>
          <p className="mt-1 text-sm text-muted">From your own past invoices and this order&rsquo;s work log. Nothing is added unless you tap it.</p>
        </div>
      </header>
      <ul className="divide-y divide-line">{suggestions.map((s) => <Row key={s.key} orderId={orderId} s={s} />)}</ul>
    </section>
  );
}
