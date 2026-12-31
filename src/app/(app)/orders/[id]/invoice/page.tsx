import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/ui";
import { totals } from "@/lib/money";
import { carName, getMissedCharges, getOrder, getTemplates, getWork, shopContext } from "@/lib/records";
import { MissedCharges } from "../missed-charges";
import { InvoiceView } from "./invoice-view";

export const metadata: Metadata = { title: "Invoice" };

async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ n?: string }> }) {
  const { desk, today, shop, role } = await shopContext();
  if (!desk) notFound();
  const { id } = await params;
  const { n } = await searchParams;
  const order = await getOrder(id);
  if (!order) notFound();
  const [{ invoices, jobs }, templates] = await Promise.all([getWork(order.id), getTemplates()]);
  const texting = { orderId: order.id, templates };
  const unbilled = jobs.filter((j) => j.approval === "approved" && !j.invoiceId);
  const wantsDraft = n === "draft" || (invoices.length === 0 && !n);
  const billing = invoices.map((i) => ({ number: i.number, kind: i.kind, total: i.total, paid: i.paid }));
  const others = invoices.length > 0 ? invoices.map((i) => ({ number: i.number, kind: i.kind, href: `/orders/${order.id}/invoice?n=${i.number}` })) : [];

  if (wantsDraft) {
    if (unbilled.length === 0) redirect(`/orders/${order.id}`);
    const t = totals(unbilled, shop);
    const missed = await getMissedCharges(order.id, jobs);
    return (
      <>
      {missed.length > 0 && <div className="no-print mb-6"><MissedCharges orderId={order.id} suggestions={missed} /></div>}
      <InvoiceView
        back={`/orders/${order.id}`}
        draft={{ orderId: order.id, first: invoices.length === 0 }}
        invoiceId=""
        number={(invoices.at(-1)?.number ?? 0) + 1}
        kind={invoices.length === 0 ? "invoice" : "supplement"}
        sentOn={today}
        orderNumber={order.number}
        shop={shop}
        customer={order.customer}
        vehicle={carName(order.vehicle)}
        jobs={unbilled.map((j) => ({ title: j.title, lines: j.lines.map((l) => ({ id: l.id, description: l.description, qtyHundredths: l.qtyHundredths, unitPriceCents: l.unitPriceCents, amount: Math.round((l.qtyHundredths * l.unitPriceCents) / 100) })) }))}
        sums={{ subtotal: t.subtotal, tax: t.tax, total: t.total, taxRateBps: shop.taxRateBps }}
        payments={[]}
        paid={0}
        today={today}
        owner={role === "owner"}
        others={others}
        billing={billing}
        unbilled={false}
        texting={texting}
      />
      </>
    );
  }

  const invoice = invoices.find((i) => String(i.number) === n) ?? invoices.at(-1);
  if (!invoice) notFound();

  return (
    <InvoiceView
      back={`/orders/${order.id}`}
      invoiceId={invoice.id}
      number={invoice.number}
      kind={invoice.kind}
      sentOn={invoice.sentOn}
      orderNumber={order.number}
      shop={shop}
      customer={order.customer}
      vehicle={carName(order.vehicle)}
      jobs={invoice.jobs}
      sums={{ subtotal: invoice.subtotal, tax: invoice.taxCents, total: invoice.total, taxRateBps: invoice.tax.taxRateBps }}
      payments={invoice.payments}
      paid={invoice.paid}
      today={today}
      owner={role === "owner"}
      others={invoices.length > 1 || unbilled.length > 0 ? others : []}
      billing={billing}
      unbilled={unbilled.length > 0}
      texting={texting}
    />
  );
}

export default function InvoicePage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ n?: string }> }) {
  return (
    <Suspense fallback={<><PageHeader title="Invoice" /><Skeleton rows={5} /></>}>
      <Invoice {...props} />
    </Suspense>
  );
}
