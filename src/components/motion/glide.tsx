"use client";

import { useEffect, useRef } from "react";

const ACTIVE = '[aria-checked="true"],[aria-selected="true"],[aria-current="page"],[aria-current="true"],[aria-current="date"],[data-active="true"]';
const ITEM = 'a,button,[role="tab"],[role="radio"],[role="menuitem"]';

/**
 * A row of choices with one pill that glides to the chosen item, and a faint second pill that follows the pointer.
 * The items keep their own text colours; the pills sit behind them. Works with links, tabs, radios and menu items.
 */
export function Glide({ children, className = "", tone = "light", radius = "9999px", hover = true, label, role }: { children: React.ReactNode; className?: string; tone?: "light" | "ink" | "none"; radius?: string; hover?: boolean; label?: string; role?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = box.current;
    if (!root) return;
    let first = true;
    const place = (el: HTMLSpanElement | null, target: HTMLElement | null, instant = false) => {
      if (!el) return;
      if (!target) { el.style.opacity = "0"; return; }
      const r = root.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      if (instant) el.style.transition = "none";
      el.style.transform = `translate(${t.left - r.left + root.scrollLeft}px, ${t.top - r.top + root.scrollTop}px)`;
      el.style.width = `${t.width}px`;
      el.style.height = `${t.height}px`;
      el.style.opacity = "1";
      if (instant) { void el.offsetWidth; el.style.transition = ""; }
    };
    const sync = () => { place(pill.current, root.querySelector<HTMLElement>(ACTIVE), first); first = false; };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, subtree: true, childList: true, attributeFilter: ["aria-checked", "aria-selected", "aria-current", "data-active", "class"] });
    const ro = new ResizeObserver(sync);
    ro.observe(root);
    const over = (e: PointerEvent) => { if (!hover) return; const item = (e.target as Element).closest?.(ITEM) as HTMLElement | null; place(ghost.current, item && root.contains(item) && !item.matches(ACTIVE) ? item : null); };
    const leave = () => place(ghost.current, null);
    root.addEventListener("pointerover", over);
    root.addEventListener("pointerleave", leave);
    return () => { mo.disconnect(); ro.disconnect(); root.removeEventListener("pointerover", over); root.removeEventListener("pointerleave", leave); };
  }, [hover]);

  const fill = tone === "ink" ? "bg-chrome shadow-[0_6px_16px_-8px_rgb(28_27_25/0.6)]" : tone === "light" ? "bg-surface shadow-[0_1px_3px_rgb(28_27_25/0.15)]" : "";
  return (
    <div ref={box} role={role} aria-label={label} className={`glide relative isolate ${className}`}>
      <span ref={ghost} aria-hidden="true" className="glide-pill pointer-events-none absolute top-0 left-0 -z-10 bg-ink/[0.06] opacity-0" style={{ borderRadius: radius }} />
      {tone !== "none" && <span ref={pill} aria-hidden="true" className={`glide-pill pointer-events-none absolute top-0 left-0 -z-10 opacity-0 ${fill}`} style={{ borderRadius: radius }} />}
      {children}
    </div>
  );
}
