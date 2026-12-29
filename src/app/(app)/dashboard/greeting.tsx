"use client";

import { useEffect, useState } from "react";

const KEY = "baywise-last-seen";

/**
 * Says hello the right way for the time of day, or "Welcome back" when this person was here earlier today,
 * then steps aside after a moment for the day's title. Under reduced motion it simply stays.
 */
export function Greeting({ name, hour, day, meta, children }: { name: string; hour: number; day: string; meta: string; children?: React.ReactNode }) {
  const first = name.trim().split(" ")[0];
  const timely = hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const [back, setBack] = useState(false);
  const [phase, setPhase] = useState<"hello" | "leaving" | "day">("hello");

  useEffect(() => {
    const seen = Number(localStorage.getItem(KEY) || 0);
    localStorage.setItem(KEY, String(Date.now()));
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = [
      window.setTimeout(() => setBack(seen > 0 && Date.now() - seen > 60_000 && new Date(seen).toDateString() === new Date().toDateString()), 0),
      ...(still ? [] : [window.setTimeout(() => setPhase("leaving"), 3400), window.setTimeout(() => setPhase("day"), 3900)]),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  const hello = back ? `Welcome back, ${first}` : `${timely}, ${first}`;
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-b border-line pb-6">
      <div className="relative min-h-[6.5rem] min-w-0 flex-1 lg:min-h-[7.5rem]">
        {phase !== "day" ? (
          <div key="hello" className={phase === "leaving" ? "lift-out" : "rise-in"}>
            <h1 data-tour="page-title" className="text-[3rem] leading-[0.92] lg:text-[4.25rem]">{hello}</h1>
            <p className="mt-3 text-base text-muted">{back ? "Here is where the day stands." : meta}</p>
          </div>
        ) : (
          <div key="day" className="rise-in">
            <h1 data-tour="page-title" className="text-[3rem] leading-[0.92] lg:text-[4.25rem]">{day}</h1>
            <p className="mt-3 text-base text-muted">{meta}</p>
          </div>
        )}
      </div>
      {children && <div data-tour="page-actions" className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
