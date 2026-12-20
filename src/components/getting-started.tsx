import Link from "next/link";
import { Check } from "lucide-react";
import { LiftArt } from "./ui";

export type Step = { title: string; hint: string; href: string; done: boolean };

/** A new shop's first screen: what to do, in order, with the next step as the one loud button. */
export function GettingStarted({ steps, extra }: { steps: Step[]; extra?: React.ReactNode }) {
  const next = steps.findIndex((s) => !s.done);
  return (
    <section aria-label="Getting started" className="panel grid overflow-hidden lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="flex flex-col justify-between gap-6 border-b border-line bg-sunken p-6 lg:border-r lg:border-b-0 lg:p-8">
        <div>
          <h2 className="font-display text-5xl leading-[0.95] font-extrabold lg:text-6xl">Your first car is three steps away</h2>
          <p className="mt-3 max-w-sm text-muted">Add who is bringing the car in, then the car, then the work. The board and today&rsquo;s list fill in as you go.</p>
        </div>
        <LiftArt className="h-28 w-auto self-start text-ink" />
      </div>
      <div className="p-2 lg:p-4">
        <ol>
          {steps.map((step, i) => (
            <li key={step.title} className="border-b border-line last:border-0">
              <Link href={step.href} className="flex min-h-[4.5rem] items-center gap-4 rounded-lg px-3 py-3 hover:bg-sunken">
                <span
                  aria-hidden="true"
                  className={`grid size-9 shrink-0 place-items-center rounded-full font-display text-base font-bold ${step.done ? "bg-ok text-surface" : i === next ? "bg-brand text-chrome" : "bg-sunken text-muted ring-1 ring-line-strong ring-inset"}`}
                >
                  {step.done ? <Check size={18} strokeWidth={3} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block font-display text-2xl leading-none font-extrabold ${step.done ? "text-muted line-through decoration-1" : ""}`}>{step.title}</span>
                  <span className="block text-sm text-muted">{step.hint}</span>
                </span>
                {i === next && <span className="btn btn-primary hidden sm:inline-flex">Start</span>}
                {step.done && <span className="sr-only">Done</span>}
              </Link>
            </li>
          ))}
        </ol>
        {extra && <div className="mt-2 border-t border-line px-3 pt-4 pb-2">{extra}</div>}
      </div>
    </section>
  );
}
