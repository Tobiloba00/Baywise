import type { Metadata } from "next";
import { FormDialog } from "@/components/form-dialog";
import { SearchList } from "@/components/search-list";
import { Badge, PageHeader } from "@/components/ui";
import { customers, orders, vehicleName, vehicles } from "@/lib/data";

export const metadata: Metadata = { title: "Customers" };

export default function CustomersPage() {
  const rows = [...customers]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => {
      const owned = vehicles.filter((v) => v.ownership.some((o) => o.customerId === c.id && !o.to));
      const open = orders.filter((o) => o.customerId === c.id && o.stage !== "closed").length;
      const names = owned.map(vehicleName).join(", ");
      return {
        id: c.id,
        href: `/customers/${c.id}`,
        search: `${c.name} ${c.phone} ${c.email} ${names} ${owned.map((v) => v.plate).join(" ")}`,
        cells: [c.name, c.phone, names, c.contact, open ? <Badge key="o" tone="neutral">{open} open</Badge> : <span key="o" className="text-muted">None</span>],
      };
    });

  return (
    <>
      <PageHeader title="Customers">
        <FormDialog
          trigger="New customer"
          title="New customer"
          variant="primary"
          fields={[
            { name: "name", label: "Name" },
            { name: "phone", label: "Phone", type: "tel" },
            { name: "email", label: "Email", type: "email", optional: true },
            { name: "contact", label: "Preferred contact", options: ["Text", "Call", "Email"] },
          ]}
        />
      </PageHeader>
      <SearchList rows={rows} columns={["Name", "Phone", "Vehicles", "Prefers", "Repair orders"]} phone={{ title: 0, subtitle: 2, badge: 4 }} placeholder="Search name, phone, vehicle or plate" noun="customers" />
    </>
  );
}
