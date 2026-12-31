"use client";

import { useEffect, useRef } from "react";

/**
 * A figure that counts up from zero the first time it comes into view, keeping its own format
 * ("$2,733.50", "52%", "12"). The real value is in the page from the start, for readers and search engines.
 */
export function CountUp({ value, duration = 900 }: { value: string; duration?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = el.current;
    const m = /^([^\d-]*)(-?[\d,]+(?:\.(\d+))?)(.*)$/.exec(value);
    if (!node || !m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const [, before, num, decimals = "", after] = m;
    const target = Number(num.replace(/,/g, ""));
    if (!Number.isFinite(target) || target === 0) return;
    const fmt = new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals.length, maximumFractionDigits: decimals.length, useGrouping: num.includes(",") });
    let raf = 0;
    const run = () => {
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        node.textContent = `${before}${fmt.format(target * eased)}${after}`;
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.4 });
    io.observe(node);
    return () => { io.disconnect(); cancelAnimationFrame(raf); node.textContent = value; };
  }, [value, duration]);
  return <span ref={el} className="tabular-nums">{value}</span>;
}
