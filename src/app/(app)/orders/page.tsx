import type { Metadata } from "next";
import { currentOwner, customerById, orders, shop, vehicleById, vehicleName, vehicles } from "@/lib/data";
import { due, stageName } from "@/lib/format";
import { money, totals } from "@/lib/money";
import { FormDialog } from "@/components/form-dialog";
import { SearchList } from "@/components/search-list";
import { PageHeader, StageBadge } from "@/components/ui";
import { newOrderFields } from "../new-order";

export const metadata: Metadata = { title: "Repair orders" };

export default function OrdersPage() {
  const rows = [...orders]
    .sort((a, b) => b.number - a.number)
    .map((o) => {
      const customer = customerById(o.customerId).name;
      const vehicle = vehicleById(o.vehicleId);
      const total = totals(o.jobs.filter((j) => j.approval !== "declined"), shop).total;
      return {
        id: o.id,
        href: `/orders/${o.id}`,
        group: o.stage === "closed" ? "Closed" : "Open",
        search: `${o.number} ${customer} ${vehicleName(vehicle)} ${vehicle.plate} ${stageName[o.stage]}`,
        cells: [`#${o.number}`, customer, vehicleName(vehicle), <StageBadge key="s" stage={o.stage} />, due(o.promised), total ? money(total) : "No estimate"],
      };
    });

  return (
    <>
      <PageHeader title="Repair orders">
        <FormDialog trigger="New repair order" title="New repair order" submit="Create" variant="primary" fields={newOrderFields(vehicles.map((v) => `${currentOwner(v).name}, ${vehicleName(v)}`))} />
      </PageHeader>
      <SearchList
        rows={rows}
        groups={["Open", "Closed", "All"]}
        columns={["Order", "Customer", "Vehicle", "Stage", "Promised", "Total"]}
        numeric={[5]}
        phone={{ title: 1, subtitle: 2, aside: 5, badge: 3 }}
        placeholder="Search number, customer, vehicle or plate"
        noun="repair orders"
      />
    </>
  );
}
