import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormDialog } from "@/components/form-dialog";
import { EmptyState, Facts, PageHeader, Panel, Plate, StageBadge } from "@/components/ui";
import { longDate, miles } from "@/lib/format";
import { carName, getCustomer, listOrders } from "@/lib/records";
import { requireMember } from "@/lib/session";
import { addVehicle, updateCustomer } from "../../actions";
import { vehicleFields } from "../../vehicles/fields";
import { customerFields } from "../fields";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireMember(["owner", "service_writer"]);
  const customer = await getCustomer((await params).id);
  if (!customer) notFound();
  const history = await listOrders({ customerId: customer.id });

  return (
    <>
      <PageHeader back={{ href: "/customers", label: "Customers" }} title={customer.name} meta={`Customer since ${longDate(customer.since)}`}>
        {customer.phone && <a href={`tel:${customer.phone}`} className="btn btn-secondary">Call</a>}
        <FormDialog trigger="Edit" title="Edit customer" action={updateCustomer.bind(null, customer.id)} fields={customerFields(customer)} />
        <FormDialog trigger="Add vehicle" title="Add vehicle" variant="primary" action={addVehicle.bind(null, customer.id)} fields={vehicleFields()} />
      </PageHeader>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Panel title="Vehicles">
            {customer.cars.length === 0 ? (
              <EmptyState title="No vehicles yet">Add one before opening a repair order.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {customer.cars.map((v, i) => (
                  <li key={`${v.id}-${i}`}>
                    <Link href={`/vehicles/${v.id}`} className="flex justify-between gap-3 px-4 py-3 hover:bg-sunken">
                      <span>
                        <span className="block font-display text-lg font-bold tracking-tight">{carName(v)}</span>
                        <span className="mt-1 flex items-center gap-2 text-sm text-muted"><Plate>{v.plate}</Plate>{miles(v.mileage)}</span>
                      </span>
                      <span className="text-sm text-muted">{v.past ? "Previous owner" : "Current owner"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Repair orders">
            {history.length === 0 ? (
              <EmptyState title="No repair orders yet">They will appear here after the first visit.</EmptyState>
            ) : (
              <ul className="divide-y divide-line">
                {history.map((o) => (
                  <li key={o.id}>
                    <Link href={`/orders/${o.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-sunken">
                      <span>
                        <span className="block font-semibold"><span className="ro mr-2">#{o.number}</span>{carName(o.vehicle)}</span>
                        <span className="block text-sm text-muted">{longDate(o.openedOn)}. {o.concern}</span>
                      </span>
                      <StageBadge stage={o.stage} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <Panel title="Contact">
          <Facts items={[["Phone", customer.phone || "None"], ["Email", customer.email || "None"], ["Prefers", customer.contact]]} />
        </Panel>
      </div>
    </>
  );
}
