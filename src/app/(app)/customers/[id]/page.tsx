import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormDialog } from "@/components/form-dialog";
import { EmptyState, Facts, PageHeader, Panel, StageBadge } from "@/components/ui";
import { customers, orders, vehicleById, vehicleName, vehicles } from "@/lib/data";
import { longDate, miles } from "@/lib/format";

export const metadata: Metadata = { title: "Customer" };

export const generateStaticParams = () => customers.map((c) => ({ id: c.id }));

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = customers.find((c) => c.id === id);
  if (!customer) notFound();
  const owned = vehicles.filter((v) => v.ownership.some((o) => o.customerId === id));
  const history = orders.filter((o) => o.customerId === id).sort((a, b) => b.number - a.number);

  return (
    <>
      <PageHeader back={{ href: "/customers", label: "Customers" }} title={customer.name} meta={`Customer since ${longDate(customer.since)}`}>
        <a href={`tel:${customer.phone}`} className="btn btn-secondary">Call</a>
        <FormDialog
          trigger="Add vehicle"
          title="Add vehicle"
          variant="primary"
          fields={[
            { name: "vin", label: "VIN" },
            { name: "year", label: "Year", type: "number" },
            { name: "make", label: "Make" },
            { name: "model", label: "Model" },
            { name: "plate", label: "Plate", optional: true },
          ]}
        />
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Vehicles">
            <ul className="divide-y divide-line">
              {owned.length === 0 && <li><EmptyState title="No vehicles yet" /></li>}
              {owned.map((v) => {
                const past = v.ownership.every((o) => o.customerId !== id || o.to);
                return (
                  <li key={v.id}>
                    <Link href={`/vehicles/${v.id}`} className="flex justify-between gap-3 px-4 py-3 hover:bg-sunken">
                      <span><span className="block font-medium">{vehicleName(v)}</span><span className="block text-sm text-muted">{v.plate} · {miles(v.mileage)}</span></span>
                      <span className="text-sm text-muted">{past ? "Previous owner" : "Current owner"}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Panel>
          <Panel title="Repair orders">
            {history.length === 0 ? (
              <EmptyState title="No repair orders yet">They will appear here after the first visit.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-sunken">
                      <span><span className="block font-medium">#{o.number} · {vehicleName(vehicleById(o.vehicleId))}</span><span className="block text-sm text-muted">{longDate(o.openedOn)} · {o.concern}</span></span>
                      <StageBadge stage={o.stage} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Contact">
          <Facts items={[["Phone", customer.phone], ["Email", customer.email], ["Prefers", customer.contact]]} />
        </Panel>
      </div>
    </>
  );
}
