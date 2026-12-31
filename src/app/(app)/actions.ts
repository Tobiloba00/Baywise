"use server";

import { refresh } from "@/lib/fresh";
import { parseCents } from "@/lib/money";
import { tidyPhone } from "@/lib/phone";
import { requireMember } from "@/lib/session";
import { randomUUID } from "node:crypto";
import { canRebuild, hashOf, tokenFor } from "@/lib/link-token";
import type { Stage } from "@/lib/types";

/** `to` is where the screen should go after saving. */
export type Saved = { error?: string; to?: string };

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const whole = (form: FormData, name: string) => {
  const value = text(form, name).replaceAll(",", "");
  return /^\d{1,7}$/.test(value) ? Number(value) : null;
};

function friendly(error: { code?: string; message: string }): Saved {
  if (error.code === "P0001") return { error: error.message };
  if (error.code === "23505") return { error: "That is already on file." };
  if (error.code === "23514" || error.code === "22007" || error.code === "22008") return { error: "Check what you entered and try again." };
  return { error: "Something went wrong. Please try again." };
}

async function done(to?: string): Promise<Saved> {
  await refresh("/", "layout");
  return { to };
}

const desk = () => requireMember(["owner", "service_writer"]);

const customerFields = (form: FormData) => ({ name: text(form, "name"), phone: tidyPhone(text(form, "phone")), email: text(form, "email"), contact: text(form, "contact") });

export async function addCustomer(form: FormData): Promise<Saved> {
  const { supabase, shop } = await desk();
  const { data, error } = await supabase.from("customers").insert({ shop_id: shop.id, ...customerFields(form) }).select("id").single();
  return error ? friendly(error) : done(`/customers/${data.id}`);
}

export async function updateCustomer(id: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.from("customers").update(customerFields(form)).eq("id", id);
  return error ? friendly(error) : done();
}

export async function addVehicle(customerId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const year = whole(form, "year");
  const mileage = text(form, "mileage") ? whole(form, "mileage") : 0;
  if (year === null || mileage === null) return { error: "Enter the year and mileage as numbers." };
  const { error } = await supabase.rpc("add_vehicle", {
    owner_id: customerId,
    car_year: year,
    car_make: text(form, "make"),
    car_model: text(form, "model"),
    car_trim: text(form, "trim"),
    car_vin: text(form, "vin"),
    car_plate: text(form, "plate"),
    car_mileage: mileage,
  });
  return error ? friendly(error) : done();
}

export async function updateVehicle(id: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const year = whole(form, "year");
  const mileage = whole(form, "mileage");
  if (year === null || mileage === null) return { error: "Enter the year and mileage as numbers." };
  const { error } = await supabase
    .from("vehicles")
    .update({ year, mileage, make: text(form, "make"), model: text(form, "model"), trim: text(form, "trim"), vin: text(form, "vin").toUpperCase(), plate: text(form, "plate").toUpperCase() })
    .eq("id", id);
  return error ? friendly(error) : done();
}

export async function transferVehicle(id: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("transfer_vehicle", { car_id: id, new_owner_id: text(form, "owner"), transferred_on: text(form, "date") });
  return error ? friendly(error) : done();
}

export async function createOrder(form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const mileage = whole(form, "mileage");
  if (mileage === null) return { error: "Enter the mileage as a number." };
  const { data, error } = await supabase.rpc("create_order", {
    car_id: text(form, "vehicle"),
    concern_text: text(form, "concern"),
    mileage,
    promised: `${text(form, "date")} ${text(form, "time")}`,
  });
  return error ? friendly(error) : done(`/orders/${data}`);
}

export async function updateOrder(id: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("update_order", {
    order_id: id,
    technician: text(form, "tech") || null,
    bay_number: Number(text(form, "bay")) || null,
    promised: `${text(form, "date")} ${text(form, "time")}`,
    concern_text: text(form, "concern"),
    internal_text: text(form, "internal"),
    hold_text: text(form, "hold"),
  });
  return error ? friendly(error) : done();
}

/** Open to technicians too; the database limits what each role may do. */
export async function moveOrder(id: string, stage: Stage): Promise<Saved> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("move_order", { order_id: id, new_stage: stage });
  return error ? friendly(error) : done();
}

// Money. Every change goes through a database function that checks the role.

const cents = (form: FormData, name: string) => parseCents(text(form, name));

export async function addJob(orderId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("add_job", { target_order: orderId, job_title: text(form, "title"), job_note: text(form, "note") });
  return error ? friendly(error) : done();
}

