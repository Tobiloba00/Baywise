"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Act } from "@/components/act";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader, Panel } from "@/components/ui";
import { hours, shortDate } from "@/lib/format";
import { money } from "@/lib/money";
import type { PaymentRecord } from "@/lib/records";
import { recordPayment, sendInvoice, voidPayment } from "../../../actions";
import { messageFor } from "./share";

type Props = {
  back: string;
  invoiceId: string;
  number: number;
  kind: "invoice" | "supplement";
  sentOn: string;
  orderNumber: number;
  shop: { name: string; address: string; city: string; phone: string };
  customer: { name: string; phone: string; email: string } | null;
  vehicle: string;
  jobs: { title: string; lines: { id: string; description: string; qtyHundredths: number; unitPriceCents: number; amount: number }[] }[];
  sums: { subtotal: number; tax: number; total: number; taxRateBps: number };
  payments: PaymentRecord[];
  paid: number;
  today: string;
  owner: boolean;
  others: { number: number; kind: string; href: string }[];
  /** Set while the invoice is still a draft: nothing is saved or locked yet. */
  draft?: { orderId: string; first: boolean };
  /** Every invoice on this order, to show original plus supplements. */
  billing: { number: number; kind: "invoice" | "supplement"; total: number; paid: number }[];
  /** Approved work that is not on any invoice yet. */
  unbilled: boolean;
};

function Void({ id }: { id: string }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <>
      <button type="button" disabled={busy} className="btn btn-quiet" onClick={() => start(async () => setError((await voidPayment(id)).error ?? ""))}>Void</button>
      {error && <span role="alert" className="block text-xs text-bad">{error}</span>}
    </>
  );
}

