import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Role, Shop } from "./types";

export const getSession = cache(async () => {
  const supabase = await createClient();
  // The token is checked on this server (no round trip to Supabase), which keeps every page fast.
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) return { supabase, user: null, member: null };
  const user = { id: claims.sub, email: String(claims.email ?? ""), user_metadata: (claims.user_metadata ?? {}) as { name?: string; shop?: string } };

  const { data, error } = await supabase
    .from("memberships")
    .select("role, name, desk_access, must_change_password, prefs, tours_seen, shops (id, name, address, city, phone, timezone, tax_rate_bps, tax_parts, tax_labor, labor_rate_cents)")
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
  const base = data.role as Role;
  // A technician the owner trusts with the front desk works as a service writer everywhere.
  const role: Role = base === "technician" && data.desk_access ? "service_writer" : base;
  return {
    supabase,
    user,
    member: {
      role,
      baseRole: base,
      deskAccess: Boolean(data.desk_access),
      mustChange: Boolean(data.must_change_password),
      prefs: (data.prefs ?? {}) as Record<string, unknown>,
      toursSeen: (data.tours_seen ?? []) as string[],
      name: data.name as string,
      shop,
    },
  };
});

/** Redirects unless the visitor belongs to a shop and, if given, has one of the roles. */
export async function requireMember(roles?: Role[], options: { allowTemporaryPassword?: boolean } = {}) {
  const { supabase, user, member } = await getSession();
  if (!user) redirect("/sign-in");
  if (!member) redirect("/onboarding");
  if (member.mustChange && !options.allowTemporaryPassword) redirect("/profile");
  if (roles && !roles.includes(member.role)) redirect("/dashboard");
  return { supabase, user, ...member };
}
