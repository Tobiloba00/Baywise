import type { Metadata } from "next";
import { CarPhoto } from "@/components/car-photo";
import { SearchList } from "@/components/search-list";
import { EmptyState, PageHeader, Plate, StageBadge } from "@/components/ui";
import { due, stageName } from "@/lib/format";
import { carName, listOrders, shopContext } from "@/lib/records";
import { NewOrder } from "../new-order";

export const metadata: Metadata = { title: "Repair orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { desk, today } = await shopContext();
  const { new: fresh } = await searchParams;
  const orders = await listOrders();

  const rows = orders.map((o) => {
    const vehicle = carName(o.vehicle);
    const who = o.customer?.name ?? o.concern;
    return {
      id: o.id,
      href: `/orders/${o.id}`,
      group: o.stage === "closed" ? "Closed" : "Open",
      search: `${o.number} ${who} ${vehicle} ${o.vehicle.plate} ${stageName[o.stage]}`,
      cells: [<span key="n" className="font-mono text-[0.8125rem] font-semibold">#{o.number}</span>, who, <span key="v" className="flex items-center gap-3"><CarPhoto car={o.vehicle} className="h-10 w-16 shrink-0" rounded="rounded-lg" /><span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">{vehicle}<Plate>{o.vehicle.plate}</Plate></span></span>, <StageBadge key="s" stage={o.stage} />, due(o.promised, today), o.tech?.name ?? "Unassigned"],
    };
  });

  return (
    <>
      <PageHeader title="Repair orders">{desk && <NewOrder today={today} open={fresh === "1"} />}</PageHeader>
      {rows.length === 0 ? (
        <div className="panel">
          <EmptyState art="clipboard" title={desk ? "No repair orders yet" : "Nothing is assigned to you"}>
            {desk ? "Open one when a car comes in. It will show here and on the job board." : "Jobs show here when the front desk gives you one."}
          </EmptyState>
        </div>
      ) : (
        <SearchList
          rows={rows}
          groups={["Open", "Closed", "All"]}
          columns={["Order", desk ? "Customer" : "Concern", "Vehicle", "Stage", "Promised", "Technician"]}
          phone={{ title: 1, subtitle: 2, aside: 0, badge: 3 }}
          placeholder={desk ? "Search number, customer, vehicle or plate" : "Search number, vehicle or plate"}
          noun="repair orders"
        />
      )}
    </>
  );
}