export function InvoiceView({ draft, billing, unbilled, back, invoiceId, number, kind, sentOn, orderNumber, shop, customer, vehicle, jobs, sums, payments, paid, today, owner, others }: Props) {
  const due = sums.total - paid;
  const label = kind === "supplement" ? "Supplement" : "Invoice";
  const original = billing.find((b) => b.kind === "invoice");
  const extras = billing.filter((b) => b.kind === "supplement" && b.number !== number);
  const showSplit = kind === "supplement" || (draft && !draft.first);
  const additionalTotal = (kind === "supplement" && !draft ? billing.filter((b) => b.kind === "supplement").reduce((a, b) => a + b.total, 0) : extras.reduce((a, b) => a + b.total, 0) + sums.total);
  const grand = (original?.total ?? 0) + additionalTotal;
  const grandPaid = billing.reduce((a, b) => a + b.paid, 0);
  const text = messageFor({ shopName: shop.name, name: customer?.name ?? "", car: vehicle, label, number, totalCents: sums.total, dueCents: due });
  // The browser names a saved PDF after the page title.
  const savePdf = () => {
    const before = document.title;
    document.title = `${label} ${number} ${shop.name}`;
    window.print();
    document.title = before;
  };

  return (
    <>
      <div className="no-print">
        <PageHeader back={{ href: back, label: `Repair order #${orderNumber}` }} title={draft ? `${label} draft` : `${label} #${number}`} meta={draft ? <span className="flex items-center gap-2"><Badge tone="neutral">Not sent yet</Badge> Review it, then send</span> : <span className="flex items-center gap-2">{due === 0 ? <Badge tone="ok">Paid</Badge> : <Badge tone="warn">Balance due</Badge>} <Badge tone="neutral">Locked</Badge> Sent {shortDate(sentOn)}</span>}>
          {draft && <Act className="btn btn-primary" run={() => sendInvoice(draft.orderId)}>{draft.first ? "Send invoice" : "Send supplement"}</Act>}
          {!draft && customer?.email && <a href={`mailto:${customer.email}?subject=${encodeURIComponent(`${label} #${number} from ${shop.name}`)}&body=${encodeURIComponent(text)}`} className="btn btn-secondary">Email</a>}
          {!draft && customer?.phone && <a href={`sms:${customer.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`} className="btn btn-secondary">Text</a>}
          <button type="button" className="btn btn-secondary" onClick={savePdf}>{draft ? "Print draft" : "Save as PDF"}</button>
          {!draft && due > 0 && (
            <FormDialog
              trigger="Record payment"
              title={`Record payment on ${label.toLowerCase()} #${number}`}
              variant="primary"
              action={recordPayment.bind(null, invoiceId)}
              fields={[
                { name: "amount", label: "Amount", value: (due / 100).toFixed(2) },
                { name: "method", label: "Method", options: [{ value: "Cash", label: "Cash" }, { value: "Card on shop terminal", label: "Card (shop terminal)" }, { value: "Check", label: "Check" }, { value: "Bank transfer", label: "Bank transfer" }, { value: "Other", label: "Other" }] },
                { name: "date", label: "Date received", type: "date", value: today },
                { name: "reference", label: "Reference", optional: true, placeholder: "Check number or note" },
              ]}
            />
          )}
        </PageHeader>
        {unbilled && !draft && (
          <p className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-line-strong bg-card px-4 py-3 text-sm">
            <span>More approved work is not billed yet.</span>
            <Link href={`${back}/invoice?n=draft`} className="btn btn-secondary">Review supplement</Link>
          </p>
        )}
        {others.length > 0 && (
          <nav aria-label="Invoices on this order" className="mb-4 flex flex-wrap gap-2 text-sm">
            {others.map((o) => <Link key={o.number} href={o.href} className="btn btn-quiet">{o.kind === "supplement" ? "Supplement" : "Invoice"} #{o.number}</Link>)}
          </nav>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <article className="panel p-5 sm:p-8">
          <header className="flex flex-wrap justify-between gap-4 border-b border-ink pb-5">
            <div>
              <p className="text-xl font-semibold">{shop.name}</p>
              <p className="text-sm text-muted">{shop.address}<br />{shop.city}<br />{shop.phone}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-semibold">{label} #{number}</p>
              <p className="text-sm text-muted">{shortDate(sentOn)}<br />Repair order #{orderNumber}</p>
            </div>
          </header>
          <div className="grid gap-4 py-5 text-sm sm:grid-cols-2">
            <p><span className="block text-muted">Billed to</span>{customer?.name}<br />{customer?.phone}</p>
            <p><span className="block text-muted">Vehicle</span>{vehicle}</p>
          </div>
          {jobs.map((job) => (
            <section key={job.title} className="mb-4">
              <h2 className="border-b border-line-strong pb-1 text-sm font-semibold">{job.title}</h2>
              <ul className="divide-y divide-line">
                {job.lines.map((l) => (
                  <li key={l.id} className="flex justify-between gap-4 py-2 text-sm">
                    <span>{l.description}<span className="block text-xs text-muted">{hours(l.qtyHundredths)} × {money(l.unitPriceCents)}</span></span>
                    <span className="tabular-nums">{money(l.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <dl className="ml-auto max-w-xs space-y-1 border-t border-ink pt-3 text-sm tabular-nums">
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(sums.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Tax ({sums.taxRateBps / 100}%)</dt><dd>{money(sums.tax)}</dd></div>
            <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(sums.total)}</dd></div>
            <div className="flex justify-between"><dt>Paid</dt><dd>{money(paid)}</dd></div>
            <div className="flex justify-between text-base font-semibold"><dt>Balance due</dt><dd>{money(due)}</dd></div>
          </dl>
        </article>

        <div className="no-print space-y-6">
          {showSplit && (
            <Panel title="Whole job">
              <dl className="space-y-1 px-4 py-3 text-sm tabular-nums">
                <div className="flex justify-between"><dt>Original invoice</dt><dd>{money(original?.total ?? 0)}</dd></div>
                <div className="flex justify-between"><dt>Additional work</dt><dd>{money(additionalTotal)}</dd></div>
                <div className="flex justify-between border-t border-line pt-1 font-semibold"><dt>New total</dt><dd>{money(grand)}</dd></div>
                {!draft && <div className="flex justify-between"><dt>Paid so far</dt><dd>{money(grandPaid)}</dd></div>}
              </dl>
            </Panel>
          )}
          {draft ? (
            <p className="rounded-md border border-line-strong bg-card px-4 py-3 text-sm">Sending locks these prices. A sent {label.toLowerCase()} is never edited; later work becomes a supplement.</p>
          ) : (
          <Panel title="Payments">
            {payments.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">No payments recorded.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3 px-4 py-3">
                    <span className={p.voided ? "text-muted line-through" : ""}>
                      {p.method}
                      <span className="block text-xs text-muted">{shortDate(p.on)}{p.reference && ` · ${p.reference}`}</span>
                      {p.voided && <span className="block text-xs no-underline">Voided</span>}
                    </span>
                    <span className="flex flex-col items-end">
                      <span className={`font-medium tabular-nums ${p.voided ? "text-muted line-through" : ""}`}>{money(p.amountCents)}</span>
                      {owner && !p.voided && <Void id={p.id} />}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          )}
          {!draft && <p className="text-sm text-muted">This {label.toLowerCase()} is locked. To add work, approve it on the repair order and send a supplement. Payments are recorded by hand. For a part payment, change the amount. An owner can void one entered by mistake.</p>}
        </div>
      </div>
    </>
  );
}
