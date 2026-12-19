import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign in" };

async function Form({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthForm mode="sign-in" next={(await searchParams).next} />;
}

export default function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Sign in</h1>
      <p className="mt-2 mb-7 text-muted">New here? <Link href="/sign-up" className="link">Create a shop</Link></p>
      <Suspense fallback={<Skeleton rows={3} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
