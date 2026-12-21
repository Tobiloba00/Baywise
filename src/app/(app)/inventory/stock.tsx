"use client";

import { FormDialog } from "@/components/form-dialog";
import type { PartRecord } from "@/lib/records";
import { adjustStock, updatePart } from "../actions";

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** Change the count (always with a reason, kept in the stock history) or edit the part. The database refuses to go below zero. */
export function StockControls({ part }: { part: PartRecord }) {
  return (
    <span className="relative z-10 flex flex-wrap items-center justify-end gap-1">
      <FormDialog
        trigger="Adjust"
        title={`Adjust ${part.name}`}
        variant="secondary"
        action={adjustStock.bind(null, part.id)}
        fields={[
          { name: "change", label: `Change (now ${part.onHand})`, placeholder: "+5 or -2" },
          { name: "why", label: "Reason", options: ["Received an order", "Used on a job", "Recount", "Damaged or lost", "Returned to supplier", "Customer return", "Other"] },
          { name: "note", label: "Note", optional: true, placeholder: "Required for Other" },
        ]}
      />
      <FormDialog
        trigger="Edit"
        title={`Edit ${part.name}`}
        variant="quiet"
        action={updatePart.bind(null, part.id)}
        fields={[
          { name: "name", label: "Name", value: part.name },
          { name: "location", label: "Location", value: part.location, optional: true },
          { name: "reorder", label: "Reorder at", type: "number", value: String(part.reorderAt) },
          { name: "cost", label: "Cost", value: dollars(part.costCents) },
          { name: "price", label: "Price", value: dollars(part.priceCents) },
        ]}
      />
    </span>
  );
}
