import type { Metadata } from "next";
import { tidyPhone } from "@/lib/phone";
import { redirect } from "next/navigation";
import { SearchList } from "@/components/search-list";
import { Badge, EmptyState, PageHeader, Plate } from "@/components/ui";
import { carName, listCustomers, listOrders, shopContext } from "@/lib/records";
import { IntakeDialog } from "./intake";

export const metadata: Metadata = { title: "Customers" };

export default async function CustomersPage() {
  const { desk, today } = await shopContext();
  if (!desk) redirect("/dashboard");
  const [customers, open] = await Promise.all([listCustomers(), listOrders({ open: true })]);

  const rows = customers.map((c) => {
    const names = c.cars.map(carName).join(", ");
    const count = open.filter((o) => o.customer?.id === c.id).length;
    return {
      id: c.id,
      href: `/customers/${c.id}`,
      search: `${c.name} ${c.phone} ${c.email} ${names} ${c.cars.map((v) => v.plate).join(" ")}`,
      cells: [<span key="n" className="flex items-center gap-3"><span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-ours-soft text-xs font-semibold text-ink">{c.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span><span className="font-medium">{c.name}</span></span>, c.phone ? tidyPhone(c.phone) : "No phone", c.cars.length ? <span key="v" className="flex flex-wrap items-center gap-x-2.5 gap-y-1">{names}{c.cars.length === 1 && <Plate>{c.cars[0].plate}</Plate>}</span> : "No vehicles", c.contact, count ? <Badge key="o" tone="neutral">{count} open</Badge> : <span key="o" className="text-muted">None</span>],
    };
  });

  return (
    <>
      <PageHeader title="Customers">
        <IntakeDialog today={today} />
      </PageHeader>
      {rows.length === 0 ? (
        <div className="panel">
          <EmptyState art="tag" title="No customers yet">Add a customer, then their vehicle. After that you can open a repair order.</EmptyState>
        </div>
      ) : (
        <SearchList rows={rows} columns={["Name", "Phone", "Vehicles", "Prefers", "Repair orders"]} phone={{ title: 0, subtitle: 2, badge: 4 }} placeholder="Search name, phone, vehicle or plate" noun="customers" />
      )}
    </>
  );
}
