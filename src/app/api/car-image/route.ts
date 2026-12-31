import { NextResponse, type NextRequest } from "next/server";

// A real photo of a car from its make and model (and year when the studio service is used).
// With IMAGIN_CUSTOMER set (imagin.studio), studio cut-outs on a clear background are used.
// Without it, the lead photo of the model's Wikipedia article (Wikimedia Commons, freely licensed).
// Only the make, model and year leave the server; nothing about the customer or the shop.

const found = new Map<string, string | null>();
const provisional = new Map<string, number>(); // keys answered from Wikipedia while Commons was busy, with when to ask again
const pending = new Map<string, Promise<string | null>>(); // one lookup per model, however many photos ask at once
const WIKI = "https://en.wikipedia.org/w/api.php";
// Wikimedia asks automated clients to say who they are. Set CAR_PHOTO_CONTACT to the shop's website or email to get more generous limits.
const headers = { "User-Agent": `Baywise/1.0 (vehicle photos for a repair shop app${process.env.CAR_PHOTO_CONTACT ? `; ${process.env.CAR_PHOTO_CONTACT}` : ""})`, Accept: "application/json" };

// One Wikimedia request at a time, a little apart, so a board full of cars does not look like a burst.
let queue: Promise<unknown> = Promise.resolve();
const paced = <T,>(work: () => Promise<T>) => {
  const run = queue.then(work, work);
  queue = run.then(() => new Promise((r) => setTimeout(r, 120)), () => new Promise((r) => setTimeout(r, 120)));
  return run;
};

/** One retry after a short pause: Wikipedia sometimes answers a burst of requests with 429 or 503. */
async function get(url: string): Promise<Response> {
  return paced(() => fetchOnce(url));
}
async function fetchOnce(url: string) {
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

const COMMONS = "https://commons.wikimedia.org/w/api.php";
const notTheCar = /interior|dashboard|\bdash\b|engine|motor|seat|trunk|boot|wheel|rim|tyre|tire|badge|logo|emblem|detail|cockpit|steering|instrument|light|lamp|grille|console|gauge|key|door|mirror|hood|bonnet|exhaust|vin|plate|sticker|model\b|toy|scale|diecast|crash|wreck|police|taxi|race|rally|trofeo|gt3|gt4|safety car|cup car|hot rod|lowrider|limo/i;

class Busy extends Error {}

type FileInfo = { name: string; width: number; height: number; mime: string };

/**
 * Every file on Commons whose name starts with "{year} {Make} ", in one cheap name listing
 * (not a full-text search). Throws Busy when Wikimedia is rate limiting us.
 */
async function commonsYearMake(year: number, make: string): Promise<FileInfo[]> {
  const url = `${COMMONS}?action=query&format=json&formatversion=2&list=allimages&ailimit=500&aiprop=size|mime&aiprefix=${encodeURIComponent(`${year}_${make.replace(/ /g, "_")}_`)}`;
  const res = await get(url);
  const text = await res.text();
  if (!res.ok || !text.startsWith("{")) throw new Busy(`Commons answered ${res.status}`);
  const data = JSON.parse(text) as { error?: { code: string }; query?: { allimages?: FileInfo[] } };
  if (data.error) throw new Busy(data.error.code);
  return data.query?.allimages ?? [];
}

async function commonsThumb(name: string) {
  const res = await get(`${COMMONS}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=url&iiurlwidth=1280&titles=${encodeURIComponent(`File:${name}`)}`);
  const text = await res.text();
  if (!res.ok || !text.startsWith("{")) throw new Busy(`Commons answered ${res.status}`);
  const data = JSON.parse(text) as { query?: { pages?: { imageinfo?: { thumburl?: string }[] }[] } };
  return data.query?.pages?.[0]?.imageinfo?.[0]?.thumburl ?? null;
}

/** How a name is written in file titles: "mercedes-benz" is "Mercedes-Benz", "gle" is "GLE", "cr-v" is "CR-V". */
const titled = (v: string) => v.split(/(\s|-)/).map((w) => (/^[a-z]{1,3}\d*$/i.test(w) && !/^(of|and)$/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1))).join("");

/**
 * A photo of this model year from Wikimedia Commons, where photographers name files like
 * "2016 Mercedes-Benz GLE 350 front.jpg". The exact year first, then the nearest years,
 * so a 2027 car shows a 2026 photo until someone uploads a 2027 one. One or two requests per year tried.
 */
