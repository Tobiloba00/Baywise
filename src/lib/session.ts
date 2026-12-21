import "server-only";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { cache } from "react";
import { FRESH_COOKIE, kept } from "./fresh";
import { createClient } from "./supabase/server";
import type { Role, Shop } from "./types";

type MembershipRow = {
  role: string;
  name: string;
  desk_access: boolean;
  must_change_password: boolean;
  prefs: unknown;
  tours_seen: string[] | null;
  shops: unknown;
};

/**
 * The membership row rarely changes, so each server instance keeps it for a short while. Any save
 * made through the app sets a cookie that makes every instance read it again at once.
 */
const KEEP_MS = 30_000;

export const getSession = cache(async () => {
  const supabase = await createClient();
  // The token is checked on this server (no round trip to Supabase), which keeps every page fast.
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) return { supabase, user: null, member: null };
  const user = {
    id: claims.sub,
    email: String(claims.email ?? ""),
    user_metadata: (claims.user_metadata ?? {}) as {
      name?: string;
      shop?: string;
    },
  };

  const stamp = Number((await cookies()).get(FRESH_COOKIE)?.value ?? 0);
  const hit = kept.get(user.id) as { at: number; row: MembershipRow } | undefined;
  let data: MembershipRow | null =
    hit && Date.now() - hit.at < KEEP_MS && hit.at > stamp ? hit.row : null;
  if (!data) {
    const started = Date.now();
    const { data: fresh, error } = await supabase
      .from("memberships")
      .select(
        "role, name, desk_access, must_change_password, prefs, tours_seen, shops (id, name, address, city, phone, timezone, tax_rate_bps, tax_parts, tax_labor, labor_rate_cents)",
      )
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw new Error("Could not load your shop.");
    if (fresh) {
      data = fresh as unknown as MembershipRow;
      kept.set(user.id, { at: started, row: data });
      if (kept.size > 500) kept.delete(kept.keys().next().value!);
    }
  }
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
  const role: Role =
    base === "technician" && data.desk_access ? "service_writer" : base;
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
export async function requireMember(
  roles?: Role[],
  options: { allowTemporaryPassword?: boolean } = {},
) {
  const { supabase, user, member } = await getSession();
  if (!user) redirect("/sign-in");
  if (!member) redirect("/onboarding");
  if (member.mustChange && !options.allowTemporaryPassword)
    redirect("/profile");
  if (roles && !roles.includes(member.role)) redirect("/dashboard");
  return { supabase, user, ...member };
}
