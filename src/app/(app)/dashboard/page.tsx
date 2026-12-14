import type { Metadata } from "next";
import Link from "next/link";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader, Panel, StageBadge } from "@/components/ui";
import { appointments, currentOwner, customerById, invoices, orders, parts, shop, staff, staffById, TODAY, vehicleById, vehicleName, vehicles } from "@/lib/data";
import { clock, dayName, due } from "@/lib/format";
import { money, totals } from "@/lib/money";
import { newOrderFields } from "../new-order";

export const metadata: Metadata = { title: "Today" };

export default function Dashboard() {
  const open = orders.filter((o) => o.stage !== "closed");
  const waiting = open.filter((o) => o.stage === "approval");
  const waitingValue = waiting.reduce((sum, o) => sum + totals(o.jobs.filter((j) => j.approval === "pending"), shop).total, 0);
  const balance = invoices.reduce((sum, i) => sum + totals(i.jobs, shop).total - i.payments.reduce((s, p) => s + p.amountCents, 0), 0);
  const today = appointments.filter((a) => a.date === TODAY);
  const low = parts.filter((p) => p.onHand <= p.reorderAt);
  const bays = [1, 2, 3, 4].map((bay) => ({ bay, order: open.find((o) => o.bay === bay) }));

  const figures = [
    { label: "Open repair orders", value: String(open.length), href: "/orders" },
    { label: "Awaiting approval", value: money(waitingValue), href: "/board" },
    { label: "Ready for pickup", value: String(open.filter((o) => o.stage === "ready").length), href: "/board" },
    { label: "Unpaid balance", value: money(balance), href: "/reports" },
  ];

  return (
    <>
      <PageHeader title={dayName(TODAY)} meta={`${today.length} appointments today`}>
        <FormDialog trigger="New repair order" title="New repair order" submit="Create" variant="primary" fields={newOrderFields(vehicles.map((v) => `${currentOwner(v).name}, ${vehicleName(v)}`))} />
      </PageHeader>

      <div className="panel mb-6 grid grid-cols-2 lg:grid-cols-4">
        {figures.map((f, i) => (
          <Link key={f.label} href={f.href} className={`px-4 py-3 hover:bg-sunken ${i % 2 ? "border-l border-line" : ""} ${i > 1 ? "border-t border-line lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
            <span className="block text-sm text-muted">{f.label}</span>
            <span className="text-2xl font-semibold tabular-nums">{f.value}</span>
          </Link>
        ))}
      </div>

      <Panel title="In the bays" className="mb-6">
        <ul className="grid divide-y divide-line lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {bays.map(({ bay, order }) => (
            <li key={bay}>
              {order ? (
                <Link href={`/orders/${order.id}`} className="flex h-full gap-3 p-4 hover:bg-sunken lg:flex-col">
                  <span className="w-12 shrink-0 text-sm font-semibold text-accent">Bay {bay}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{vehicleName(vehicleById(order.vehicleId))}</span>
                    <span className="block text-sm text-muted">{staffById(order.techId)?.name} · due {due(order.promised)}</span>
                    <span className="mt-2 block"><StageBadge stage={order.stage} /></span>
                  </span>
                </Link>
              ) : (
                <div className="flex h-full gap-3 p-4 lg:flex-col">
                  <span className="w-12 shrink-0 text-sm font-semibold text-muted">Bay {bay}</span>
                  <span className="text-sm text-muted">Open</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <Panel title="Needs your attention">
          <ul className="divide-y divide-line">
            {open.filter((o) => ["approval", "parts", "ready", "estimate"].includes(o.stage)).map((o) => (
              <li key={o.id}>
                <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-sunken">
                  <span className="min-w-0">
                    <span className="block font-medium">{customerById(o.customerId).name}</span>
                    <span className="block text-sm text-muted">#{o.number} · {vehicleName(vehicleById(o.vehicleId))}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <StageBadge stage={o.stage} />
                    <span className="mt-1 block text-xs text-muted">Due {due(o.promised)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-6">
          <Panel title="Today's schedule" action={<Link href="/appointments" className="link text-sm">All</Link>}>
            <ul className="divide-y divide-line">
              {today.map((a) => (
                <li key={a.id} className="flex gap-3 px-4 py-3">
                  <span className="w-20 shrink-0 text-sm font-semibold tabular-nums">{clock(a.time)}</span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium">{customerById(a.customerId).name}</span>
                    <span className="block text-muted">{a.reason} · {staff.find((s) => s.id === a.techId)?.name ?? "Unassigned"}</span>
                  </span>
                  {!a.confirmed && <span><Badge tone="warn">Unconfirmed</Badge></span>}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Low stock" action={<Link href="/inventory" className="link text-sm">Inventory</Link>}>
            <ul className="divide-y divide-line text-sm">
              {low.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 px-4 py-2.5">
                  <span>{p.name}</span>
                  <span className={`shrink-0 font-medium tabular-nums ${p.onHand === 0 ? "text-bad" : "text-warn"}`}>{p.onHand ? `${p.onHand} left` : "Out"}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}
