"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ClipboardList, FileText, History, Package, Users, Wrench, Droplets } from "lucide-react";
import { FormDialog } from "@/components/form-dialog";
import { Glide } from "@/components/motion/glide";
import { Badge, StageBadge } from "@/components/ui";
import { addJob, startVisit } from "../../actions";
import { hours, longDate, miles, shortDate } from "@/lib/format";
import { money } from "@/lib/money";
import type { Stage } from "@/lib/types";

export type FileVisit = { id: string; number: number; openedOn: string; stage: Stage; concern: string; mileageIn: number };
export type FileLine = { id: string; kind: string; description: string; qtyHundredths: number; amount: number };
export type FileJobView = { id: string; orderId: string; title: string; note: string; approval: string; type: "repair" | "maintenance"; lines: FileLine[]; total: number };
export type FileInvoiceView = { id: string; orderId: string; number: number; kind: "invoice" | "supplement"; sentOn: string; total: number; paid: number };
export type FileOwner = { id: string; from: string; to: string | null; customer: { id: string; name: string } };

type Tab = "overview" | "repairs" | "maintenance" | "parts" | "invoices" | "owners";

const maintenanceJobs = ["Oil and filter change", "Tire rotation", "Multi-point inspection", "Brake fluid flush", "Coolant flush", "Transmission fluid service", "Engine air filter", "Cabin air filter", "Wheel alignment", "Battery test", "Wiper blades", "Spark plugs service"];
const repairJobs = ["Brake pads and rotors", "Check engine light diagnosis", "Battery replacement", "Alternator replacement", "Starter replacement", "Water pump", "A/C repair", "Suspension repair", "Spark plugs and ignition coils", "Exhaust repair", "Leak repair"];

export type Logging = { vehicleId: string; mileage: number; today: string; open: { id: string; number: number } | null };

/** Same as LogWork, as the quieter partner button. */
function LogWorkSecondary(props: { kind: "repair" | "maintenance"; logging: Logging }) {
  return <LogWork {...props} variant="secondary" />;
}

/** Log maintenance or a repair from the car's file: onto the open repair order, or on a new one. */
function LogWork({ kind, logging, variant = "primary" }: { kind: "repair" | "maintenance"; logging: Logging; variant?: "primary" | "secondary" }) {
  const label = kind === "maintenance" ? "Log maintenance" : "Log a repair";
  const suggest = kind === "maintenance" ? maintenanceJobs : repairJobs;
  if (logging.open) {
    return (
      <FormDialog
        trigger={label}
        title={`${label} on order #${logging.open.number}`}
        submit="Add job"
        variant={variant}
        action={addJob.bind(null, logging.open.id)}
        fields={[
          { name: "title", label: kind === "maintenance" ? "Maintenance" : "Repair", suggest, placeholder: suggest[0] },
          { name: "note", label: "Note", type: "textarea", optional: true, placeholder: kind === "maintenance" ? "For example: 5W-30 synthetic, next due at 88,000 mi" : "What you found" },
        ]}
      />
    );
  }
  return (
    <FormDialog
      trigger={label}
      title={kind === "maintenance" ? "Log maintenance on a new repair order" : "Log a repair on a new repair order"}
      submit="Open repair order"
      variant={variant}
      action={startVisit.bind(null, logging.vehicleId)}
      fields={[
        { name: "title", label: kind === "maintenance" ? "Maintenance" : "Repair", suggest, placeholder: suggest[0] },
        { name: "note", label: "Note", type: "textarea", optional: true, placeholder: "What the customer asked for, or what you found" },
        { name: "mileage", label: "Mileage in", type: "number", value: String(logging.mileage) },
        { name: "date", label: "Promised date", type: "date", value: logging.today },
        { name: "time", label: "Promised time", type: "time", value: "17:00" },
      ]}
    />
  );
}

