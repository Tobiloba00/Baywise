import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "../auth-form";

export const metadata: Metadata = { title: "Create your shop" };

export default function SignUp() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Create your shop</h1>
      <p className="mt-1 mb-6 text-sm text-muted">Already set up? <Link href="/sign-in" className="link">Sign in</Link></p>
      <AuthForm mode="sign-up" />
    </>
  );
}
