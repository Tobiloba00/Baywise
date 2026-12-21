"use client";

import Link from "next/link";
import { Field } from "@/components/ui";
import { useSubmit } from "@/components/use-submit";
import { acceptInvite, createShop, signIn, signUp, type AuthState } from "./actions";

const actions = { "sign-in": signIn, "sign-up": signUp, "create-shop": createShop, join: signUp, accept: acceptInvite };
const labels = { "sign-in": "Sign in", "sign-up": "Create shop", "create-shop": "Create shop", join: "Join the shop", accept: "Join the shop" };

export function AuthForm({ mode, next, invite, email, name, shop }: {
  mode: keyof typeof actions;
  next?: string;
  invite?: string;
  email?: string;
  name?: string;
  shop?: string;
}) {
  const [state, onSubmit, pending] = useSubmit<AuthState>(actions[mode], {});
  const credentials = mode === "sign-in" || mode === "sign-up" || mode === "join";
  const isNew = mode === "sign-up" || mode === "join";

  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      {next && <input type="hidden" name="next" value={next} />}
      {invite && <input type="hidden" name="invite" value={invite} />}
      {mode !== "sign-in" && <Field label="Your name"><input className="input" name="name" autoComplete="name" defaultValue={name} required /></Field>}
      {(mode === "sign-up" || mode === "create-shop") && <Field label="Shop name"><input className="input" name="shop" autoComplete="organization" defaultValue={shop} required /></Field>}
      {credentials && (
        <>
          <Field label={mode === "sign-in" ? "Email or staff ID" : "Email"}><input className="input read-only:bg-sunken" type={mode === "sign-in" ? "text" : "email"} name="email" autoCapitalize="none" spellCheck={false} autoComplete="email" defaultValue={email} readOnly={mode === "join"} required /></Field>
          <Field label="Password" hint={isNew ? "At least 8 characters." : undefined}>
            <input className="input" type="password" name="password" autoComplete={isNew ? "new-password" : "current-password"} minLength={isNew ? 8 : undefined} required />
          </Field>
          {mode === "sign-in" && <p className="-mt-2 text-sm"><Link href="/forgot-password" className="link">Forgot your password?</Link></p>}
        </>
      )}
      {state.error && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{state.error}</p>}
      {state.message && <p role="status" className="rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn btn-primary min-h-11 w-full disabled:opacity-60">{pending ? "One moment" : labels[mode]}</button>
    </form>
  );
}
