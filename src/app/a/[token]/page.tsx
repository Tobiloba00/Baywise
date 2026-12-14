import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { customerView } from "@/lib/customer-view";
import { customerById, orderById, SAMPLE_TOKEN, shop, vehicleById } from "@/lib/data";
import { Approve } from "./approve";

export const metadata: Metadata = { title: "Your estimate", robots: { index: false, follow: false } };

export const generateStaticParams = () => [{ token: SAMPLE_TOKEN }];

async function Estimate({ params }: { params: Promise<{ token: string }> }) {
  if ((await params).token !== SAMPLE_TOKEN) notFound();
  const order = orderById("ro-1048")!;
  return <Approve view={customerView(shop, order, customerById(order.customerId), vehicleById(order.vehicleId))} />;
}

export default function CustomerPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-lg px-4 py-10"><Skeleton rows={4} /></div>}>
      <Estimate params={params} />
    </Suspense>
  );
}
