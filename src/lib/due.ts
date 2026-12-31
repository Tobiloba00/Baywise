// When a car's next service is due, from its last matching job and the shop's intervals. Plain rules, no guessing.

export type Interval = { name: string; match: string; months: number | null; miles: number | null };
export type PastWork = { title: string; date: string; mileage: number }; // approved jobs on this car, any order
export type Due = { service: string; dueOn: string; dueMiles: number | null; lastOn: string; lastMiles: number; overdue: boolean; byMiles: boolean };

const addMonths = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return target.toISOString().slice(0, 10);
};
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

const words = (match: string) => match.split(",").map((w) => w.trim().toLowerCase()).filter(Boolean);
export const matches = (title: string, interval: Pick<Interval, "match">) => words(interval.match).some((w) => title.toLowerCase().includes(w));

/** Every service on this car with a past job, and when it is next due. */
export function nextServices(work: PastWork[], intervals: Interval[], currentMiles: number): Due[] {
  const out: Due[] = [];
  for (const i of intervals) {
    const last = work.filter((w) => matches(w.title, i)).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (!last) continue;
    const dueOn = i.months ? addMonths(last.date, i.months) : "9999-12-31";
    const dueMiles = i.miles ? last.mileage + i.miles : null;
    out.push({ service: i.name, dueOn, dueMiles, lastOn: last.date, lastMiles: last.mileage, overdue: false, byMiles: dueMiles !== null && currentMiles >= dueMiles });
  }
  return out;
}

export const SOON_DAYS = 30; // due within this many days
export const MILES_EARLY = 500; // or within this many miles
export const RECENT_DAYS = 30; // a car seen this recently is left out

/** The "Due soon" list for one car, or nothing when it was in recently, is in now, or is booked. */
export function dueSoon(car: { work: PastWork[]; mileage: number; lastVisit: string | null; inShop: boolean; booked: boolean }, intervals: Interval[], today: string): Due[] {
  if (car.inShop || car.booked) return [];
  if (car.lastVisit && car.lastVisit > addDays(today, -RECENT_DAYS)) return [];
  return nextServices(car.work, intervals, car.mileage)
    .filter((d) => d.dueOn <= addDays(today, SOON_DAYS) || (d.dueMiles !== null && car.mileage >= d.dueMiles - MILES_EARLY))
    .filter((d) => d.dueOn >= addDays(today, -365) || d.byMiles)
    .map((d) => ({ ...d, overdue: d.dueOn < today || d.byMiles }));
}
