import type { Metadata } from "next";
import { CarPhoto } from "@/components/car-photo";
import { CallButton, TextCustomer } from "@/components/text-customer";
import { firstName } from "@/lib/messages";
import { phoneLink, tidyPhone } from "@/lib/phone";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormDialog } from "@/components/form-dialog";
import { EmptyState, Facts, PageHeader, Panel, Plate, StageBadge } from "@/components/ui";
import { longDate, miles } from "@/lib/format";
import { carName, getCustomer, getTemplates, listInvoiceNumbers, listOrders } from "@/lib/records";
import { requireMember } from "@/lib/session";
import { addVehicle, updateCustomer } from "../../actions";
import { vehicleFields } from "../../vehicles/fields";
import { customerFields } from "../fields";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { shop } = await requireMember(["owner", "service_writer"]);
  const customer = await getCustomer((await params).id);
  if (!customer) notFound();
  const history = await listOrders({ customerId: customer.id });
  const [invoices, templates] = await Promise.all([listInvoiceNumbers(history.map((o) => o.id)), getTemplates()]);
  const car = customer.cars.find((v) => !v.past);

  return (
    <>
      <PageHeader back={{ href: "/customers", label: "Customers" }} title={customer.name} meta={`Customer since ${longDate(customer.since)}`}>
        <TextCustomer phone={customer.phone} name={customer.name} kinds={car ? ["blank", "ready"] : ["blank"]} templates={templates} values={{ firstName: firstName(customer.name), shop: shop.name, shopPhone: tidyPhone(shop.phone), car: car ? carName(car) : undefined }} />
        <CallButton phone={customer.phone} />
        <FormDialog trigger="Edit" title="Edit customer" action={updateCustomer.bind(null, customer.id)} fields={customerFields(customer)} />
        <FormDialog trigger="Add vehicle" title="Add vehicle" variant="primary" action={addVehicle.bind(null, customer.id)} fields={vehicleFields()} />
      </PageHeader>

      {/* The customer at a glance. */}
      <dl className="figures mb-6 grid-cols-2 lg:grid-cols-4">
        {([["Visits", String(history.length)], ["Open now", String(history.filter((o) => o.stage !== "closed").length)], ["Cars they own", String(customer.cars.filter((v) => !v.past).length)], ["Prefers", customer.contact]] as const).map(([label, value], i) => (
          <div key={label} className={`figure border-line ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i > 0 ? "lg:border-l" : ""}`}>
            <dd>{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Vehicles">
            {customer.cars.length === 0 ? (
              <EmptyState title="No vehicles yet">Add one before opening a repair order.</EmptyState>
            ) : (
              // Their garage: one tile per car, sold cars dimmed.
              <ul className="grid gap-3 p-4 sm:grid-cols-2">
                {customer.cars.map((v, i) => (
                  <li key={`${v.id}-${i}`}>
                    <Link href={`/vehicles/${v.id}`} className={`block h-full rounded-2xl border p-3 transition-[border-color,box-shadow] hover:border-chrome hover:shadow-[var(--shadow-card)] ${v.past ? "border-dashed border-line-strong opacity-75" : "border-line bg-surface"}`}>
                      <CarPhoto car={v} credit className="mb-3 aspect-[16/9] w-full" rounded="rounded-xl" />
                      <span className="flex items-start justify-between gap-2 px-1">
                        <span className="font-display text-2xl leading-none font-extrabold">{carName(v)}</span>
                        <span className="shrink-0 text-xs text-muted">{v.past ? "Sold or passed on" : "Theirs now"}</span>
                      </span>
                      <span className="mt-2 flex flex-wrap items-center gap-2 px-1 text-sm text-muted"><Plate>{v.plate}</Plate>{miles(v.mileage)}</span>
                      <span className="mt-2 block px-1 pb-1 text-sm font-semibold text-ink-2">Open the car&rsquo;s file</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Visit history">
            {history.length === 0 ? (
              <EmptyState title="No repair orders yet">They will appear here after the first visit.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((o) => {
                  const sent = invoices[o.id] ?? [];
                  return (
                    <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 hover:bg-sunken">
                      <Link href={`/orders/${o.id}`} className="flex min-w-0 flex-1 basis-full items-center justify-between gap-3 sm:basis-64">
                        <span className="min-w-0">
                          <span className="block font-semibold"><span className="ro mr-2">#{o.number}</span>{carName(o.vehicle)}</span>
                          <span className="block truncate text-sm text-muted">{longDate(o.openedOn)}. {o.concern}</span>
                        </span>
                        <StageBadge stage={o.stage} />
                      </Link>
                      {sent.length > 0 ? (
                        <Link href={`/orders/${o.id}/invoice`} className="btn btn-secondary">{sent.length === 1 ? `Invoice #${sent[0].number}` : `${sent.length} invoices`}</Link>
                      ) : o.stage === "closed" ? null : (
                        <Link href={`/orders/${o.id}#invoice`} className="btn btn-secondary">Invoice</Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Contact">
          <Facts items={[["Phone", customer.phone ? <a key="p" href={`tel:${phoneLink(customer.phone)}`} className="link">{tidyPhone(customer.phone)}</a> : "None"], ["Email", customer.email ? <a key="e" href={`mailto:${customer.email}`} className="link">{customer.email}</a> : "None"], ["Prefers", customer.contact], ["Customer since", longDate(customer.since)]]} />
        </Panel>
      </div>
    </>
  );
}
