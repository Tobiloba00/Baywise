"use client";

import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { useState, useTransition } from "react";

/** A button that runs a server action and shows what went wrong, if anything. */
export function Act({ run, children, className = "btn btn-quiet" }: { run: () => Promise<{ error?: string; to?: string }>; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [done, setDone] = useState(false);
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => start(async () => { const result = await run(); setError(result.error ?? ""); if (result.to) router.push(result.to); else if (!result.error) { setDone(true); window.setTimeout(() => setDone(false), 1400); } })}>
        {/* The label rolls: Working, then Done, then back. */}
        <span key={busy ? "busy" : done ? "done" : "idle"} className="roll-in items-center gap-1.5">{busy ? "Working…" : done ? <><Check size={16} aria-hidden="true" />Done</> : children}</span>
      </button>
      {error && <span role="alert" className="basis-full text-sm text-bad">{error}</span>}
    </>
  );
}
