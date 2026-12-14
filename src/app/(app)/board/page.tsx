import type { Metadata } from "next";
import { Overpass } from "next/font/google";
import { customerById, orders, shop, staffById, TODAY, vehicleById, vehicleName } from "@/lib/data";
import { totals } from "@/lib/money";
import { Board, type Job } from "./board";

const overpass = Overpass({ subsets: ["latin"], variable: "--font-board" });

export const metadata: Metadata = { title: "Job board" };

/** The sample clock: the afternoon of the sample day. */
const NOW = `${TODAY}T13:40`;

// What is holding each sample car. Becomes a field on the repair order in Phase 3.
const notes: Record<number, string> = {
  1048: "Estimate texted 9:40 AM. No answer yet.",
  1047: "Water pump coming out now.",
  1046: "Air/fuel sensor due Tuesday morning.",
  1045: "Washed and parked out front.",
  1044: "Road test first, then write it up.",
  1043: "Approved. Waiting for a free bay.",
};

export default function BoardPage() {
  const jobs: Job[] = orders.flatMap((o) => {
    if (o.stage === "closed") return [];
    const customer = customerById(o.customerId);
    return [{
      id: o.id,
      number: o.number,
      stage: o.stage,
      vehicle: vehicleName(vehicleById(o.vehicleId)),
      customer: customer.name,
      phone: customer.phone,
      tech: staffById(o.techId)?.name ?? null,
      bay: o.bay,
      promised: o.promised,
      total: totals(o.jobs.filter((j) => j.approval !== "declined"), shop).total,
      note: notes[o.number] ?? "",
    }];
  });
  return (
    <div className={overpass.variable}>
      <Board initial={jobs} now={NOW} />
    </div>
  );
}
