import Link from "next/link";
import { stageName } from "@/lib/format";
import type { Approval, Stage } from "@/lib/types";

export function Logo({ className = "", markClass = "text-chrome" }: { className?: string; markClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[1.75rem] leading-none font-extrabold ${className}`}>
      {/* A car on a two-post lift: the mark is the thing the shop does all day. */}
      <svg width="28" height="22" viewBox="0 0 28 22" aria-hidden="true" className={markClass}>
        <path d="M2 21V2h3v19zM23 21V2h3v19z" fill="currentColor" />
        <path d="M5 14h18v3H5z" fill="currentColor" opacity=".55" />
        <path d="M7 11q0-2 2-2.500l2-3q.7-1 2-1h4q1.300 0 2 1l2 3q2 .5 2 2.500v1H7z" fill="currentColor" />
      </svg>
      Baywise
    </span>
  );
}

/** The vehicle's plate, set the way it is stamped. Nothing renders without one. */
export function Plate({ children }: { children?: string | null }) {
  return children ? <span className="plate">{children}</span> : null;
}

export function PageHeader({ title, meta, back, children }: {
  title: string;
  meta?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-2 inline-flex min-h-8 items-center text-sm font-medium text-muted hover:text-ink">
            <span aria-hidden="true" className="mr-1.5">&larr;</span>
            {back.label}
          </Link>
        )}
        <h1 data-tour="page-title" className="text-[3rem] leading-[0.92] lg:text-[4.25rem]">{title}</h1>
        {meta && <div className="mt-3 text-base text-muted">{meta}</div>}
      </div>
      {children && <div data-tour="page-actions" className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

/** A record's title as a hang tag: the punched hole, a mono kicker, the name, and what is attached to it. */
export function TagHeader({ back, kicker, title, children, actions }: {
  back: { href: string; label: string };
  kicker: string;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <>
      <Link href={back.href} className="mb-2 inline-flex min-h-8 items-center text-sm font-medium text-muted hover:text-ink">
        <span aria-hidden="true" className="mr-1.5">&larr;</span>
        {back.label}
      </Link>
      <header className="panel mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-5 p-6 lg:p-8">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-sm font-medium text-ink-2">
            <span aria-hidden="true" className="size-2.5 bg-chrome" />
            {kicker}
          </p>
          <h1 className="mt-3 text-[3rem] leading-[0.92] lg:text-[4.5rem]">{title}</h1>
          {children && <div className="mt-4 flex flex-wrap items-center gap-3 text-muted">{children}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
    </>
  );
}

export function Panel({ title, action, children, className = "" }: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel overflow-hidden ${className}`}>
      {title && (
        <div className="flex min-h-14 items-center justify-between gap-3 border-b border-line px-5 py-3">
          <h2 className="text-[1.625rem] leading-none">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="divide-y divide-line text-sm">
      {items.map(([term, value]) => (
        <div key={term} className="flex justify-between gap-4 px-5 py-2.5">
          <dt className="text-muted">{term}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type Tone = "neutral" | "ours" | "accent" | "ok" | "warn" | "bad";
const tones: Record<Tone, string> = {
  neutral: "bg-sunken text-ink-2 ring-line-strong",
  ours: "bg-ours-soft text-ours ring-ours/30",
  accent: "bg-accent-soft text-accent-strong ring-accent/50",
  ok: "bg-ok-soft text-ok-strong ring-ok/40",
  warn: "bg-warn-soft text-accent-strong ring-accent/50",
  bad: "bg-bad-soft text-bad-strong ring-bad/40",
};

// Shape as well as colour, so a status survives a grey screen and colour blindness.
const marks: Record<Tone, string> = { neutral: "○", ours: "●", accent: "◐", ok: "✓", warn: "◐", bad: "!" };

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${tones[tone]}`}>
      <span aria-hidden="true" className="text-[0.625rem] leading-none">{marks[tone]}</span>
      {children}
    </span>
  );
}

// The same meanings everywhere: orange is waiting, dark is our move,
// green is ready to hand back, red is stuck or late. Every status carries its word.
const stageTone: Record<Stage, Tone> = {
  estimate: "ours",
  approval: "accent",
  approved: "ours",
  in_progress: "ours",
  parts: "accent",
  ready: "ok",
  closed: "neutral",
};

export const StageBadge = ({ stage }: { stage: Stage }) => <Badge tone={stageTone[stage]}>{stageName[stage]}</Badge>;

export function ApprovalBadge({ approval }: { approval: Approval }) {
  if (approval === "approved") return <Badge tone="ok">Approved</Badge>;
  if (approval === "declined") return <Badge tone="bad">Declined</Badge>;
  return <Badge tone="accent">Needs approval</Badge>;
}

/** A car on a two-post lift, in line art. The one illustration the product uses. */
export function LiftArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 124" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M8 112h224" />
      <path d="M34 112V16h10v96M196 112V16h10v96" />
      <path d="M34 24h10M196 24h10" />
      <path d="M44 88h22M174 88h22" stroke="var(--color-brand)" strokeWidth="5" />
      <path d="M58 84V72q0-6 8-8l18-4 14-16q4-4 10-4h28q6 0 10 4l12 16 18 4q8 2 8 8v12" />
      <path d="M58 84h18M100 84h44M168 84h14" />
      <path d="M92 58l10-12h16v12zM124 46h12q3 0 5 3l9 9h-26z" />
      <circle cx="88" cy="86" r="12" />
      <circle cx="88" cy="86" r="4" />
      <circle cx="156" cy="86" r="12" />
      <circle cx="156" cy="86" r="4" />
    </svg>
  );
}

export function EmptyState({ title, children, action, art = false }: { title: string; children?: React.ReactNode; action?: React.ReactNode; art?: boolean }) {
  return (
    <div className="px-6 py-10 text-center">
      {art && <LiftArt className="mx-auto mb-5 h-24 w-auto text-ink" />}
      <p className={art ? "font-display text-4xl leading-none font-extrabold" : "font-display text-2xl leading-none font-extrabold"}>{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-xl text-sm text-balance text-muted">{children}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse motion-reduce:animate-none">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-4 border-b border-line px-4 py-4 last:border-0">
          <div className="h-3 w-16 rounded bg-line" />
          <div className="h-3 flex-1 rounded bg-line" />
          <div className="h-3 w-24 rounded bg-line" />
        </div>
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold sm:whitespace-nowrap">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
