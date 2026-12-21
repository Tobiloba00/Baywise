"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader, Panel } from "@/components/ui";
import { hours, shortDate } from "@/lib/format";
import { money } from "@/lib/money";
import type { PaymentRecord } from "@/lib/records";
import { recordPayment, voidPayment } from "../../../actions";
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
};

function Void({ id }: { id: string }) {
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <>
      <button type="button" disabled={busy} className="link text-xs" onClick={() => start(async () => setError((await voidPayment(id)).error ?? ""))}>Void</button>
      {error && <span role="alert" className="block text-xs text-bad">{error}</span>}
    </>
  );
}

export function InvoiceView({ back, invoiceId, number, kind, sentOn, orderNumber, shop, customer, vehicle, jobs, sums, payments, paid, today, owner, others }: Props) {
  const due = sums.total - paid;
  const label = kind === "supplement" ? "Supplement" : "Invoice";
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
        <PageHeader back={{ href: back, label: `Repair order #${orderNumber}` }} title={`${label} #${number}`} meta={<span className="flex items-center gap-2">{due === 0 ? <Badge tone="ok">Paid</Badge> : <Badge tone="warn">Balance due</Badge>} Sent {shortDate(sentOn)}</span>}>
          {customer?.email && <a href={`mailto:${customer.email}?subject=${encodeURIComponent(`${label} #${number} from ${shop.name}`)}&body=${encodeURIComponent(text)}`} className="btn btn-secondary">Email</a>}
          {customer?.phone && <a href={`sms:${customer.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`} className="btn btn-secondary">Text</a>}
          <button type="button" className="btn btn-secondary" onClick={savePdf}>Save as PDF</button>
          {due > 0 && (
            <FormDialog
              trigger="Record payment"
              title="Record payment"
              variant="primary"
              action={recordPayment.bind(null, invoiceId)}
              fields={[
                { name: "amount", label: "Amount", value: (due / 100).toFixed(2) },
                { name: "method", label: "Method", options: ["Cash", "Check", "Bank transfer", "Card on shop terminal"] },
                { name: "date", label: "Date received", type: "date", value: today },
                { name: "reference", label: "Reference", optional: true, placeholder: "Check number or note" },
              ]}
            />
          )}
        </PageHeader>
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
          <p className="text-sm text-muted">A sent invoice is never edited. To add work, open the repair order and add a supplement. Payments are recorded by hand; an owner can void one entered by mistake.</p>
        </div>
      </div>
    </>
  );
}
