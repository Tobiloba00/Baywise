import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui";
import { longDate } from "@/lib/format";
import { carName, getInspection, getOrder, shopContext } from "@/lib/records";
import { InspectionForm } from "./inspection-form";

export const metadata: Metadata = { title: "Inspection" };

export default async function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  const { desk, shop } = await shopContext();
  const order = await getOrder((await params).id);
  if (!order) notFound();
  const inspection = await getInspection(order.id);
  if (!inspection) redirect(`/orders/${order.id}`);
  const closed = order.stage === "closed";
  const sections = [...Map.groupBy(inspection.items, (i) => i.section)];
  const count = (s: string) => inspection.items.filter((i) => i.status === s).length;
  const open = inspection.items.filter((i) => !i.status).length;
  const flagged = inspection.items.filter((i) => i.status === "needs_work" || i.status === "watch");

  return (
    <>
      <div className="mb-5">
        <Link href={`/orders/${order.id}`} className="mb-2 inline-flex min-h-8 items-center text-sm font-medium text-muted hover:text-ink">
          <span aria-hidden="true" className="mr-1.5">&larr;</span>Repair order #{order.number}
        </Link>
        <h1 className="text-[2.5rem] leading-[0.95] lg:text-[3.5rem]">{inspection.name}</h1>
        <p className="mt-2 text-muted">{carName(order.vehicle)}{order.vehicle.plate ? `, ${order.vehicle.plate}` : ""}. Started by {inspection.startedBy || "staff"} on {longDate(inspection.startedAt.slice(0, 10))}.</p>
      </div>

      {/* What the desk needs first: how much needs work, how much to keep an eye on. */}
      <div className="sticky top-2 z-10 mb-6 rounded-3xl border border-line bg-surface/95 p-4 shadow-[var(--shadow-card)] backdrop-blur-sm lg:top-24">
        <dl className="grid grid-cols-4 gap-2 text-center">
          {([["Needs work", count("needs_work"), "text-bad-strong"], ["Watch", count("watch"), "text-accent-strong"], ["Good", count("good"), "text-ok-strong"], ["Not checked", open, "text-muted"]] as const).map(([label, n, tone]) => (
            <div key={label}>
              <dd className={`font-display text-[2rem] leading-none font-extrabold tabular-nums ${tone}`}>{n}</dd>
              <dt className="mt-1 text-xs font-medium text-muted">{label}</dt>
            </div>
          ))}
        </dl>
        {closed && <p className="mt-3 border-t border-line pt-3 text-sm text-muted">This order is closed, so the inspection is locked.</p>}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <InspectionForm sections={sections} shopId={shop.id} orderId={order.id} desk={desk} closed={closed} />
        {desk && (
          <aside className="space-y-3 lg:sticky lg:top-48">
            <h2 className="text-[1.6rem] leading-none">For the estimate</h2>
            {flagged.length === 0 ? (
              <p className="text-sm text-muted">Nothing marked Needs work or Watch yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {flagged.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-3 rounded-2xl bg-sunken px-3 py-2.5">
                    <span className="min-w-0"><span className="block font-medium">{i.name}</span>{i.note && <span className="block text-muted">{i.note}</span>}</span>
                    <span className="shrink-0">{i.jobId ? <Badge tone="neutral">On estimate</Badge> : i.status === "needs_work" ? <Badge tone="bad">Needs work</Badge> : <Badge tone="accent">Watch</Badge>}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted">Tap Add to estimate on an item to make it a job. You add the parts and prices on the repair order. The customer sees the checked items, notes and photos on their link.</p>
          </aside>
        )}
      </div>
    </>
  );
}
