"use client";

import { Field } from "@/components/ui";
import { useSubmit } from "@/components/use-submit";
import { requestReset, setNewPassword, type AuthState } from "./actions";

/** Asks for an email address and sends a reset link. The answer is the same whether or not the address has an account. */
export function ForgotForm() {
  const [state, onSubmit, pending] = useSubmit<AuthState>(requestReset, {});
  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <Field label="Email"><input className="input" type="email" name="email" autoComplete="email" required /></Field>
      {state.error && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
      {state.message && <p role="status" className="rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary min-h-11 w-full disabled:opacity-60">{pending ? "One moment" : "Send reset link"}</button>
    </form>
  );
}

export function ResetForm() {
  const [state, onSubmit, pending] = useSubmit<AuthState>(setNewPassword, {});
  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <Field label="New password" hint="At least 8 characters.">
        <input className="input" type="password" name="password" autoComplete="new-password" minLength={8} required />
      </Field>
      {state.error && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary min-h-11 w-full disabled:opacity-60">{pending ? "One moment" : "Save password"}</button>
    </form>
  );
}
