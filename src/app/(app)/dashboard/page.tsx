import type { Metadata } from "next";
import Link from "next/link";
import { Bays } from "@/components/bays";
import { EmptyState, PageHeader, Panel, StageBadge } from "@/components/ui";
import { clock, dayName, due } from "@/lib/format";
import { carName, listOrders, shopContext, type Order } from "@/lib/records";
import { NewOrder } from "../new-order";

export const metadata: Metadata = { title: "Today" };

export default async function Dashboard() {
  const { desk, now, today } = await shopContext();
  const open = (await listOrders({ open: true })).sort((a, b) => a.promised.localeCompare(b.promised));
  const late = (o: Order) => o.stage !== "ready" && o.promised < now;
  const promised = open.filter((o) => o.promised.startsWith(today) || late(o));
  const attention = open.filter((o) => ["approval", "parts", "ready", "estimate"].includes(o.stage));
  const who = (o: Order) => o.customer?.name ?? o.concern;

  const figures = [
    { label: "Open repair orders", value: open.length, href: "/orders" },
    { label: "Awaiting approval", value: open.filter((o) => o.stage === "approval").length, href: "/board" },
    { label: "Ready for pickup", value: open.filter((o) => o.stage === "ready").length, href: "/board" },
    { label: "Late", value: open.filter(late).length, href: "/board" },
  ];

  return (
    <>
      <PageHeader title={dayName(today)} meta={`${open.length} ${open.length === 1 ? "car" : "cars"} open`}>
        {desk && <NewOrder today={today} />}
      </PageHeader>

      <div className="panel mb-6 grid grid-cols-2 lg:grid-cols-4">
        {figures.map((f, i) => (
          <Link key={f.label} href={f.href} className={`px-4 py-3 hover:bg-sunken ${i % 2 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
            <span className="block text-sm text-muted">{f.label}</span>
            <span className="text-3xl font-black tabular-nums">{f.value}</span>
          </Link>
        ))}
      </div>

      {/* A technician only sees their own cars, so a floor plan would call full bays free. */}
      {desk && (
        <section aria-label="In the bays" className="mb-6">
          <Bays
            bays={[1, 2, 3, 4].map((bay) => {
              const order = open.find((o) => o.bay === bay);
              return { bay, car: order && { vehicle: carName(order.vehicle), who: order.tech?.name ?? null, href: `/orders/${order.id}` } };
            })}
          />
        </section>
      )}

      {open.length === 0 ? (
        <div className="panel">
          <EmptyState title={desk ? "No open repair orders" : "Nothing is assigned to you"}>
            {desk ? "Add a customer and their vehicle, then open a repair order. The day fills in from there." : "Jobs show here when the front desk gives you one."}
          </EmptyState>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
          <Panel title="Needs your attention">
            {attention.length === 0 ? (
              <EmptyState title="Nothing is stuck">Every open car is approved or being worked on.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {attention.map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-sunken">
                      <span className="min-w-0">
                        <span className="block font-medium">{who(o)}</span>
                        <span className="block text-sm text-muted">#{o.number}, {carName(o.vehicle)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <StageBadge stage={o.stage} />
                        <span className="mt-1 block text-xs text-muted">Due {due(o.promised, today).replace(/^T/, "t")}</span>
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
                    <Link href={`/orders/${o.id}`} className="flex gap-3 px-4 py-3 text-sm hover:bg-sunken">
                      <span className={`w-20 shrink-0 font-semibold tabular-nums ${late(o) ? "text-bad" : ""}`}>
                        {o.promised.startsWith(today) ? clock(o.promised.slice(11)) : due(o.promised, today).replace(/,? \d+:\d+ [AP]M$/, "")}
                        {late(o) && <span className="block">Late</span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{carName(o.vehicle)}</span>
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
