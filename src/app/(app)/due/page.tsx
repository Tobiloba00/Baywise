import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Suspense } from "react";
import { CarPhoto } from "@/components/car-photo";
import { CallButton } from "@/components/text-customer";
import { Badge, EmptyState, PageHeader, Plate, Skeleton } from "@/components/ui";
import { longDate, shortDate } from "@/lib/format";
import { firstName } from "@/lib/messages";
import { tidyPhone } from "@/lib/phone";
import { carName, getBookingSettings, getDueList, getTemplates, shopContext } from "@/lib/records";
import { Remind } from "./remind";

export const metadata: Metadata = { title: "Due soon" };

const miles = (n: number) => `${n.toLocaleString("en-US")} mi`;

async function List() {
  const { desk, shop, today } = await shopContext();
  if (!desk) return <p className="panel p-6">Service reminders are handled by the front desk.</p>;
  const [{ rows }, templates, booking, list] = await Promise.all([getDueList(), getTemplates(), getBookingSettings(), headers()]);
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? `${list.get("x-forwarded-proto") ?? "http"}://${list.get("host") ?? "localhost:3000"}`;
  const bookLink = booking?.enabled ? `${origin}/book/${booking.slug}` : undefined;
  // Without a booking page, the "book online" part of the wording is left out rather than showing a blank.
  const template = bookLink ? templates.service : templates.service.replace(/\s*(or )?book online:?\s*\{book link\}/i, ".").replace(/\.\.$/, ".");

  return (
    <>
      <PageHeader title="Due soon" meta="Cars whose next service is near, from their last visits here. Baywise sends nothing; you text or call.">
        <Link href="/settings#intervals" className="btn btn-quiet">Service intervals</Link>
      </PageHeader>
      {rows.length === 0 ? (
        <div className="panel"><EmptyState art="planner" title="Nothing due in the next 30 days">Cars show up here when an oil change, rotation or other service from your intervals comes due. Cars seen in the last 30 days, in the shop now or booked in are left out.</EmptyState></div>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const when = r.due.byMiles && r.due.dueMiles ? `Due at ${miles(r.due.dueMiles)}` : r.due.overdue ? `Overdue since ${shortDate(r.due.dueOn)}` : `Due ${shortDate(r.due.dueOn)}`;
            return (
              <li key={`${r.vehicleId}-${r.due.service}`} data-due-row className={`flex flex-wrap items-center gap-4 rounded-3xl border bg-surface p-4 shadow-[var(--shadow-card)] ${r.reminded ? "border-line opacity-80" : "border-line-strong"}`}>
                <Link href={`/vehicles/${r.vehicleId}`} className="shrink-0"><CarPhoto car={r.car} className="h-16 w-24" rounded="rounded-2xl" /></Link>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="flex flex-wrap items-center gap-2 font-semibold"><Link href={`/vehicles/${r.vehicleId}`} className="hover:underline">{carName(r.car)}</Link><Plate>{r.car.plate}</Plate></p>
                  <p className="text-sm text-muted"><Link href={`/customers/${r.customer.id}`} className="hover:underline">{r.customer.name}</Link>{r.customer.phone ? `, ${tidyPhone(r.customer.phone)}` : ", no phone on file"}</p>
                </div>
                <div className="min-w-0 basis-56">
                  <p className="font-display text-xl leading-tight font-extrabold">{r.due.service}</p>
                  <p className={`text-sm font-medium ${r.due.overdue ? "text-bad-strong" : "text-accent-strong"}`}>{when}</p>
                  <p className="text-xs text-muted">Last done {longDate(r.due.lastOn)}{r.due.lastMiles ? ` at ${miles(r.due.lastMiles)}` : ""}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                  {r.reminded && <Badge tone="ok">Reminded on {shortDate(r.reminded)}</Badge>}
                  {r.customer.phone && (
                    <>
                      <Remind phone={r.customer.phone} name={r.customer.name} template={template} vehicleId={r.vehicleId} service={r.due.service} due={r.due.dueOn} reminded={r.reminded}
                        values={{ firstName: firstName(r.customer.name), shop: shop.name, shopPhone: tidyPhone(shop.phone), car: carName(r.car), service: r.due.service.toLowerCase(), bookLink }} />
                      <CallButton phone={r.customer.phone} />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-xs text-muted">As of {longDate(today)}. A row is marked Reminded once you open or copy its text; Baywise can&rsquo;t tell whether it was sent.</p>
    </>
  );
}

export default function DuePage() {
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <List />
    </Suspense>
  );
}
