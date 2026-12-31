import "server-only";
import { messageDefaults, messageKinds, type MessageKind } from "./messages";
import { dueSoon, type Due, type Interval } from "./due";
import { missedCharges, type Suggestion } from "./missed";
import { tidyPhone } from "./phone";
import { getSession, requireMember } from "./session";
import { wallClock, wallClockToUtc } from "./time";
import type { Customer, Job, PaymentMethod, Stage } from "./types";

export type CarRecord = { id: string; year: number; make: string; model: string; trim: string; vin: string; plate: string; mileage: number; /** The shop's own photo of this car, if it uploaded one. */ photo_path?: string | null };

export type Order = {
  id: string;
  number: number;
  stage: Stage;
  bay: number | null;
  openedOn: string;
  promised: string; // shop wall clock
  concern: string;
  internalNote: string;
  holdNote: string;
  mileageIn: number;
  vehicle: CarRecord;
  customer: Pick<Customer, "id" | "name" | "phone" | "email" | "contact"> | null; // null for technicians
  tech: { id: string; name: string } | null;
};

export const isId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const carName = (v: Pick<CarRecord, "year" | "make" | "model">) => `${v.year} ${v.make} ${v.model}`;

// An explicit list, so a column added later never reaches the screens by accident.
const CAR = "id, year, make, model, trim, vin, plate, mileage, photo_path";
const ORDER = `id, number, stage, bay, opened_on, promised_at, concern, internal_note, hold_note, mileage_in, tech_id,
  vehicles!orders_vehicle_fkey (${CAR}),
  customers!orders_customer_fkey (id, name, phone, email, contact),
  tech:memberships!orders_tech_fkey (name)`;
const OWNED = `vehicle_ownership!ownership_customer_fkey (ended_on, vehicles!ownership_vehicle_fkey (${CAR}))`;

/* eslint-disable @typescript-eslint/no-explicit-any -- database rows are shaped here, once */
const toOrder = (row: any, timezone: string): Order => ({
  id: row.id,
  number: row.number,
  stage: row.stage,
  bay: row.bay,
  openedOn: row.opened_on,
  promised: wallClock(row.promised_at, timezone),
  concern: row.concern,
  internalNote: row.internal_note,
  holdNote: row.hold_note,
  mileageIn: row.mileage_in,
  vehicle: row.vehicles,
  customer: row.customers && { ...row.customers, phone: tidyPhone(row.customers.phone ?? "") },
  tech: row.tech && { id: row.tech_id, name: row.tech.name },
});

const failed = () => new Error("Could not load your records.");

/** The signed-in member, plus the shop's date and time right now. */
export async function shopContext() {
  const me = await requireMember();
  const now = wallClock(new Date(), me.shop.timezone);
  return { ...me, now, today: now.slice(0, 10), desk: me.role !== "technician" };
}

/** Orders the caller may see, newest first. The database decides which those are. */
export async function listOrders(filter: { customerId?: string; vehicleId?: string; open?: boolean } = {}) {
  const { supabase, shop } = await requireMember();
  let query = supabase.from("repair_orders").select(ORDER).order("number", { ascending: false });
  if (filter.customerId) query = query.eq("customer_id", filter.customerId);
  if (filter.vehicleId) query = query.eq("vehicle_id", filter.vehicleId);
  if (filter.open) query = query.neq("stage", "closed");
  const { data, error } = await query;
  if (error) throw failed();
  return data.map((row) => toOrder(row, shop.timezone));
}

export async function getOrder(id: string) {
  const { supabase, shop } = await requireMember();
  if (!isId(id)) return null;
  const { data, error } = await supabase.from("repair_orders").select(ORDER).eq("id", id).maybeSingle();
  if (error) throw failed();
  return data && toOrder(data, shop.timezone);
}

export async function listCustomers() {
  const { supabase } = await getSession();
  const { data, error } = await supabase.from("customers").select(`id, name, phone, email, contact, ${OWNED}`).order("name");
  if (error) throw failed();
  return data.map(({ vehicle_ownership, ...c }: any) => ({
    ...(c as Pick<Customer, "id" | "name" | "phone" | "email" | "contact">),
    phone: tidyPhone(c.phone ?? ""),
    cars: vehicle_ownership.filter((o: any) => !o.ended_on).map((o: any) => o.vehicles as CarRecord) as CarRecord[],
  }));
}

