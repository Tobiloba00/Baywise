import type { Metadata } from "next";
import { FormDialog } from "@/components/form-dialog";
import { Badge, PageHeader } from "@/components/ui";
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

      <div className="panel divide-y divide-line overflow-hidden">
        {week.map((date) => {
          const day = appointments.filter((a) => a.date === date);
          return (
            <section key={date} className="lg:grid lg:grid-cols-[13rem_1fr]">
              <h2 className={`px-4 py-3 text-sm font-semibold lg:border-r lg:border-line ${date === TODAY ? "bg-brand-soft" : "bg-sunken"}`}>
                {dayName(date)}
                {date === TODAY && <span className="block font-normal text-ink">Today</span>}
              </h2>
              {day.length === 0 ? (
                <p className="px-4 py-3 text-sm text-muted">Nothing booked.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {day.map((a) => (
                    <li key={a.id} className="flex gap-3 px-4 py-3 text-sm">
                      <span className="w-20 shrink-0 font-semibold tabular-nums">{clock(a.time)}</span>
                      <span className="min-w-0 flex-1 lg:grid lg:grid-cols-[1fr_1fr_8rem_7rem] lg:gap-4">
                        <span className="block font-medium">{customerById(a.customerId).name}<span className="block font-normal text-muted">{vehicleName(vehicleById(a.vehicleId))}</span></span>
                        <span className="block">{a.reason}<span className="block text-muted">{a.minutes} min</span></span>
                        <span className="block text-muted">{staffById(a.techId)?.name ?? "Unassigned"}</span>
                        <span className="mt-1 block lg:mt-0 lg:text-right">{a.confirmed ? <Badge tone="ok">Confirmed</Badge> : <Badge tone="warn">Unconfirmed</Badge>}</span>
                      </span>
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
