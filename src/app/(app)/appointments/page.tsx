import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Act } from "@/components/act";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader, Plate, Skeleton } from "@/components/ui";
import { clock, dayName, shortDate } from "@/lib/format";
import { visitReasons } from "@/lib/suggest";
import { carName, listCustomers, listStaff, listVisits, shopContext } from "@/lib/records";
import { bookAppointment, cancelAppointment, confirmAppointment } from "../actions";

export const metadata: Metadata = { title: "Appointments" };

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 is Sunday

async function Week({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const { desk, today } = await shopContext();
  if (!desk) return <p className="panel p-6">Appointments are handled by the front desk.</p>;
  const offset = Math.max(-26, Math.min(26, Number((await searchParams).w) || 0));
  // Weeks start on Monday. On a Sunday the current week starts today, so the days ahead are what shows.
  const monday = addDays(weekday(today) === 0 ? today : addDays(today, 1 - weekday(today)), offset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const [visits, customers, staff] = await Promise.all([listVisits(monday, addDays(monday, 7)), listCustomers(), listStaff()]);
  const days = week.filter((d) => weekday(d) !== 0 || d === today || visits.some((v) => v.startsAt.startsWith(d))); // Sunday only when something is on
  const cars = customers.flatMap((c) => c.cars.map((v) => ({ value: v.id, label: `${c.name}, ${carName(v)}${v.plate ? ` (${v.plate})` : ""}` })));

  return (
    <>
      <PageHeader title="Appointments" meta={`Week of ${shortDate(monday)}`}>
        <Link href={`/appointments?w=${offset - 1}`} className="btn btn-secondary" scroll={false}>Earlier</Link>
        {offset !== 0 && <Link href="/appointments" className="btn btn-secondary">This week</Link>}
        <Link href={`/appointments?w=${offset + 1}`} className="btn btn-secondary" scroll={false}>Later</Link>
        {cars.length > 0 && (
          <FormDialog
            trigger="Book appointment"
            title="Book appointment"
            submit="Book"
            variant="primary"
            action={bookAppointment}
            fields={[
              { name: "vehicle", label: "Customer and vehicle", options: cars, pick: true },
              { name: "reason", label: "Reason", suggest: visitReasons },
              { name: "date", label: "Date", type: "date", value: today },
              { name: "time", label: "Time", type: "time", value: "09:00" },
              { name: "minutes", label: "Minutes", type: "number", value: "60" },
              { name: "tech", label: "Technician", optional: true, options: [{ value: "", label: "Unassigned" }, ...staff.map((s) => ({ value: s.id, label: s.name }))] },
            ]}
          />
        )}
      </PageHeader>
      {cars.length === 0 && <p className="panel mb-4 p-4 text-sm">Add a customer and vehicle first, then you can book them in.</p>}

      {/* The week as a wall planner: one column per day on a laptop, one band per day on a phone. */}
      <div className="grid gap-4 lg:grid-cols-3">
        {days.map((date) => {
          const day = visits.filter((v) => v.startsAt.startsWith(date));
          const isToday = date === today;
          return (
            <section key={date} aria-label={dayName(date)} className="panel flex flex-col overflow-hidden">
              <h2 className={`flex items-baseline justify-between gap-2 border-b border-line px-4 py-3 ${isToday ? "bg-sunken" : ""}`}>
                <span className="font-display text-2xl font-extrabold">{dayName(date).split(",")[0]}</span>
                <span className={`text-sm font-normal ${isToday ? "font-semibold text-ink" : "text-muted"}`}>{isToday ? "Today" : shortDate(date)}</span>
              </h2>
              {day.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted">Nothing booked.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {day.map((a) => (
                    <li key={a.id} className="px-4 py-3.5 text-sm">
                      <p className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-xl leading-none font-bold tracking-tight tabular-nums">{clock(a.startsAt.slice(11))}</span>
                        <span className="text-xs text-muted">{a.minutes} min</span>
                      </p>
                      <p className="mt-2 font-semibold">{a.customer}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">{carName(a.car)}<Plate>{a.car.plate}</Plate></p>
                      <p className="mt-2">{a.reason}</p>
                      <p className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-muted">{a.tech ?? "Unassigned"}</span>
                        {a.confirmed ? <Badge tone="ok">Confirmed</Badge> : <Badge tone="warn">Unconfirmed</Badge>}
                      </p>
                      <p className="mt-2 flex flex-wrap gap-2">
                        {!a.confirmed && <Act run={confirmAppointment.bind(null, a.id)} className="btn btn-secondary">Confirm</Act>}
                        <Act run={cancelAppointment.bind(null, a.id)}>Cancel</Act>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function AppointmentsPage(props: { searchParams: Promise<{ w?: string }> }) {
  return (
    <Suspense fallback={<div className="panel"><Skeleton rows={6} /></div>}>
      <Week {...props} />
    </Suspense>
  );
}
