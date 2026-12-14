import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Facts, PageHeader, Panel, StageBadge } from "@/components/ui";
import { customerById, invoices, orderById, orders, SAMPLE_TOKEN, shop, staffById, vehicleById, vehicleName } from "@/lib/data";
import { due, longDate, miles } from "@/lib/format";
import { Jobs } from "./jobs";

export const metadata: Metadata = { title: "Repair order" };

export const generateStaticParams = () => orders.map((o) => ({ id: o.id }));

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const order = orderById((await params).id);
  if (!order) notFound();
  const customer = customerById(order.customerId);
  const vehicle = vehicleById(order.vehicleId);
  const invoice = invoices.find((i) => i.orderId === order.id);

  return (
    <>
      <PageHeader
        back={{ href: "/orders", label: "Repair orders" }}
        title={`#${order.number} · ${vehicleName(vehicle)}`}
        meta={<span className="flex flex-wrap items-center gap-2"><StageBadge stage={order.stage} /> Promised {due(order.promised)}</span>}
      >
        {order.id === "ro-1048" && <Link href={`/a/${SAMPLE_TOKEN}`} className="btn btn-secondary">View customer page</Link>}
        {invoice && <Link href={`/orders/${order.id}/invoice`} className="btn btn-primary">Invoice #{invoice.number}</Link>}
      </PageHeader>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Customer concern">
            <p className="px-4 py-3">{order.concern}</p>
          </Panel>
          <Jobs initial={order.jobs} rules={shop} invoiced={Boolean(invoice)} />
        </div>

        <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <Panel title="Customer" action={<Link href={`/customers/${customer.id}`} className="link text-sm">Open</Link>}>
            <Facts items={[
              ["Name", customer.name],
              ["Phone", <a key="p" href={`tel:${customer.phone}`} className="link">{customer.phone}</a>],
              ["Prefers", customer.contact],
            ]} />
          </Panel>
          <Panel title="Vehicle" action={<Link href={`/vehicles/${vehicle.id}`} className="link text-sm">History</Link>}>
            <Facts items={[["Plate", vehicle.plate], ["VIN", vehicle.vin], ["Mileage in", miles(order.mileageIn)]]} />
          </Panel>
          <Panel title="Shop notes">
            <Facts items={[
              ["Technician", staffById(order.techId)?.name ?? "Unassigned"],
              ["Bay", order.bay ?? "None"],
              ["Opened", longDate(order.openedOn)],
            ]} />
            {order.internalNote && <p className="border-t border-line px-4 py-3 text-sm">{order.internalNote}<span className="mt-1 block text-xs text-muted">Internal. Customers never see this.</span></p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
