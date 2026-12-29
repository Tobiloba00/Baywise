import type { Metadata } from "next";
import { ListSkeleton } from "@/components/skeletons";
import { Suspense } from "react";
import { FormDialog } from "@/components/form-dialog";
import { SearchList } from "@/components/search-list";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { listParts, shopContext } from "@/lib/records";
import { marginTenths, money } from "@/lib/money";
import { partLocations, partNames } from "@/lib/suggest";
import { addPart } from "../actions";
import { StockControls } from "./stock";

export const metadata: Metadata = { title: "Inventory" };

async function Parts() {
  const { desk } = await shopContext();
  if (!desk) return <p className="panel p-6">Inventory is handled by the front desk.</p>;
  const parts = await listParts();
  const out = parts.filter((p) => p.onHand === 0).length;
  const low = parts.filter((p) => p.onHand > 0 && p.onHand <= p.reorderAt).length;
  const rows = parts.map((p) => ({
    id: p.id,
    group: p.onHand <= p.reorderAt ? "Low stock" : "In stock",
    search: `${p.name} ${p.sku} ${p.location}`,
    cells: [
      p.name,
      <span key="k" className="font-mono text-[0.8125rem]">{p.sku || "-"}</span>,
      p.location || "-",
      p.onHand === 0 ? <Badge key="s" tone="bad">Out of stock</Badge> : p.onHand <= p.reorderAt ? <Badge key="s" tone="warn">{p.onHand} left</Badge> : <span key="s">{p.onHand}</span>,
      p.reorderAt,
      money(p.costCents),
      money(p.priceCents),
      (() => { const m = marginTenths(p.priceCents, p.costCents); return m === null ? "-" : <span key="m" className={m < 0 ? "font-semibold text-bad" : ""}>{(m / 10).toFixed(1)}%</span>; })(),
      <StockControls key="c" part={p} />,
    ],
  }));

  return (
    <>
      <PageHeader title="Inventory" meta={`${parts.length} ${parts.length === 1 ? "part" : "parts"} on the shelves`}>
        <FormDialog
          trigger="Add part"
          title="Add part"
          variant="primary"
          action={addPart}
          fields={[
            { name: "name", label: "Name", suggest: partNames },
            { name: "sku", label: "Part number", optional: true },
            { name: "location", label: "Location", optional: true, suggest: partLocations },
            { name: "qty", label: "On hand", type: "number", value: "0" },
            { name: "reorder", label: "Reorder at", type: "number", value: "0" },
            { name: "cost", label: "Cost", placeholder: "0.00" },
            { name: "price", label: "Price", placeholder: "0.00" },
          ]}
        />
      </PageHeader>
      {parts.length === 0 ? (
        <div className="panel"><EmptyState art="shelf" title="The shelves are empty">Add the parts you stock to see what is running low.</EmptyState></div>
      ) : (
        <>
          <dl className="figures mb-6 grid-cols-2 lg:grid-cols-4">
            {([["Parts", String(parts.length), false], ["Low stock", String(low), low > 0], ["Out of stock", String(out), out > 0], ["Shelf value at cost", money(parts.reduce((sum, p) => sum + p.onHand * p.costCents, 0)), false]] as const).map(([label, value, warn], i) => (
              <div key={label} className={`figure border-line ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t lg:border-t-0" : ""} ${i > 0 ? "lg:border-l" : ""}`}>
                <dd className={warn ? "text-accent-strong" : ""}>{value}</dd>
                <dt>{label}</dt>
              </div>
            ))}
          </dl>
          <SearchList rows={rows} groups={["All", "Low stock", "In stock"]} columns={["Part", "Number", "Location", "On hand", "Reorder", "Cost", "Price", "Margin", ""]} numeric={[3, 4, 5, 6, 7]} phone={{ title: 0, subtitle: 1, aside: 6, badge: 3, footer: 8 }} placeholder="Search part, number or location" noun="parts" />
        </>
      )}
    </>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<ListSkeleton cols={8} />}>
      <Parts />
    </Suspense>
  );
}
