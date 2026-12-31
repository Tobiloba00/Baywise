import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const signedInOnly = ["/dashboard", "/search", "/board", "/orders", "/customers", "/vehicles", "/appointments", "/due", "/inventory", "/reports", "/settings", "/profile", "/onboarding"];

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // A confirmation email can land on the site root with a code attached.
  if (pathname === "/" && searchParams.has("code")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  const { data } = await supabase.auth.getClaims(); // also refreshes an expiring session

  if (!data?.claims && signedInOnly.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = new URL("/sign-in", request.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|shots/|favicon.ico).*)"] };
