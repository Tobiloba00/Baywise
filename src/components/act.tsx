"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** A button that runs a server action and shows what went wrong, if anything. */
export function Act({ run, children, className = "btn btn-quiet" }: { run: () => Promise<{ error?: string; to?: string }>; children: React.ReactNode; className?: string }) {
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
