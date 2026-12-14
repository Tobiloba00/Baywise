import { TODAY } from "./data.ts";
import type { Stage } from "./types.ts";

// Dates are plain calendar strings, formatted in UTC so server and browser agree.
const parse = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`);
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
const short = fmt({ month: "short", day: "numeric" });
const long = fmt({ month: "short", day: "numeric", year: "numeric" });
const weekday = fmt({ weekday: "long", month: "long", day: "numeric" });

export const shortDate = (d: string) => short.format(parse(d));
export const longDate = (d: string) => long.format(parse(d));
export const dayName = (d: string) => weekday.format(parse(d));

export function clock(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Today 4:00 PM", "Tomorrow 12:00 PM" or "Dec 16, 12:00 PM". */
export function due(value: string, today: string = TODAY) {
  const [date, time] = value.split("T");
  const days = (parse(date).getTime() - parse(today).getTime()) / 86_400_000;
  const day = days === 0 ? "Today" : days === 1 ? "Tomorrow" : shortDate(date);
  return `${day} ${clock(time)}`;
}

export const stageName: Record<Stage, string> = {
  estimate: "Estimate",
  approval: "Waiting on approval",
  approved: "Approved",
  in_progress: "In progress",
  parts: "Waiting on parts",
  ready: "Ready for pickup",
  closed: "Closed",
};

export const boardStages: Stage[] = ["estimate", "approval", "approved", "in_progress", "parts", "ready"];
export const miles = (n: number) => `${n.toLocaleString("en-US")} mi`;
export const hours = (hundredths: number) => (hundredths / 100).toLocaleString("en-US", { maximumFractionDigits: 2 });
