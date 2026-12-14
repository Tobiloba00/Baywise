import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Role, Shop } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, member: null };

  const { data, error } = await supabase
    .from("memberships")
    .select("role, name, shops (id, name, address, city, phone, timezone, tax_rate_bps, tax_parts, tax_labor, labor_rate_cents)")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Could not load your shop.");
  if (!data) return { supabase, user, member: null };

  const row = data.shops as unknown as Record<string, never>;
  const shop: Shop = {
    id: row.id,
    name: row.name,
    address: row.address,
    city: row.city,
    phone: row.phone,
    timezone: row.timezone,
    taxRateBps: row.tax_rate_bps,
    taxParts: row.tax_parts,
    taxLabor: row.tax_labor,
    laborRateCents: row.labor_rate_cents,
  };
  return { supabase, user, member: { role: data.role as Role, name: data.name as string, shop } };
});

/** Redirects unless the visitor belongs to a shop and, if given, has one of the roles. */
export async function requireMember(roles?: Role[]) {
  const { supabase, user, member } = await getSession();
  if (!user) redirect("/sign-in");
  if (!member) redirect("/onboarding");
  if (roles && !roles.includes(member.role)) redirect("/dashboard");
  return { supabase, user, ...member };
}
