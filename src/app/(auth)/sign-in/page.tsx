import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Sign in" };

export default function SignIn() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="mt-1 mb-6 text-sm text-muted">New here? <Link href="/sign-up" className="link">Create a shop</Link></p>
      <AuthForm mode="sign-in" />
    </>
  );
}
