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
      <p className="text-sm font-semibold text-muted">Welcome back</p>
      <h1 className="mt-1 text-[3.25rem] leading-[0.92]">Sign in to your shop</h1>
      <p className="mt-2 mb-7 text-muted">New here? <Link href="/sign-up" className="link">Create a shop</Link></p>
      <Suspense fallback={<Skeleton rows={3} />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}
