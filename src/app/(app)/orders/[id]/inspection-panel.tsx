"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ClipboardCheck } from "lucide-react";
import { Panel } from "@/components/ui";
import { startInspection } from "../../actions";

type Summary = { needsWork: number; watch: number; good: number; open: number };

/** On the repair order: start the inspection, or see where it stands and open it. */
export function InspectionPanel({ orderId, templates, summary, closed }: { orderId: string; templates: { id: string; name: string }[]; summary: Summary | null; closed: boolean }) {
  const router = useRouter();
  const [template, setTemplate] = useState(templates[0]?.id ?? "");
  const [error, setError] = useState("");
  const [busy, run] = useTransition();

  if (summary) {
    const done = summary.needsWork + summary.watch + summary.good;
    return (
      <Panel title="Inspection" action={<Link href={`/orders/${orderId}/inspection`} className="link text-sm">{closed ? "View" : "Open"}</Link>}>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4">
          <p className="text-sm"><strong className="font-display text-2xl font-extrabold tabular-nums text-bad-strong">{summary.needsWork}</strong> needs work</p>
          <p className="text-sm"><strong className="font-display text-2xl font-extrabold tabular-nums text-accent-strong">{summary.watch}</strong> to watch</p>
          <p className="text-sm text-muted">{done} of {done + summary.open} checked</p>
          <Link href={`/orders/${orderId}/inspection`} className="btn btn-secondary ml-auto">{closed ? "View inspection" : summary.open ? "Carry on" : "Review"}</Link>
        </div>
      </Panel>
    );
  }
  if (closed) return null;
  return (
    <Panel title="Inspection">
      <div className="flex flex-wrap items-end gap-3 px-4 py-4">
        <p className="basis-full text-sm text-muted">Go over the car item by item: Good, Watch or Needs work, with notes and photos. The customer sees it on their link.</p>
        {templates.length > 1 && (
          <label className="min-w-0 flex-1">
            <span className="mb-1.5 block text-sm font-medium">Checklist</span>
            <select className="input" value={template} onChange={(e) => setTemplate(e.target.value)}>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || !template}
          onClick={() => run(async () => {
            const result = await startInspection(orderId, template);
            if (result.error) return setError(result.error);
            if (result.to) router.push(result.to);
          })}
        >
          <ClipboardCheck size={16} aria-hidden="true" />{busy ? "Starting" : "Start inspection"}
        </button>
        {!template && <p className="basis-full text-sm text-muted">The owner can add a checklist in Settings.</p>}
        {error && <p role="alert" className="basis-full text-sm text-bad-strong">{error}</p>}
      </div>
    </Panel>
  );
}
