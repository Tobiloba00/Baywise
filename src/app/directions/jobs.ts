// Sample jobs shared by the three job board directions. Temporary: removed once
// one direction is chosen.
import { customerById, orders, shop, staffById, TODAY, vehicleById, vehicleName } from "@/lib/data";
import { totals } from "@/lib/money";
import type { Stage } from "@/lib/types";

export type Job = {
  id: string;
  number: number;
  stage: Exclude<Stage, "closed">;
  vehicle: string;
  plate: string;
  customer: string;
  phone: string;
  concern: string;
  tech: string | null;
  bay: number | null;
  promised: string; // YYYY-MM-DDTHH:mm, shop time
  total: number; // cents, 0 when there is no estimate yet
  note: string; // what is holding the car, true for noteStage only
  noteStage: Job["stage"];
};

/** The sample clock: the afternoon of the sample day. */
export const NOW = `${TODAY}T13:40`;

const notes: Record<number, string> = {
  1048: "Estimate texted 9:40 AM. No answer yet.",
  1047: "Water pump coming out now.",
  1046: "Air/fuel sensor due Tuesday morning.",
  1045: "Washed and parked out front.",
  1044: "Road test first, then write it up.",
  1043: "Approved. Waiting for a free bay.",
};

const fromOrders: Job[] = orders
  .filter((o) => o.stage !== "closed")
  .map((o) => {
    const customer = customerById(o.customerId);
    const vehicle = vehicleById(o.vehicleId);
    const stage = o.stage as Job["stage"];
    return {
      id: o.id,
      number: o.number,
      stage,
      vehicle: vehicleName(vehicle),
      plate: vehicle.plate,
      customer: customer.name,
      phone: customer.phone,
      concern: o.concern,
      tech: staffById(o.techId)?.name ?? null,
      bay: o.bay,
      promised: o.promised,
      total: totals(o.jobs.filter((j) => j.approval !== "declined"), shop).total,
      note: notes[o.number] ?? "",
      noteStage: stage,
    };
  });

const extra = (number: number, stage: Job["stage"], vehicle: string, plate: string, customer: string, phone: string, concern: string, tech: string | null, bay: number | null, promised: string, total: number, note: string): Job =>
  ({ id: `ro-${number}`, number, stage, vehicle, plate, customer, phone: `(937) 555-${phone}`, concern, tech, bay, promised, total, note, noteStage: stage });

// Extra sample jobs so each direction is judged at a busy shop's density.
export const jobs: Job[] = [
  ...fromOrders,
  extra(1040, "parts", "2015 Chevrolet Silverado", "FRT 2291", "Alan Brooks", "0122", "Battery light on while driving.", "Luis Ortega", null, `${TODAY}T11:00`, 64250, "Alternator back-ordered. No new date yet."),
  extra(1041, "in_progress", "2021 Kia Telluride", "LMB 5520", "Mei Tanaka", "0156", "Tire rotation and balance.", "Priya Raman", 3, `${TODAY}T16:30`, 9800, "On the lift."),
  extra(1042, "approval", "2012 Toyota RAV4", "CZN 8043", "Owen Hart", "0193", "Exhaust is loud under the floor.", "Luis Ortega", null, `${TODAY}T17:30`, 91200, "Called at 11:15. Left a message."),
  extra(1049, "estimate", "2018 Nissan Altima", "QPD 3307", "Rosa Delgado", "0129", "AC blows warm.", null, null, "2026-12-15T10:00", 0, "Needs a leak test."),
  extra(1050, "approved", "2016 Jeep Wrangler", "TRL 6614", "Ken Ito", "0147", "Clutch slips in third gear.", "Luis Ortega", null, "2026-12-15T14:00", 142800, "Parts are on the shelf."),
  extra(1051, "ready", "2019 Honda Civic", "BVS 1785", "Aisha Bello", "0171", "Wiper arm and blades.", "Priya Raman", null, `${TODAY}T13:00`, 8900, "Keys are at the desk."),
];
