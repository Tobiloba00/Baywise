"use client";

import { useState, useTransition } from "react";
import { Act } from "@/components/act";
import { hours } from "@/lib/format";
import { lineCost, lineTotal, money } from "@/lib/money";
import type { Line } from "@/lib/types";
import { removeLine, updateLine } from "../../actions";

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** The edit form sits right under the line, so nobody leaves the estimate to fix a price. */
function EditForm({ line, onDone }: { line: Line; onDone: () => void }) {
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  return (
    <form
      className="grid gap-3 bg-sunken px-4 py-3 sm:grid-cols-[1fr_6rem_7rem_7rem_auto] sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        start(async () => {
          const result = await updateLine(line.id, form);
          if (result.error) setError(result.error);
          else onDone();
        });
      }}
    >
      <label className="block text-sm font-medium">Line<input name="description" defaultValue={line.description} className="input mt-1" maxLength={200} required /></label>
      <label className="block text-sm font-medium">{line.kind === "labor" ? "Hours" : "Qty"}<input name="qty" defaultValue={String(line.qtyHundredths / 100)} inputMode="decimal" className="input mt-1" required /></label>
      <label className="block text-sm font-medium">Cost each<input name="cost" defaultValue={dollars(line.unitCostCents)} inputMode="decimal" className="input mt-1" required /></label>
      <label className="block text-sm font-medium">Price each<input name="price" defaultValue={dollars(line.unitPriceCents)} inputMode="decimal" className="input mt-1" required /></label>
      <span className="flex gap-2">
        <button type="submit" disabled={saving} className="btn btn-primary">{saving ? "Saving" : "Save"}</button>
        <button type="button" onClick={onDone} className="btn btn-quiet">Cancel</button>
      </span>
      {error && <p role="alert" className="text-sm text-bad sm:col-span-5">{error}</p>}
    </form>
  );
}

/** A table row on laptop. */
export function LineRow({ line, editable }: { line: Line; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <tr>
        <td>{line.description}<span className="ml-2 text-xs text-muted capitalize">{line.kind}</span></td>
        <td className="num">{hours(line.qtyHundredths)}{line.kind === "labor" ? " h" : ""}</td>
        <td className="num text-muted">{money(lineCost(line))}</td>
        <td className="num">{money(line.unitPriceCents)}</td>
        <td className="num font-medium">{money(lineTotal(line))}</td>
        {editable && (
          <td className="whitespace-nowrap">
            <button type="button" className="btn btn-quiet" aria-expanded={editing} onClick={() => setEditing(!editing)}>Edit</button>
            <Act run={() => removeLine(line.id)}>Remove</Act>
          </td>
        )}
      </tr>
      {editing && <tr><td colSpan={6} className="!p-0"><EditForm line={line} onDone={() => setEditing(false)} /></td></tr>}
    </>
  );
}

/** A card on phone. */
export function LineCard({ line, editable }: { line: Line; editable: boolean }) {
  const [editing, setEditing] = useState(false);
  return (
    <li>
      <div className="flex justify-between gap-3 px-4 py-2.5 text-sm">
        <span>
          {line.description}
          <span className="block text-xs text-muted">{hours(line.qtyHundredths)}{line.kind === "labor" ? " h" : ""} × {money(line.unitPriceCents)} · cost {money(lineCost(line))}</span>
          {editable && (
            <span className="mt-1 flex flex-wrap">
              <button type="button" className="btn btn-quiet" aria-expanded={editing} onClick={() => setEditing(!editing)}>Edit</button>
              <Act run={() => removeLine(line.id)}>Remove</Act>
            </span>
          )}
        </span>
        <span className="font-medium tabular-nums">{money(lineTotal(line))}</span>
      </div>
      {editing && <EditForm line={line} onDone={() => setEditing(false)} />}
    </li>
  );
}