export async function addLine(jobId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const qty = cents(form, "qty");
  const cost = cents(form, "cost");
  const price = cents(form, "price");
  if (!qty || cost === null || price === null) return { error: "Enter quantity, cost and price as numbers, like 1.5 or 42.00." };
  const { error } = await supabase.rpc("add_line", {
    target_job: jobId,
    kind_of: text(form, "kind").toLowerCase(),
    line_description: text(form, "description"),
    qty,
    cost_cents: cost,
    price_cents: price,
  });
  return error ? friendly(error) : done();
}

export async function removeLine(lineId: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("remove_line", { line_id: lineId });
  return error ? friendly(error) : done();
}

export async function decideJob(jobId: string, answer: "pending" | "approved" | "declined"): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("decide_job", { target_job: jobId, answer });
  return error ? friendly(error) : done();
}

export async function sendInvoice(orderId: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("send_invoice", { target_order: orderId });
  return error ? friendly(error) : done(`/orders/${orderId}/invoice`);
}

export async function recordPayment(invoiceId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const amount = cents(form, "amount");
  if (!amount) return { error: "Enter an amount, like 120.00." };
  const { error } = await supabase.rpc("record_payment", {
    invoice: invoiceId,
    amount,
    how: text(form, "method"),
    received: text(form, "date"),
    note: text(form, "reference"),
  });
  return error ? friendly(error) : done();
}

export async function voidPayment(paymentId: string): Promise<Saved> {
  const { supabase } = await requireMember(["owner"]);
  const { error } = await supabase.rpc("void_payment", { payment_id: paymentId });
  return error ? friendly(error) : done();
}

export type LinkResult = Saved & { path?: string; reused?: boolean; replaceable?: boolean };

/**
 * The customer link for an order. A live link is shown again when the server can rebuild it; a live link made
 * the old way cannot be, so this answers `replaceable` and the desk must choose New link. With `fresh`, a new
 * link is made and any older one stops working. Only hashes are stored.
 */
export async function customerLink(orderId: string, fresh = false): Promise<LinkResult> {
  const { supabase } = await desk();
  if (!fresh) {
    const live = await supabase.rpc("live_link", { target_order: orderId });
    if (live.error) return friendly(live.error);
    const current = (live.data as { id: string; derived: boolean }[] | null)?.[0];
    if (current) {
      if (current.derived && canRebuild()) return { path: `/a/${tokenFor(current.id)}`, reused: true };
      return { replaceable: true };
    }
  }
  if (canRebuild()) {
    const id = randomUUID();
    const token = tokenFor(id);
    const { error } = await supabase.rpc("create_derived_link", { target_order: orderId, link_id: id, hash: hashOf(token) });
    if (error) return friendly(error);
    await refresh("/", "layout");
    return { path: `/a/${token}` };
  }
  const { data, error } = await supabase.rpc("create_approval_link", { target_order: orderId });
  if (error) return friendly(error);
  await refresh("/", "layout");
  return { path: `/a/${data}` };
}

/** A brand-new link; the old one stops working. */
export async function makeLink(orderId: string): Promise<LinkResult> {
  return customerLink(orderId, true);
}

export async function revokeLink(orderId: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("revoke_approval_link", { target_order: orderId });
  return error ? friendly(error) : done();
}

// Operations: appointments and parts.

export async function bookAppointment(form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const minutes = whole(form, "minutes");
  if (minutes === null) return { error: "Enter how long it takes, in minutes." };
  const { error } = await supabase.rpc("book_appointment", {
    car_id: text(form, "vehicle"),
    visit_reason: text(form, "reason"),
    starts: `${text(form, "date")} ${text(form, "time")}`,
    visit_minutes: minutes,
    technician: text(form, "tech") || null,
  });
  return error ? friendly(error) : done();
}

export async function confirmAppointment(id: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("confirm_appointment", { target_visit: id });
  return error ? friendly(error) : done();
}

export async function cancelAppointment(id: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("cancel_appointment", { target_visit: id });
  return error ? friendly(error) : done();
}

export async function addPart(form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const qty = whole(form, "qty");
  const reorder = whole(form, "reorder");
  const cost = cents(form, "cost");
  const price = cents(form, "price");
  if (qty === null || reorder === null) return { error: "Enter on hand and reorder level as whole numbers." };
  if (cost === null || price === null) return { error: "Enter cost and price like 12.50." };
  const { error } = await supabase.rpc("add_part", { part_name: text(form, "name"), part_sku: text(form, "sku"), part_location: text(form, "location"), qty, reorder, cost, price });
  return error ? friendly(error) : done();
}

