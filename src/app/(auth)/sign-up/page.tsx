import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create your shop" };

export default function SignUp() {
  return (
    <>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Create your shop</h1>
      <p className="mt-2 mb-7 text-muted">Already set up? <Link href="/sign-in" className="link">Sign in</Link></p>
      <AuthForm mode="sign-up" />
    </>
  );
}
