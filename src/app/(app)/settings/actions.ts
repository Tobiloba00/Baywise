"use server";

import { refresh } from "@/lib/fresh";
import { headers } from "next/headers";
import { parseCents } from "@/lib/money";
import { tidyPhone } from "@/lib/phone";
import { randomInt } from "node:crypto";
import { requireMember } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export type Result = { error?: string; message?: string; link?: string; login?: string; password?: string };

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
      phone: tidyPhone(field(form, "phone")),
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
  await refresh("/", "layout");
  return { message: "Saved." };
}

export async function inviteStaff(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const role = field(form, "role");
  if (!roles.includes(role)) return { error: "Choose a role." };
  const { data, error } = await supabase.rpc("create_invite", { invite_email: field(form, "email"), invite_role: role });
  if (error) return { error: error.code === "23514" ? "Enter a valid email address." : friendly(error) };
  await refresh("/settings");
  return { link: `${(await headers()).get("origin")}/invite/${data}` };
}

export async function revokeInvite(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const { error } = await supabase.from("invites").delete().eq("id", field(form, "id"));
  if (error) return { error: friendly(error) };
  await refresh("/settings");
  return {};
}

export async function changeRole(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const role = field(form, "role");
  if (!roles.includes(role)) return { error: "Choose a role." };
  const { error } = await supabase.from("memberships").update({ role }).eq("user_id", field(form, "userId"));
  if (error) return { error: friendly(error) };
  await refresh("/", "layout");
  return { message: "Role updated." };
}

export async function removeStaff(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const userId = field(form, "userId");
  const { data: target } = await supabase.from("memberships").select("login").eq("user_id", userId).maybeSingle();
  const { error } = await supabase.from("memberships").delete().eq("user_id", userId);
  if (error) return { error: friendly(error) };
  // A login made by the owner has no other use, so it goes too. People who joined by email keep their own account.
  if (target?.login) await createAdminClient().auth.admin.deleteUser(userId);
  await refresh("/settings");
  return {};
}

const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makePassword = () => Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join("");
const slug = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The owner creates a sign-in for someone who has no email handy: a staff ID and a temporary password. */
export async function createStaff(_: Result, form: FormData): Promise<Result> {
  const { shop } = await requireMember(["owner"]);
  const name = field(form, "name");
  const role = field(form, "role");
  const username = slug(field(form, "username") || name.split(" ")[0]).slice(0, 24);
  if (!name) return { error: "Enter the person's name." };
  if (!username) return { error: "Enter a short login name using letters or numbers." };
  if (!roles.includes(role)) return { error: "Choose a role." };
  const password = field(form, "password") || makePassword();
  if (password.length < 8) return { error: "A temporary password needs at least 8 characters." };

  const login = `${username}@${slug(shop.name).slice(0, 20) || "shop"}-${shop.id.slice(0, 4)}`;
  const admin = createAdminClient();
  const created = await admin.auth.admin.createUser({ email: `${login}.invalid`, password, email_confirm: true, user_metadata: { name } });
  if (created.error || !created.data.user) {
    return { error: created.error?.code === "email_exists" ? "That login name is taken. Try another." : "That login could not be created." };
  }
  const attached = await admin.rpc("attach_staff", {
    target_user: created.data.user.id, target_shop: shop.id, person_name: name, staff_role: role, login_id: login, login_email: `${login}.invalid`,
  });
  if (attached.error) {
    await admin.auth.admin.deleteUser(created.data.user.id);
    return { error: "That login could not be created." };
  }
  await refresh("/settings");
  return { login, password };
}

export async function resetStaffPassword(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const userId = field(form, "userId");
  const { data: target } = await supabase.from("memberships").select("login").eq("user_id", userId).maybeSingle();
  if (!target?.login) return { error: "This person signs in with their own email. They can reset it from the sign-in page." };
  const password = makePassword();
  const admin = createAdminClient();
  const updated = await admin.auth.admin.updateUserById(userId, { password });
  if (updated.error) return { error: "The password could not be reset." };
  await admin.from("memberships").update({ must_change_password: true }).eq("user_id", userId);
  await refresh("/settings");
  return { login: target.login, password };
}

export async function setDeskAccess(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const { data, error } = await supabase.from("memberships").update({ desk_access: form.has("deskAccess") }).eq("user_id", field(form, "userId")).select("user_id");
  if (error || !data.length) return { error: "That could not be saved." };
  await refresh("/", "layout");
  return { message: "Saved." };
}