async function commons(make: string, model: string, year: number) {
  const brand = titled(make);
  const squash = (v: string) => v.toLowerCase().replace(/[\s_-]+/g, "");
  const want = squash(model);
  const wantShort = squash(model.replace(/^([A-Za-z]{1,4})[\s-]?\d{2,3}[a-z]{0,2}$/i, "$1")); // IS350 also matches "IS 300" files of the same body
  for (const y of [year, year - 1, year + 1, year - 2]) {
    const files = await commonsYearMake(y, brand);
    let best: { name: string; score: number } | null = null;
    for (const f of files) {
      const title = f.name.replace(/_/g, " ").replace(/\.[a-z]+$/i, "");
      if (f.mime !== "image/jpeg" || f.width < 900 || f.width < f.height * 1.2) continue;
      const rest = title.slice(`${y} ${brand} `.length);
      const restSquash = squash(rest);
      let score = 0;
      if (restSquash.startsWith(want)) score += 10;
      else if (wantShort !== want && squash(rest.split(" ")[0]) === wantShort) score += 6;
      else continue;
      const after = rest.replace(new RegExp(`^${model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[\s-]+/g, "[\\s-]?")}`, "i"), "");
      if (/^[a-z0-9]/i.test(after) && score >= 10) continue; // "Corolla" must not match "Corollas"
      if (/^\s*(cross|coupe|coupé|cabrio|convertible|roadster|wagon|van|chassis|concept)\b/i.test(after) && !/cross|coup|cabrio|convertible|roadster|wagon|van/i.test(model)) continue;
      if (notTheCar.test(after)) continue;
      if (/front|\bfl\b|\bfr\b|vorne|avant/i.test(after)) score += 3;
      if (/rear|\brl\b|\brr\b|heck|back/i.test(after)) score -= 3;
      if (/side|profile/i.test(after)) score -= 1;
      if (!best || score > best.score) best = { name: f.name, score };
    }
    if (best) return commonsThumb(best.name);
  }
  return null;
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

export type PhotoCredit = { author: string; license: string; licenseUrl: string; page: string; source: string };
const credits = new Map<string, PhotoCredit>();
const strip = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

/** Who took the photo and under which license, from the file's own page on Wikimedia Commons. */
async function creditFor(src: string): Promise<PhotoCredit> {
  const hit = credits.get(src);
  if (hit) return hit;
  const m = /\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/?]+)/.exec(src);
  const file = m ? decodeURIComponent(m[1]) : "";
  const fallback = { author: "Unknown photographer", license: "See the file page", licenseUrl: "", page: file ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}` : "https://commons.wikimedia.org", source: "Wikimedia Commons" };
  if (!file) return fallback;
  const res = await get(`${COMMONS}?action=query&format=json&formatversion=2&prop=imageinfo&iiprop=extmetadata|url&iiextmetadatafilter=Artist|LicenseShortName|LicenseUrl&titles=${encodeURIComponent(`File:${file}`)}`);
  const text = await res.text();
  if (!res.ok || !text.startsWith("{")) throw new Busy(`Commons answered ${res.status}`);
  const info = (JSON.parse(text) as { query?: { pages?: { imageinfo?: { descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }[] }[] } }).query?.pages?.[0]?.imageinfo?.[0];
  const meta = info?.extmetadata ?? {};
  const credit = {
    author: strip(meta.Artist?.value ?? "") || fallback.author,
    license: strip(meta.LicenseShortName?.value ?? "") || fallback.license,
    licenseUrl: meta.LicenseUrl?.value ?? "",
    page: info?.descriptionurl ?? fallback.page,
    source: "Wikimedia Commons",
  };
  credits.set(src, credit);
  return credit;
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const make = clean(q.get("make"));
  const model = clean(q.get("model"));
  const year = clean(q.get("year")).replace(/\D/g, "").slice(0, 4);
  const angle = clean(q.get("angle")).replace(/\D/g, "").slice(0, 2) || "01";
  if (!make || !model) return new NextResponse(null, { status: 400 });

  // ?credit=1 answers who took the photo and its license, as JSON; ?page=1 goes to the photo's own page.
  const wantsCredit = q.get("credit") === "1", wantsPage = q.get("page") === "1";
  const studio = process.env.IMAGIN_CUSTOMER;
  if (studio && (wantsCredit || wantsPage)) {
    const credit = { author: "imagin.studio", license: "Licensed to this shop by imagin.studio", licenseUrl: "https://www.imagin.studio", page: "https://www.imagin.studio", source: "imagin.studio" };
    return wantsPage ? NextResponse.redirect(credit.page, 302) : NextResponse.json(credit, { headers: { "Cache-Control": "public, max-age=604800" } });
  }
  if (studio) {
    const params = new URLSearchParams({ customer: studio, make, modelFamily: model.split(" ")[0], zoomType: "fullscreen", angle, width: "1600" });
    if (year) params.set("modelYear", year);
    return NextResponse.redirect(`https://cdn.imagin.studio/getImage?${params}`, { status: 302, headers: { "Cache-Control": "public, max-age=604800, immutable" } });
  }

  const key = `${make}|${model}|${year}`.toLowerCase();
  if ((provisional.get(key) ?? Infinity) < Date.now()) { found.delete(key); provisional.delete(key); }
  if (!found.has(key)) {
    try {
      // The model year first, from Commons; then the model's lead photo from Wikipedia.
      const look = async () => {
        if (year) {
          try {
            const exact = await commons(make, model, Number(year));
            if (exact) return exact;
          } catch (e) {
            if (!(e instanceof Busy)) throw e;
            provisional.set(key, Date.now() + 10 * 60_000); // try the model year again in ten minutes
          }
        }
        return wikipedia(make, model);
      };
      if (!pending.has(key)) pending.set(key, look().finally(() => pending.delete(key)));
      found.set(key, await pending.get(key)!);
    } catch {
      return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  const src = found.get(key);
  if (!src) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "public, max-age=86400" } });
  if (wantsCredit || wantsPage) {
    try {
      const credit = await creditFor(src);
      return wantsPage ? NextResponse.redirect(credit.page, 302) : NextResponse.json(credit, { headers: { "Cache-Control": "public, max-age=604800" } });
    } catch {
      return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  // Browsers and Vercel's edge keep the answer for a week, then look again (so new model-year photos appear by themselves).
  const keep = provisional.has(key) ? "public, max-age=3600" : "public, max-age=604800, s-maxage=604800, stale-while-revalidate=2592000";
  return NextResponse.redirect(src, { status: 302, headers: { "Cache-Control": keep } });
}
