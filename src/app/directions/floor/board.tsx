"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { clock } from "@/lib/format";
import { money } from "@/lib/money";
import type { Job } from "../jobs";
import { isLate, nextStep, noteFor, promiseLabel, stages, telHref, useJobs, type StageKey } from "../use-jobs";
import s from "./floor.module.css";

// Solid pictograms in the manner of safety signs: one shape, no outlines.
const Sign = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className={s.sign}>{children}</svg>
);
const Hourglass = () => <Sign><path d="M11 4h26v6h-3c0 7-4 11-7 14 3 3 7 7 7 14h3v6H11v-6h3c0-7 4-11 7-14-3-3-7-7-7-14h-3z" /></Sign>;
const Wrench = () => <Sign><path d="M31 4a13 13 0 0 0-12 18L5 36a5.700 5.700 0 0 0 8 8l14-14A13 13 0 0 0 43 13l-8 8-7-2-2-7 8-8z" /></Sign>;
const Tick = () => <Sign><path d="M4 25l8-8 9 9 16-17 8 8-24 25z" /></Sign>;

/** A car seen from above, parked in its bay. */
const TopCar = () => (
  <svg viewBox="0 0 40 72" aria-hidden="true" className={s.topCar}>
    <path d="M8 6Q20 0 32 6l3 14v42q0 6-6 8H11q-6-2-6-8V20z" />
    <path className={s.glass} d="M10 22q10-5 20 0l-2 10H12zM12 50h16l2 9q-10 4-20 0z" />
    <path d="M1 25h4v7H1zM35 25h4v7h-4z" />
  </svg>
);

const lanes: { key: string; title: string; hint: string; icon: ReactNode; has: StageKey[] }[] = [
  { key: "waiting", title: "Waiting on others", hint: "Customer approval or a part", icon: <Hourglass />, has: ["approval", "parts"] },
  { key: "ours", title: "Our move", hint: "Write up, start or finish", icon: <Wrench />, has: ["estimate", "approved", "in_progress"] },
  { key: "ready", title: "Ready to hand back", hint: "Call for pickup", icon: <Tick />, has: ["ready"] },
];

function Bays({ jobs }: { jobs: Job[] }) {
  return (
    <ol className={s.bays} aria-label="Bays">
      {[1, 2, 3, 4].map((bay) => {
        const job = jobs.find((j) => j.bay === bay && j.stage !== "ready");
        return (
          <li key={bay} className={job ? s.bay : `${s.bay} ${s.free}`}>
            <span className={s.bayNo}>{bay}</span>
            {job ? (
              <span className={s.bayCar}>
                <TopCar />
                <b>{job.vehicle.replace(/^\d{4} /, "")}</b>
                <span>{job.tech?.split(" ")[0] ?? "No tech"}</span>
              </span>
            ) : (
              <span className={s.bayCar}><b>Free</b></span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function FloorBoard() {
  const { jobs, move, said } = useJobs();

  return (
    <main className={s.page}>
      <header className={s.top}>
        <div>
          <h1>Job board</h1>
          <p>Monday, December 14, 1:40 PM. {jobs.length} cars in the shop. Sample data.</p>
        </div>
        <Bays jobs={jobs} />
      </header>
      <p role="status" className="sr-only">{said}</p>

      {lanes.map((lane) => {
        const list = jobs.filter((j) => lane.has.includes(j.stage));
        return (
          <section key={lane.key} className={`${s.lane} ${s[lane.key]}`} aria-label={lane.title}>
            <div className={s.head}>
              {lane.icon}
              <h2>{lane.title}</h2>
              <p>{lane.hint}</p>
              <span className={s.count}>{list.length}</span>
            </div>
            <ul className={s.rows}>
              {list.length === 0 && <li className={s.empty}>Nothing here right now.</li>}
              {list.map((job) => (
                <li key={job.id} className={s.row}>
                  <p className={isLate(job) ? `${s.when} ${s.late}` : s.when}>
                    <span className={s.day}>{promiseLabel(job).replace(/,? \d+:\d+ [AP]M$/, "")}</span>
                    <span className={s.hour}>{clock(job.promised.slice(11))}</span>
                    {isLate(job) && <span className={s.flag}>Late</span>}
                  </p>
                  <div className={s.who}>
                    <Link href={`/orders/${job.id}`}>{job.vehicle}</Link>
                    <span>{job.customer}, #{job.number}</span>
                  </div>
                  <p className={s.note}>{noteFor(job)}</p>
                  <p className={s.money}>
                    <b>{job.total ? money(job.total) : "No estimate"}</b>
                    <span className={job.tech ? undefined : s.nobody}>{job.tech ?? "No technician"}</span>
                  </p>
                  <div className={s.act}>
                    <label>
                      <span className="sr-only">Stage for order {job.number}</span>
                      <select value={job.stage} onChange={(e) => move(job.id, e.target.value as StageKey)}>
                        {stages.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
                      </select>
                    </label>
                    <button type="button" onClick={() => move(job.id, nextStep(job).to)}>{nextStep(job).label}</button>
                    <a href={telHref(job)} aria-label={`Call ${job.customer}`} className={s.call}>Call</a>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
