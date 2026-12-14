// Sample data for Phase 1. Replaced by Supabase queries in later phases.
import type { Appointment, Customer, Invoice, Job, Line, LineKind, Part, RepairOrder, Shop, Staff, Vehicle } from "./types.ts";

export const TODAY = "2026-12-14";
export const SAMPLE_TOKEN = "sample-9Qk2vXr7LmTd4HcNpA8sWfE1uYbJ6gZo";

export const shop: Shop = {
  id: "shop_1",
  name: "Cedar Street Auto",
  address: "418 Cedar Street",
  city: "Dayton, OH 45402",
  phone: "(937) 555-0142",
  timezone: "America/New_York",
  taxRateBps: 750,
  taxParts: true,
  taxLabor: false,
  laborRateCents: 14500,
};

export const staff: Staff[] = [
  { id: "s1", name: "Dana Whitfield", initials: "DW", role: "owner", email: "dana@example.com" },
  { id: "s2", name: "Marcus Bell", initials: "MB", role: "service_writer", email: "marcus@example.com" },
  { id: "s3", name: "Priya Raman", initials: "PR", role: "technician", email: "priya@example.com" },
  { id: "s4", name: "Luis Ortega", initials: "LO", role: "technician", email: "luis@example.com" },
];

export const roleName = { owner: "Owner", service_writer: "Service writer", technician: "Technician" } as const;

export const customers: Customer[] = [
  { id: "c1", name: "Renee Alvarado", phone: "(937) 555-0188", email: "renee@example.com", contact: "Text", since: "2021-04-02" },
  { id: "c2", name: "Tom Okafor", phone: "(937) 555-0117", email: "tom@example.com", contact: "Call", since: "2019-09-18" },
  { id: "c3", name: "Grace Lindqvist", phone: "(937) 555-0164", email: "grace@example.com", contact: "Email", since: "2023-01-11" },
  { id: "c4", name: "Harold Pym", phone: "(937) 555-0101", email: "harold@example.com", contact: "Call", since: "2018-06-25" },
  { id: "c5", name: "Sofia Marchetti", phone: "(937) 555-0133", email: "sofia@example.com", contact: "Text", since: "2024-08-07" },
  { id: "c6", name: "Devon Carter", phone: "(937) 555-0179", email: "devon@example.com", contact: "Text", since: "2022-11-30" },
  { id: "c7", name: "Miller Plumbing Co.", phone: "(937) 555-0150", email: "fleet@example.com", contact: "Email", since: "2020-02-14" },
];

const own = (customerId: string, from: string, to: string | null = null) => ({ customerId, from, to });

export const vehicles: Vehicle[] = [
  { id: "v1", year: 2017, make: "Honda", model: "CR-V", trim: "EX AWD", vin: "2HKRW2H58HH600000", plate: "HKT 4821", mileage: 98412, ownership: [own("c1", "2022-03-09"), own("c2", "2019-09-18", "2022-03-08")] },
  { id: "v2", year: 2014, make: "Ford", model: "F-150", trim: "XLT 5.0L", vin: "1FTFW1EF2EF000000", plate: "PGB 1190", mileage: 142880, ownership: [own("c2", "2019-09-18")] },
  { id: "v3", year: 2020, make: "Subaru", model: "Outback", trim: "Premium", vin: "4S4BTACC0L3000000", plate: "JRM 7735", mileage: 61204, ownership: [own("c3", "2023-01-11")] },
  { id: "v4", year: 2011, make: "Buick", model: "LaCrosse", trim: "CXL", vin: "1G4GC5ED0BF000000", plate: "EAN 2046", mileage: 87950, ownership: [own("c4", "2018-06-25")] },
  { id: "v5", year: 2019, make: "Mazda", model: "3", trim: "Select", vin: "JM1BPAAM0K1000000", plate: "KVS 9012", mileage: 54310, ownership: [own("c5", "2024-08-07")] },
  { id: "v6", year: 2016, make: "Toyota", model: "Camry", trim: "SE", vin: "4T1BF1FK0GU000000", plate: "DLW 3378", mileage: 119775, ownership: [own("c6", "2022-11-30")] },
  { id: "v7", year: 2018, make: "Ram", model: "ProMaster 2500", trim: "High Roof", vin: "3C6TRVCG0JE000000", plate: "MPC 0007", mileage: 88120, ownership: [own("c7", "2020-02-14")] },
];

let lineSeq = 0;
function line(kind: LineKind, description: string, qtyHundredths: number, unitCostCents: number, unitPriceCents: number): Line {
  return { id: `l${++lineSeq}`, kind, description, qtyHundredths, unitCostCents, unitPriceCents };
}
// Technician cost per billed hour is a sample figure.
const labor = (description: string, hours: number) => line("labor", description, hours, 4200, 14500);

