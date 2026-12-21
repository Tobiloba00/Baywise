import "server-only";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";

export const FRESH_COOKIE = "bw-fresh";

/** Memberships this server instance has read lately, by user id (see session.ts). */
export const kept = new Map<string, { at: number; row: unknown }>();

/** Tells every server instance to re-read this person's membership, then refreshes the pages. */
export async function markFresh() {
  kept.clear(); // this instance now; the cookie covers the others
  try {
    (await cookies()).set(FRESH_COOKIE, String(Date.now()), { path: "/", maxAge: 3600, sameSite: "lax", httpOnly: true });
  } catch {
    // Not in an action: nothing to mark.
  }
}

/** Like revalidatePath, and also drops the cached membership so role, name, tax rate and layout changes show at once. */
export async function refresh(path: string, type?: "layout" | "page") {
  await markFresh();
  if (type) revalidatePath(path, type);
  else revalidatePath(path);
}
