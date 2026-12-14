"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/session";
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

function done(to?: string): Saved {
  revalidatePath("/", "layout");
  return { to };
}

const desk = () => requireMember(["owner", "service_writer"]);

const customerFields = (form: FormData) => ({ name: text(form, "name"), phone: text(form, "phone"), email: text(form, "email"), contact: text(form, "contact") });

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
