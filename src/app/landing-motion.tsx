"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui";

/** The end of the headline, changing every few seconds: paperwork, phone tag, whiteboard. */
export function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % words.length), 2800);
    return () => window.clearInterval(t);
  }, [words.length]);
  return (
    <span key={i} className="word-in inline-block" aria-hidden="true">{words[i]}</span>
  );
}

type Event = { who: string; what: string; tone: "ok" | "accent" | "ours" | "bad"; word: string };

const events: Event[] = [
  { who: "2019 Toyota Camry", what: "Customer approved front brakes, $542.00", tone: "ok", word: "Approved" },
  { who: "2018 Ford Explorer", what: "Parts arrived, back on the lift", tone: "ours", word: "In progress" },
  { who: "2022 Mazda CX-5", what: "Ready for pickup, customer texted", tone: "ok", word: "Ready" },
  { who: "2016 Chevrolet Silverado", what: "Estimate link texted to the customer", tone: "accent", word: "Waiting" },
  { who: "Invoice #2006", what: "Paid by check, $509.80", tone: "ok", word: "Paid" },
  { who: "2013 Jeep Wrangler", what: "Promised 4:00 PM, running late", tone: "bad", word: "Late" },
];

/** What the shop sees happening, one update at a time, newest on top. A sample shop, made-up customers. */
export function ShopFeed() {
  const [n, setN] = useState(3);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setN((k) => k + 1), 3200);
    return () => window.clearInterval(t);
  }, []);
  const shown = [0, 1, 2].map((k) => ({ e: events[(n - 1 - k + events.length * 100) % events.length], key: n - k }));
  return (
    <ol aria-label="Live updates from a sample shop" className="space-y-2">
      {shown.map(({ e, key }, idx) => (
        <li key={key} className={`flex items-center gap-3 rounded-2xl border border-line bg-surface/95 px-3.5 py-2.5 shadow-[var(--shadow-float)] backdrop-blur transition-opacity duration-500 ${idx === 0 ? "feed-in" : ""}`} style={{ opacity: 1 - idx * 0.22 }}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{e.who}</span>
            <span className="block truncate text-xs text-muted">{e.what}</span>
          </span>
          <Badge tone={e.tone}>{e.word}</Badge>
        </li>
      ))}
    </ol>
  );
}
