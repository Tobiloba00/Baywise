import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CarPhoto, PhotoCredit } from "@/components/car-photo";
import { FormDialog } from "@/components/form-dialog";
import { Facts, Panel, Plate, SectionNav, StageBadge, StageSteps, TagHeader } from "@/components/ui";
import { clock, due, longDate, miles, stageName } from "@/lib/format";
import { tidyPhone } from "@/lib/phone";
import { firstName } from "@/lib/messages";
import { CallButton, TextCustomer } from "@/components/text-customer";
import { totals } from "@/lib/money";
import { getMissedCharges } from "@/lib/records";
import { MissedCharges } from "./missed-charges";
import { carName, getInspection, listInspectionTemplates, getOrder, getOrderEvents, getTemplates, getWork, getWorkLog, listStaff, listStock, shopContext } from "@/lib/records";
import type { Stage } from "@/lib/types";
import { updateOrder } from "../../actions";
import { EstimateCard } from "./estimate-card";
import { InvoicePanel } from "./invoice-panel";
import { InspectionPanel } from "./inspection-panel";
import { Jobs } from "./jobs";
import { WorkLog } from "./work-log";
import { StageSelect } from "./stage-select";

export const metadata: Metadata = { title: "Repair order" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { desk, today, shop } = await shopContext();
  const order = await getOrder((await params).id);
  if (!order) notFound();
  const [staff, work, stock, log, templates, history, inspection, checklists] = await Promise.all([desk ? listStaff() : [], getWork(order.id), listStock(), getWorkLog(order.id), desk ? getTemplates() : null, desk ? getOrderEvents(order.id) : [], getInspection(order.id), listInspectionTemplates()]);
  const missed = desk && order.stage !== "closed" ? await getMissedCharges(order.id, work.jobs) : [];
  const tally = (s: string) => inspection?.items.filter((i) => i.status === s).length ?? 0;
  const inspected = inspection && { needsWork: tally("needs_work"), watch: tally("watch"), good: tally("good"), open: inspection.items.filter((i) => !i.status).length };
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
            {desk && customer?.phone && templates && (
              <>
                <CallButton phone={customer.phone} />
                <TextCustomer
                  phone={customer.phone}
                  name={customer.name}
                  orderId={order.id}
                  kinds={["estimate", "ready", "invoice", "blank"]}
                  start={order.stage === "ready" ? "ready" : work.invoices.length > 0 ? "invoice" : "estimate"}
                  templates={templates}
                  values={{ firstName: firstName(customer.name), shop: shop.name, shopPhone: tidyPhone(shop.phone), car: carName(vehicle) }}
                />
              </>
            )}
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

      <SectionNav items={[["#inspection", "Inspection"], ["#jobs", "Jobs"], ["#worklog", "Work log"], ["#notes", "Notes"], ...(desk ? ([["#invoice", "Invoice"]] as [string, string][]) : [])]} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-6">
          {missed.length > 0 && <MissedCharges orderId={order.id} suggestions={missed} />}
          <div id="inspection" className="scroll-mt-32"><InspectionPanel orderId={order.id} templates={checklists.map((t) => ({ id: t.id, name: t.name }))} summary={inspected} closed={order.stage === "closed"} /></div>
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
                ["Phone", customer.phone ? tidyPhone(customer.phone) : "None"],
                ["Prefers", customer.contact],
              ]} />
            </Panel>
          )}
          {desk && (
            <Panel title="History">
              {history.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted">Nothing yet. Each time someone opens a prefilled text or copies one, a line shows here.</p>
              ) : (
                <ol className="divide-y divide-line text-sm">
                  {history.map((e) => (
                    <li key={e.id} className="px-4 py-3">
                      <p className="font-medium">{e.detail}</p>
                      <p className="mt-0.5 text-xs text-muted">{e.by || "Someone"}, {longDate(e.at.slice(0, 10))} at {clock(e.at.slice(11, 16))}. Baywise can&rsquo;t tell whether it was sent.</p>
                    </li>
                  ))}
                </ol>
              )}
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
