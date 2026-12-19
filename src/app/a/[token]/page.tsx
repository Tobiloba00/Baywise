import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { customerView } from "@/lib/customer-view";
import { anonClient } from "@/lib/supabase/anon";
import { Approve } from "./approve";

export const metadata: Metadata = { title: "Your estimate", robots: { index: false, follow: false } };

async function Estimate({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // The database returns an explicit list of fields, or nothing for a wrong, expired or revoked link.
  const { data, error } = await anonClient().rpc("customer_estimate", { link_token: token });
  if (error) throw new Error("Could not load the estimate.");
  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="font-display text-2xl font-bold tracking-tight">This link no longer works</h1>
        <p className="mt-2 text-muted">It may have expired, or the shop may have sent you a newer one. Please call the shop and they will send a fresh link.</p>
      </div>
    );
  }
  return <Approve token={token} view={customerView(data)} />;
}

export default function CustomerPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-10"><Skeleton rows={4} /></div>}>
      <Estimate params={params} />
    </Suspense>
  );
}
