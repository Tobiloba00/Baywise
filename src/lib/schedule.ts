// One definition of "promised today" and "late", used by Today, the job board and the customer page.
import type { Stage } from "./types.ts";

type Promised = { stage: Stage; promised: string }; // promised is the shop's wall clock, YYYY-MM-DDTHH:mm

/** Past its promised time and still not handed over as ready. */
export const isLate = (order: Promised, now: string) => order.stage !== "ready" && order.stage !== "closed" && order.promised < now;

/** Promised for today's date, whatever time. */
export const isPromisedToday = (order: Promised, today: string) => order.stage !== "closed" && order.promised.startsWith(today);

/** Today's list: what is promised today, plus anything already late. Sorted by promised time. */
export function promisedList<T extends Promised>(orders: T[], now: string): T[] {
  const today = now.slice(0, 10);
  return orders.filter((o) => isPromisedToday(o, today) || isLate(o, now)).sort((a, b) => a.promised.localeCompare(b.promised));
}

// Booking: two visits clash when they overlap in time and share a technician. Unassigned visits clash with each other.
export type Slot = { date: string; start: number; minutes: number; tech: string | null }; // start is minutes after midnight

export const overlaps = (a: Slot, b: Slot) => a.date === b.date && a.tech === b.tech && a.start < b.start + b.minutes && b.start < a.start + a.minutes;

export const clashWith = (slots: Slot[], want: Slot) => slots.find((s) => overlaps(s, want)) ?? null;

const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** The first free slot at or after the wanted one, in 15 minute steps within the shop's day. Sundays are skipped. */
export function nextFree(slots: Slot[], want: Slot, opts: { open?: number; close?: number; days?: number } = {}): Slot | null {
  const { open = 8 * 60, close = 17 * 60, days = 14 } = opts;
  let date = want.date;
  let from = Math.max(open, want.start + 15);
  for (let d = 0; d < days; d++) {
    if (new Date(`${date}T00:00:00Z`).getUTCDay() !== 0) {
      for (let start = Math.ceil(from / 15) * 15; start + want.minutes <= close; start += 15) {
        const candidate = { ...want, date, start };
        if (!clashWith(slots, candidate)) return candidate;
      }
    }
    date = nextDay(date);
    from = open;
  }
  return null;
}
