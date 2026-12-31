"use client";

import { useEffect, useRef } from "react";

/** Content that rises gently into place as it scrolls into view. Visible from the start without JavaScript. */
export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = node.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.9) return; // already on screen: leave it alone
    node.dataset.reveal = "waiting";
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { node.style.transitionDelay = `${delay}ms`; node.dataset.reveal = "in"; io.disconnect(); } }, { threshold: 0.15 });
    io.observe(node);
    return () => io.disconnect();
  }, [delay]);
  return <div ref={el} className={`reveal ${className}`}>{children}</div>;
}

/** A card with a soft light that follows the pointer across it. */
export function Spotlight({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`spotlight ${className}`}
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--sx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--sy", `${e.clientY - r.top}px`); }}
    >
      {children}
    </div>
  );
}
