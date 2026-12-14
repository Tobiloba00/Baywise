import "server-only";
import { getSession, requireMember } from "./session";
import { wallClock } from "./time";
import type { Customer, Stage } from "./types";

export type CarRecord = { id: string; year: number; make: string; model: string; trim: string; vin: string; plate: string; mileage: number };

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
  customer: Pick<Customer, "id" | "name" | "phone" | "contact"> | null; // null for technicians
  tech: { id: string; name: string } | null;
};

export const isId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const carName = (v: Pick<CarRecord, "year" | "make" | "model">) => `${v.year} ${v.make} ${v.model}`;

const CAR = "id, year, make, model, trim, vin, plate, mileage";
const ORDER = `id, number, stage, bay, opened_on, promised_at, concern, internal_note, hold_note, mileage_in, tech_id,
  vehicles!orders_vehicle_fkey (${CAR}),
  customers!orders_customer_fkey (id, name, phone, contact),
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
  customer: row.customers,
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
