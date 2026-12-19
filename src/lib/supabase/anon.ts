import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * A signed-out client for the customer link. It holds no session and no cookies.
 * The only things it can reach are the two functions granted to the `anon` role.
 */
export const anonClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
