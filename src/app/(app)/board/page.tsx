import type { Metadata } from "next";
import { carName, listOrders, shopContext } from "@/lib/records";
import { Board, type Job } from "./board";

export const metadata: Metadata = { title: "Job board" };

export default async function BoardPage() {
  const { desk, now } = await shopContext();
  const orders = await listOrders({ open: true });
  const jobs: Job[] = orders.flatMap((o) => {
    if (o.stage === "closed") return [];
    return [{
      id: o.id,
      number: o.number,
      stage: o.stage,
      vehicle: carName(o.vehicle),
      car: { make: o.vehicle.make, model: o.vehicle.model, year: o.vehicle.year },
      plate: o.vehicle.plate,
      customer: o.customer?.name ?? null,
      phone: o.customer?.phone || null,
      contact: o.customer?.contact ?? null,
      concern: o.concern,
      tech: o.tech?.name ?? null,
      bay: o.bay,
      promised: o.promised,
      note: o.holdNote,
    }];
  });
  return <Board jobs={jobs} now={now} desk={desk} />;
}
