"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Act } from "@/components/act";
import { FormDialog } from "@/components/form-dialog";
import { Badge, Logo, PageHeader, Panel } from "@/components/ui";
import { hours, shortDate } from "@/lib/format";
import { money } from "@/lib/money";
import type { PaymentRecord } from "@/lib/records";
import { recordPayment, sendInvoice, voidPayment } from "../../../actions";
import { messageFor } from "./share";
import { CallButton, TextCustomer } from "@/components/text-customer";
import { firstName, type MessageKind } from "@/lib/messages";
import { tidyPhone } from "@/lib/phone";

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
  texting: { orderId: string; templates: Record<MessageKind, string> };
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

export function InvoiceView({ texting, draft, billing, unbilled, back, invoiceId, number, kind, sentOn, orderNumber, shop, customer, vehicle, jobs, sums, payments, paid, today, owner, others }: Props) {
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
          {!draft && customer?.phone && (
            <>
              <TextCustomer phone={customer.phone} name={customer.name} orderId={texting.orderId} kinds={["invoice", "ready", "blank"]} templates={texting.templates} values={{ firstName: firstName(customer.name), shop: shop.name, shopPhone: tidyPhone(shop.phone), car: vehicle }} />
              <CallButton phone={customer.phone} />
            </>
          )}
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
        {/* The invoice as the customer gets it: a sheet of paper, the shop at the top, the balance where the eye lands. */}
        <article className="relative overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-float)]">
          <div className="h-2 bg-brand" aria-hidden="true" />
          <div className="p-6 sm:p-10">
            <header className="flex flex-wrap items-start justify-between gap-6">
              <div>
                <Logo className="text-[1.5rem]" />
                <p className="mt-4 text-lg font-semibold">{shop.name}</p>
                <p className="text-sm leading-relaxed text-muted">{shop.address}<br />{shop.city}<br />{tidyPhone(shop.phone)}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-display text-[3rem] leading-none font-extrabold">{draft ? `${label} draft` : label}</p>
                <p className="mt-2 font-mono text-sm text-ink-2">#{number}</p>
              </div>
            </header>

            <dl className="mt-8 grid gap-4 rounded-2xl bg-sunken p-5 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted">Billed to</dt><dd className="mt-1 font-semibold">{customer?.name}</dd><dd className="text-muted">{customer?.phone ? tidyPhone(customer.phone) : ""}</dd></div>
              <div><dt className="text-xs text-muted">Vehicle</dt><dd className="mt-1 font-semibold">{vehicle}</dd></div>
              <div><dt className="text-xs text-muted">{draft ? "Date" : "Sent"}</dt><dd className="mt-1 font-semibold">{shortDate(sentOn)}</dd></div>
              <div><dt className="text-xs text-muted">Repair order</dt><dd className="mt-1 font-semibold">#{orderNumber}</dd></div>
            </dl>

            <table className="mt-8 w-full text-sm">
              <thead>
                <tr className="border-b border-chrome text-left text-xs text-muted">
                  <th className="pb-2 font-medium">Description</th>
                  <th className="pb-2 text-right font-medium">Qty</th>
                  <th className="hidden pb-2 text-right font-medium sm:table-cell">Rate</th>
                  <th className="pb-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              {jobs.map((job) => (
                <tbody key={job.title}>
                  <tr><th colSpan={4} className="pt-5 pb-1.5 text-left font-display text-xl font-extrabold">{job.title}</th></tr>
                  {job.lines.map((l) => (
                    <tr key={l.id} className="border-b border-line">
                      <td className="py-2.5 pr-4">{l.description}</td>
                      <td className="py-2.5 text-right tabular-nums">{hours(l.qtyHundredths)}</td>
                      <td className="hidden py-2.5 text-right tabular-nums sm:table-cell">{money(l.unitPriceCents)}</td>
                      <td className="py-2.5 text-right font-medium tabular-nums">{money(l.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>

            <div className="mt-8 flex flex-wrap items-end justify-between gap-8">
              <p className="max-w-xs text-sm text-muted">Thank you for your business. Payments are recorded by the shop; ask us for a receipt any time.</p>
              <dl className="w-full max-w-xs space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(sums.subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Tax ({sums.taxRateBps / 100}%)</dt><dd>{money(sums.tax)}</dd></div>
                <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{money(sums.total)}</dd></div>
                {!draft && <div className="flex justify-between"><dt className="text-muted">Paid</dt><dd>{money(paid)}</dd></div>}
                <div className="mt-3 flex items-end justify-between rounded-2xl bg-chrome px-4 py-3 text-surface print:border-2 print:border-ink print:bg-transparent print:text-ink">
                  <dt className="text-sm">{draft ? "Total due" : "Balance due"}</dt>
                  <dd className="font-display text-[2rem] leading-none font-extrabold">{money(draft ? sums.total : due)}</dd>
                </div>
              </dl>
            </div>
          </div>
          {!draft && due <= 0 && (
            <span aria-hidden="true" className="pointer-events-none absolute right-[23rem] bottom-12 hidden rotate-[-12deg] rounded-xl border-4 border-ok px-4 py-1 font-display text-4xl font-extrabold text-ok opacity-70 md:block">PAID</span>
          )}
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
