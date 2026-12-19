import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormDialog } from "@/components/form-dialog";
import { EmptyState, Facts, PageHeader, Panel, StageBadge } from "@/components/ui";
import { longDate, miles } from "@/lib/format";
import { carName, getVehicle, listCustomers, listOrders, shopContext } from "@/lib/records";
import { transferVehicle, updateVehicle } from "../../actions";
import { vehicleFields } from "../fields";

export const metadata: Metadata = { title: "Vehicle" };

export default async function VehiclePage({ params }: { params: Promise<{ id: string }> }) {
  const { desk, today } = await shopContext();
  const vehicle = await getVehicle((await params).id);
  if (!vehicle) notFound();
  const [history, customers] = await Promise.all([listOrders({ vehicleId: vehicle.id }), desk ? listCustomers() : []]);
  const owner = vehicle.owners.find((o) => !o.to)?.customer;
  const others = customers.filter((c) => c.id !== owner?.id).map((c) => ({ value: c.id, label: c.name }));

  return (
    <>
      <PageHeader
        back={owner ? { href: `/customers/${owner.id}`, label: owner.name } : { href: "/board", label: "Job board" }}
        title={`${carName(vehicle)} ${vehicle.trim}`.trim()}
        meta={`${vehicle.plate && `${vehicle.plate}, `}${miles(vehicle.mileage)}`}
      >
        {desk && <FormDialog trigger="Edit" title="Edit vehicle" action={updateVehicle.bind(null, vehicle.id)} fields={vehicleFields(vehicle)} />}
        {desk && others.length > 0 && (
          <FormDialog
            trigger="Transfer owner"
            title="Transfer to a new owner"
            submit="Transfer"
            action={transferVehicle.bind(null, vehicle.id)}
            fields={[
              { name: "owner", label: "New owner", options: others },
              { name: "date", label: "Transfer date", type: "date", value: today },
            ]}
          />
        )}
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
                      <span className="block font-medium">{o.concern}</span>
                      <span className="block text-sm text-muted">#{o.number}, {longDate(o.openedOn)}, {miles(o.mileageIn)}</span>
                    </span>
                    <StageBadge stage={o.stage} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="space-y-6">
          {desk && (
            <Panel title="Ownership">
              <ol className="px-4 py-3">
                {vehicle.owners.map((o) => (
                  <li key={o.id} className={`border-l-2 pb-4 pl-3 last:pb-0 ${o.to ? "border-line-strong" : "border-brand"}`}>
                    <Link href={`/customers/${o.customer.id}`} className="link">{o.customer.name}</Link>
                    <span className="block text-sm text-muted">{longDate(o.from)} to {o.to ? longDate(o.to) : "now"}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
          <Panel title="Details">
            <Facts items={[["VIN", vehicle.vin || "None"], ["Plate", vehicle.plate || "None"], ["Trim", vehicle.trim || "None"]]} />
          </Panel>
        </div>
      </div>
    </>
  );
}
