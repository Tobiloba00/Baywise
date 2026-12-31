import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

/**
 * The shop's own photo of a car. Read with the visitor's session, so the database and storage rules decide:
 * only members of the car's shop get a short-lived link to the file.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isId(id)) return new NextResponse(null, { status: 404 });
  const { supabase, member } = await getSession();
  if (!member) return new NextResponse(null, { status: 401 });
  const { data } = await supabase.from("vehicles").select("photo_path").eq("id", id).maybeSingle();
  const path = (data as { photo_path?: string | null } | null)?.photo_path;
  if (!path) return new NextResponse(null, { status: 404 });
  const signed = await supabase.storage.from("vehicle-photos").createSignedUrl(path, 600);
  if (signed.error || !signed.data) return new NextResponse(null, { status: 404 });
  return NextResponse.redirect(signed.data.signedUrl, { status: 302, headers: { "Cache-Control": "private, max-age=300" } });
}
