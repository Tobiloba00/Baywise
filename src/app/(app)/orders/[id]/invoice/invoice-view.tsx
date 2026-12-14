"use client";

import { useState } from "react";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader, Panel } from "@/components/ui";
import { hours, shortDate } from "@/lib/format";
import { money, parseCents } from "@/lib/money";
import type { Payment, PaymentMethod } from "@/lib/types";

type Props = {
  back: string;
  number: number;
  sentOn: string;
  orderNumber: number;
  shop: { name: string; address: string; city: string; phone: string };
  customer: { name: string; phone: string; email: string };
  vehicle: string;
  jobs: { title: string; lines: { id: string; description: string; qtyHundredths: number; unitPriceCents: number; amount: number }[] }[];
  sums: { subtotal: number; tax: number; total: number };
  payments: Payment[];
};

export function InvoiceView({ back, number, sentOn, orderNumber, shop, customer, vehicle, jobs, sums, payments: initial }: Props) {
  const [payments, setPayments] = useState(initial);
  const paid = payments.reduce((sum, p) => sum + p.amountCents, 0);
  const due = sums.total - paid;

  function record(v: Record<string, string>) {
    const amountCents = parseCents(v.amount);
    if (!amountCents) return "Enter an amount, like 120.00.";
    if (amountCents > due) return `That is more than the ${money(due)} still owed.`;
    setPayments((all) => [...all, { id: crypto.randomUUID(), on: v.date, method: v.method as PaymentMethod, amountCents, reference: v.reference }]);
  }

  return (
    <>
      <div className="no-print">
        <PageHeader back={{ href: back, label: `Repair order #${orderNumber}` }} title={`Invoice #${number}`} meta={<span className="flex items-center gap-2">{due === 0 ? <Badge tone="ok">Paid</Badge> : <Badge tone="warn">Balance due</Badge>} Sent {sentOn}</span>}>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Print</button>
          {due > 0 && (
            <FormDialog
              trigger="Record payment"
              title="Record payment"
              variant="primary"
              onSave={record}
              fields={[
                { name: "amount", label: "Amount", value: (due / 100).toFixed(2) },
                { name: "method", label: "Method", options: ["Cash", "Check", "Bank transfer", "Card on shop terminal"] },
                { name: "date", label: "Date received", type: "date", value: "2026-12-14" },
                { name: "reference", label: "Reference", optional: true, placeholder: "Check number or note" },
              ]}
            />
          )}
        </PageHeader>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <article className="panel p-5 sm:p-8">
          <header className="flex flex-wrap justify-between gap-4 border-b border-ink pb-5">
            <div>
              <p className="text-xl font-semibold">{shop.name}</p>
              <p className="text-sm text-muted">{shop.address}<br />{shop.city}<br />{shop.phone}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-semibold">Invoice #{number}</p>
              <p className="text-sm text-muted">{sentOn}<br />Repair order #{orderNumber}</p>
            </div>
          </header>
          <div className="grid gap-4 py-5 text-sm sm:grid-cols-2">
            <p><span className="block text-muted">Billed to</span>{customer.name}<br />{customer.phone}</p>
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
            <div className="flex justify-between"><dt>Tax</dt><dd>{money(sums.tax)}</dd></div>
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
                    <span>{p.method}<span className="block text-xs text-muted">{shortDate(p.on)}{p.reference && ` · ${p.reference}`}</span></span>
                    <span className="font-medium tabular-nums">{money(p.amountCents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="text-sm text-muted">A sent invoice is never edited. To add work, open the repair order and add a supplement.</p>
        </div>
      </div>
    </>
  );
}
