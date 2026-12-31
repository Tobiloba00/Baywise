"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { anonClient } from "@/lib/supabase/anon";

const slugOk = (s: string) => /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(s);
const dayOk = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Free start times for a service on a day, from the database. Nothing about other bookings comes back. */
export async function freeTimes(slug: string, service: number, day: string): Promise<string[]> {
  if (!slugOk(slug) || !dayOk(day) || !Number.isInteger(service) || service < 0 || service > 19) return [];
  const { data, error } = await anonClient().rpc("booking_slots", { shop_slug: slug, service_index: service, day });
  return error || !Array.isArray(data) ? [] : data.filter((t): t is string => typeof t === "string" && /^\d{2}:\d{2}$/.test(t));
}

export type Asked = { error?: string; done?: { service: string; day: string; time: string } };

const text = (form: FormData, name: string, max: number) => String(form.get(name) ?? "").trim().slice(0, max);

/** A booking request. The hidden "website" box catches form-filling robots: they get a normal-looking answer and nothing is saved. */
export async function askForTime(slug: string, form: FormData): Promise<Asked> {
  const service = Number(form.get("service"));
  const day = text(form, "day", 10);
  const time = text(form, "time", 5);
  if (text(form, "website", 200)) return { done: { service: "", day, time } };
  if (!slugOk(slug) || !dayOk(day) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a day and time." };
  const list = await headers();
  const ip = (list.get("x-forwarded-for") ?? "").split(",")[0].trim() || list.get("x-real-ip") || "unknown";
  // Only a one-way fingerprint of the visitor's address is kept, for the rate limit.
  const key = createHash("sha256").update(`baywise-booking:${ip}`).digest("hex");
  const { data, error } = await anonClient().rpc("request_booking", {
    shop_slug: slug,
    service_index: service,
    day,
    at_time: time,
    person_name: text(form, "name", 80),
    person_phone: text(form, "phone", 20),
    year: Number(text(form, "year", 4)) || 0,
    make: text(form, "make", 40),
    model: text(form, "model", 40),
    problem: text(form, "problem", 500),
    client_ref: key,
  });
  if (error) return { error: error.code === "P0001" ? error.message : "Something went wrong. Please call the shop." };
  return { done: { service: String(data?.service ?? ""), day: String(data?.day ?? day), time: String(data?.time ?? time) } };
}
