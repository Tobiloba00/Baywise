"use client";

import { Field } from "@/components/ui";
import { useSubmit } from "@/components/use-submit";
import { changePassword, renameMe, type Result } from "./actions";

function Notice({ state }: { state: Result }) {
  if (state.error) return <p role="alert" className="text-sm text-bad">{state.error}</p>;
  if (state.message) return <p role="status" className="text-sm text-ok">{state.message}</p>;
  return null;
}

export function NameForm({ name }: { name: string }) {
  const [state, onSubmit, pending] = useSubmit<Result>(renameMe, {});
  return (
    <form className="space-y-4 p-4" onSubmit={onSubmit}>
      <Field label="Your name"><input className="input" name="name" defaultValue={name} maxLength={120} autoComplete="name" required /></Field>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving" : "Save name"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [state, onSubmit, pending] = useSubmit<Result>(changePassword, {});
  return (
    <form className="space-y-4 p-4" onSubmit={onSubmit}>
      <Field label="New password" hint="At least 8 characters.">
        <input className="input" type="password" name="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving" : "Change password"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}