/** A card that opens in place to show what is inside it. */
function Fold({ title, meta, aside, children, open: start = false }: { title: React.ReactNode; meta?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(start);
  return (
    <li className={`rounded-2xl border bg-surface transition-[box-shadow,border-color] duration-300 ${open ? "border-line-strong shadow-[var(--shadow-card)]" : "border-line hover:border-line-strong"}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-4 px-5 py-4 text-left">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block font-semibold sm:truncate">{title}</span>
          {meta && <span className="mt-0.5 block truncate text-sm text-muted">{meta}</span>}
        </span>
        {aside && <span className="shrink-0">{aside}</span>}
        <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-muted transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <div className="border-t border-line px-5 py-4">{children}</div>
        </div>
      </div>
    </li>
  );
}

function Lines({ lines, prices }: { lines: FileLine[]; prices: boolean }) {
  if (lines.length === 0) return <p className="text-sm text-muted">No lines on this job.</p>;
  return (
    <ul className="divide-y divide-line text-sm">
      {lines.map((l) => (
        <li key={l.id} className="flex items-baseline justify-between gap-4 py-2">
          <span>{l.description} <span className="text-xs text-muted capitalize">{l.kind}, {hours(l.qtyHundredths)}{l.kind === "labor" ? " h" : ""}</span></span>
          {prices && <span className="tabular-nums">{money(l.amount)}</span>}
        </li>
      ))}
    </ul>
  );
}

const approvalBadge = (a: string) => (a === "approved" ? <Badge tone="ok">Approved</Badge> : a === "declined" ? <Badge tone="neutral">Declined</Badge> : <Badge tone="accent">Waiting</Badge>);

/** The car's file: one tab for each kind of history, every entry a card that opens. */
export function VehicleFile({ visits, jobs, invoices, owners, desk, logging }: { visits: FileVisit[]; jobs: FileJobView[]; invoices: FileInvoiceView[]; owners: FileOwner[]; desk: boolean; logging: Logging }) {
  const [tab, setTab] = useState<Tab>("overview");
  const byOrder = new Map(visits.map((v) => [v.id, v]));
  const parts = jobs.flatMap((j) => j.approval === "approved" ? j.lines.filter((l) => l.kind === "part").map((l) => ({ ...l, job: j.title, visit: byOrder.get(j.orderId) })) : []);
  const tabs: { key: Tab; label: string; icon: typeof History; count: number; desk?: boolean }[] = [
    { key: "overview", label: "Visits", icon: History, count: visits.length },
    { key: "repairs", label: "Repairs", icon: Wrench, count: jobs.filter((j) => j.type === "repair").length },
    { key: "maintenance", label: "Maintenance", icon: Droplets, count: jobs.filter((j) => j.type === "maintenance").length },
    { key: "parts", label: "Parts used", icon: Package, count: parts.length },
    { key: "invoices", label: "Invoices", icon: FileText, count: invoices.length, desk: true },
    { key: "owners", label: "Owners", icon: Users, count: owners.length, desk: true },
  ];
  const visitMeta = (orderId: string) => { const v = byOrder.get(orderId); return v ? `#${v.number}, ${longDate(v.openedOn)}, ${miles(v.mileageIn)}` : ""; };
  const jobList = (type: "repair" | "maintenance") => {
    const list = jobs.filter((j) => j.type === type);
    const bar = desk && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-3 shadow-[var(--shadow-card)]">
        <p className="text-sm text-muted">{logging.open ? <>Adds a job to repair order <Link href={`/orders/${logging.open.id}`} className="link">#{logging.open.number}</Link>, which is open now. Add parts and labor there.</> : "Opens a new repair order for this car with the job on it."}</p>
        <LogWork kind={type} logging={logging} />
      </div>
    );
    if (list.length === 0) return <>{bar}<Empty>{type === "repair" ? "No repairs on file for this car yet." : "No maintenance on file for this car yet."}</Empty></>;
    return (
      <>
      {bar}
      <ul className="space-y-3">
        {list.map((j) => (
          <Fold key={j.id} title={j.title} meta={visitMeta(j.orderId)} aside={<span className="flex items-center gap-3">{desk && <span className="hidden text-sm font-semibold tabular-nums sm:inline">{money(j.total)}</span>}{approvalBadge(j.approval)}</span>}>
            {j.note && <p className="mb-3 text-sm text-ink-2">{j.note}</p>}
            <Lines lines={j.lines} prices={desk} />
            <Link href={`/orders/${j.orderId}`} className="link mt-3 inline-block text-sm">Open the repair order</Link>
          </Fold>
        ))}
      </ul>
      </>
    );
  };

  return (
    <section aria-label="History" className="mt-10">
      <Glide tone="ink" role="tablist" label="History" className="mb-5 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 shadow-[var(--shadow-card)]">
        {tabs.filter((t) => desk || !t.desk).map(({ key, label, icon: Icon, count }) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${tab === key ? "text-surface" : "text-ink-2 hover:text-ink"}`}>
            <Icon size={16} aria-hidden="true" />{label}
            <span className={`rounded-full px-1.5 text-xs tabular-nums ${tab === key ? "bg-surface/20" : "bg-sunken"}`}>{count}</span>
          </button>
        ))}
      </Glide>

      <div role="tabpanel" className="rise-in" key={tab}>
        {tab === "overview" && desk && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-3 shadow-[var(--shadow-card)]">
            <p className="text-sm text-muted">{logging.open ? <>Repair order <Link href={`/orders/${logging.open.id}`} className="link">#{logging.open.number}</Link> is open. New work goes on it.</> : "Log work and it starts a new repair order for this car."}</p>
            <span className="flex flex-wrap gap-2"><LogWorkSecondary kind="maintenance" logging={logging} /><LogWork kind="repair" logging={logging} /></span>
          </div>
        )}
        {tab === "overview" && (visits.length === 0 ? <Empty>Every repair order for this car will be listed here, whoever owned it at the time.</Empty> : (
          <ul className="space-y-3">
            {visits.map((v, i) => {
              const own = jobs.filter((j) => j.orderId === v.id);
              return (
                <Fold key={v.id} open={i === 0} title={<span className="flex items-center gap-2"><ClipboardList size={16} aria-hidden="true" className="text-muted" />{v.concern}</span>} meta={`#${v.number}, ${longDate(v.openedOn)}, ${miles(v.mileageIn)} in`} aside={<StageBadge stage={v.stage} />}>
                  {own.length === 0 ? <p className="text-sm text-muted">No jobs were written up on this visit.</p> : (
                    <ul className="space-y-4">
                      {own.map((j) => (
                        <li key={j.id}>
                          <p className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{j.title} <span className="text-xs font-normal text-muted">{j.type === "repair" ? "Repair" : "Maintenance"}</span></span>{approvalBadge(j.approval)}</p>
                          <Lines lines={j.lines} prices={desk} />
                        </li>
                      ))}
                    </ul>
                  )}
                  <Link href={`/orders/${v.id}`} className="btn btn-secondary mt-4">Open repair order #{v.number}</Link>
                </Fold>
              );
            })}
          </ul>
        ))}
        {tab === "repairs" && jobList("repair")}
        {tab === "maintenance" && jobList("maintenance")}
        {tab === "parts" && (parts.length === 0 ? <Empty>Parts put on approved work show up here.</Empty> : (
          <div className="panel overflow-hidden">
            <table className="data-table">
              <thead><tr><th>Part</th><th>Job</th><th>Visit</th><th className="num">Qty</th>{desk && <th className="num">Amount</th>}</tr></thead>
              <tbody>
                {parts.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium">{p.description}</td>
                    <td className="text-muted">{p.job}</td>
                    <td>{p.visit ? <Link href={`/orders/${p.visit.id}`} className="link">#{p.visit.number}, {shortDate(p.visit.openedOn)}</Link> : "-"}</td>
                    <td className="num">{hours(p.qtyHundredths)}</td>
                    {desk && <td className="num">{money(p.amount)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        {tab === "invoices" && (invoices.length === 0 ? <Empty>No invoices have been sent for this car.</Empty> : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {invoices.map((i) => {
              const due = i.total - i.paid;
              return (
                <li key={i.id}>
                  <Link href={`/orders/${i.orderId}/invoice?n=${i.number}`} className="block h-full rounded-2xl border border-line bg-surface p-5 transition-[box-shadow,border-color] hover:border-line-strong hover:shadow-[var(--shadow-card)]">
                    <span className="flex items-center justify-between gap-2 text-sm"><span className="font-semibold">{i.kind === "supplement" ? "Supplement" : "Invoice"} #{i.number}</span>{due <= 0 ? <Badge tone="ok">Paid</Badge> : <Badge tone="warn">{money(due)} due</Badge>}</span>
                    <span className="mt-4 block font-display text-[2.25rem] leading-none font-extrabold tabular-nums">{money(i.total)}</span>
                    <span className="mt-2 block text-sm text-muted">Sent {longDate(i.sentOn)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ))}
        {tab === "owners" && (
          <ol className="relative space-y-3 pl-6 before:absolute before:top-3 before:bottom-3 before:left-2 before:w-px before:bg-line-strong">
            {owners.map((o) => (
              <li key={o.id} className="relative rounded-2xl border border-line bg-surface px-5 py-4">
                <span aria-hidden="true" className={`absolute top-5 -left-[1.375rem] size-3 rounded-full ring-4 ring-paper ${o.to ? "bg-line-strong" : "bg-chrome"}`} />
                <Link href={`/customers/${o.customer.id}`} className="font-semibold hover:underline">{o.customer.name}</Link>
                <span className="block text-sm text-muted">{longDate(o.from)} to {o.to ? longDate(o.to) : "now"}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">{children}</p>;
}