export async function getCustomer(id: string) {
  const { supabase, shop } = await requireMember();
  if (!isId(id)) return null;
  const { data, error } = await supabase.from("customers").select(`id, name, phone, email, contact, created_at, ${OWNED}`).eq("id", id).maybeSingle();
  if (error) throw failed();
  if (!data) return null;
  const { vehicle_ownership, created_at, ...c } = data as any;
  return {
    ...(c as Pick<Customer, "id" | "name" | "phone" | "email" | "contact">),
    phone: tidyPhone(c.phone ?? ""),
    since: wallClock(created_at, shop.timezone).slice(0, 10),
    cars: vehicle_ownership.map((o: any) => ({ ...(o.vehicles as CarRecord), past: Boolean(o.ended_on) })) as (CarRecord & { past: boolean })[],
  };
}

export async function getVehicle(id: string) {
  const { supabase } = await requireMember();
  if (!isId(id)) return null;
  const [car, owners] = await Promise.all([
    supabase.from("vehicles").select(CAR).eq("id", id).maybeSingle(),
    supabase
      .from("vehicle_ownership")
      .select("id, started_on, ended_on, customers!ownership_customer_fkey (id, name)")
      .eq("vehicle_id", id)
      .order("started_on", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (car.error || owners.error) throw failed();
  if (!car.data) return null;
  return {
    ...(car.data as CarRecord),
    owners: owners.data.map((o: any) => ({ id: o.id as string, from: o.started_on as string, to: o.ended_on as string | null, customer: o.customers as { id: string; name: string } })),
  };
}

export async function listStaff() {
  const { supabase } = await getSession();
  const { data, error } = await supabase.from("memberships").select("user_id, name").order("name");
  if (error) throw failed();
  return data.map((m) => ({ id: m.user_id as string, name: m.name as string }));
}

export type WorkJob = Job & { decidedBy: "customer" | "staff" | null; invoiceId: string | null };
export type PaymentRecord = { id: string; amountCents: number; method: PaymentMethod; on: string; reference: string; voided: boolean };
export type InvoiceRecord = {
  id: string;
  number: number;
  kind: "invoice" | "supplement";
  sentOn: string;
  tax: { taxRateBps: number; taxParts: boolean; taxLabor: boolean };
  subtotal: number;
  taxCents: number;
  total: number;
  jobs: { title: string; lines: { id: string; description: string; qtyHundredths: number; unitPriceCents: number; amount: number }[] }[];
  payments: PaymentRecord[];
  paid: number;
};

/**
 * Jobs, invoices and the customer link for one order. Technicians get the approved
 * jobs only, without lines, because the database never lets them read prices.
 */
export async function getWork(orderId: string) {
  const { supabase, shop, role } = await requireMember();
  const desk = role !== "technician";
  const empty = { jobs: [] as WorkJob[], invoices: [] as InvoiceRecord[], link: null as { expiresAt: string; active: boolean } | null };
  if (!isId(orderId)) return empty;
  const [jobs, invoices, links] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, title, note, approval, decided_by, invoice_id, position, line_items!line_items_job_fkey (id, kind, description, qty_hundredths, unit_cost_cents, unit_price_cents, position)")
      .eq("order_id", orderId)
      .order("position"),
    desk
      ? supabase
          .from("invoices")
          .select("id, number, kind, sent_at, tax_rate_bps, tax_parts, tax_labor, subtotal_cents, tax_cents, total_cents, invoice_lines!invoice_lines_invoice_fkey (id, job_title, description, qty_hundredths, unit_price_cents, amount_cents, position), payments!payments_invoice_fkey (id, amount_cents, method, received_on, reference, voided_at, created_at)")
          .eq("order_id", orderId)
          .order("number")
      : Promise.resolve({ data: [], error: null }),
    desk
      ? supabase.from("approval_links").select("expires_at, revoked_at").eq("order_id", orderId).order("created_at", { ascending: false }).limit(1)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (jobs.error || invoices.error || links.error) throw failed();

  // Technicians cannot read line_items; a database function gives them each line's description and quantity, never money.
  const workLines = new Map<string, { id: string; kind: any; description: string; qtyHundredths: number }[]>();
  if (!desk) {
    const { data, error } = await supabase.rpc("job_lines_for_work", { target_order: orderId });
    if (!error) for (const l of data as any[]) (workLines.get(l.job_id) ?? workLines.set(l.job_id, []).get(l.job_id)!).push({ id: l.id, kind: l.kind, description: l.description, qtyHundredths: l.qty_hundredths });
  }

  const byPosition = (a: any, b: any) => a.position - b.position;
  const link = (links.data as any[])[0];
  return {
    jobs: (jobs.data as any[]).map<WorkJob>((j) => ({
      id: j.id,
      title: j.title,
      note: j.note,
      approval: j.approval,
      decidedBy: j.decided_by,
      invoiceId: j.invoice_id,
      lines: desk
        ? [...j.line_items].sort(byPosition).map((l: any) => ({ id: l.id, kind: l.kind, description: l.description, qtyHundredths: l.qty_hundredths, unitCostCents: l.unit_cost_cents, unitPriceCents: l.unit_price_cents }))
        : (workLines.get(j.id) ?? []).map((l) => ({ ...l, unitCostCents: 0, unitPriceCents: 0 })), // no money for technicians
    })),
    invoices: (invoices.data as any[]).map<InvoiceRecord>((i) => {
      const payments: PaymentRecord[] = [...i.payments]
        .sort((a: any, b: any) => a.created_at.localeCompare(b.created_at))
        .map((p: any) => ({ id: p.id, amountCents: p.amount_cents, method: p.method, on: p.received_on, reference: p.reference, voided: Boolean(p.voided_at) }));
      const titles: string[] = [];
      const jobsOnInvoice: InvoiceRecord["jobs"] = [];
      for (const l of [...i.invoice_lines].sort(byPosition)) {
        if (!titles.includes(l.job_title)) {
          titles.push(l.job_title);
          jobsOnInvoice.push({ title: l.job_title, lines: [] });
        }
        jobsOnInvoice[titles.indexOf(l.job_title)].lines.push({ id: l.id, description: l.description, qtyHundredths: l.qty_hundredths, unitPriceCents: l.unit_price_cents, amount: l.amount_cents });
      }
      return {
        id: i.id,
        number: i.number,
        kind: i.kind,
        sentOn: wallClock(i.sent_at, shop.timezone).slice(0, 10),
        tax: { taxRateBps: i.tax_rate_bps, taxParts: i.tax_parts, taxLabor: i.tax_labor },
        subtotal: i.subtotal_cents,
        taxCents: i.tax_cents,
        total: i.total_cents,
        jobs: jobsOnInvoice,
        payments,
        paid: payments.filter((p) => !p.voided).reduce((sum, p) => sum + p.amountCents, 0),
      };
    }),
    link: link ? { expiresAt: link.expires_at as string, active: !link.revoked_at && new Date(link.expires_at).getTime() > Date.now() } : null,
  } satisfies typeof empty;
}

export type Visit = { id: string; startsAt: string; minutes: number; reason: string; confirmed: boolean; customer: string; phone: string; car: CarRecord; tech: string | null };

/** Live appointments starting on or after `from` and before `to` (shop calendar days). The database refuses technicians. */
export async function listVisits(from: string, to: string): Promise<Visit[]> {
  const { supabase, shop } = await requireMember(["owner", "service_writer"]);
  const edge = (day: string) => new Date(wallClockToUtc(day, shop.timezone)).toISOString();
  const { data, error } = await supabase
    .from("appointments")
    .select(`id, starts_at, minutes, reason, confirmed, customers!appointments_customer_fkey (name, phone), vehicles!appointments_vehicle_fkey (${CAR}), tech:memberships!appointments_tech_fkey (name)`)
    .is("cancelled_at", null)
    .gte("starts_at", edge(from))
    .lt("starts_at", edge(to))
    .order("starts_at");
  if (error) throw failed();
  return data.map((r: any) => ({ id: r.id, startsAt: wallClock(r.starts_at, shop.timezone), minutes: r.minutes, reason: r.reason, confirmed: r.confirmed, customer: r.customers.name, phone: r.customers.phone ?? "", car: r.vehicles, tech: r.tech?.name ?? null }));
}

export type PartRecord = { id: string; name: string; sku: string; location: string; onHand: number; reorderAt: number; costCents: number; priceCents: number };

export async function listParts(): Promise<PartRecord[]> {
  const { supabase } = await requireMember(["owner", "service_writer"]);
  const { data, error } = await supabase.from("parts").select("id, name, sku, location, on_hand, reorder_at, cost_cents, price_cents").order("name");
  if (error) throw failed();
  return data.map((p: any) => ({ id: p.id, name: p.name, sku: p.sku, location: p.location, onHand: p.on_hand, reorderAt: p.reorder_at, costCents: p.cost_cents, priceCents: p.price_cents }));
}

export type Report = {
  sales: number; tax: number; cost: number; labor: number; parts: number; fees: number;
  technicians: { name: string; hundredths: number }[];
  invoices: { number: number; kind: "invoice" | "supplement"; customer: string; sent: string; total: number; paid: number }[];
};

export async function getReport(from: string, to: string): Promise<Report> {
  const { supabase, shop } = await requireMember(["owner"]);
  const { data, error } = await supabase.rpc("shop_report", { from_day: from, to_day: to });
  if (error) throw failed();
  const r = data as any;
  return { ...r, invoices: r.invoices.map((i: any) => ({ number: i.number, kind: i.kind, customer: i.customer, sent: wallClock(i.sent_at, shop.timezone).slice(0, 10), total: i.total, paid: i.paid })) };
}

export type LogRow = {
  id: string; kind: "note" | "part" | "hours"; body: string; partName: string | null; qty: number | null; author: string; at: string;
  billed?: "billed" | "waived" | "open"; priceCents?: number | null;
};

/** What was done on an order. The desk also sees whether each part has been billed; technicians never see money. */
export async function getWorkLog(orderId: string): Promise<LogRow[]> {
  const { supabase, shop, role } = await requireMember();
  if (!isId(orderId)) return [];
  if (role === "technician") {
    const { data, error } = await supabase.rpc("my_work_log", { target_order: orderId });
    if (error) throw failed();
    return (data as any[]).map((r) => ({ id: r.id, kind: r.kind, body: r.body, partName: r.part_name, qty: r.qty, author: r.author_name, at: wallClock(r.created_at, shop.timezone) }));
  }
  const { data, error } = await supabase
    .from("work_log")
    .select("id, kind, body, part_name, qty, author_name, created_at, billed_at, billed_line_id, unit_price_cents")
    .eq("order_id", orderId)
    .order("created_at");
  if (error) throw failed();
  return data.map((r: any) => ({
    id: r.id, kind: r.kind, body: r.body, partName: r.part_name, qty: r.qty, author: r.author_name, at: wallClock(r.created_at, shop.timezone),
    billed: r.kind === "part" ? (r.billed_line_id ? "billed" : r.billed_at ? "waived" : "open") : undefined,
    priceCents: r.unit_price_cents,
  }));
}

/** The shelves as a technician may see them: names and counts, no prices. */
export async function listStock() {
  const { supabase } = await requireMember();
  const { data, error } = await supabase.rpc("stock_list");
  if (error) throw failed();
  return (data as any[]).map((p) => ({ id: p.id as string, name: p.name as string, sku: p.sku as string, onHand: p.on_hand as number }));
}

/** Invoice numbers sent for the given orders, so a customer's history can link straight to them. Desk only; the database refuses technicians. */
export async function listInvoiceNumbers(orderIds: string[]): Promise<Record<string, { number: number; kind: string }[]>> {
  const { supabase } = await requireMember(["owner", "service_writer"]);
  if (orderIds.length === 0) return {};
  const { data, error } = await supabase.from("invoices").select("order_id, number, kind").in("order_id", orderIds).order("number");
  if (error) throw failed();
  const byOrder: Record<string, { number: number; kind: string }[]> = {};
  for (const row of data as { order_id: string; number: number; kind: string }[]) (byOrder[row.order_id] ??= []).push({ number: row.number, kind: row.kind });
  return byOrder;
}

export type FileJob = { id: string; orderId: string; title: string; note: string; approval: string; lines: { id: string; kind: string; description: string; qtyHundredths: number; unitPriceCents: number }[] };
export type FileInvoice = { id: string; orderId: string; number: number; kind: "invoice" | "supplement"; sentOn: string; total: number; paid: number };

/** Everything done to one car across its repair orders: the jobs with their lines, and (for the desk) the invoices. */
export async function getVehicleFile(orderIds: string[]): Promise<{ jobs: FileJob[]; invoices: FileInvoice[] }> {
  const { supabase, shop, role } = await requireMember();
  const ids = orderIds.filter(isId);
  if (ids.length === 0) return { jobs: [], invoices: [] };
  const [jobs, invoices] = await Promise.all([
    supabase.from("jobs").select("id, order_id, title, note, approval, position, line_items!line_items_job_fkey (id, kind, description, qty_hundredths, unit_price_cents, position)").in("order_id", ids).order("position"),
    role !== "technician"
      ? supabase.from("invoices").select("id, order_id, number, kind, sent_at, total_cents, payments!payments_invoice_fkey (amount_cents, voided_at)").in("order_id", ids).order("number")
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (jobs.error || invoices.error) throw failed();
  // Technicians get each line's description and quantity from a function, never money.
  const workLines = new Map<string, { id: string; kind: string; description: string; qtyHundredths: number; unitPriceCents: number }[]>();
  if (role === "technician") {
    const lists = await Promise.all(ids.map((id) => supabase.rpc("job_lines_for_work", { target_order: id })));
    for (const { data, error } of lists) if (!error) for (const l of data as any[]) (workLines.get(l.job_id) ?? workLines.set(l.job_id, []).get(l.job_id)!).push({ id: l.id, kind: l.kind, description: l.description, qtyHundredths: l.qty_hundredths, unitPriceCents: 0 });
  }
  return {
    jobs: (jobs.data as any[]).map((j) => ({
      id: j.id, orderId: j.order_id, title: j.title, note: j.note, approval: j.approval,
      lines: role === "technician" ? workLines.get(j.id) ?? [] : [...j.line_items].sort((a: any, b: any) => a.position - b.position).map((l: any) => ({ id: l.id, kind: l.kind, description: l.description, qtyHundredths: l.qty_hundredths, unitPriceCents: l.unit_price_cents })),
    })),
    invoices: (invoices.data as any[]).map((i) => ({
      id: i.id, orderId: i.order_id, number: i.number, kind: i.kind, sentOn: wallClock(i.sent_at, shop.timezone).slice(0, 10), total: i.total_cents,
      paid: (i.payments as any[]).filter((p) => !p.voided_at).reduce((sum: number, p: any) => sum + p.amount_cents, 0),
    })),
  };
}

/** The shop's message wording: the owner's own where saved, the built-in wording otherwise. Desk roles only. */
export async function getTemplates(): Promise<Record<MessageKind, string>> {
  const { supabase } = await requireMember(["owner", "service_writer"]);
  const { data, error } = await supabase.from("message_templates").select("kind, body");
  if (error) throw failed();
  const saved = Object.fromEntries(data.map((t) => [t.kind, t.body]));
  return Object.fromEntries(messageKinds.map((k) => [k, saved[k] ?? messageDefaults[k]])) as Record<MessageKind, string>;
}

export type OrderEvent = { id: string; detail: string; by: string; at: string };

/** The order's history lines, oldest first, on the shop's clock. Desk roles only. */
export async function getOrderEvents(orderId: string): Promise<OrderEvent[]> {
  const { supabase, shop } = await requireMember(["owner", "service_writer"]);
  if (!isId(orderId)) return [];
  const { data, error } = await supabase.from("order_events").select("id, detail, by_name, at").eq("order_id", orderId).order("at");
  if (error) throw failed();
  return data.map((e) => ({ id: e.id, detail: e.detail, by: e.by_name, at: wallClock(e.at, shop.timezone) }));
}

export type InspectionStatus = "good" | "watch" | "needs_work";
export type InspectionItem = { id: string; section: string; name: string; status: InspectionStatus | null; note: string; photos: string[]; jobId: string | null; by: string };
export type Inspection = { id: string; name: string; startedBy: string; startedAt: string; items: InspectionItem[] };

/** The order's inspection, if one was started. The database shows it to whoever can see the order. No money in it. */
export async function getInspection(orderId: string): Promise<Inspection | null> {
  const { supabase, shop } = await requireMember();
  if (!isId(orderId)) return null;
  const { data, error } = await supabase
    .from("inspections")
    .select("id, template_name, started_by_name, started_at, inspection_items!inspection_items_inspection_fkey (id, section, name, position, status, note, photos, job_id, updated_by_name)")
    .eq("order_id", orderId)
    .maybeSingle();
  if (error) throw failed();
  if (!data) return null;
  const items = [...(data.inspection_items as any[])].sort((a, b) => a.position - b.position);
  return {
    id: data.id,
    name: data.template_name,
    startedBy: data.started_by_name,
    startedAt: wallClock(data.started_at, shop.timezone),
    items: items.map((i) => ({ id: i.id, section: i.section, name: i.name, status: i.status, note: i.note, photos: i.photos ?? [], jobId: i.job_id, by: i.updated_by_name })),
  };
}

export type InspectionTemplate = { id: string; name: string; sections: { name: string; items: string[] }[] };

export async function listInspectionTemplates(): Promise<InspectionTemplate[]> {
  const { supabase } = await requireMember();
  const { data, error } = await supabase.from("inspection_templates").select("id, name, sections").order("created_at");
  if (error) throw failed();
  return data as InspectionTemplate[];
}

export type BookingSettings = {
  enabled: boolean; slug: string; hours: Record<string, [number, number]>; services: { name: string; minutes: number; priceCents?: number }[];
  showPrices: boolean; showPhone: boolean; showAddress: boolean; noticeHours: number; daysAhead: number; capacity: number;
};

export async function getBookingSettings(): Promise<BookingSettings | null> {
  const { supabase } = await requireMember(["owner", "service_writer"]);
  const { data, error } = await supabase.from("booking_settings").select("enabled, slug, hours, services, show_prices, show_phone, show_address, min_notice_hours, max_days_ahead, capacity").maybeSingle();
  if (error) throw failed();
  if (!data) return null;
  return { enabled: data.enabled, slug: data.slug, hours: data.hours, services: data.services, showPrices: data.show_prices, showPhone: data.show_phone, showAddress: data.show_address, noticeHours: data.min_notice_hours, daysAhead: data.max_days_ahead, capacity: data.capacity };
}

export type BookingRequest = { id: string; service: string; minutes: number; startsAt: string; suggestedAt: string | null; name: string; phone: string; car: string; year: number; make: string; model: string; concern: string; status: "new" | "suggested"; askedAt: string };

/** Requests from the booking page that still need an answer, soonest first. Desk roles only. */
export async function listBookingRequests(): Promise<BookingRequest[]> {
  const { supabase, shop } = await requireMember(["owner", "service_writer"]);
  const { data, error } = await supabase
    .from("booking_requests")
    .select("id, service, minutes, starts_at, suggested_at, name, phone, car_year, car_make, car_model, concern, status, created_at")
    .in("status", ["new", "suggested"])
    .order("starts_at");
  if (error) throw failed();
  return data.map((r) => ({
    id: r.id, service: r.service, minutes: r.minutes, startsAt: wallClock(r.starts_at, shop.timezone), suggestedAt: r.suggested_at ? wallClock(r.suggested_at, shop.timezone) : null,
    name: r.name, phone: r.phone, car: `${r.car_year} ${r.car_make} ${r.car_model}`, year: r.car_year, make: r.car_make, model: r.car_model, concern: r.concern, status: r.status as "new" | "suggested", askedAt: wallClock(r.created_at, shop.timezone),
  }));
}

/** "Did you forget anything?" for one order: rules over the shop's own invoiced jobs. Desk roles only. */
export async function getMissedCharges(orderId: string, jobs: WorkJob[]): Promise<Suggestion[]> {
  const { supabase } = await requireMember(["owner", "service_writer"]);
  if (!isId(orderId)) return [];
  const [past, log, findings, dismissed] = await Promise.all([
    supabase
      .from("jobs")
      .select("title, created_at, line_items!line_items_job_fkey (kind, description)")
      .not("invoice_id", "is", null)
      .neq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(400),
    supabase.from("work_log").select("id, kind, part_name, qty, author_name, billed_at, hours_hundredths").eq("order_id", orderId),
    supabase.from("inspection_items").select("id, name, note, status, job_id, inspections!inspection_items_inspection_fkey!inner (order_id)").eq("inspections.order_id", orderId).eq("status", "needs_work").is("job_id", null),
    supabase.from("charge_log").select("order_id, job_type, rule, description, ref").eq("outcome", "dismissed"),
  ]);
  if (past.error || log.error || findings.error || dismissed.error) throw failed();
  const scoped = new Set(["stock_part", "hours", "inspection"]);
  return missedCharges({
    jobs: jobs.map((j) => ({ id: j.id, title: j.title, approval: j.approval, invoiced: Boolean(j.invoiceId), lines: j.lines.map((l) => ({ kind: l.kind, description: l.description, qtyHundredths: l.qtyHundredths })) })),
    history: (past.data as any[]).map((j) => ({ title: j.title, lines: j.line_items })),
    loggedParts: (log.data as any[]).filter((w) => w.kind === "part" && !w.billed_at).map((w) => ({ id: w.id, partName: w.part_name, qty: w.qty, author: w.author_name })),
    loggedHours: (log.data as any[]).filter((w) => w.kind === "hours").reduce((s, w) => s + (w.hours_hundredths ?? 0), 0),
    findings: (findings.data as any[]).map((f) => ({ id: f.id, name: f.name, note: f.note })),
    dismissed: (dismissed.data as any[])
      .filter((d) => !scoped.has(d.rule) || d.order_id === orderId)
      .map((d) => ({ jobType: d.job_type, rule: d.rule, description: d.description, orderScoped: scoped.has(d.rule), ref: d.ref })),
  });
}

/** What accepted "Did you forget anything?" suggestions brought in on invoices sent in the period. Owners only. */
export async function getMissedMoney(from: string, to: string): Promise<number> {
  const { supabase } = await requireMember(["owner"]);
  const { data, error } = await supabase.rpc("missed_money", { from_day: from, to_day: to });
  if (error) throw failed();
  return Number(data ?? 0);
}

export type DueRow = { vehicleId: string; car: CarRecord; customer: { id: string; name: string; phone: string }; due: Due; reminded: string | null };

/** "Due soon": cars whose next service is near, from their own approved jobs and the shop's intervals. Desk only. */
export async function getDueList(): Promise<{ rows: DueRow[]; intervals: (Interval & { id: string })[] }> {
  const { supabase, shop } = await requireMember(["owner", "service_writer"]);
  const today = wallClock(new Date().toISOString(), shop.timezone).slice(0, 10);
  const [intervals, owned, orders, visits, reminders] = await Promise.all([
    supabase.from("service_intervals").select("id, name, match, months, miles").order("position"),
    supabase.from("vehicle_ownership").select(`vehicle_id, customers!ownership_customer_fkey (id, name, phone), vehicles!ownership_vehicle_fkey (${CAR})`).is("ended_on", null),
    supabase.from("repair_orders").select("vehicle_id, opened_on, mileage_in, stage, jobs!jobs_order_fkey (title, approval)"),
    supabase.from("appointments").select("vehicle_id").is("cancelled_at", null).gte("starts_at", new Date().toISOString()),
    supabase.from("service_reminders").select("vehicle_id, service, due_on, reminded_on").order("reminded_on", { ascending: false }),
  ]);
  if (intervals.error || owned.error || orders.error || visits.error || reminders.error) throw failed();
  const booked = new Set(visits.data.map((v) => v.vehicle_id));
  const byCar = Map.groupBy(orders.data as any[], (o) => o.vehicle_id);
  const rows: DueRow[] = [];
  for (const o of owned.data as any[]) {
    const list = byCar.get(o.vehicle_id) ?? [];
    const work = list.flatMap((r) => (r.jobs as any[]).filter((j) => j.approval === "approved").map((j) => ({ title: j.title, date: r.opened_on, mileage: r.mileage_in ?? 0 })));
    const lastVisit = list.map((r) => r.opened_on as string).sort().at(-1) ?? null;
    const car = o.vehicles as CarRecord;
    for (const due of dueSoon({ work, mileage: Math.max(car.mileage, ...list.map((r) => r.mileage_in ?? 0)), lastVisit, inShop: list.some((r) => r.stage !== "closed"), booked: booked.has(o.vehicle_id) }, intervals.data as Interval[], today)) {
      const reminded = (reminders.data as any[]).find((r) => r.vehicle_id === o.vehicle_id && r.service === due.service && r.due_on === due.dueOn);
      rows.push({ vehicleId: o.vehicle_id, car, customer: o.customers, due, reminded: reminded?.reminded_on ?? null });
    }
  }
  rows.sort((a, b) => Number(Boolean(a.reminded)) - Number(Boolean(b.reminded)) || a.due.dueOn.localeCompare(b.due.dueOn));
  return { rows, intervals: intervals.data as (Interval & { id: string })[] };
}
