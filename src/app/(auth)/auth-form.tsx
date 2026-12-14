"use client";

import { useRouter } from "next/navigation";
import { Field } from "@/components/ui";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const signUp = mode === "sign-up";
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); router.push("/dashboard"); }}>
      {signUp && (
        <>
          <Field label="Your name"><input className="input" name="name" autoComplete="name" required /></Field>
          <Field label="Shop name"><input className="input" name="shop" autoComplete="organization" required /></Field>
        </>
      )}
      <Field label="Email"><input className="input" type="email" name="email" autoComplete="email" required /></Field>
      <Field label="Password" hint={signUp ? "At least 8 characters." : undefined}>
        <input className="input" type="password" name="password" autoComplete={signUp ? "new-password" : "current-password"} minLength={signUp ? 8 : undefined} required />
      </Field>
      <button type="submit" className="btn btn-primary min-h-11 w-full">{signUp ? "Create shop" : "Sign in"}</button>
      <p className="text-center text-xs text-muted">Preview: accounts arrive in the next phase. This opens the sample shop.</p>
    </form>
  );
}
