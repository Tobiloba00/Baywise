import type { Metadata } from "next";
import { ApprovalBadge, Badge, EmptyState, Field, Logo, Panel, Skeleton, StageBadge } from "@/components/ui";
import { boardStages } from "@/lib/format";

export const metadata: Metadata = { title: "Design system", robots: { index: false } };

const colors = [
  ["Paper", "bg-paper"], ["Surface", "bg-surface"], ["Sunken", "bg-sunken"], ["Line", "bg-line"],
  ["Ink", "bg-ink"], ["Muted", "bg-muted"], ["Waiting and late", "bg-accent"], ["Our move", "bg-ours"], ["Ready", "bg-ok"], ["Bay line", "bg-mark"],
  ["Ready", "bg-ok"], ["Waiting", "bg-warn"], ["Problem", "bg-bad"],
];

export default function DesignPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <Logo />
      <h1 className="text-2xl font-semibold">Design system</h1>
      <Panel title="Color">
        <ul className="grid grid-cols-3 gap-3 p-4 sm:grid-cols-6">
          {colors.map(([name, cls]) => <li key={name} className="text-xs"><span className={`mb-1 block h-12 rounded-md border border-line ${cls}`} />{name}</li>)}
        </ul>
      </Panel>
      <Panel title="Type: IBM Plex Sans">
        <div className="space-y-2 p-4">
          <p className="text-4xl font-semibold tracking-tight">Page headline 36</p>
          <p className="text-2xl font-semibold">Screen title 24</p>
          <p className="text-base">Body 16. Pads are at 2 mm and the rotors are scored.</p>
          <p className="text-sm text-muted">Supporting 14. Promised today at 4:00 PM.</p>
          <p className="text-2xl font-semibold tabular-nums">$1,284.50 · 98,412 mi</p>
        </div>
      </Panel>
      <Panel title="Buttons and fields">
        <div className="space-y-4 p-4">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary">Primary</button>
            <button type="button" className="btn btn-secondary">Secondary</button>
            <button type="button" className="btn btn-quiet">Quiet</button>
          </div>
          <Field label="Customer concern" hint="Use the customer's words."><input className="input" placeholder="Grinding noise when braking" /></Field>
        </div>
      </Panel>
      <Panel title="Status">
        <div className="flex flex-wrap gap-2 p-4">
          {boardStages.map((s) => <StageBadge key={s} stage={s} />)}
          <ApprovalBadge approval="approved" />
          <ApprovalBadge approval="declined" />
          <Badge tone="bad">Out of stock</Badge>
        </div>
      </Panel>
      <div className="grid items-start gap-6 sm:grid-cols-3">
        <Panel title="Loading"><Skeleton rows={4} /></Panel>
        <Panel title="Empty"><EmptyState title="No repair orders yet">Orders you open appear here.</EmptyState></Panel>
        <Panel title="Error"><EmptyState title="This page didn't load">Nothing was changed. Try again.</EmptyState></Panel>
      </div>
    </main>
  );
}
