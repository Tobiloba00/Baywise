"use client";

import { Act } from "@/components/act";
import { FormDialog } from "@/components/form-dialog";
import type { PartRecord } from "@/lib/records";
import { adjustStock, updatePart } from "../actions";

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** Take one, add one, or edit the part. The database refuses to go below zero. */
export function StockControls({ part }: { part: PartRecord }) {
  return (
    <span className="relative z-10 flex flex-wrap items-center justify-end gap-1">
      <Act run={adjustStock.bind(null, part.id, -1)} className="btn btn-secondary min-w-11 px-0">-1</Act>
      <Act run={adjustStock.bind(null, part.id, 1)} className="btn btn-secondary min-w-11 px-0">+1</Act>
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
