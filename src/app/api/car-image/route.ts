import { NextResponse, type NextRequest } from "next/server";

// A real photo of a car from its make and model (and year when the studio service is used).
// With IMAGIN_CUSTOMER set (imagin.studio), studio cut-outs on a clear background are used.
// Without it, the lead photo of the model's Wikipedia article (Wikimedia Commons, freely licensed).
// Only the make, model and year leave the server; nothing about the customer or the shop.

const found = new Map<string, string | null>();
const pending = new Map<string, Promise<string | null>>(); // one lookup per model, however many photos ask at once
const WIKI = "https://en.wikipedia.org/w/api.php";
const headers = { "User-Agent": "Baywise/1.0 (vehicle photos for a repair shop app)", Accept: "application/json" };

/** One retry after a short pause: Wikipedia sometimes answers a burst of requests with 429 or 503. */
async function get(url: string) {
  const first = await fetch(url, { headers, cache: "no-store" });
  if (first.ok || ![429, 503, 502].includes(first.status)) return first;
  await new Promise((r) => setTimeout(r, 600));
  return fetch(url, { headers, cache: "no-store" });
}

const clean = (v: string | null) => (v ?? "").replace(/[^\p{L}\p{N} .\-&]/gu, "").trim().slice(0, 60);

/** "IS350" and "ES 350" are trims of the Lexus IS and ES; "GLE 450" of the Mercedes-Benz GLE. */
function candidates(make: string, model: string) {
  const base = model.replace(/^([A-Za-z]{1,4})[\s-]?\d{2,3}[a-z]{0,2}$/i, "$1").trim();
  const list = [`${make} ${model}`];
  if (base && base !== model) list.push(`${make} ${base}`);
  const trimmed = model.replace(/\s+(\d{3,4}[a-z]{0,3}|hd|ev|hybrid|plug-in)$/i, "").trim(); // "Silverado 1500", "Ioniq 5 EV"
  if (trimmed && trimmed !== model) list.push(`${make} ${trimmed}`);
  if (/mercedes/i.test(make) && base) list.push(`Mercedes-Benz ${base}-Class`);
  return [...new Set(list)];
}

const usable = (src?: string) => !!src && !/\.svg|logo|emblem|badge|map|diagram/i.test(src);

async function thumbFor(titles: string[]) {
  const url = `${WIKI}?action=query&format=json&formatversion=2&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=1280&titles=${encodeURIComponent(titles.join("|"))}`;
  const res = await get(url);
  if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`);
  const data = (await res.json()) as { query?: { pages?: { title: string; missing?: boolean; thumbnail?: { source: string } }[] } };
  const pages = data.query?.pages ?? [];
  for (const t of titles) {
    const page = pages.find((p) => !p.missing && p.title.toLowerCase().replace(/-/g, " ").startsWith(t.toLowerCase().replace(/-/g, " ").split(" ")[0]) && usable(p.thumbnail?.source));
    if (page) return page.thumbnail!.source;
  }
  return pages.find((p) => !p.missing && usable(p.thumbnail?.source))?.thumbnail?.source ?? null;
}

async function wikipedia(make: string, model: string) {
  const direct = await thumbFor(candidates(make, model));
  if (direct) return direct;
  const res = await get(`${WIKI}?action=query&format=json&formatversion=2&list=search&srlimit=4&srsearch=${encodeURIComponent(`${make} ${model} automobile`)}`);
  if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`);
  const data = (await res.json()) as { query?: { search?: { title: string }[] } };
  const titles = (data.query?.search ?? []).map((s) => s.title).filter((t) => t.toLowerCase().includes(make.toLowerCase().split(" ")[0]));
  return titles.length ? thumbFor(titles) : null;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const make = clean(q.get("make"));
  const model = clean(q.get("model"));
  const year = clean(q.get("year")).replace(/\D/g, "").slice(0, 4);
  const angle = clean(q.get("angle")).replace(/\D/g, "").slice(0, 2) || "01";
  if (!make || !model) return new NextResponse(null, { status: 400 });

  const studio = process.env.IMAGIN_CUSTOMER;
  if (studio) {
    const params = new URLSearchParams({ customer: studio, make, modelFamily: model.split(" ")[0], zoomType: "fullscreen", angle, width: "1600" });
    if (year) params.set("modelYear", year);
    return NextResponse.redirect(`https://cdn.imagin.studio/getImage?${params}`, { status: 302, headers: { "Cache-Control": "public, max-age=604800, immutable" } });
  }

  const key = `${make}|${model}`.toLowerCase();
  if (!found.has(key)) {
    try {
      if (!pending.has(key)) pending.set(key, wikipedia(make, model).finally(() => pending.delete(key)));
      found.set(key, await pending.get(key)!);
    } catch {
      return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  const src = found.get(key);
  if (!src) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "public, max-age=86400" } });
  return NextResponse.redirect(src, { status: 302, headers: { "Cache-Control": "public, max-age=604800" } });
}
