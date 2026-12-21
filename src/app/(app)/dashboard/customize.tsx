"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import { saveTodayLayout } from "../actions";

type Item = { key: string; label: string };

/** Choose what Today shows and in what order. Saved to the person's account, so it follows them to any device. */
export function TodayCustomize({ all, hidden }: { all: readonly Item[]; hidden: string[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [order, setOrder] = useState(all.map((p) => p.key));
  const [off, setOff] = useState(new Set(hidden));
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const label = (key: string) => all.find((p) => p.key === key)!.label;

  const move = (i: number, by: number) => setOrder((o) => {
    const next = [...o];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    return next;
  });

  function save(layout: { order: string[]; hidden: string[] }) {
    start(async () => {
      const result = await saveTodayLayout(layout);
      if (result.error) return setError(result.error);
      ref.current?.close();
    });
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary gap-2"
        onClick={() => { setOrder(all.map((p) => p.key)); setOff(new Set(hidden)); setError(""); ref.current?.showModal(); }}
      >
        <SlidersHorizontal size={16} aria-hidden="true" />Customize
      </button>
      <dialog ref={ref} aria-label="Customize Today" className="m-auto max-h-[90dvh] w-[min(28rem,calc(100vw-2rem))] rounded-[20px] bg-surface p-0 text-left text-ink shadow-float backdrop:bg-black/30">
        <h2 className="px-6 pt-6 pb-1 font-display text-2xl font-bold tracking-tight">Customize Today</h2>
        <p className="px-6 pb-3 text-sm text-ink-2">Tick what you want to see, and move the most important to the top.</p>
        <ul className="divide-y divide-line border-y border-line">
          {order.map((key, i) => (
            <li key={key} className="flex items-center gap-2 px-6 py-1.5">
              <label className="flex min-h-11 flex-1 items-center gap-3 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-5 accent-ink"
                  checked={!off.has(key)}
                  onChange={(e) => setOff((s) => { const n = new Set(s); if (e.target.checked) n.delete(key); else n.add(key); return n; })}
                />
                {label(key)}
              </label>
              <button type="button" aria-label={`Move ${label(key)} up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-10 place-items-center rounded-lg hover:bg-sunken disabled:opacity-30"><ArrowUp size={16} aria-hidden="true" /></button>
              <button type="button" aria-label={`Move ${label(key)} down`} disabled={i === order.length - 1} onClick={() => move(i, 1)} className="grid size-10 place-items-center rounded-lg hover:bg-sunken disabled:opacity-30"><ArrowDown size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="mx-6 mt-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2 px-6 py-5">
          <button type="button" className="btn btn-quiet" disabled={saving} onClick={() => save({ order: [], hidden: [] })}>Reset</button>
          <span className="flex gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>Close</button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => save({ order, hidden: [...off] })}>{saving ? "Saving" : "Save"}</button>
          </span>
        </div>
      </dialog>
    </>
  );
}
