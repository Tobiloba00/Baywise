"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/ui";
import { boardStages } from "@/lib/format";
import { money } from "@/lib/money";
import type { Stage } from "@/lib/types";

// Column titles must fit a narrow column, including inside the stage menu.
const shortStage: Record<Stage, string> = { estimate: "Estimate", approval: "Approval", approved: "Approved", in_progress: "In progress", parts: "Parts", ready: "Ready", closed: "Closed" };

type Card = {
  id: string;
  number: number;
  stage: Stage;
  customer: string;
  vehicle: string;
  concern: string;
  tech: { name: string; initials: string } | null;
  due: string;
  total: number;
};

export function Board({ initial }: { initial: Card[] }) {
  const [cards, setCards] = useState(initial);
  const [tab, setTab] = useState<Stage>("approval"); // phone shows one stage at a time
  const move = (id: string, stage: Stage) => setCards((all) => all.map((c) => (c.id === id ? { ...c, stage } : c)));

  return (
    <>
      <PageHeader title="Job board" meta="Drag a card, or use its stage menu. Sample data, so moves are not saved." />

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden" role="group" aria-label="Stage">
        {boardStages.map((s) => (
          <button key={s} type="button" aria-pressed={tab === s} onClick={() => setTab(s)} className="btn btn-secondary shrink-0 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper">
            {shortStage[s]} <span className="tabular-nums opacity-70">{cards.filter((c) => c.stage === s).length}</span>
          </button>
        ))}
      </div>

      <div className="relative lg:grid lg:grid-cols-[repeat(6,minmax(10.5rem,1fr))] lg:items-start lg:gap-2 lg:overflow-x-auto lg:pb-4">
        {boardStages.map((stage) => {
          const column = cards.filter((c) => c.stage === stage);
          return (
            <section
              key={stage}
              aria-label={shortStage[stage]}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => move(e.dataTransfer.getData("text/plain"), stage)}
              className={`${tab === stage ? "block" : "hidden"} lg:block lg:self-stretch lg:rounded-lg lg:bg-sunken lg:p-2`}
            >
              <h2 className="hidden justify-between px-1 pb-2 text-sm font-semibold lg:flex">
                {shortStage[stage]}
                <span className="text-muted tabular-nums">{column.length}</span>
              </h2>
              <ul className="space-y-2">
                {column.map((c) => (
                  <li
                    key={c.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                    className={`panel cursor-grab p-3 ${stage === "approval" ? "border-t-2 border-t-accent" : ""}`}
                  >
                    <Link href={`/orders/${c.id}`} className="block">
                      <span className="flex flex-wrap justify-between gap-x-2 text-xs text-muted">
                        <span>#{c.number}</span>
                        <span className="whitespace-nowrap">{c.due}</span>
                      </span>
                      <span className="mt-1 block font-semibold">{c.vehicle}</span>
                      <span className="block text-sm text-ink-2">{c.customer}</span>
                      <span className="mt-1 line-clamp-2 text-sm text-muted">{c.concern}</span>
                      <span className="mt-2 flex flex-wrap justify-between gap-x-2 text-sm">
                        <span className={c.tech ? "" : "text-accent-strong"}>{c.tech?.name ?? "No technician"}</span>
                        <span className="font-medium tabular-nums">{c.total ? money(c.total) : "No estimate"}</span>
                      </span>
                    </Link>
                    <label className="mt-2 block border-t border-line pt-2">
                      <span className="sr-only">Stage for repair order {c.number}</span>
                      <select value={c.stage} onChange={(e) => move(c.id, e.target.value as Stage)} className="input">
                        {boardStages.map((s) => <option key={s} value={s}>{shortStage[s]}</option>)}
                      </select>
                    </label>
                  </li>
                ))}
              </ul>
              {column.length === 0 && <p className="rounded-md border border-dashed border-line-strong px-3 py-6 text-center text-sm text-muted">Nothing in this stage</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
