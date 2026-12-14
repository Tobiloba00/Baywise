import type { Metadata } from "next";
import { customerById, orders, shop, staffById, vehicleById, vehicleName } from "@/lib/data";
import { due } from "@/lib/format";
import { totals } from "@/lib/money";
import { Board } from "./board";

export const metadata: Metadata = { title: "Job board" };

export default function BoardPage() {
  const cards = orders
    .filter((o) => o.stage !== "closed")
    .map((o) => ({
      id: o.id,
      number: o.number,
      stage: o.stage,
      customer: customerById(o.customerId).name,
      vehicle: vehicleName(vehicleById(o.vehicleId)),
      concern: o.concern,
      tech: staffById(o.techId),
      due: due(o.promised),
      total: totals(o.jobs.filter((j) => j.approval !== "declined"), shop).total,
    }));
  return <Board initial={cards} />;
}
