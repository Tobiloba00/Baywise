import type { Metadata } from "next";
import { FormDialog } from "@/components/form-dialog";
import { SearchList } from "@/components/search-list";
import { Badge, PageHeader } from "@/components/ui";
import { parts } from "@/lib/data";
import { money } from "@/lib/money";
import { SampleNote } from "@/components/sample-note";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage() {
  await requireMember(["owner", "service_writer"]);
  const rows = parts.map((p) => ({
    id: p.id,
    group: p.onHand <= p.reorderAt ? "Low stock" : "In stock",
    search: `${p.name} ${p.sku} ${p.location}`,
    cells: [
      p.name,
      <span key="k" className="font-mono text-[0.8125rem]">{p.sku}</span>,
      p.location,
      p.onHand === 0 ? <Badge key="s" tone="bad">Out of stock</Badge> : p.onHand <= p.reorderAt ? <Badge key="s" tone="warn">{p.onHand} left</Badge> : <span key="s">{p.onHand}</span>,
      p.reorderAt,
      money(p.costCents),
      money(p.priceCents),
    ],
  }));

  return (
    <>
      <SampleNote />
      <PageHeader title="Inventory" meta={`${parts.length} parts on the shelves`}>
        <FormDialog
          trigger="Add part"
          title="Add part"
          variant="primary"
          fields={[
            { name: "name", label: "Name" },
            { name: "sku", label: "Part number" },
            { name: "location", label: "Location", optional: true },
            { name: "qty", label: "On hand", type: "number" },
            { name: "reorder", label: "Reorder at", type: "number" },
            { name: "cost", label: "Cost", placeholder: "0.00" },
            { name: "price", label: "Price", placeholder: "0.00" },
          ]}
        />
      </PageHeader>
      <dl className="figures mb-6 grid-cols-3">
        {[["Parts", parts.length, false], ["Low stock", parts.filter((p) => p.onHand > 0 && p.onHand <= p.reorderAt).length, true], ["Out of stock", parts.filter((p) => p.onHand === 0).length, true]].map(([label, value, warn], i) => (
          <div key={String(label)} className={`figure ${i ? "border-l" : ""}`}>
            <dd className={warn && Number(value) > 0 ? "text-accent-strong" : ""}>{value}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      <SearchList rows={rows} groups={["All", "Low stock", "In stock"]} columns={["Part", "Number", "Location", "On hand", "Reorder at", "Cost", "Price"]} numeric={[3, 4, 5, 6]} phone={{ title: 0, subtitle: 1, aside: 6, badge: 3 }} placeholder="Search part, number or location" noun="parts" />
    </>
  );
}
