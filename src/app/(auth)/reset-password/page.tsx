import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { getSession } from "@/lib/session";
import { ResetForm } from "../password";

export const metadata: Metadata = { title: "Choose a new password" };

async function Body() {
  const { user } = await getSession();
  if (!user) {
    return (
      <p className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">
        This link has expired or was already used. <Link href="/forgot-password" className="link">Ask for a new one</Link>.
      </p>
    );
  }
  return <ResetForm />;
}

export default function ResetPassword() {
  return (
    <>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Choose a new password</h1>
      <p className="mt-2 mb-7 text-muted">You will be signed in once it is saved.</p>
      <Suspense fallback={<Skeleton rows={2} />}>
        <Body />
      </Suspense>
    </>
  );
}
