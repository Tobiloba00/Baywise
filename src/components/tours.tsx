"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { markTour } from "@/app/(app)/tour-actions";
import type { Role } from "@/lib/types";

type Step = { target: string; title: string; body: string };
type Tour = { key: string; when: (path: string) => boolean; steps: (desk: boolean) => Step[] };

// Short on purpose. The welcome tour covers the sidebar; every other screen gets its own small tour
// the first time it is opened, at most one a day, so nobody sits through the whole product at once.
const tours: Tour[] = [
  {
    key: "welcome",
    when: (p) => p === "/dashboard",
    steps: (desk) => [
      { target: "nav-dashboard", title: "Today", body: desk ? "Your starting point: cars in the bays, what needs you, and who is due today." : "Your starting point: the jobs assigned to you and when they are due." },
      { target: "nav-board", title: "Board", body: "Every car, grouped by who you are waiting on. Orange is waiting, green is ready, red is stuck or late." },
      { target: "nav-orders", title: "Orders", body: desk ? "A repair order holds the problem, the work, the estimate and the invoice for one visit." : "Open a job to see the work to do, log what you did and the parts you used." },
      ...(desk ? [{ target: "nav-customers", title: "Customers", body: "Customers and their cars. Add a customer, their car and what is wrong in one go." }] : []),
      { target: "account", title: "Your account", body: "Your profile, settings and this tour are in this menu. You can replay it any time." },
    ],
  },
  {
    key: "board",
    when: (p) => p === "/board",
    steps: () => [{ target: "page-title", title: "The job board", body: "Cars are grouped by who you are waiting on, so the next move is always clear. Late or stuck jobs are flagged in red with a word." }],
  },
  {
    key: "orders",
    when: (p) => p === "/orders",
    steps: (desk) => [
      { target: "page-title", title: "Repair orders", body: "Open orders first. Search by number, customer, car or plate." },
      ...(desk ? [{ target: "page-actions", title: "Start here", body: "New repair order asks for the car and what the customer reported. New here? Add the customer on the Customers page, and the car and problem go in with them." }] : []),
    ],
  },
  {
    key: "customers",
    when: (p) => p === "/customers",
    steps: () => [{ target: "page-actions", title: "Add a customer", body: "Enter the name, then choose whether to add their car and what is wrong right now or later. It all happens in one place." }],
  },
  {
    key: "order",
    when: (p) => /^\/orders\/[^/]+$/.test(p),
    steps: (desk) => desk
      ? [
          { target: "jobs", title: "Jobs and estimate", body: "Add a job, then its lines: labor, parts and fees. Press Edit on any line to change the price right there. Send the customer a link to approve." },
          { target: "worklog", title: "What the technician did", body: "Notes and parts used show up here as they are logged. Turn a used part into a line on a job, or waive it." },
        ]
      : [{ target: "worklog", title: "Log your work", body: "Write what you did, and pick the parts you used. You can only pick as many as are on the shelf, and the count updates for everyone." }],
  },
  {
    key: "appointments",
    when: (p) => p === "/appointments",
    steps: () => [{ target: "page-actions", title: "Book a visit", body: "Pick the customer's car, a day and a time. Confirm it once you have spoken to them." }],
  },
  {
    key: "inventory",
    when: (p) => p === "/inventory",
    steps: () => [{ target: "page-actions", title: "Your shelves", body: "Add parts with their cost and price. Use -1 and +1 to adjust a count. Low stock is flagged on Today." }],
  },
];

const visible = (el: Element | null): el is HTMLElement => !!el && (el as HTMLElement).getClientRects().length > 0;
const find = (target: string) => Array.from(document.querySelectorAll(`[data-tour="${target}"]`)).find(visible) ?? null;
const today = () => new Date().toISOString().slice(0, 10);

export function Tours({ role, seen }: { role: Role; seen: string[] }) {
  const path = usePathname();
  const [active, setActive] = useState<{ key: string; steps: Step[] } | null>(null);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const done = useRef(new Set(seen));
  const nextRef = useRef<HTMLButtonElement>(null);
  const desk = role !== "technician";

  // Choose a tour for this screen, if one is due.
  useEffect(() => {
    const tour = tours.find((t) => t.when(path) && !done.current.has(t.key));
    const last = localStorage.getItem("baywise-tour-day");
    const due = !!tour && (tour.key === "welcome" || last !== today()); // one tour a day beyond the welcome
    const timer = setTimeout(
      () => {
        setActive(null);
        if (!tour || !due) return;
        const steps = tour.steps(desk).filter((s) => find(s.target));
        if (!steps.length) return;
        setIndex(0);
        setActive({ key: tour.key, steps });
      },
      due ? 900 : 0,
    );
    return () => clearTimeout(timer);
  }, [path, desk]);

  const finish = useCallback(() => {
    if (!active) return;
    done.current.add(active.key);
    localStorage.setItem("baywise-tour-day", today());
    void markTour(active.key);
    setActive(null);
  }, [active]);

  const step = active?.steps[index];

  useLayoutEffect(() => {
    if (!step) return;
    const place = () => {
      const el = find(step.target);
      if (!el) return setRect(null);
      el.scrollIntoView({ block: el.getBoundingClientRect().height > window.innerHeight * 0.6 ? "start" : "center", behavior: "instant" as ScrollBehavior });
      setRect(el.getBoundingClientRect());
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [step]);

  useEffect(() => {
    if (!step) return;
    nextRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, finish]);

  if (!active || !step || !rect) return null;
  const last = index === active.steps.length - 1;
  const pad = 6;
  const high = window.innerHeight;
  const seenTop = Math.max(rect.top, 0);
  const seenBottom = Math.min(rect.bottom, high);
  const need = 230; // the popover's height with some air
  const wide = window.innerWidth >= 640;
  const left = wide ? Math.min(Math.max(12, rect.left), window.innerWidth - 372) : 12;
  // Below the target if it fits, else above it, else pinned to the bottom of the screen. Never off screen.
  let popover: React.CSSProperties;
  if (!wide) popover = { left: 12, right: 12, bottom: 84 };
  else if (high - seenBottom >= need) popover = { left, top: seenBottom + 14, width: 360 };
  else if (seenTop >= need) popover = { left, bottom: high - seenTop + 14, width: 360 };
  else popover = { left, bottom: 20, width: 360 };

  return (
    <div className="no-print fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={`Tour: ${step.title}`}>
      <div className="absolute inset-0" onClick={finish} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute rounded-xl ring-2 ring-brand transition-all duration-200"
        style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: "0 0 0 9999px rgba(28,27,25,0.55)" }}
      />
      <div className="absolute rounded-2xl border border-line-strong bg-surface p-5 text-ink shadow-float" style={popover}>
        <p className="text-xs font-semibold text-muted">{index + 1} of {active.steps.length}</p>
        <h2 className="mt-1 text-[1.75rem] leading-none">{step.title}</h2>
        <p className="mt-2 text-sm text-ink-2">{step.body}</p>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button type="button" className="btn btn-quiet" onClick={finish}>Skip tour</button>
          <span className="flex gap-2">
            {index > 0 && <button type="button" className="btn btn-secondary" onClick={() => setIndex(index - 1)}>Back</button>}
            <button ref={nextRef} type="button" className="btn btn-primary" onClick={() => (last ? finish() : setIndex(index + 1))}>{last ? "Done" : "Next"}</button>
          </span>
        </div>
      </div>
    </div>
  );
}
