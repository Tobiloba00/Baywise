"use client";

import { useEffect } from "react";

/** The soft highlight that follows the cursor across a lit (main action) button. One listener for the whole app. */
export function ButtonLight() {
  useEffect(() => {
    let last: HTMLElement | null = null;
    const move = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.(".btn-primary, .btn-brand") as HTMLElement | null;
      if (last && last !== el) last.style.setProperty("--hl", "0");
      last = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
      el.style.setProperty("--hl", "1");
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => document.removeEventListener("pointermove", move);
  }, []);
  return null;
}
