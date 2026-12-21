import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Acts with the service role, which skips row level security. Server code only, and only after
 * the caller's role has been checked. The key is never prefixed NEXT_PUBLIC_ and never reaches the browser.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("The service role key is not configured.");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
