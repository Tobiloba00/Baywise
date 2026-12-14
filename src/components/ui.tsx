import Link from "next/link";
import { stageName } from "@/lib/format";
import type { Approval, Stage } from "@/lib/types";

/** `markClass` colours the three bay doors; yellow only reads on a dark ground. */
export function Logo({ className = "", markClass = "text-ink" }: { className?: string; markClass?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-extrabold tracking-tight ${className}`}>
      {/* Three bay doors */}
      <svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true" className={markClass}>
        <path d="M0 6 12 0l12 6v2H0Z" fill="currentColor" />
        <path d="M1 10h6v10H1zM9 10h6v10H9zM17 10h6v10h-6z" fill="currentColor" />
      </svg>
      Baywise
    </span>
  );
}

export function PageHeader({ title, meta, back, children }: {
  title: string;
  meta?: React.ReactNode;
  back?: { href: string; label: string };
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {back && (
          <Link href={back.href} className="mb-1 inline-flex min-h-8 items-center text-sm text-muted hover:text-ink">
            <span aria-hidden="true" className="mr-1">&larr;</span>
            {back.label}
          </Link>
        )}
        <h1 className="text-[1.75rem] leading-tight font-extrabold">{title}</h1>
        {meta && <div className="mt-1 text-sm text-muted">{meta}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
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
        <div className="flex min-h-12 items-center justify-between gap-3 border-b-2 border-line px-4 py-2">
          <h2 className="text-base font-extrabold">{title}</h2>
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
        <div key={term} className="flex justify-between gap-4 px-4 py-2.5">
          <dt className="text-muted">{term}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type Tone = "neutral" | "ours" | "accent" | "ok" | "warn" | "bad";
const tones: Record<Tone, string> = {
  neutral: "bg-paper text-ink",
  ours: "bg-ours text-white",
  accent: "bg-accent text-white",
  ok: "bg-ok text-white",
  warn: "bg-mark text-ink",
  bad: "bg-bad-soft text-bad",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-sm px-2 py-0.5 text-xs font-extrabold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

// The same meanings as the job board's signs: red is waiting on someone else,
// blue is our move, green is ready to hand back.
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

export function EmptyState({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse motion-reduce:animate-none">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex gap-4 border-b border-line px-4 py-4 last:border-0">
          <div className="h-3 w-16 rounded bg-sunken" />
          <div className="h-3 flex-1 rounded bg-sunken" />
          <div className="h-3 w-24 rounded bg-sunken" />
        </div>
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
