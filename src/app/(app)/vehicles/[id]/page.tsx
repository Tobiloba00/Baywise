import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormDialog } from "@/components/form-dialog";
import { EmptyState, Facts, PageHeader, Panel, StageBadge } from "@/components/ui";
import { currentOwner, customerById, customers, orders, vehicleName, vehicles } from "@/lib/data";
import { longDate, miles } from "@/lib/format";

export const metadata: Metadata = { title: "Vehicle" };

export const generateStaticParams = () => vehicles.map((v) => ({ id: v.id }));

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const vehicle = vehicles.find((v) => v.id === id);
  if (!vehicle) notFound();
  const owner = currentOwner(vehicle);
  const history = orders.filter((o) => o.vehicleId === id).sort((a, b) => b.number - a.number);

  return (
    <>
      <PageHeader back={{ href: `/customers/${owner.id}`, label: owner.name }} title={`${vehicleName(vehicle)} ${vehicle.trim}`} meta={`${vehicle.plate} · ${miles(vehicle.mileage)}`}>
        <FormDialog
          trigger="Transfer owner"
          title="Transfer to a new owner"
          submit="Transfer"
          fields={[
            { name: "owner", label: "New owner", options: customers.filter((c) => c.id !== owner.id).map((c) => c.name) },
            { name: "date", label: "Transfer date", type: "date", value: "2026-12-14" },
          ]}
        />
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel title="Service history">
          {history.length === 0 ? (
            <EmptyState title="No service history yet" />
          ) : (
            <ul className="divide-y divide-line">
              {history.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-sunken">
                    <span>
                      <span className="block font-medium">{o.jobs.map((j) => j.title).join(", ") || o.concern}</span>
                      <span className="block text-sm text-muted">#{o.number} · {longDate(o.openedOn)} · {miles(o.mileageIn)}</span>
                    </span>
                    <StageBadge stage={o.stage} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="space-y-6">
          <Panel title="Ownership">
            <ol className="px-4 py-3">
              {vehicle.ownership.map((o) => (
                <li key={o.from} className={`border-l-2 pb-4 pl-3 last:pb-0 ${o.to ? "border-line-strong" : "border-accent"}`}>
                  <Link href={`/customers/${o.customerId}`} className="link">{customerById(o.customerId).name}</Link>
                  <span className="block text-sm text-muted">{longDate(o.from)} to {o.to ? longDate(o.to) : "now"}</span>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel title="Details">
            <Facts items={[["VIN", vehicle.vin], ["Plate", vehicle.plate], ["Trim", vehicle.trim]]} />
          </Panel>
        </div>
      </div>
    </>
  );
}
