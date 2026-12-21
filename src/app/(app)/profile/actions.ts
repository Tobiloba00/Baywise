"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/session";

export type Result = { error?: string; message?: string };

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export async function renameMe(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("rename_me", { person_name: field(form, "name") });
  if (error) return { error: error.code === "P0001" ? error.message : "Your name could not be saved." };
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function changePassword(_: Result, form: FormData): Promise<Result> {
  const { supabase, mustChange } = await requireMember(undefined, { allowTemporaryPassword: true });
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) await supabase.rpc("password_changed");
  if (error) return { error: error.code === "same_password" ? "Choose a password you have not used before." : error.code === "weak_password" ? error.message : "Your password could not be changed." };
  revalidatePath("/", "layout");
  if (mustChange) redirect("/dashboard");
  return { message: "Password changed." };
}
