"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string };

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
/** Errors raised by our own database functions are safe to show. */
const friendly = (error: { code?: string; message: string }) => (error.code === "P0001" ? error.message : "Something went wrong. Please try again.");

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  // A staff ID such as tola@okafor-auto-3f9a has no dot after the @; it maps to the address the owner's setup created.
  const typed = field(form, "email").toLowerCase();
  const email = typed.includes("@") && !typed.split("@")[1].includes(".") ? `${typed}.invalid` : typed;
  const { error } = await supabase.auth.signInWithPassword({ email, password: String(form.get("password")) });
  if (error) {
    return { error: error.code === "email_not_confirmed" ? "Confirm your email first. Check your inbox for the link." : "That email and password don't match." };
  }
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const name = field(form, "name");
  const shop = field(form, "shop");
  const password = String(form.get("password") ?? "");
  const invite = field(form, "invite");
  if (!name || (!invite && !shop)) return { error: "Enter your name and shop name." };
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };

  const next = invite ? safeNext(`/invite/${invite}`) : "/onboarding";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: field(form, "email"),
    password,
    options: { data: { name, shop }, emailRedirectTo: `${(await headers()).get("origin")}/auth/callback?next=${next}` },
  });
  if (error) {
    if (error.code === "over_email_send_rate_limit") return { error: "Too many sign-up emails just now. Wait an hour and try again." };
    if (error.code === "email_address_not_authorized") return { error: "We can't send email to that address yet." };
    return { error: error.code === "weak_password" ? error.message : "We couldn't create that account. Check the email address." };
  }
  if (!data.session) return { message: "Check your email and open the confirmation link, then sign in." };
  if (invite) {
    const joined = await supabase.rpc("accept_invite", { invite_token: invite, person_name: name });
    redirect(joined.error ? next : "/dashboard");
  }

  const created = await supabase.rpc("create_shop", { shop_name: shop, person_name: name });
  if (created.error) redirect("/onboarding");
  redirect("/dashboard");
}

export async function createShop(_: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_shop", { shop_name: field(form, "shop"), person_name: field(form, "name") });
  if (error) return { error: friendly(error) };
  redirect("/dashboard");
}

export async function acceptInvite(_: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invite", { invite_token: field(form, "invite"), person_name: field(form, "name") });
  if (error) return { error: friendly(error) };
  redirect("/dashboard");
}

export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(field(form, "email"), {
    redirectTo: `${(await headers()).get("origin")}/auth/callback?next=/reset-password`,
  });
  if (error?.code === "over_email_send_rate_limit") return { error: "Too many emails just now. Wait a little and try again." };
  // The same answer whether or not the address has an account, so this cannot be used to look people up.
  return { message: "If that email has an account, a reset link is on its way. Check your inbox." };
}

export async function setNewPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "Choose a password you have not used before." : error.code === "weak_password" ? error.message : "That link has expired. Ask for a new one." };
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/sign-in");
}
