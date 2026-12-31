import "server-only";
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

// All columns, so the shop's own photo path comes along once that column exists. Vehicles hold no money.
const CAR = "*";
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

export type Visit = { id: string; startsAt: string; minutes: number; reason: string; confirmed: boolean; customer: string; car: CarRecord; tech: string | null };

/** Live appointments starting on or after `from` and before `to` (shop calendar days). The database refuses technicians. */
export async function listVisits(from: string, to: string): Promise<Visit[]> {
  const { supabase, shop } = await requireMember(["owner", "service_writer"]);
  const edge = (day: string) => new Date(wallClockToUtc(day, shop.timezone)).toISOString();
  const { data, error } = await supabase
    .from("appointments")
    .select(`id, starts_at, minutes, reason, confirmed, customers!appointments_customer_fkey (name), vehicles!appointments_vehicle_fkey (${CAR}), tech:memberships!appointments_tech_fkey (name)`)
    .is("cancelled_at", null)
    .gte("starts_at", edge(from))
    .lt("starts_at", edge(to))
    .order("starts_at");
  if (error) throw failed();
  return data.map((r: any) => ({ id: r.id, startsAt: wallClock(r.starts_at, shop.timezone), minutes: r.minutes, reason: r.reason, confirmed: r.confirmed, customer: r.customers.name, car: r.vehicles, tech: r.tech?.name ?? null }));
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
  id: string; kind: "note" | "part"; body: string; partName: string | null; qty: number | null; author: string; at: string;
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
