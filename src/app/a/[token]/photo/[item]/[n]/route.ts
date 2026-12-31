import { NextResponse } from "next/server";
import { anonClient } from "@/lib/supabase/anon";
import { createAdminClient } from "@/lib/supabase/admin";

const isId = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * One inspection photo for the customer link. The link's token is checked first, through the same function that
 * builds the page; only an item and photo number it lists can be fetched. The file is then read with the server key
 * and sent as bytes, so the customer never sees a storage path (which would show the shop's id).
 */
export async function GET(_: Request, { params }: { params: Promise<{ token: string; item: string; n: string }> }) {
  const { token, item, n } = await params;
  const index = Number(n);
  if (!isId(item) || !Number.isInteger(index) || index < 0 || index > 2) return new NextResponse(null, { status: 404 });
  const { data } = await anonClient().rpc("customer_inspection", { link_token: token });
  const listed = (data?.items as { id: string; photos: number }[] | undefined)?.find((i) => i.id === item);
  if (!listed || index >= listed.photos) return new NextResponse(null, { status: 404 });

  const admin = createAdminClient();
  const row = await admin.from("inspection_items").select("photos").eq("id", item).maybeSingle();
  const path = (row.data?.photos as string[] | undefined)?.[index];
  if (!path) return new NextResponse(null, { status: 404 });
  const file = await admin.storage.from("inspection-photos").download(path);
  if (file.error || !file.data) return new NextResponse(null, { status: 404 });
  return new NextResponse(file.data, { headers: { "Content-Type": file.data.type || "image/jpeg", "Cache-Control": "private, max-age=300", "X-Robots-Tag": "noindex" } });
}
