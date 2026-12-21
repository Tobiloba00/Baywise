import { Act } from "@/components/act";
import { Badge, Plate } from "@/components/ui";
import { clock, dayName, shortDate } from "@/lib/format";
import { carName, type Visit } from "@/lib/records";
import { cancelAppointment, confirmAppointment } from "../actions";

const ROW = 56; // pixels for one hour
const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Side-by-side lanes for visits that overlap in one day. */
function lanes(day: Visit[]) {
  const placed: { v: Visit; lane: number; of: number; start: number; end: number }[] = [];
  const sorted = [...day].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (const v of sorted) {
    const start = mins(v.startsAt.slice(11));
    const end = start + v.minutes;
    let lane = 0;
    while (placed.some((p) => p.lane === lane && p.start < end && start < p.end)) lane++;
    placed.push({ v, lane, of: 1, start, end });
  }
  for (const p of placed) p.of = Math.max(...placed.filter((q) => q.start < p.end && p.start < q.end).map((q) => q.lane)) + 1;
  return placed;
}

/** The week as a planner: hours down the side, one column per day, each visit sized by how long it takes. Laptop only. */
export function WeekGrid({ days, visits, today }: { days: string[]; visits: Visit[]; today: string }) {
  const all = visits.map((v) => [mins(v.startsAt.slice(11)), mins(v.startsAt.slice(11)) + v.minutes]).flat();
  const first = Math.floor(Math.min(7 * 60, ...all) / 60);
  const last = Math.ceil(Math.max(18 * 60, ...all) / 60);
  const hours = Array.from({ length: last - first }, (_, i) => first + i);
  const height = hours.length * ROW;

  return (
    <div className="panel hidden overflow-hidden lg:block" role="group" aria-label="Week planner">
      <div className="grid border-b border-line-strong bg-sunken" style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}>
        <span />
        {days.map((d) => (
          <p key={d} className={`border-l border-line px-3 py-2 ${d === today ? "bg-surface" : ""}`}>
            <span className="font-display text-xl font-extrabold">{dayName(d).split(",")[0]}</span>
            <span className={`block text-xs ${d === today ? "font-semibold text-ink" : "text-muted"}`}>{d === today ? "Today" : shortDate(d)}</span>
          </p>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` }}>
        <div className="relative" style={{ height }} aria-hidden="true">
          {hours.map((h, i) => <span key={h} className="absolute right-2 -translate-y-1/2 text-xs text-muted tabular-nums" style={{ top: i * ROW + (i === 0 ? 8 : 0) }}>{clock(`${h}:00`).replace(":00", "")}</span>)}
        </div>
        {days.map((d) => {
          const placed = lanes(visits.filter((v) => v.startsAt.startsWith(d)));
          return (
            <div key={d} className={`relative border-l border-line ${d === today ? "bg-surface" : ""}`} style={{ height }}>
              {hours.map((h, i) => <div key={h} className="absolute inset-x-0 border-t border-line" style={{ top: i * ROW, height: ROW }}><div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line/60" /></div>)}
              {placed.map(({ v, lane, of, start }) => (
                <details
                  key={v.id}
                  className={`group absolute overflow-hidden rounded-md border px-2 py-1 text-xs open:z-20 open:overflow-visible ${v.confirmed ? "border-ok bg-surface" : "border-warn bg-warn-soft"}`}
                  style={{ top: ((start - first * 60) / 60) * ROW + 1, height: Math.max(26, (v.minutes / 60) * ROW - 3), left: `calc(${(lane / of) * 100}% + 2px)`, width: `calc(${100 / of}% - 4px)` }}
                >
                  <summary className="cursor-pointer list-none">
                    <span className="block font-semibold tabular-nums">{clock(v.startsAt.slice(11))} {v.customer}</span>
                    <span className="block truncate text-muted">{carName(v.car)}</span>
                  </summary>
                  <div className="absolute top-full left-0 z-30 mt-1 w-60 space-y-1.5 rounded-lg border border-line-strong bg-surface p-3 text-sm shadow-float">
                    <p className="font-semibold">{v.customer}</p>
                    <p className="flex flex-wrap items-center gap-2 text-muted">{carName(v.car)}<Plate>{v.car.plate}</Plate></p>
                    <p>{v.reason}</p>
                    <p className="flex items-center justify-between gap-2 text-muted"><span>{v.tech ?? "Unassigned"}, {v.minutes} min</span>{v.confirmed ? <Badge tone="ok">Confirmed</Badge> : <Badge tone="warn">Unconfirmed</Badge>}</p>
                    <p className="flex flex-wrap gap-2 pt-1">
                      {!v.confirmed && <Act run={confirmAppointment.bind(null, v.id)} className="btn btn-secondary">Confirm</Act>}
                      <Act run={cancelAppointment.bind(null, v.id)}>Cancel</Act>
                    </p>
                  </div>
                </details>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
