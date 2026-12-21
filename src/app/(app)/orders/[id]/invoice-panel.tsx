"use client";

import Link from "next/link";
import { Act } from "@/components/act";
import { Badge, Panel } from "@/components/ui";
import { money } from "@/lib/money";
import { sendInvoice } from "../../actions";
import { messageFor } from "./invoice/share";

export type InvoiceLine = { number: number; kind: "invoice" | "supplement"; total: number; paid: number };

/** Everything about billing this order, in one place: send it, open or save the PDF, email or text it, see what is paid. */
export function InvoicePanel({ orderId, invoices, readyCents, waitingCents, closed, shopName, car, customer }: {
  orderId: string;
  invoices: InvoiceLine[];
  readyCents: number; // approved work not yet on an invoice
  waitingCents: number; // work the customer has not approved yet
  closed: boolean;
  shopName: string;
  car: string;
  customer: { name: string; phone: string; email: string } | null;
}) {
  const first = invoices.length === 0;
  return (
    <div id="invoice" data-tour="invoice" className="scroll-mt-6">
      <Panel title="Invoice">
        {readyCents > 0 ? (
          <div className="space-y-3 border-b border-line px-4 py-4">
            <p className="text-sm">Approved work ready to bill: <strong className="tabular-nums">{money(readyCents)}</strong> before tax.</p>
            <Act className="btn btn-primary w-full" run={() => sendInvoice(orderId)}>{first ? "Send invoice" : "Send supplement"}</Act>
            <p className="text-xs text-muted">This locks the prices. Later changes become a supplement.</p>
          </div>
        ) : first ? (
          <p className="border-b border-line px-4 py-4 text-sm text-muted">
            {waitingCents > 0 ? "The customer has not approved any work yet. Mark a job approved to bill it." : closed ? "No invoice was sent for this order." : "Add a job with lines, get it approved, then send the invoice here."}
          </p>
        ) : null}

        {invoices.length > 0 && (
          <ul className="divide-y divide-line">
            {invoices.map((i) => {
              const due = i.total - i.paid;
              const label = i.kind === "supplement" ? "Supplement" : "Invoice";
              const text = messageFor({ shopName, name: customer?.name ?? "", car, label, number: i.number, totalCents: i.total, dueCents: due });
              return (
                <li key={i.number} className="space-y-3 px-4 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-semibold one-line">{label} #{i.number}</span>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums">{money(i.total)}</span>
                      {due === 0 ? <Badge tone="ok">Paid</Badge> : <Badge tone="warn">Due {money(due)}</Badge>}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/orders/${orderId}/invoice?n=${i.number}`} className="btn btn-secondary">Open and save PDF</Link>
                    {customer?.email && <a href={`mailto:${customer.email}?subject=${encodeURIComponent(`${label} #${i.number} from ${shopName}`)}&body=${encodeURIComponent(text)}`} className="btn btn-secondary">Email</a>}
                    {customer?.phone && <a href={`sms:${customer.phone.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(text)}`} className="btn btn-secondary">Text</a>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {invoices.length > 0 && (
          <p className="border-t border-line px-4 py-3 text-xs text-muted">Email and Text open your own mail or messages app with the note filled in. Save the PDF first and attach it.</p>
        )}
      </Panel>
    </div>
  );
}
