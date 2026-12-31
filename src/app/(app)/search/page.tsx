import type { Metadata } from "next";
import { tidyPhone } from "@/lib/phone";
import Link from "next/link";
import { CarPhoto } from "@/components/car-photo";
import { EmptyState, PageHeader, Plate, StageBadge } from "@/components/ui";
import { due } from "@/lib/format";
import { carName, listCustomers, listOrders, shopContext } from "@/lib/records";

export const metadata: Metadata = { title: "Search" };

const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");

/** One search across what the signed-in person may see: orders always, customers and their cars for the front desk. */
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { desk, today } = await shopContext();
  const q = ((await searchParams).q ?? "").trim();
  const key = norm(q);
  const [orders, customers] = key ? await Promise.all([listOrders(), desk ? listCustomers() : []]) : [[], []];
  const hit = (...parts: (string | number | null | undefined)[]) => parts.some((p) => p != null && norm(String(p)).includes(key));
  const foundOrders = orders.filter((o) => hit(o.number, o.customer?.name, o.customer?.phone, o.vehicle.plate, o.vehicle.vin, carName(o.vehicle), o.concern)).slice(0, 25);
  const foundCustomers = customers.filter((c) => hit(c.name, c.phone, c.email, ...c.cars.flatMap((v) => [v.plate, v.vin, carName(v)]))).slice(0, 25);

  return (
    <>
      <PageHeader title="Search" meta={q ? `Results for "${q}"` : "Find a customer, car or repair order."} />
      <form action="/search" role="search" className="mb-8 max-w-xl lg:hidden">
        <input name="q" type="search" defaultValue={q} aria-label="Search everything" placeholder="Name, plate, VIN, phone or order number" className="input rounded-full" />
      </form>
      {!q ? null : foundOrders.length + foundCustomers.length === 0 ? (
        <div className="panel"><EmptyState title="Nothing matches">Try part of a plate, the last four of a phone number, or an order number.</EmptyState></div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
          <section className="panel overflow-hidden">
            <h2 className="border-b border-line px-6 py-4 text-[1.625rem]">Repair orders <span className="font-sans text-base font-medium text-muted">{foundOrders.length}</span></h2>
            {foundOrders.length === 0 ? <p className="px-6 py-5 text-sm text-muted">No orders match.</p> : (
              <ul className="divide-y divide-line">
                {foundOrders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4 px-6 py-4 hover:bg-sunken">
                      <CarPhoto car={o.vehicle} className="h-14 w-24 shrink-0" rounded="rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-display text-2xl leading-none font-extrabold">{carName(o.vehicle)}</span>
                        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted"><span className="ro">#{o.number}</span><Plate>{o.vehicle.plate}</Plate>{o.customer?.name}</span>
                      </span>
                      <span className="shrink-0 text-right"><StageBadge stage={o.stage} /><span className="mt-1.5 block text-xs text-muted">{o.stage === "closed" ? "Closed" : `Due ${due(o.promised, today)}`}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {desk && (
            <section className="panel overflow-hidden">
              <h2 className="border-b border-line px-6 py-4 text-[1.625rem]">Customers <span className="font-sans text-base font-medium text-muted">{foundCustomers.length}</span></h2>
              {foundCustomers.length === 0 ? <p className="px-6 py-5 text-sm text-muted">No customers match.</p> : (
                <ul className="divide-y divide-line">
                  {foundCustomers.map((c) => (
                    <li key={c.id}>
                      <Link href={`/customers/${c.id}`} className="block px-6 py-4 hover:bg-sunken">
                        <span className="block font-semibold">{c.name}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">{c.phone ? tidyPhone(c.phone) : ""}{c.cars.map((v) => <span key={v.id} className="inline-flex items-center gap-1.5">{carName(v)}<Plate>{v.plate}</Plate></span>)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}
