/* eslint-disable @typescript-eslint/no-explicit-any -- raw JSON from a database function, narrowed field by field below */
import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { anonClient } from "@/lib/supabase/anon";
import { Booking, ShopBand, type BookingPage } from "./booking";

export const metadata: Metadata = { title: "Book a visit", robots: { index: false, follow: false } };

/** Only the fields the owner chose to show reach the page. */
function pageView(raw: any): BookingPage | null {
  if (!raw || typeof raw.name !== "string") return null;
  return {
    name: raw.name,
    phone: typeof raw.phone === "string" && raw.phone ? raw.phone : null,
    address: typeof raw.address === "string" && raw.address ? raw.address : null,
    today: String(raw.today),
    lastDay: String(raw.lastDay),
    openDays: (raw.openDays ?? []).map(Number),
    services: (raw.services ?? []).map((s: any) => ({ index: Number(s.index), name: String(s.name), minutes: Number(s.minutes), ...(typeof s.priceCents === "number" ? { priceCents: s.priceCents } : {}) })),
  };
}

async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clean = slug.toLowerCase();
  const { data } = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(clean) ? await anonClient().rpc("booking_page", { shop_slug: clean }) : { data: null };
  const page = pageView(data);
  if (!page) {
    return (
      <div className="px-4 py-16">
        <h1 className="text-[2.25rem] leading-none">Online booking isn&rsquo;t open</h1>
        <p className="mt-3 text-muted">This shop is not taking bookings online right now, or the address is wrong. Please call the shop to book.</p>
      </div>
    );
  }
  return (
    <>
      <ShopBand page={page} />
      <div className="px-4 pt-6 sm:px-0">
        <h1 className="sr-only">Book a visit at {page.name}</h1>
        <Booking slug={clean} page={page} />
        <p className="mt-10 text-xs text-muted">Your name, number and car go only to {page.name}, so they can confirm your visit.</p>
      </div>
    </>
  );
}

export default function BookPage(props: { params: Promise<{ slug: string }> }) {
  return (
    <main className="mx-auto max-w-xl pb-16 sm:px-4 sm:pt-6">
      <Suspense fallback={<div className="px-4 py-10"><Skeleton rows={5} /></div>}>
        <Page {...props} />
      </Suspense>
    </main>
  );
}
