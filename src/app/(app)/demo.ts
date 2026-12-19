"use server";

import { revalidatePath } from "next/cache";
import { wallClock } from "@/lib/time";
import { requireMember } from "@/lib/session";
import type { Stage } from "@/lib/types";

export type Demo = { error?: string; done?: boolean };

const plusDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

type Job = {
  name: string; phone: string; year: number; make: string; model: string; trim: string; plate: string; vin: string; mileage: number;
  contact: "Text" | "Call"; concern: string; day: number; time: string; stage: Stage; bay?: number; hold?: string;
};

const jobs: Job[] = [
  { name: "Luis Ortega", phone: "(512) 555-0147", year: 2012, make: "Jeep", model: "Wrangler", trim: "Sport", plate: "5NVT120", vin: "1C4AJWAG0CL104412", mileage: 128440, contact: "Text", concern: "Steering wheel shakes above 60 mph. Check balance and tie rods.", day: 0, time: "08:30", stage: "in_progress", bay: 2 },
  { name: "Priya Nair", phone: "(512) 555-0182", year: 2021, make: "Toyota", model: "RAV4", trim: "XLE", plate: "4HJP903", vin: "2T3P1RFV5MW163901", mileage: 41210, contact: "Call", concern: "Oil change and tire rotation. Customer asked for a brake check.", day: 0, time: "11:30", stage: "ready" },
  { name: "Maria Delgado", phone: "(512) 555-0119", year: 2019, make: "Honda", model: "Civic", trim: "EX", plate: "7KLM284", vin: "19XFC1F36KE204118", mileage: 62875, contact: "Text", concern: "Grinding noise when braking, front left. Worse in the morning.", day: 0, time: "15:00", stage: "approval" },
  { name: "Dale Whitaker", phone: "(512) 555-0163", year: 2016, make: "Ford", model: "F-150", trim: "XLT", plate: "9TRK412", vin: "1FTEW1EP5GFA48826", mileage: 96320, contact: "Call", concern: "Check engine light on, rough idle at stoplights.", day: 0, time: "17:00", stage: "in_progress", bay: 1 },
  { name: "Tom Okafor", phone: "(512) 555-0174", year: 2014, make: "Chevrolet", model: "Silverado 1500", trim: "LT", plate: "2BXC771", vin: "3GCUKREC4EG182503", mileage: 118905, contact: "Call", concern: "A/C blows warm air. Compressor does not engage.", day: 1, time: "12:00", stage: "parts", bay: 3, hold: "Compressor ordered. Supplier says it arrives Thursday morning." },
  { name: "Hannah Brooks", phone: "(512) 555-0126", year: 2018, make: "Subaru", model: "Outback", trim: "Premium", plate: "8YLD356", vin: "4S4BSAFC8J3214690", mileage: 74102, contact: "Text", concern: "Timing belt and water pump at 75,000 miles.", day: 1, time: "16:00", stage: "approved" },
];

/** Fills an empty shop with six believable cars so the screens can be seen working. Owner only. */
export async function loadSampleShop(): Promise<Demo> {
  const { supabase, shop, user } = await requireMember(["owner"]);
  const { count, error: countError } = await supabase.from("customers").select("id", { count: "exact", head: true });
  if (countError) return { error: "Something went wrong. Please try again." };
  if (count) return { error: "Sample data can only be added to an empty shop." };

  const today = wallClock(new Date(), shop.timezone).slice(0, 10);
  for (const job of jobs) {
    const customer = await supabase.from("customers").insert({ shop_id: shop.id, name: job.name, phone: job.phone, email: "", contact: job.contact }).select("id").single();
    if (customer.error) return { error: "Something went wrong while adding the sample shop." };
    const car = await supabase.rpc("add_vehicle", { owner_id: customer.data.id, car_year: job.year, car_make: job.make, car_model: job.model, car_trim: job.trim, car_vin: job.vin, car_plate: job.plate, car_mileage: job.mileage });
    if (car.error) return { error: "Something went wrong while adding the sample shop." };
    const order = await supabase.rpc("create_order", { car_id: car.data, concern_text: job.concern, mileage: job.mileage, promised: `${plusDays(today, job.day)} ${job.time}` });
    if (order.error) return { error: "Something went wrong while adding the sample shop." };
    if (job.stage !== "estimate") {
      const moved = await supabase.rpc("move_order", { order_id: order.data, new_stage: job.stage });
      if (moved.error) return { error: "Something went wrong while adding the sample shop." };
    }
    if (job.bay || job.hold || job.stage === "in_progress") {
      const updated = await supabase.rpc("update_order", {
        order_id: order.data,
        technician: job.stage === "in_progress" ? user.id : null,
        bay_number: job.bay ?? null,
        promised: `${plusDays(today, job.day)} ${job.time}`,
        concern_text: job.concern,
        internal_text: "",
        hold_text: job.hold ?? "",
      });
      if (updated.error) return { error: "Something went wrong while adding the sample shop." };
    }
  }
  revalidatePath("/", "layout");
  return { done: true };
}
