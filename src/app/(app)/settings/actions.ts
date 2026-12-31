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

/** One message template. An empty box puts back the built-in wording. */
export async function saveTemplate(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const kind = field(form, "kind");
  const body = String(form.get("body") ?? "").trim();
  const { error } = await supabase.rpc("save_message_template", { template_kind: kind, template_body: body || null });
  if (error) return { error: friendly(error) };
  await refresh("/", "layout");
  return { message: body ? "Saved." : "Back to the built-in wording." };
}

/** A checklist written as plain lines: a section name, then its items each starting with "-". */
export async function saveChecklist(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const sections: { name: string; items: string[] }[] = [];
  for (const raw of String(form.get("lines") ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-*•]/.test(line)) {
      const item = line.replace(/^[-*•]\s*/, "").trim();
      if (!sections.length) return { error: `Put a section name above "${item}".` };
      if (item) sections.at(-1)!.items.push(item);
    } else sections.push({ name: line, items: [] });
  }
  const id = field(form, "id");
  const { error } = await supabase.rpc("save_inspection_template", { target: id || null, template_name: field(form, "name"), template_sections: sections });
  if (error) return { error: friendly(error) };
  await refresh("/", "layout");
  return { message: id ? "Saved." : "Checklist added." };
}

export async function removeChecklist(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const { error } = await supabase.rpc("remove_inspection_template", { target: field(form, "id") });
  if (error) return { error: friendly(error) };
  await refresh("/", "layout");
  return { message: "Removed. Inspections already started keep their items." };
}

const minutesOf = (hhmm: string) => { const m = /^(\d{2}):(\d{2})$/.exec(hhmm); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };

/** The online booking page: on or off, its address, hours, services and limits. */
export async function saveBooking(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const hours: Record<string, [number, number]> = {};
  for (let d = 0; d < 7; d++) {
    if (!form.get(`open${d}`)) continue;
    const from = minutesOf(field(form, `from${d}`));
    const to = minutesOf(field(form, `to${d}`));
    if (Number.isNaN(from) || Number.isNaN(to)) return { error: "Check the opening hours." };
    hours[String(d)] = [from, to];
  }
  const names = form.getAll("serviceName").map(String);
  const mins = form.getAll("serviceMinutes").map(String);
  const prices = form.getAll("servicePrice").map(String);
  const services = names.map((name, i) => ({ name: name.trim(), minutes: Number(mins[i]), price: prices[i]?.trim() ?? "" }))
    .filter((s) => s.name)
    .map((s) => {
      const cents = s.price ? parseCents(s.price) : null;
      return { name: s.name, minutes: s.minutes, ...(cents !== null ? { priceCents: cents } : {}) };
    });
  const whole = (name: string) => Number(field(form, name));
  const { error } = await supabase.rpc("save_booking_settings", {
    is_enabled: form.get("enabled") === "on",
    new_slug: field(form, "slug"),
    new_hours: hours,
    new_services: services,
    prices: form.get("prices") === "on",
    phone: form.get("phone") === "on",
    address: form.get("address") === "on",
    notice_hours: whole("notice"),
    days_ahead: whole("ahead"),
    cars_at_once: whole("capacity"),
  });
  if (error) return { error: error.code === "P0001" ? error.message : error.code === "22P02" || error.code === "23514" ? "Check the numbers you entered." : "Something went wrong. Please try again." };
  await refresh("/", "layout");
  return { message: "Saved." };
}

export async function saveIntervals(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const names = form.getAll("iName").map(String);
  const matches = form.getAll("iMatch").map(String);
  const months = form.getAll("iMonths").map(String);
  const miles = form.getAll("iMiles").map(String);
  const num = (v: string) => (v.trim() ? Number(v.replace(/,/g, "")) : null);
  const list = names.map((name, i) => ({ name: name.trim(), match: (matches[i] ?? "").trim() || name.trim().toLowerCase(), months: num(months[i] ?? ""), miles: num(miles[i] ?? "") })).filter((r) => r.name);
  if (list.some((r) => (r.months !== null && !Number.isInteger(r.months)) || (r.miles !== null && !Number.isInteger(r.miles)))) return { error: "Use whole numbers for months and miles." };
  const { error } = await supabase.rpc("save_service_intervals", { list });
  if (error) return { error: error.code === "P0001" ? error.message : error.code === "23514" ? "Months go from 1 to 120 and miles from 500 to 200,000." : "Something went wrong. Please try again." };
  await refresh("/", "layout");
  return { message: "Saved." };
}

export async function saveExplainer(_: Result, form: FormData): Promise<Result> {
  const { supabase } = await requireMember(["owner"]);
  const { error } = await supabase.rpc("set_explainer", { on_or_off: form.get("explainer") === "on" });
  if (error) return { error: friendly(error) };
  await refresh("/", "layout");
  return { message: "Saved." };
}
