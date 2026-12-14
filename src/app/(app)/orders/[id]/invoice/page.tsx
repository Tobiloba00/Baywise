import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { customerById, invoices, orderById, shop, vehicleById, vehicleName } from "@/lib/data";
import { longDate } from "@/lib/format";
import { lineTotal, totals } from "@/lib/money";
import { InvoiceView } from "./invoice-view";
import { SampleNote } from "@/components/sample-note";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Invoice" };

export const generateStaticParams = () => invoices.map((i) => ({ id: i.orderId }));

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireMember(["owner", "service_writer"]);
  const { id } = await params;
  const order = orderById(id);
  const invoice = invoices.find((i) => i.orderId === id);
  if (!order || !invoice) notFound();
  const customer = customerById(order.customerId);
  const sums = totals(invoice.jobs, shop);

  return (
    <>
      <SampleNote />
      <InvoiceView
        back="/orders"
        number={invoice.number}
        sentOn={longDate(invoice.sentOn!)}
        orderNumber={order.number}
        shop={shop}
        customer={customer}
        vehicle={vehicleName(vehicleById(order.vehicleId))}
        jobs={invoice.jobs.map((j) => ({ title: j.title, lines: j.lines.map((l) => ({ id: l.id, description: l.description, qtyHundredths: l.qtyHundredths, unitPriceCents: l.unitPriceCents, amount: lineTotal(l) })) }))}
        sums={{ subtotal: sums.subtotal, tax: sums.tax, total: sums.total }}
        payments={invoice.payments}
      />
    </>
  );
}