function job(id: string, title: string, approval: Job["approval"], note: string, lines: Line[]): Job {
  return { id, title, approval, note, lines };
}

const frontBrakes = (approval: Job["approval"]) =>
  job("j-fb", "Front brake pads and rotors", approval, "Pads are at 2 mm and the rotors are scored. We recommend replacing both now.", [
    labor("Replace front pads and rotors", 160),
    line("part", "Ceramic brake pad set, front", 100, 3840, 7900),
    line("part", "Brake rotor, front", 200, 4210, 8450),
  ]);

export const orders: RepairOrder[] = [
  {
    id: "ro-1048", number: 1048, customerId: "c1", vehicleId: "v1", stage: "approval", writerId: "s2", techId: "s3", bay: 2,
    openedOn: "2026-12-14", promised: "2026-12-15T16:00", mileageIn: 98412,
    concern: "Grinding noise from the front when braking.",
    internalNote: "Caliper slides were dry. Check rear pads at next visit.",
    jobs: [
      frontBrakes("pending"),
      job("j-bf", "Brake fluid flush", "pending", "Fluid tested dark with high moisture content.", [
        labor("Flush and bleed brake system", 60),
        line("part", "DOT 4 brake fluid, 1 qt", 200, 690, 1600),
      ]),
      job("j-insp", "Brake inspection", "approved", "Completed this morning.", [labor("Inspect brakes, all four corners", 50)]),
    ],
  },
  {
    id: "ro-1047", number: 1047, customerId: "c2", vehicleId: "v2", stage: "in_progress", writerId: "s2", techId: "s4", bay: 1,
    openedOn: "2026-12-11", promised: "2026-12-14T17:00", mileageIn: 142880,
    concern: "Coolant smell and temperature climbing in traffic.",
    internalNote: "Pressure test held 4 minutes, then dropped.",
    jobs: [
      job("j-wp", "Water pump replacement", "approved", "Pump is leaking from the weep hole.", [
        labor("Replace water pump", 320),
        line("part", "Water pump with gasket", 100, 8900, 16800),
        line("part", "Coolant, 1 gal", 300, 1150, 2400),
        line("fee", "Coolant disposal", 100, 400, 900),
      ]),
    ],
  },
  {
    id: "ro-1046", number: 1046, customerId: "c3", vehicleId: "v3", stage: "parts", writerId: "s2", techId: "s3", bay: null,
    openedOn: "2026-12-10", promised: "2026-12-16T12:00", mileageIn: 61204,
    concern: "Check engine light on.",
    internalNote: "Sensor ordered Friday, due Tuesday morning.",
    jobs: [
      job("j-o2", "Front air/fuel sensor", "approved", "Code P0131. The sensor is reading low and needs replacement.", [
        labor("Diagnose and replace sensor", 130),
        line("part", "Air/fuel ratio sensor, front", 100, 11200, 18900),
      ]),
    ],
  },
  {
    id: "ro-1045", number: 1045, customerId: "c4", vehicleId: "v4", stage: "ready", writerId: "s2", techId: "s4", bay: null,
    openedOn: "2026-12-11", promised: "2026-12-14T12:00", mileageIn: 87950,
    concern: "Oil change and winter check.",
    internalNote: "",
    jobs: [
      job("j-oil", "Oil and filter change", "approved", "Full synthetic.", [
        labor("Oil and filter service", 40),
        line("part", "5W-30 synthetic oil, 1 qt", 600, 520, 1050),
        line("part", "Oil filter", 100, 480, 1200),
      ]),
      job("j-bat", "Battery replacement", "approved", "Battery failed the load test.", [
        labor("Replace battery", 30),
        line("part", "Group 48 AGM battery", 100, 13400, 21900),
      ]),
      job("j-cab", "Cabin air filter", "declined", "Filter is dirty.", [line("part", "Cabin air filter", 100, 900, 2600)]),
    ],
  },
  {
    id: "ro-1044", number: 1044, customerId: "c5", vehicleId: "v5", stage: "estimate", writerId: "s2", techId: null, bay: null,
    openedOn: "2026-12-14", promised: "2026-12-15T12:00", mileageIn: 54310,
    concern: "Vibration at highway speed.",
    internalNote: "Waiting for road test.",
    jobs: [],
  },
  {
    id: "ro-1043", number: 1043, customerId: "c6", vehicleId: "v6", stage: "approved", writerId: "s2", techId: "s3", bay: null,
    openedOn: "2026-12-12", promised: "2026-12-15T17:00", mileageIn: 119775,
    concern: "Front end clunks over bumps.",
    internalNote: "",
    jobs: [
      job("j-sw", "Front sway bar links", "approved", "Both links have play.", [
        labor("Replace both front links", 110),
        line("part", "Sway bar link", 200, 1650, 3900),
      ]),
    ],
  },
  {
    id: "ro-1039", number: 1039, customerId: "c7", vehicleId: "v7", stage: "closed", writerId: "s2", techId: "s4", bay: null,
    openedOn: "2026-12-04", promised: "2026-12-05T17:00", mileageIn: 87640,
    concern: "Scheduled 90,000 mile service.",
    internalNote: "",
    jobs: [
      job("j-svc", "90,000 mile service", "approved", "Per fleet schedule.", [
        labor("Scheduled maintenance", 250),
        line("part", "Spark plug", 600, 740, 1650),
        line("part", "Engine air filter", 100, 1400, 3200),
      ]),
    ],
  },
];

