import { Circle, CircleCheck, Hourglass, OctagonAlert, Wrench } from "lucide-react";
import Link from "next/link";
import { stageName } from "@/lib/format";
import type { Approval, Stage } from "@/lib/types";

export function Logo({ className = "", markClass = "text-chrome" }: { className?: string; markClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[1.75rem] leading-none font-extrabold ${className}`}>
      {/* A car raised on a two-post lift: posts, arms under the sills, wheels off the floor. */}
      <svg width="36" height="28" viewBox="0 0 36 28" fill="none" aria-hidden="true" className={markClass}>
        <rect x="1" y="1" width="3.500" height="26" rx="1" fill="currentColor" />
        <rect x="31.500" y="1" width="3.500" height="26" rx="1" fill="currentColor" />
        <rect x="4.500" y="19.500" width="27" height="2.500" fill="currentColor" opacity=".55" />
        <path d="M8 16.500v-2.200q0-1.300 1.400-1.600l2.600-.5 3-3.700q.8-.9 2-.9h5q1.200 0 2 .9l2.600 3.300 2.200.6q1.200.3 1.200 1.600v2.500z" fill="currentColor" />
        <circle cx="12.500" cy="17" r="2.600" fill="var(--color-surface)" stroke="currentColor" strokeWidth="1.600" />
        <circle cx="26.500" cy="17" r="2.600" fill="var(--color-surface)" stroke="currentColor" strokeWidth="1.600" />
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
export function TagHeader({ back, kicker, title, children, actions, media }: {
  back: { href: string; label: string };
  kicker: string;
  title: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  /** A photo of the car, shown on the right on a laptop and on top on a phone. */
  media?: React.ReactNode;
}) {
  return (
    <>
      <Link href={back.href} className="mb-2 inline-flex min-h-8 items-center text-sm font-medium text-muted hover:text-ink">
        <span aria-hidden="true" className="mr-1.5">&larr;</span>
        {back.label}
      </Link>
      <header className={`panel mb-8 gap-x-8 gap-y-5 p-6 lg:p-8 ${media ? "grid grid-cols-[minmax(0,1fr)] items-center lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]" : "flex flex-wrap items-end justify-between"}`}>
        {media && <div className="lg:order-2">{media}</div>}
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-mono text-sm font-medium text-ink-2">
            <span aria-hidden="true" className="size-2.5 bg-chrome" />
            {kicker}
          </p>
          <h1 className="mt-3 text-[3rem] leading-[0.92] lg:text-[4.5rem]">{title}</h1>
          {children && <div className="mt-4 flex flex-wrap items-center gap-3 text-muted">{children}</div>}
          {media && actions && <div className="mt-6 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {!media && actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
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

// An icon as well as a word and a colour, so a status survives a grey screen and colour blindness.
const marks: Record<Tone, typeof Circle> = { neutral: Circle, ours: Wrench, accent: Hourglass, ok: CircleCheck, warn: Hourglass, bad: OctagonAlert };

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  const Icon = marks[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${tones[tone]}`}>
      <Icon aria-hidden="true" size={13} strokeWidth={2.4} className="shrink-0" />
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

const artProps = { viewBox: "0 0 240 124", "aria-hidden": true, fill: "none", stroke: "currentColor", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const yellow = { stroke: "var(--color-brand)", strokeWidth: 5 } as const;

/** The illustration set: one line weight, ink with a yellow accent, drawn from the things in a shop. */
export type ArtKind = "lift" | "shelf" | "tag" | "clipboard" | "chart" | "planner";
export function Art({ kind = "lift", className = "" }: { kind?: ArtKind; className?: string }) {
  if (kind === "lift") return <LiftArt className={className} />;
  return (
    <svg {...artProps} className={className}>
      <path d="M8 112h224" />
      {kind === "shelf" && (
        <>
          <path d="M30 12v100M210 12v100M30 46h180M30 86h180" />
          <path d="M44 46V24h28v22zM78 46V32h20v14zM150 46V20h34v26z" />
          <path d="M44 38h28" {...yellow} />
          <path d="M40 86V60h36v26zM84 86V66h22v20zM150 86V62q0-4 4-4h16q4 0 4 4v24z" />
          <path d="M150 72h24" {...yellow} />
          <path d="M120 86V70h16v16" />
        </>
      )}
      {kind === "tag" && (
        <>
          <path d="M84 14h72q8 0 8 8v82q0 8-8 8H84q-8 0-8-8V22q0-8 8-8z" />
          <circle cx="120" cy="30" r="6" />
          <path d="M96 52h48M96 66h32" />
          <path d="M94 88h52v12H94z" {...yellow} />
          <path d="M120 24V8M120 8c-14 0-24 6-24 6" />
        </>
      )}
      {kind === "clipboard" && (
        <>
          <path d="M72 18h96q6 0 6 6v86H66V24q0-6 6-6z" />
          <path d="M104 18v-6h32v6M104 18h32" />
          <path d="M86 46h68M86 62h68M86 78h40" />
          <path d="M86 94l8 8 16-18" {...yellow} />
        </>
      )}
      {kind === "chart" && (
        <>
          <path d="M30 12v100M30 112h180" />
          <path d="M48 112V84h22v28M84 112V64h22v48M120 112V74h22v38M192 112V40" />
          <path d="M156 112V40h22v72" {...yellow} />
        </>
      )}
      {kind === "planner" && (
        <>
          <path d="M44 22h152q6 0 6 6v84H38V28q0-6 6-6z" />
          <path d="M38 44h164M80 22V10M160 22V10M80 44v68M120 44v68M160 44v68M38 78h164" />
          <path d="M84 50h32v22H84z" {...yellow} />
        </>
      )}
    </svg>
  );
}

export function EmptyState({ title, children, action, art = false }: { title: string; children?: React.ReactNode; action?: React.ReactNode; art?: boolean | ArtKind }) {
  return (
    <div className="px-6 py-10 text-center">
      {art && <Art kind={art === true ? "lift" : art} className="mx-auto mb-5 h-24 w-auto text-ink" />}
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

const steps: { key: Stage[]; label: string }[] = [
  { key: ["estimate"], label: "Estimate" },
  { key: ["approval"], label: "Approval" },
  { key: ["approved"], label: "Approved" },
  { key: ["in_progress", "parts"], label: "In progress" },
  { key: ["ready"], label: "Ready" },
  { key: ["closed"], label: "Picked up" },
];

/** Where the car is in the shop's flow, as a row of steps. Waiting on parts shows on the In progress step. */
export function StageSteps({ stage }: { stage: Stage }) {
  const at = steps.findIndex((s) => s.key.includes(stage));
  return (
    <ol aria-label="Progress" className="flex w-full items-center gap-1 overflow-x-auto pb-1">
      {steps.map((s, i) => {
        const done = i < at;
        const here = i === at;
        const tone = here && stage === "parts" ? "bg-accent text-chrome" : here && stage === "approval" ? "bg-accent text-chrome" : here && stage === "ready" ? "bg-ok text-surface" : here ? "bg-chrome text-surface" : done ? "bg-ours-soft text-ink" : "bg-transparent text-muted ring-1 ring-line-strong ring-inset";
        return (
          <li key={s.label} aria-current={here ? "step" : undefined} className="flex shrink-0 items-center gap-1">
            <span className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap ${tone}`}>
              {done && <CircleCheck size={13} aria-hidden="true" />}
              {here && stage === "parts" ? "Needs parts" : s.label}
            </span>
            {i < steps.length - 1 && <span aria-hidden="true" className={`h-px w-4 ${i < at ? "bg-chrome" : "bg-line-strong"}`} />}
          </li>
        );
      })}
    </ol>
  );
}

/** Jump links to the sections of a long record page. Sticks under the top bar on a laptop. */
export function SectionNav({ items }: { items: [string, string][] }) {
  return (
    <nav aria-label="On this page" className="no-print sticky top-16 z-10 mb-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface/90 p-1 shadow-[var(--shadow-card)] backdrop-blur-md lg:top-24">
      {items.map(([href, label]) => <a key={href} href={href} className="inline-flex min-h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold text-ink-2 transition-colors hover:bg-chrome hover:text-surface">{label}</a>)}
    </nav>
  );
}
