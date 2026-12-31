import type { Metadata } from "next";
import { WeekSkeleton } from "@/components/skeletons";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CarPhoto } from "@/components/car-photo";
import { Suspense } from "react";
import { Act } from "@/components/act";
import { Badge, PageHeader, Plate } from "@/components/ui";
import { clock, dayName, shortDate } from "@/lib/format";
import { visitReasons } from "@/lib/suggest";
import { BookingRequests } from "./requests";
import { carName, getBookingSettings, listBookingRequests, getTemplates, listCustomers, listStaff, listVisits, shopContext } from "@/lib/records";
import { CallButton, TextCustomer } from "@/components/text-customer";
import { firstName } from "@/lib/messages";
import { tidyPhone } from "@/lib/phone";
import { cancelAppointment, confirmAppointment } from "../actions";
import { BookDialog } from "./book-dialog";
import { WeekGrid } from "./week-grid";

export const metadata: Metadata = { title: "Appointments" };

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 is Sunday

async function Week({ searchParams }: { searchParams: Promise<{ w?: string; d?: string }> }) {
  const { desk, today, shop } = await shopContext();
  if (!desk) return <p className="panel p-6">Appointments are handled by the front desk.</p>;
  const query = await searchParams;
  const offset = Math.max(-26, Math.min(26, Number(query.w) || 0));
  // Weeks start on Monday. On a Sunday the current week starts today, so the days ahead are what shows.
  const monday = addDays(weekday(today) === 0 ? today : addDays(today, 1 - weekday(today)), offset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  // Fetch a few weeks so the booking form can see clashes and find the next free time past this week.
  const [seen, customers, staff, templates, requests, booking] = await Promise.all([listVisits(monday < today ? monday : today, addDays(monday > today ? monday : today, 35)), listCustomers(), listStaff(), getTemplates(), listBookingRequests(), getBookingSettings()]);
  const visits = seen.filter((v) => v.startsAt.slice(0, 10) >= monday && v.startsAt.slice(0, 10) < addDays(monday, 7));
  const booked = seen.map((v) => ({ date: v.startsAt.slice(0, 10), start: Number(v.startsAt.slice(11, 13)) * 60 + Number(v.startsAt.slice(14, 16)), minutes: v.minutes, tech: v.tech }));
  const days = week.filter((d) => weekday(d) !== 0 || d === today || visits.some((v) => v.startsAt.startsWith(d))); // Sunday only when something is on
  const picked = days.includes(query.d ?? "") ? query.d! : days.includes(today) ? today : days[0];
  const agenda = visits.filter((v) => v.startsAt.startsWith(picked)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const cars = customers.flatMap((c) => c.cars.map((v) => ({ value: v.id, label: `${c.name}, ${carName(v)}${v.plate ? ` (${v.plate})` : ""}` })));

  return (
    <>
      <PageHeader title="Appointments" meta={`Week of ${shortDate(monday)}`}>
        <nav aria-label="Week" className="inline-flex items-center rounded-full border border-line bg-surface p-1 shadow-[var(--shadow-card)]">
          <Link href={`/appointments?w=${offset - 1}`} aria-label="Earlier week" className="grid size-10 place-items-center rounded-full hover:bg-sunken" scroll={false}><ChevronLeft size={18} aria-hidden="true" /></Link>
          <Link href="/appointments" className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ${offset === 0 ? "bg-chrome text-surface" : "hover:bg-sunken"}`}>This week</Link>
          <Link href={`/appointments?w=${offset + 1}`} aria-label="Later week" className="grid size-10 place-items-center rounded-full hover:bg-sunken" scroll={false}><ChevronRight size={18} aria-hidden="true" /></Link>
        </nav>
        {cars.length > 0 && <BookDialog cars={cars} staff={staff.map((m) => ({ id: m.id, name: m.name }))} reasons={visitReasons} today={today} booked={booked} />}
      </PageHeader>
      <BookingRequests requests={requests} pageOn={Boolean(booking?.enabled)} kit={{ templates, shop: shop.name, shopPhone: tidyPhone(shop.phone) }} />
      {cars.length === 0 && <p className="panel mb-4 p-4 text-sm">Add a customer and vehicle first, then you can book them in.</p>}

      {/* The week as a strip of days; pick one to see its agenda. */}
      <nav aria-label="Days" className="mb-6 grid grid-flow-col auto-cols-[minmax(5.5rem,1fr)] gap-2 overflow-x-auto pb-1">
        {days.map((date) => {
          const count = visits.filter((v) => v.startsAt.startsWith(date)).length;
          const on = date === picked;
          return (
            <Link key={date} href={`/appointments?w=${offset}&d=${date}`} scroll={false} aria-current={on ? "date" : undefined} className={`rounded-2xl border px-4 py-3 transition-[box-shadow,transform] hover:-translate-y-0.5 ${on ? "border-chrome bg-chrome text-surface shadow-[var(--shadow-float)]" : "border-line bg-surface shadow-[var(--shadow-card)]"}`}>
              <span className={`block text-xs font-semibold ${on ? "text-surface/70" : "text-muted"}`}>{date === today ? "Today" : dayName(date).split(",")[0].slice(0, 3)}</span>
              <span className="mt-1 block font-display text-[2rem] leading-none font-extrabold tabular-nums">{Number(date.slice(8))}</span>
              <span className={`mt-2 flex items-center gap-1.5 text-xs ${on ? "text-surface/80" : "text-muted"}`}><span aria-hidden="true" className={`size-1.5 rounded-full ${count ? "bg-brand" : on ? "bg-surface/30" : "bg-line-strong"}`} />{count === 0 ? "Free" : `${count} booked`}</span>
            </Link>
          );
        })}
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[24rem_minmax(0,1fr)]">
        <section aria-label={`Agenda for ${dayName(picked)}`}>
          <h2 className="mb-3 text-[1.75rem]">{picked === today ? "Today" : dayName(picked)}</h2>
          {agenda.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">Nothing booked. Use Book appointment to fill this day.</p>
          ) : (
            <ol className="space-y-3">
              {agenda.map((a) => (
                <li key={a.id} className="rounded-3xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
                  <div className="flex gap-4">
                    <CarPhoto car={a.car} className="h-20 w-28 shrink-0" rounded="rounded-2xl" />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-2xl leading-none font-extrabold tabular-nums">{clock(a.startsAt.slice(11))}</span>
                        <span className="text-xs text-muted">{a.minutes} min</span>
                      </p>
                      <p className="mt-1.5 truncate font-semibold">{a.customer}</p>
                      <p className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-muted"><span className="truncate">{carName(a.car)}</span><Plate>{a.car.plate}</Plate></p>
                    </div>
                  </div>
                  <p className="mt-3 rounded-2xl bg-sunken px-3 py-2 text-sm">{a.reason}</p>
                  {a.phone && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <TextCustomer phone={a.phone} name={a.customer} kinds={["reminder", "booking", "blank"]} templates={templates} values={{ firstName: firstName(a.customer), shop: shop.name, shopPhone: tidyPhone(shop.phone), car: carName(a.car), date: dayName(a.startsAt.slice(0, 10)), time: clock(a.startsAt.slice(11, 16)) }} label="Text" />
                      <CallButton phone={a.phone} />
                    </div>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="text-muted">{a.tech ?? "Unassigned"}</span>
                    <span className="flex flex-wrap items-center gap-2">
                      {a.confirmed ? <Badge tone="ok">Confirmed</Badge> : <Act run={confirmAppointment.bind(null, a.id)} className="btn btn-secondary">Confirm</Act>}
                      <Act run={cancelAppointment.bind(null, a.id)}>Cancel</Act>
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
        {/* The whole week as a planner, hours down the side. Laptop only. */}
        <div className="min-w-0">
          <h2 className="mb-3 hidden text-[1.75rem] lg:block">The week</h2>
          <WeekGrid days={days} visits={visits} today={today} />
        </div>
      </div>
    </>
  );
}

export default function AppointmentsPage(props: { searchParams: Promise<{ w?: string; d?: string }> }) {
  return (
    <Suspense fallback={<WeekSkeleton />}>
      <Week {...props} />
    </Suspense>
  );
}
