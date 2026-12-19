"use client";

import { useState, useTransition } from "react";
import { loadSampleShop } from "@/app/(app)/demo";

/** Owner only, empty shops only. Asks first because sample records cannot be deleted yet. */
export function SampleShopButton() {
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  if (!asking) {
    return <button type="button" className="btn btn-secondary" onClick={() => setAsking(true)}>Fill with a sample shop</button>;
  }
  return (
    <div className="w-full max-w-sm rounded-lg border border-line-strong bg-sunken p-3 text-left text-sm">
      <p className="font-medium">Add six sample customers and their cars?</p>
      <p className="mt-1 text-muted">Good for a demo. Records are never deleted in Baywise, so use a shop you are only trying out.</p>
      {message && <p role="alert" className="mt-2 text-bad">{message}</p>}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={pending}
          className="btn btn-primary"
          onClick={() => start(async () => { const result = await loadSampleShop(); setMessage(result.error ?? ""); })}
        >
          {pending ? "Adding…" : "Add sample shop"}
        </button>
        <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setAsking(false)}>Cancel</button>
      </div>
    </div>
  );
}