const approvedJobs = (orderId: string) => orders.find((o) => o.id === orderId)!.jobs.filter((j) => j.approval === "approved");

export const invoices: Invoice[] = [
  { id: "inv-2210", number: 2210, orderId: "ro-1045", kind: "invoice", sentOn: "2026-12-14", jobs: approvedJobs("ro-1045"), payments: [{ id: "p1", on: "2026-12-14", method: "Cash", amountCents: 10000, reference: "Deposit at counter" }] },
  { id: "inv-2204", number: 2204, orderId: "ro-1039", kind: "invoice", sentOn: "2026-12-05", jobs: approvedJobs("ro-1039"), payments: [{ id: "p2", on: "2026-12-09", method: "Check", amountCents: 50333, reference: "Check 4471" }] },
];

const appt = (id: string, date: string, time: string, minutes: number, customerId: string, vehicleId: string, reason: string, techId: string | null, confirmed = true): Appointment =>
  ({ id, date, time, minutes, customerId, vehicleId, reason, techId, confirmed });

export const appointments: Appointment[] = [
  appt("a1", "2026-12-14", "08:00", 60, "c1", "v1", "Brake noise", "s3"),
  appt("a2", "2026-12-14", "10:30", 30, "c5", "v5", "Highway vibration", "s4"),
  appt("a3", "2026-12-14", "14:00", 90, "c7", "v7", "Sliding door latch", null, false),
  appt("a4", "2026-12-15", "08:30", 45, "c4", "v4", "Tire rotation", "s4"),
  appt("a5", "2026-12-15", "13:00", 120, "c6", "v6", "Sway bar links", "s3"),
  appt("a6", "2026-12-16", "09:00", 60, "c3", "v3", "Sensor install", "s3"),
  appt("a7", "2026-12-18", "11:00", 60, "c2", "v2", "Follow-up: cooling system", "s4", false),
];

const part = (id: string, sku: string, name: string, location: string, onHand: number, reorderAt: number, costCents: number, priceCents: number): Part =>
  ({ id, sku, name, location, onHand, reorderAt, costCents, priceCents });

export const parts: Part[] = [
  part("i1", "OIL-5W30-QT", "5W-30 synthetic oil, 1 qt", "Rack A1", 46, 24, 520, 1050),
  part("i2", "FLT-OIL-48", "Oil filter", "Rack A3", 3, 8, 480, 1200),
  part("i3", "BRK-PAD-F21", "Ceramic brake pad set, front", "Rack B2", 4, 4, 3840, 7900),
  part("i4", "BRK-ROT-F21", "Brake rotor, front", "Rack B4", 6, 4, 4210, 8450),
  part("i5", "FLD-DOT4-QT", "DOT 4 brake fluid, 1 qt", "Rack A2", 0, 6, 690, 1600),
  part("i6", "BAT-48-AGM", "Group 48 AGM battery", "Floor, bay 3", 2, 2, 13400, 21900),
  part("i7", "CLT-GAL", "Coolant, 1 gal", "Rack A4", 11, 6, 1150, 2400),
  part("i8", "FLT-CAB-12", "Cabin air filter", "Rack C1", 9, 4, 900, 2600),
];

export const customerById = (id: string) => customers.find((c) => c.id === id)!;
export const vehicleById = (id: string) => vehicles.find((v) => v.id === id)!;
export const staffById = (id: string | null) => staff.find((s) => s.id === id) ?? null;
export const orderById = (id: string) => orders.find((o) => o.id === id);
export const vehicleName = (v: Vehicle) => `${v.year} ${v.make} ${v.model}`;
export const currentOwner = (v: Vehicle) => customerById(v.ownership.find((o) => !o.to)!.customerId);
