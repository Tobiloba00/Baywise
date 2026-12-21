import { clock } from "@/lib/format";
import type { Job } from "./board";
import s from "./board.module.css";
import { isPromisedToday } from "@/lib/schedule";

const hourOf = (value: string) => {
  const [h, m] = value.slice(11).split(":").map(Number);
  return h + m / 60;
};
const hourLabel = (h: number) => clock(`${h}:00`).replace(":00", "");

/**
 * Cars promised today, one line each on a shared clock. A label placed at p% is
 * also shifted back by p% of its own width, so it can never leave the track.
 */
export function Timeline({ jobs, now, tone, onPick }: { jobs: Job[]; now: string; tone: (job: Job) => string; onPick: (job: Job) => void }) {
  const today = jobs.filter((j) => isPromisedToday(j, now.slice(0, 10)));
  const times = [...today.map((j) => hourOf(j.promised)), hourOf(now)];
  const open = Math.min(8, ...times.map(Math.floor));
  const close = Math.max(18, ...times.map(Math.ceil));
  const at = (hour: number) => ((hour - open) / (close - open)) * 100;
  const pin = (p: number) => ({ left: `${p}%`, transform: `translateX(-${p}%)` });
  // Every second hour, so the marks are evenly spaced round numbers.
  const ticks = Array.from({ length: close - open + 1 }, (_, i) => open + i).filter((h) => h % 2 === 0);

  return (
    <section className={s.timeline} aria-labelledby="promised-today">
      <h2 id="promised-today">Promised today</h2>
      {today.length === 0 ? (
        <p className={s.noneToday}>No cars are promised today.</p>
      ) : (
        <div className={s.track}>
          <span className={s.now} style={{ left: `${at(hourOf(now))}%` }} aria-hidden="true" />
          <ul>
            {today.map((job) => (
              <li key={job.id}>
                <button type="button" onClick={() => onPick(job)} className={`${s.mark} ${tone(job)}`} style={pin(at(hourOf(job.promised)))}>
                  <b>{clock(job.promised.slice(11))}</b> {job.vehicle.replace(/^\d{4} /, "")}
                </button>
              </li>
            ))}
          </ul>
          <div className={s.axis} aria-hidden="true">
            {today.map((job) => <span key={job.id} className={`${s.dot} ${tone(job)}`} style={{ left: `${at(hourOf(job.promised))}%` }} />)}
            <ol className={s.hours}>
              {ticks.map((h) => <li key={h} style={pin(at(h))}>{hourLabel(h)}</li>)}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
