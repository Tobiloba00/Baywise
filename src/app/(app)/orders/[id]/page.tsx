import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CarPhoto, PhotoCredit } from "@/components/car-photo";
import { FormDialog } from "@/components/form-dialog";
import { Facts, Panel, Plate, SectionNav, StageBadge, StageSteps, TagHeader } from "@/components/ui";
import { due, longDate, miles, stageName } from "@/lib/format";
import { phoneLink } from "@/lib/phone";
import { totals } from "@/lib/money";
import { carName, getOrder, getWork, getWorkLog, listStaff, listStock, shopContext } from "@/lib/records";
import type { Stage } from "@/lib/types";
import { updateOrder } from "../../actions";
import { EstimateCard } from "./estimate-card";
import { InvoicePanel } from "./invoice-panel";
import { Jobs } from "./jobs";
import { WorkLog } from "./work-log";
import { StageSelect } from "./stage-select";

export const metadata: Metadata = { title: "Repair order" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { desk, today, shop } = await shopContext();
  const order = await getOrder((await params).id);
  if (!order) notFound();
  const [staff, work, stock, log] = await Promise.all([desk ? listStaff() : [], getWork(order.id), listStock(), getWorkLog(order.id)]);
  const parts = stock.filter((p) => p.onHand > 0).map((p) => ({ value: p.id, label: `${p.name}${p.sku ? ` (${p.sku})` : ""}, ${p.onHand} on hand` }));
  const pendingJobs = work.jobs.filter((j) => j.approval === "pending" && !j.invoiceId).map((j) => ({ id: j.id, title: j.title }));
  const { customer, vehicle } = order;
  const canMove = desk || ["approved", "in_progress", "parts", "ready"].includes(order.stage);
  const choices: Stage[] = desk ? (Object.keys(stageName) as Stage[]) : ["in_progress", "parts", "ready"];
  const ready = totals(work.jobs.filter((j) => j.approval === "approved" && !j.invoiceId), shop).subtotal;
  const waiting = totals(work.jobs.filter((j) => j.approval === "pending"), shop).subtotal;
  const finished = order.stage === "ready" || order.stage === "closed";

  return (
    <>
      <TagHeader
        back={{ href: "/orders", label: "Repair orders" }}
        kicker={`Repair order #${order.number}`}
        title={carName(vehicle)}
        media={
          <div>
          <Link href={`/vehicles/${vehicle.id}`} className="group relative block">
            <CarPhoto car={vehicle} priority className="aspect-[16/10] w-full transition-transform duration-500 group-hover:scale-[1.01]" />
            <span className="absolute bottom-3 left-3 inline-flex min-h-9 items-center gap-2 rounded-full bg-surface/95 px-4 text-sm font-semibold text-ink shadow-[var(--shadow-card)] transition-transform group-hover:-translate-y-0.5">Car history, repairs and maintenance <span aria-hidden="true">&rarr;</span></span>
          </Link>
          {!vehicle.photo_path && <PhotoCredit car={vehicle} className="mt-2 text-muted" />}
          </div>
        }
        actions={
          <>
            {desk && (ready > 0
              ? <Link href={`/orders/${order.id}/invoice?n=draft`} className="btn btn-secondary">Invoice</Link>
              : work.invoices.length > 0
                ? <Link href={`/orders/${order.id}/invoice`} className="btn btn-secondary">Invoice</Link>
                : <a href="#invoice" aria-disabled="true" title="Nothing is approved yet" className="btn btn-secondary opacity-50"><span>Invoice</span><span className="sr-only"> (disabled). Nothing is approved yet.</span></a>)}
            {canMove && <StageSelect id={order.id} stage={order.stage} choices={choices} />}
        {desk && (
          <FormDialog
            trigger="Edit job"
            title={`Edit order #${order.number}`}
            action={updateOrder.bind(null, order.id)}
            fields={[
              { name: "tech", label: "Technician", value: order.tech?.id ?? "", options: [{ value: "", label: "Unassigned" }, ...staff.map((m) => ({ value: m.id, label: m.name }))] },
              { name: "bay", label: "Bay", value: String(order.bay ?? ""), options: [{ value: "", label: "No bay" }, ...(finished ? [] : [1, 2, 3, 4].map((n) => ({ value: String(n), label: `Bay ${n}` })))] },
              { name: "date", label: "Promised date", type: "date", value: order.promised.slice(0, 10) },
              { name: "time", label: "Promised time", type: "time", value: order.promised.slice(11) },
              { name: "concern", label: "Customer concern", type: "textarea", value: order.concern },
              { name: "hold", label: "What is holding it", value: order.holdNote, optional: true, placeholder: "Shown on the job board" },
              { name: "internal", label: "Internal note", type: "textarea", value: order.internalNote, optional: true },
            ]}
          />
        )}
          </>
        }
      >
        <StageBadge stage={order.stage} />
        {vehicle.plate && <Plate>{vehicle.plate}</Plate>}
        <span>Promised {due(order.promised, today).replace(/^T/, "t")}</span>
        {customer && <span>for <Link href={`/customers/${customer.id}`} className="link">{customer.name}</Link></span>}
        <div className="mt-2 w-full min-w-0 basis-full"><StageSteps stage={order.stage} /></div>
      </TagHeader>

      <SectionNav items={[["#jobs", "Jobs"], ["#worklog", "Work log"], ["#notes", "Notes"], ...(desk ? ([["#invoice", "Invoice"]] as [string, string][]) : [])]} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-6">
          <div id="jobs" className="scroll-mt-32"><Jobs parts={parts} orderId={order.id} jobs={work.jobs} rules={shop} desk={desk} closed={order.stage === "closed"} link={work.link} invoiceCount={work.invoices.length} /></div>
          <div id="worklog" className="scroll-mt-32"><WorkLog orderId={order.id} entries={log} stock={stock} jobs={pendingJobs} desk={desk} closed={order.stage === "closed"} unapproved={!work.jobs.some((j) => j.approval === "approved")} /></div>
          <div id="notes" className="scroll-mt-32 space-y-6">
          <Panel title="Customer concern">
            <p className="px-4 py-3">{order.concern}</p>
          </Panel>
          {order.holdNote && (
            <Panel title="What is holding it">
              <p className="px-4 py-3">{order.holdNote}</p>
            </Panel>
          )}
          <Panel title="Shop notes">
            <Facts items={[["Technician", order.tech?.name ?? "Unassigned"], ["Bay", order.bay ?? "None"], ["Opened", longDate(order.openedOn)]]} />
            {order.internalNote && <p className="border-t border-line px-4 py-3 text-sm">{order.internalNote}<span className="mt-1 block text-xs text-muted">Internal. Customers never see this.</span></p>}
          </Panel>
          </div>
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 lg:grid-cols-1">
          {desk && work.jobs.length > 0 && (
            <div className="md:col-span-2 lg:col-span-1">
              <EstimateCard list={work.jobs} rules={shop} showProfit />
            </div>
          )}
          {desk && (
            <div className="md:col-span-2 lg:col-span-1">
              <InvoicePanel
                orderId={order.id}
                invoices={work.invoices.map((i) => ({ number: i.number, kind: i.kind, total: i.total, paid: i.paid }))}
                readyCents={ready}
                waitingCents={waiting}
                closed={order.stage === "closed"}
                shopName={shop.name}
                car={carName(vehicle)}
                customer={customer && { name: customer.name, phone: customer.phone, email: customer.email }}
              />
            </div>
          )}
          {customer && (
            <Panel title="Customer" action={<Link href={`/customers/${customer.id}`} className="link text-sm">Open</Link>}>
              <Facts items={[
                ["Name", customer.name],
                ["Phone", customer.phone ? <span key="p" className="flex flex-wrap items-center gap-2"><a href={`tel:${phoneLink(customer.phone)}`} className="link">{customer.phone}</a>{customer.contact === "Text" && <a href={`sms:${phoneLink(customer.phone)}`} className="link">Text</a>}</span> : "None"],
                ["Prefers", customer.contact],
              ]} />
            </Panel>
          )}
          <Panel title="Vehicle" action={<Link href={`/vehicles/${vehicle.id}`} className="link text-sm">History</Link>}>
            <Facts items={[["Plate", vehicle.plate || "None"], ["VIN", vehicle.vin || "None"], ["Mileage in", miles(order.mileageIn)]]} />
          </Panel>
        </div>
      </div>
    </>
  );
}
