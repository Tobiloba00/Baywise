"use client";

import { useState, useTransition } from "react";
import { Act } from "@/components/act";
import { hours } from "@/lib/format";
import { lineCost, lineProfit, lineTotal, lossNotice, money } from "@/lib/money";
import type { Line } from "@/lib/types";
import { removeLine, updateLine } from "../../actions";

const dollars = (cents: number) => (cents / 100).toFixed(2);

/** Profit as a real number: negative, in red and with a word, when the line loses money. */
export function Profit({ line }: { line: Line }) {
  const profit = lineProfit(line);
  return profit < 0 ? <span className="font-semibold text-bad-strong">Loss {money(profit)}</span> : <span className="text-muted">{money(profit)}</span>;
}

const Loss = ({ line }: { line: Line }) => (lineProfit(line) < 0 ? <span className="block text-xs font-medium text-bad-strong">You lose {money(-lineProfit(line))} on this line</span> : null);

/** The edit form sits right under the line, so nobody leaves the estimate to fix a price. */
function EditForm({ line, onDone }: { line: Line; onDone: () => void }) {
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const [qty, setQty] = useState(String(line.qtyHundredths / 100));
  const [cost, setCost] = useState(dollars(line.unitCostCents));
  const [price, setPrice] = useState(dollars(line.unitPriceCents));
  const loss = lossNotice(qty, cost, price);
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
      <label className="block text-sm font-semibold">Line<input name="description" defaultValue={line.description} className="input mt-1.5 font-normal" maxLength={200} required /></label>
      <label className="block text-sm font-semibold">{line.kind === "labor" ? "Hours" : "Qty"}<input name="qty" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" className="input mt-1.5 font-normal" required /></label>
      <label className="block text-sm font-semibold">Cost each<input name="cost" value={cost} onChange={(e) => setCost(e.target.value)} inputMode="decimal" className="input mt-1.5 font-normal" required /></label>
      <label className="block text-sm font-semibold">Price each<input name="price" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className="input mt-1.5 font-normal" required /></label>
      <span className="flex gap-2">
        <button type="submit" disabled={saving} className="btn btn-primary">{saving ? "Saving" : "Save"}</button>
        <button type="button" onClick={onDone} className="btn btn-quiet">Cancel</button>
      </span>
      {loss && <p role="status" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-medium text-bad-strong sm:col-span-5">{loss}</p>}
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
        <td>{line.description}<span className="ml-2 text-xs text-muted capitalize">{line.kind}</span><Loss line={line} /></td>
        <td className="num">{hours(line.qtyHundredths)}{line.kind === "labor" ? " h" : ""}</td>
        <td className="num text-muted">{money(lineCost(line))}</td>
        <td className="num">{money(line.unitPriceCents)}</td>
        <td className="num"><span className="font-medium">{money(lineTotal(line))}</span><span className="block text-xs text-muted">Profit <Profit line={line} /></span></td>
        {editable && (
          <td className="whitespace-nowrap">
            <button type="button" className="btn btn-quiet px-2.5" aria-expanded={editing} onClick={() => setEditing(!editing)}>Edit</button>
            <Act className="btn btn-quiet px-2.5" run={() => removeLine(line.id)}>Remove</Act>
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
          <span className="block text-xs text-muted">{hours(line.qtyHundredths)}{line.kind === "labor" ? " h" : ""} × {money(line.unitPriceCents)} · cost {money(lineCost(line))} · <Profit line={line} /></span>
          <Loss line={line} />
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
