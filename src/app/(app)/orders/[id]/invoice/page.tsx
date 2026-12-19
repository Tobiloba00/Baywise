import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/ui";
import { carName, getOrder, getWork, shopContext } from "@/lib/records";
import { InvoiceView } from "./invoice-view";

export const metadata: Metadata = { title: "Invoice" };

async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ n?: string }> }) {
  const { desk, today, shop, role } = await shopContext();
  if (!desk) notFound();
  const { id } = await params;
  const { n } = await searchParams;
  const order = await getOrder(id);
  if (!order) notFound();
  const { invoices } = await getWork(order.id);
  const invoice = invoices.find((i) => String(i.number) === n) ?? invoices[0];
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
      others={invoices.length > 1 ? invoices.map((i) => ({ number: i.number, kind: i.kind, href: `/orders/${order.id}/invoice?n=${i.number}` })) : []}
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