export async function adjustStock(id: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const raw = text(form, "change").replaceAll(",", "").replace("\u2212", "-");
  if (!/^[+-]?\d{1,6}$/.test(raw) || Number(raw) === 0) return { error: "Enter how many to add, or a minus number to take away." };
  const why = text(form, "why");
  const note = text(form, "note");
  if (!why) return { error: "Say why the count changed." };
  if (why === "Other" && !note) return { error: "Add a few words for Other." };
  const reason = note ? `${why}: ${note}` : why;
  const { error } = await supabase.rpc("adjust_stock", { target_part: id, change: Number(raw), reason });
  return error ? friendly(error) : done();
}

export async function updatePart(id: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const reorder = whole(form, "reorder");
  const cost = cents(form, "cost");
  const price = cents(form, "price");
  if (reorder === null) return { error: "Enter the reorder level as a whole number." };
  if (cost === null || price === null) return { error: "Enter cost and price like 12.50." };
  const { error } = await supabase.rpc("update_part", { target_part: id, part_name: text(form, "name"), part_location: text(form, "location"), reorder, cost, price });
  return error ? friendly(error) : done();
}

export async function addPartLine(jobId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const qty = whole(form, "qty");
  if (!qty) return { error: "Enter how many, as a whole number." };
  const { error } = await supabase.rpc("add_part_line", { target_job: jobId, target_part: text(form, "part"), qty_hundredths: qty * 100 });
  return error ? friendly(error) : done();
}

export async function updateLine(lineId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const qty = cents(form, "qty");
  const cost = cents(form, "cost");
  const price = cents(form, "price");
  if (!qty || cost === null || price === null) return { error: "Enter quantity, cost and price as numbers, like 1.5 or 42.00." };
  const { error } = await supabase.rpc("update_line", { line_id: lineId, line_description: text(form, "description"), qty, cost_cents: cost, price_cents: price });
  return error ? friendly(error) : done();
}

// Technicians and the desk: what was done on an order.

export async function logNote(orderId: string, form: FormData): Promise<Saved> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("log_note", { target_order: orderId, note_text: text(form, "note") });
  return error ? friendly(error) : done();
}

export async function logPart(orderId: string, partId: string, used: number): Promise<Saved> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("log_part", { target_order: orderId, target_part: partId, used });
  return error ? friendly(error) : done();
}

export async function billLogPart(logId: string, jobId: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("bill_log_part", { target_log: logId, target_job: jobId });
  return error ? friendly(error) : done();
}

export async function waiveLogPart(logId: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("waive_log_part", { target_log: logId });
  return error ? friendly(error) : done();
}

/** A customer, and optionally their car and what is wrong, saved together. */
export async function intakeCustomer(form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const hasCar = text(form, "make") !== "";
  const year = hasCar ? whole(form, "year") : null;
  const mileage = text(form, "mileage") ? whole(form, "mileage") : 0;
  if (hasCar && (year === null || mileage === null)) return { error: "Enter the year and mileage as numbers." };
  const { data, error } = await supabase.rpc("intake", {
    cust_name: text(form, "name"),
    cust_phone: tidyPhone(text(form, "phone")),
    cust_email: text(form, "email"),
    cust_contact: text(form, "contact") || "Call",
    car_year: year,
    car_make: text(form, "make"),
    car_model: text(form, "model"),
    car_trim: "",
    car_vin: "",
    car_plate: text(form, "plate").toUpperCase(),
    car_mileage: mileage ?? 0,
    concern_text: text(form, "concern"),
    promised: `${text(form, "date")} ${text(form, "time") || "17:00"}`,
  });
  if (error) return friendly(error);
  const made = data as { customer: string; vehicle: string | null; order: string | null };
  return done(made.order ? `/orders/${made.order}` : `/customers/${made.customer}`);
}

/** Which panels Today shows and in what order, for the signed-in person only. */
export async function saveTodayLayout(layout: { order: string[]; hidden: string[] }): Promise<Saved> {
  const { supabase, prefs } = await requireMember();
  const known = ["kpis", "bays", "attention", "promised", "appointments", "stages", "lowstock"];
  const clean = (list: unknown) => (Array.isArray(list) ? list.filter((k): k is string => typeof k === "string" && known.includes(k)) : []);
  const next = { ...prefs, today: { order: clean(layout.order), hidden: clean(layout.hidden) } };
  const { error } = await supabase.rpc("save_prefs", { new_prefs: next });
  return error ? friendly(error) : done();
}

