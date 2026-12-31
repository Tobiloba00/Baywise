/* eslint-disable @typescript-eslint/no-explicit-any -- raw JSON from a database function, narrowed field by field below */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, Phone } from "lucide-react";
import { CarPhoto } from "@/components/car-photo";
import { Skeleton } from "@/components/ui";
import { nextServices, type Interval, type PastWork } from "@/lib/due";
import { longDate, shortDate } from "@/lib/format";
import { phoneLink, tidyPhone } from "@/lib/phone";
import { anonClient } from "@/lib/supabase/anon";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Your car", robots: { index: false, follow: false } };

const miles = (n: number) => `${n.toLocaleString("en-US")} mi`;

async function CarFile({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data, error } = await anonClient().rpc("customer_car", { link_token: token });
  if (error) throw new Error("Could not load your car.");
  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <h1 className="text-[2.25rem] leading-none">This link no longer works</h1>
        <p className="mt-3 text-muted">It may have expired. Please call the shop and they will send a fresh one.</p>
      </div>
    );
  }
  // Only these fields reach the page.
  const shop = { name: String(data.shop?.name ?? ""), phone: String(data.shop?.phone ?? ""), address: data.shop?.address ? String(data.shop.address) : "" };
  const car = { year: Number(data.vehicle.year), make: String(data.vehicle.make), model: String(data.vehicle.model), trim: String(data.vehicle.trim ?? ""), mileage: Number(data.vehicle.mileage) || 0 };
  const visits = (data.visits as any[]).map((v) => ({ number: Number(v.number), date: String(v.date), mileage: Number(v.mileage) || 0, concern: String(v.concern ?? ""), open: v.stage !== "closed", work: (v.work as any[]).map((w) => ({ title: String(w.title), note: String(w.note ?? "") })) }));
  const intervals: Interval[] = (data.intervals as any[]).map((i) => ({ name: String(i.name), match: String(i.match), months: i.months ?? null, miles: i.miles ?? null }));
  const work: PastWork[] = visits.flatMap((v) => v.work.map((w) => ({ title: w.title, date: v.date, mileage: v.mileage })));
  const today = String(data.today);
  const due = nextServices(work, intervals, car.mileage).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const name = `${car.year} ${car.make} ${car.model}`;
  const phone = tidyPhone(shop.phone);

  return (
    <div className="mx-auto max-w-2xl pb-16 sm:px-4 sm:pt-6 print:max-w-none print:p-0">
      <header className="bg-chrome px-5 pt-6 pb-5 text-surface sm:rounded-3xl print:bg-transparent print:px-0 print:text-ink">
        <p className="font-display text-[2rem] leading-none font-extrabold">{shop.name}</p>
        <p className="mt-2 text-sm text-surface/80 print:text-muted">{[shop.address, phone].filter(Boolean).join(", ")}</p>
      </header>

      <div className="px-4 pt-6 sm:px-0">
        <div className="no-print mb-4 flex flex-wrap gap-2">
          <Link href={`/a/${token}`} className="btn btn-quiet -ml-3"><span aria-hidden="true">&larr;</span> Back to your estimate</Link>
        </div>
        <p className="text-sm text-muted">{data.firstName ? `${data.firstName}'s car` : "Your car"}</p>
        <h1 className="mt-1 text-[2.5rem] leading-[0.95] font-extrabold">{name}</h1>
        <p className="mt-2 text-muted">{car.trim && `${car.trim}, `}{car.mileage ? `${miles(car.mileage)} at the last visit` : ""}</p>
        <CarPhoto car={car} priority className="no-print mt-5 aspect-[16/9] w-full shadow-[var(--shadow-float)]" rounded="rounded-3xl" />

        <div className="no-print mt-5 flex flex-wrap gap-2">
          {data.bookSlug && <Link href={`/book/${encodeURIComponent(String(data.bookSlug))}`} className="btn btn-primary"><CalendarPlus size={16} aria-hidden="true" />Book a visit</Link>}
          {phone && <a href={`tel:${phoneLink(shop.phone)}`} className="btn btn-secondary"><Phone size={16} aria-hidden="true" />Call the shop</a>}
          <PrintButton name={`${name} history`} />
        </div>

        <section aria-labelledby="next" className="mt-8">
          <h2 id="next" className="text-[1.9rem] leading-none">Next service</h2>
          {due.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nothing on record yet to work out what is due. Ask the shop at your next visit.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line rounded-3xl border border-line bg-surface shadow-[var(--shadow-card)] print:shadow-none">
              {due.map((d) => {
                const late = d.dueOn < today || d.byMiles;
                return (
                  <li key={d.service} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
                    <span className="font-semibold">{d.service}</span>
                    <span className={`text-sm ${late ? "font-semibold text-bad-strong" : "text-muted"}`}>
                      {late ? "Due now" : d.dueOn === "9999-12-31" ? "" : `Due by ${shortDate(d.dueOn)}`}{d.dueMiles ? `${late || d.dueOn !== "9999-12-31" ? " or " : "Due at "}${miles(d.dueMiles)}` : ""}
                    </span>
                    <span className="basis-full text-xs text-muted">Last done {longDate(d.lastOn)}{d.lastMiles ? ` at ${miles(d.lastMiles)}` : ""}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-2 text-xs text-muted">Worked out from the visits below and the shop&rsquo;s usual service intervals. Your owner&rsquo;s manual may differ.</p>
        </section>

        <section aria-labelledby="visits" className="mt-8">
          <h2 id="visits" className="text-[1.9rem] leading-none">Visits</h2>
          <ol className="mt-3 space-y-3">
            {visits.map((v) => (
              <li key={v.number} className="rounded-3xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] print:break-inside-avoid print:shadow-none">
                <p className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-display text-xl font-extrabold">{longDate(v.date)}</span>
                  <span className="text-sm text-muted">#{v.number}{v.mileage ? `, ${miles(v.mileage)}` : ""}{v.open ? ", in progress" : ""}</span>
                </p>
                {v.concern && <p className="mt-1 text-sm text-muted">You told us: {v.concern}</p>}
                {v.work.length > 0 ? (
                  <ul className="mt-2 space-y-1 text-sm">
                    {v.work.map((w, i) => <li key={i}><span className="font-medium">{w.title}</span>{w.note && <span className="text-muted">. {w.note}</span>}</li>)}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">No approved work on this visit.</p>
                )}
              </li>
            ))}
          </ol>
        </section>
        <p className="mt-8 text-xs text-muted">Your visits with {shop.name} for this car. Printed {longDate(today)}.</p>
      </div>
    </div>
  );
}

export default function CarPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-10"><Skeleton rows={5} /></div>}>
      <CarFile params={params} />
    </Suspense>
  );
}
