import { createBrowserClient } from "@supabase/ssr";

/** Browser client with the signed-in session from the cookies. Only the publishable key is used here. */
export const browserClient = () => createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
