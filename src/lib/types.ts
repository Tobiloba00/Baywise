// Shapes follow the planned database schema. Money is integer cents.
export type Role = "owner" | "service_writer" | "technician";

export type Shop = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  timezone: string;
  taxRateBps: number; // 825 = 8.25%
  taxParts: boolean;
  taxLabor: boolean;
  laborRateCents: number;
};

export type Staff = { id: string; name: string; initials: string; role: Role; email: string };

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  contact: "Text" | "Call" | "Email";
  since: string;
};

export type Ownership = { customerId: string; from: string; to: string | null };

export type Vehicle = {
  id: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  vin: string;
  plate: string;
  mileage: number;
  ownership: Ownership[];
};

export type LineKind = "labor" | "part" | "fee";
export type Approval = "pending" | "approved" | "declined";

export type Line = {
  id: string;
  kind: LineKind;
  description: string;
  qtyHundredths: number; // 150 = 1.5 hours or units
  unitCostCents: number;
  unitPriceCents: number;
};

export type Job = {
  id: string;
  title: string;
  note: string; // shown to the customer
  approval: Approval;
  lines: Line[];
};

export type Stage = "estimate" | "approval" | "approved" | "in_progress" | "parts" | "ready" | "closed";

export type RepairOrder = {
  id: string;
  number: number;
  customerId: string;
  vehicleId: string;
  stage: Stage;
  writerId: string;
  techId: string | null;
  bay: number | null;
  openedOn: string;
  promised: string; // YYYY-MM-DDTHH:mm, shop time
  concern: string;
  mileageIn: number;
  internalNote: string;
  jobs: Job[];
};

export type PaymentMethod = "Cash" | "Check" | "Bank transfer" | "Card on shop terminal" | "Other";

export type Payment = { id: string; on: string; method: PaymentMethod; amountCents: number; reference: string };

export type Invoice = {
  id: string;
  number: number;
  orderId: string;
  kind: "invoice" | "supplement";
  sentOn: string | null;
  jobs: Job[]; // copied at send time, never edited afterwards
  payments: Payment[];
};

export type Appointment = {
  id: string;
  date: string;
  time: string;
  minutes: number;
  customerId: string;
  vehicleId: string;
  reason: string;
  techId: string | null;
  confirmed: boolean;
};

export type Part = {
  id: string;
  sku: string;
  name: string;
  location: string;
  onHand: number;
  reorderAt: number;
  costCents: number;
  priceCents: number;
};
