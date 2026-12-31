import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

const PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,80}$/;

/** An inspection photo for staff, read with their own session: the storage rules decide who may open it. */
export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("p") ?? "";
  if (!PATH.test(path)) return new NextResponse(null, { status: 404 });
  const { supabase, member } = await getSession();
  if (!member) return new NextResponse(null, { status: 401 });
  const signed = await supabase.storage.from("inspection-photos").createSignedUrl(path, 600);
  if (signed.error || !signed.data) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(signed.data.signedUrl, { status: 302, headers: { "Cache-Control": "private, max-age=300" } });
}
