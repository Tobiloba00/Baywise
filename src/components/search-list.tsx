"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "./ui";

export type Row = { id: string; href?: string; group?: string; search: string; cells: React.ReactNode[] };

/** A searchable list: a table on laptop, stacked rows on phone. */
export function SearchList({ rows, columns, numeric = [], groups, phone, placeholder, noun }: {
  rows: Row[];
  columns: string[];
  numeric?: number[];
  groups?: string[];
  phone: { title: number; subtitle: number; aside?: number; badge?: number; footer?: number };
  placeholder: string;
  noun: string;
}) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState(groups?.[0] ?? "All");
  const shown = rows.filter((r) => (group === "All" || r.group === group) && r.search.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap gap-3 border-b border-line p-3">
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="input basis-full sm:max-w-md sm:flex-1 sm:basis-0" />
        {groups && (
          <div role="group" aria-label="Filter" className="flex gap-1">
            {groups.map((g) => (
              <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)} className="btn btn-quiet aria-pressed:bg-sunken aria-pressed:font-semibold aria-pressed:text-ink">
                {g}
              </button>
            ))}
          </div>
        )}
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title={`No ${noun} match`}
          action={<button type="button" className="btn btn-secondary" onClick={() => { setQuery(""); setGroup("All"); }}>Clear search and filters</button>}
        >
          Check the spelling, or try a shorter search.
        </EmptyState>
      ) : (
        <>
          <table className="data-table hidden lg:table">
            <thead>
              <tr>{columns.map((c, i) => <th key={c} className={numeric.includes(i) ? "num" : ""}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id} className={r.href ? "relative hover:bg-sunken" : ""}>
                  {r.cells.map((cell, i) => (
                    <td key={i} className={numeric.includes(i) ? "num" : ""}>
                      {i === 0 && r.href ? <Link href={r.href} className="font-medium after:absolute after:inset-0">{cell}</Link> : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line lg:hidden">
            {shown.map((r) => {
              const body = (
                <span className="flex items-start justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{r.cells[phone.title]}</span>
                    <span className="block text-sm text-muted">{r.cells[phone.subtitle]}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-sm tabular-nums">
                    {phone.aside !== undefined && <span className="font-medium">{r.cells[phone.aside]}</span>}
                    {phone.badge !== undefined && r.cells[phone.badge]}
                  </span>
                </span>
              );
              return (
                <li key={r.id}>
                  {r.href ? <Link href={r.href} className="block active:bg-sunken">{body}</Link> : body}
                  {phone.footer !== undefined && <div className="px-4 pb-3">{r.cells[phone.footer]}</div>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
