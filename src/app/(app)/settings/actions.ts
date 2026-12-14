"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { parseCents } from "@/lib/money";
import { requireMember } from "@/lib/session";

export type Result = { error?: string; message?: string; link?: string };

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const friendly = (error: { code?: string; message: string }) => (error.code === "P0001" ? error.message : "Something went wrong. Please try again.");
const roles = ["owner", "service_writer", "technician"];

export async function updateShop(_: Result, form: FormData): Promise<Result> {
  const { supabase, shop } = await requireMember(["owner"]);
  const rate = parseCents(field(form, "rate"));
  const tax = parseCents(field(form, "tax")); // two decimals of a percent are basis points
  if (rate === null || rate > 1_000_000) return { error: "Enter the labor rate like 145.00." };
  if (tax === null || tax > 2500) return { error: "Enter a sales tax rate between 0 and 25." };
  const timezone = field(form, "timezone");
  if (!Intl.supportedValuesOf("timeZone").includes(timezone)) return { error: "Choose a time zone." };

  const { data, error } = await supabase
    .from("shops")
    .update({
      name: field(form, "name"),
      phone: field(form, "phone"),
      address: field(form, "address"),
      city: field(form, "city"),
      timezone,
      labor_rate_cents: rate,
      tax_rate_bps: tax,
      tax_parts: form.has("taxParts"),
      tax_labor: form.has("taxLabor"),
    })
    .eq("id", shop.id)
    .select("id");
  if (error || !data.length) return { error: "Those changes could not be saved." };
  revalidatePath("/", "layout");
  return { message: "Saved." };
}

export async function inviteStaff(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const role = field(form, "role");
  if (!roles.includes(role)) return { error: "Choose a role." };
  const { data, error } = await supabase.rpc("create_invite", { invite_email: field(form, "email"), invite_role: role });
  if (error) return { error: error.code === "23514" ? "Enter a valid email address." : friendly(error) };
  revalidatePath("/settings");
  return { link: `${(await headers()).get("origin")}/invite/${data}` };
}

export async function revokeInvite(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const { error } = await supabase.from("invites").delete().eq("id", field(form, "id"));
  if (error) return { error: friendly(error) };
  revalidatePath("/settings");
  return {};
}

export async function changeRole(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const role = field(form, "role");
  if (!roles.includes(role)) return { error: "Choose a role." };
  const { error } = await supabase.from("memberships").update({ role }).eq("user_id", field(form, "userId"));
  if (error) return { error: friendly(error) };
  revalidatePath("/", "layout");
  return { message: "Role updated." };
}

export async function removeStaff(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const { error } = await supabase.from("memberships").delete().eq("user_id", field(form, "userId"));
  if (error) return { error: friendly(error) };
  revalidatePath("/settings");
  return {};
}
