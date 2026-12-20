import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "../password";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPassword() {
  return (
    <>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em]">Reset your password</h1>
      <p className="mt-2 mb-7 text-muted">Enter your email and we will send you a link. <Link href="/sign-in" className="link">Back to sign in</Link></p>
      <ForgotForm />
    </>
  );
}
