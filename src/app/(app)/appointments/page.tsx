import type { Metadata } from "next";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader, Plate } from "@/components/ui";
import { appointments, currentOwner, customerById, staff, staffById, TODAY, vehicleById, vehicleName, vehicles } from "@/lib/data";
import { clock, dayName } from "@/lib/format";
import { SampleNote } from "@/components/sample-note";
import { requireMember } from "@/lib/session";

export const metadata: Metadata = { title: "Appointments" };

const week = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];

export default async function AppointmentsPage() {
  await requireMember(["owner", "service_writer"]);
  return (
    <>
      <SampleNote />
      <PageHeader title="Appointments" meta="Week of December 14">
        <FormDialog
          trigger="Book appointment"
          title="Book appointment"
          submit="Book"
          variant="primary"
          fields={[
            { name: "vehicle", label: "Customer and vehicle", options: vehicles.map((v) => `${currentOwner(v).name}, ${vehicleName(v)}`) },
            { name: "reason", label: "Reason" },
            { name: "date", label: "Date", type: "date", value: TODAY },
            { name: "time", label: "Time", type: "time" },
            { name: "tech", label: "Technician", options: ["Unassigned", ...staff.filter((s) => s.role === "technician").map((s) => s.name)] },
          ]}
        />
      </PageHeader>

      {/* The week as a wall planner: one column per day on a laptop, one band per day on a phone. */}
      <div className="grid gap-4 lg:grid-cols-5">
        {week.map((date) => {
          const day = appointments.filter((a) => a.date === date).sort((a, b) => a.time.localeCompare(b.time));
          const today = date === TODAY;
          return (
            <section key={date} aria-label={dayName(date)} className="panel flex flex-col overflow-hidden">
              <h2 className={`flex items-baseline justify-between gap-2 px-4 py-3 border-b border-line ${today ? "bg-brand-soft" : ""}`}>
                <span className="font-display text-2xl font-extrabold">{dayName(date).split(",")[0]}</span>
                <span className={`text-sm font-normal ${today ? "font-semibold text-brand-text" : "text-muted"}`}>{today ? "Today" : dayName(date).split(", ")[1]}</span>
              </h2>
              {day.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted">Nothing booked.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {day.map((a) => {
                    const car = vehicleById(a.vehicleId);
                    return (
                      <li key={a.id} className="px-4 py-3.5 text-sm">
                        <p className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-xl leading-none font-bold tracking-tight tabular-nums">{clock(a.time)}</span>
                          <span className="text-xs text-muted">{a.minutes} min</span>
                        </p>
                        <p className="mt-2 font-semibold">{customerById(a.customerId).name}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">{vehicleName(car)}<Plate>{car.plate}</Plate></p>
                        <p className="mt-2">{a.reason}</p>
                        <p className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-muted">{staffById(a.techId)?.name ?? "Unassigned"}</span>
                          {a.confirmed ? <Badge tone="ok">Confirmed</Badge> : <Badge tone="warn">Unconfirmed</Badge>}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
