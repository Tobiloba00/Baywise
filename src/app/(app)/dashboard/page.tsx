import type { Metadata } from "next";
import Link from "next/link";
import { Bays } from "@/components/bays";
import { GettingStarted } from "@/components/getting-started";
import { SampleShopButton } from "@/components/sample-shop-button";
import { EmptyState, PageHeader, Panel, Plate, StageBadge } from "@/components/ui";
import { clock, dayName, due } from "@/lib/format";
import { carName, listCustomers, listOrders, shopContext, type Order } from "@/lib/records";
import { NewOrder } from "../new-order";

export const metadata: Metadata = { title: "Today" };

export default async function Dashboard() {
  const { desk, role, now, today } = await shopContext();
  const open = (await listOrders({ open: true })).sort((a, b) => a.promised.localeCompare(b.promised));
  const late = (o: Order) => o.stage !== "ready" && o.promised < now;
  const promised = open.filter((o) => o.promised.startsWith(today) || late(o));
  const attention = open.filter((o) => ["approval", "parts", "ready", "estimate"].includes(o.stage));
  const who = (o: Order) => o.customer?.name ?? o.concern;

  const lateCount = open.filter(late).length;
  const figures = [
    { label: "Open orders", value: open.length, href: "/orders", warn: false },
    { label: "Awaiting approval", value: open.filter((o) => o.stage === "approval").length, href: "/board", warn: false },
    { label: "Ready for pickup", value: open.filter((o) => o.stage === "ready").length, href: "/board", warn: false },
    { label: "Late", value: lateCount, href: "/board", warn: lateCount > 0 },
  ];

  // A brand-new shop has nothing to show yet, so show what to do instead.
  const firstRun = desk && open.length === 0 ? await listCustomers() : null;
  const starting = firstRun && firstRun.length === 0;

  return (
    <>
      <PageHeader title={dayName(today)} meta={`${open.length} ${open.length === 1 ? "car" : "cars"} open`}>
        {desk && !starting && <NewOrder today={today} />}
      </PageHeader>

      {firstRun && (
        <GettingStarted
          steps={[
            { title: "Add a customer", hint: "Name and a phone number to reach them.", href: "/customers", done: firstRun.length > 0 },
            { title: "Add their vehicle", hint: "Year, make, model and plate. Ownership history starts here.", href: "/customers", done: firstRun.some((c) => c.cars.length > 0) },
            { title: "Open a repair order", hint: "What they reported and when you promised it back.", href: "/orders", done: false },
          ]}
          extra={role === "owner" && firstRun.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-muted">Just looking around?</p>
              <SampleShopButton />
            </div>
          ) : undefined}
        />
      )}

      {open.length > 0 && (
        <dl className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl bg-chrome text-white lg:grid-cols-4">
          {figures.map((f, i) => (
            <Link
              key={f.label}
              href={f.href}
              className={`group relative block px-5 py-5 transition-colors hover:bg-chrome-2 lg:px-6 ${i % 2 === 1 ? "border-l border-white/10" : ""} ${i > 1 ? "border-t border-white/10 lg:border-t-0" : ""} ${i > 0 ? "lg:border-l lg:border-white/10" : ""}`}
            >
              <dd className={`font-display text-5xl leading-none font-bold tracking-[-0.04em] tabular-nums ${f.warn ? "text-[#ff8a7a]" : ""}`}>{f.value}</dd>
              <dt className="mt-2 text-sm text-white/65">{f.label}</dt>
            </Link>
          ))}
        </dl>
      )}

      {/* A technician only sees their own cars, so a floor plan would call full bays free. */}
      {desk && open.length > 0 && (
        <section aria-label="In the bays" className="mb-6">
          <Bays
            bays={[1, 2, 3, 4].map((bay) => {
              const order = open.find((o) => o.bay === bay);
              return { bay, car: order && { vehicle: carName(order.vehicle), who: order.tech?.name ?? null, href: `/orders/${order.id}` } };
            })}
          />
        </section>
      )}

      {open.length === 0 && !starting && (
        <div className="panel">
          <EmptyState art title={desk ? "No open repair orders" : "Nothing is assigned to you"} action={desk && <NewOrder today={today} />}>
            {desk ? "Open a repair order and the day fills in from there." : "Jobs show here when the front desk gives you one."}
          </EmptyState>
        </div>
      )}

      {open.length > 0 && (
        <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <Panel title="Needs your attention">
            {attention.length === 0 ? (
              <EmptyState title="Nothing is stuck">Every open car is approved or being worked on.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {attention.map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4 px-5 py-3.5 hover:bg-sunken">
                      <span className="min-w-0">
                        <span className="block font-display text-lg leading-snug font-bold tracking-tight">{carName(o.vehicle)}</span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                          <span className="ro">#{o.number}</span>
                          <Plate>{o.vehicle.plate}</Plate>
                          <span>{who(o)}</span>
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <StageBadge stage={o.stage} />
                        <span className="mt-1.5 block text-xs text-muted">Due {due(o.promised, today).replace(/^T/, "t")}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Promised today" action={<Link href="/board" className="link text-sm">Job board</Link>}>
            {promised.length === 0 ? (
              <EmptyState title="No cars are promised today" />
            ) : (
              <ul className="divide-y divide-line">
                {promised.map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex gap-4 px-5 py-3.5 text-sm hover:bg-sunken">
                      <span className={`w-24 shrink-0 font-display text-lg whitespace-nowrap leading-tight font-bold tabular-nums ${late(o) ? "text-bad" : ""}`}>
                        {o.promised.startsWith(today) ? clock(o.promised.slice(11)) : due(o.promised, today).replace(/,? \d+:\d+ [AP]M$/, "")}
                        {late(o) && <span className="block font-sans text-xs font-bold">Late</span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{carName(o.vehicle)}</span>
                        <span className="block text-muted">{who(o)}. {o.tech?.name ?? "No technician"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
