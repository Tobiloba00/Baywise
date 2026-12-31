/* eslint-disable @typescript-eslint/no-explicit-any -- raw JSON from a database function, narrowed field by field below */
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { customerView } from "@/lib/customer-view";
import { anonClient } from "@/lib/supabase/anon";
import { Approve, type CustomerInspection } from "./approve";
import { explainerConfigured } from "@/lib/explain";

const statuses = ["good", "watch", "needs_work"];

/** Only these fields of the inspection reach the page. */
function inspectionView(raw: any): CustomerInspection | null {
  if (!raw || !Array.isArray(raw.items)) return null;
  return {
    name: String(raw.name ?? "Inspection"),
    items: raw.items
      .filter((i: any) => statuses.includes(i.status))
      .map((i: any) => ({ id: String(i.id), section: String(i.section), name: String(i.name), status: i.status, note: String(i.note ?? ""), photos: Math.min(3, Number(i.photos) || 0), jobId: i.jobId ? String(i.jobId) : null })),
  };
}

export const metadata: Metadata = { title: "Your estimate", robots: { index: false, follow: false } };

async function Estimate({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // The database returns an explicit list of fields, or nothing for a wrong, expired or revoked link.
  const client = anonClient();
  const [{ data, error }, checked, explainer] = await Promise.all([
    client.rpc("customer_estimate", { link_token: token }),
    client.rpc("customer_inspection", { link_token: token }),
    // No key, no button: the explainer is off unless ANTHROPIC_API_KEY is set and the owner left it on.
    explainerConfigured() ? client.rpc("customer_explainer_on", { link_token: token }) : Promise.resolve({ data: false }),
  ]);
  if (error) throw new Error("Could not load the estimate.");
  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="font-display text-2xl font-bold tracking-tight">This link no longer works</h1>
        <p className="mt-2 text-muted">It may have expired, or the shop may have sent you a newer one. Please call the shop and they will send a fresh link.</p>
      </div>
    );
  }
  return <Approve token={token} view={customerView(data)} inspection={checked.error ? null : inspectionView(checked.data)} explain={explainer.data === true} />;
}

export default function CustomerPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-10"><Skeleton rows={4} /></div>}>
      <Estimate params={params} />
    </Suspense>
  );
}
