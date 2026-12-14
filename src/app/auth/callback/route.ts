import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/paths";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext(request.nextUrl.searchParams.get("next")), request.url));
  }
  // The address may still be confirmed (for example, opened on another device).
  return NextResponse.redirect(new URL("/sign-in", request.url));
}