/** From a car's file: open a repair order for it with the first job already on it, then go to the order. */
export async function startVisit(vehicleId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const mileage = whole(form, "mileage");
  if (mileage === null) return { error: "Enter the mileage as a number." };
  const title = text(form, "title");
  if (!title) return { error: "Say what the work is, like Oil and filter change." };
  const { data, error } = await supabase.rpc("create_order", {
    car_id: vehicleId,
    concern_text: text(form, "note") || title,
    mileage,
    promised: `${text(form, "date")} ${text(form, "time")}`,
  });
  if (error) return friendly(error);
  const job = await supabase.rpc("add_job", { target_order: data, job_title: title, job_note: text(form, "note") });
  return job.error ? friendly(job.error) : done(`/orders/${data}#jobs`);
}

/** Points the car at a photo the shop uploaded into its own folder, or back to the stock photo with null. */
export async function setVehiclePhoto(id: string, path: string | null): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("set_vehicle_photo", { target_vehicle: id, photo: path });
  return error ? friendly(error) : done();
}

/** A line on the order's history: the messages app was opened (or the words copied). It cannot know a text was sent. */
export async function logMessageOpened(orderId: string, what: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("log_message_opened", { target_order: orderId, what });
  return error ? friendly(error) : done();
}

// Digital inspection.

export async function startInspection(orderId: string, templateId: string): Promise<Saved> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("start_inspection", { target_order: orderId, target_template: templateId });
  return error ? friendly(error) : done(`/orders/${orderId}/inspection`);
}

export async function setInspectionItem(itemId: string, status: "good" | "watch" | "needs_work" | null, note: string): Promise<Saved> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("set_inspection_item", { target_item: itemId, new_status: status, new_note: note });
  return error ? friendly(error) : done();
}

export async function setInspectionPhotos(itemId: string, photos: string[]): Promise<Saved> {
  const { supabase } = await requireMember();
  const { error } = await supabase.rpc("set_inspection_photos", { target_item: itemId, new_photos: photos });
  return error ? friendly(error) : done();
}

/** "Add to estimate": a new job from the inspection item, remembered on the item. Prices are added by the desk afterwards. */
export async function addJobFromInspection(orderId: string, itemId: string, form: FormData): Promise<Saved> {
  const { supabase } = await desk();
  const { data, error } = await supabase.rpc("add_job", { target_order: orderId, job_title: text(form, "title"), job_note: text(form, "note") });
  if (error) return friendly(error);
  const linked = await supabase.rpc("link_inspection_job", { target_item: itemId, target_job: data });
  return linked.error ? friendly(linked.error) : done(`/orders/${orderId}#jobs`);
}

// Booking requests from the public page.

export async function confirmBooking(id: string, tech: string | null): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("confirm_booking", { target_request: id, technician: tech });
  return error ? friendly(error) : done();
}

export async function declineBooking(id: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("decline_booking", { target_request: id });
  return error ? friendly(error) : done();
}

export async function suggestBookingTime(id: string, date: string, time: string): Promise<Saved> {
  const { supabase } = await desk();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Pick a day and a time." };
  const { error } = await supabase.rpc("suggest_booking_time", { target_request: id, new_start: `${date} ${time}` });
  return error ? friendly(error) : done();
}

// "Did you forget anything?"

export async function acceptMissed(orderId: string, s: { jobId: string | null; kind: "labor" | "part" | "fee"; description: string; qtyHundredths: number; jobType: string; rule: string; ref: string | null }): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("add_missed_charge", {
    target_order: orderId, prefer_job: s.jobId, kind_of: s.kind, line_description: s.description, qty: s.qtyHundredths,
    of_type: s.jobType, of_rule: s.rule, ref_id: s.ref,
  });
  return error ? friendly(error) : done();
}

export async function dismissMissed(orderId: string, s: { jobType: string; rule: string; description: string; ref: string | null }): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("dismiss_missed_charge", { target_order: orderId, of_type: s.jobType, of_rule: s.rule, line_description: s.description, ref_id: s.ref });
  return error ? friendly(error) : done();
}

export async function logHours(orderId: string, form: FormData): Promise<Saved> {
  const { supabase } = await requireMember();
  const raw = text(form, "hours").replace(",", ".");
  const hours = /^\d{1,2}(\.\d{1,2})?$/.test(raw) ? Math.round(Number(raw) * 100) : NaN;
  if (!hours) return { error: "Enter the time as hours, for example 1.5." };
  const { error } = await supabase.rpc("log_hours", { target_order: orderId, hours, what: text(form, "what") });
  return error ? friendly(error) : done();
}

export async function markReminded(vehicleId: string, service: string, due: string): Promise<Saved> {
  const { supabase } = await desk();
  const { error } = await supabase.rpc("mark_reminded", { target_vehicle: vehicleId, service_name: service, due });
  return error ? friendly(error) : done();
}
