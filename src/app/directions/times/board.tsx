"use client";

import Link from "next/link";
import { useState } from "react";
import { clock, dayName } from "@/lib/format";
import { money } from "@/lib/money";
import { TODAY } from "@/lib/data";
import { NOW, type Job } from "../jobs";
import { isLate, isStuck, nextStep, noteFor, stages, telHref, useJobs, type StageKey } from "../use-jobs";
import s from "./times.module.css";

const OPEN = 8;
const CLOSE = 18;
/** Where a time of day sits on the ruler, as a percentage. */
const at = (value: string) => {
  const [h, m] = value.slice(11).split(":").map(Number);
  return ((h + m / 60 - OPEN) / (CLOSE - OPEN)) * 100;
};

const views = [
  { key: "all", label: "Every car", test: () => true },
  { key: "stuck", label: "Stuck", test: isStuck },
  { key: "late", label: "Late", test: isLate },
  { key: "ready", label: "Ready", test: (j: Job) => j.stage === "ready" },
] as const;

const dayLabel = (date: string) => (date === TODAY ? "Today" : date === "2026-12-15" ? "Tomorrow" : dayName(date).split(",")[0]);

function Ruler({ jobs, onPick }: { jobs: Job[]; onPick: (id: string) => void }) {
  // Markers closer than about a marker's width go on the next shelf up.
  const shelves: number[] = [];
  const today = jobs
    .filter((j) => j.promised.startsWith(TODAY))
    .map((j) => {
      const left = at(j.promised);
      let shelf = shelves.findIndex((last) => left - last >= 14);
      if (shelf < 0) shelf = shelves.length;
      shelves[shelf] = left;
      return { ...j, left, shelf };
    });
  return (
    <div className={s.ruler}>
      <ol className={s.hours} aria-hidden="true">
        {[8, 10, 12, 14, 16, 18].map((h) => (
          <li key={h} style={{ left: `${((h - OPEN) / (CLOSE - OPEN)) * 100}%` }}>{clock(`${h}:00`).replace(":00", "")}</li>
        ))}
      </ol>
      <span className={s.now} style={{ left: `${at(NOW)}%` }}><span>Now</span></span>
      <ul aria-label="Promised today">
        {today.map((j) => (
          <li key={j.id} style={{ left: `${j.left}%`, bottom: `${1.5 + j.shelf * 2.25}rem` }}>
            <button type="button" onClick={() => onPick(j.id)} className={isLate(j) ? s.lateMark : j.stage === "ready" ? s.readyMark : isStuck(j) ? s.stuckMark : undefined}>
              <span className="sr-only">{j.vehicle}, promised {clock(j.promised.slice(11))}</span>
              <span aria-hidden="true">{j.number}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function TimesBoard() {
  const { jobs, move, said } = useJobs();
  const [view, setView] = useState<(typeof views)[number]["key"]>("all");
  const [picked, setPicked] = useState<string | null>(null);
  const shown = jobs.filter(views.find((v) => v.key === view)!.test);
  const days = [...new Set(shown.map((j) => j.promised.slice(0, 10)))];

  const pick = (id: string) => {
    setView("all");
    setPicked(id);
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "smooth" }));
  };

  return (
    <main className={s.page}>
      <header className={s.mast}>
        <div className={s.title}>
          <h1>Promised cars</h1>
          <p>
            <b>{jobs.filter(isStuck).length} stuck, {jobs.filter(isLate).length} late.</b> Monday, December 14, 1:40 PM. Sample data.
          </p>
        </div>
        <Ruler jobs={jobs} onPick={pick} />
      </header>
      <p role="status" className="sr-only">{said}</p>

      <div className={s.views} role="group" aria-label="Show">
        {views.map((v) => (
          <button key={v.key} type="button" aria-pressed={view === v.key} onClick={() => setView(v.key)}>
            {v.label} <span>{jobs.filter(v.test).length}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 && <p className={s.empty}>No cars match. Choose “Every car” to see the whole board.</p>}

      {days.map((day) => (
        <section key={day} className={s.day}>
          <h2>{dayLabel(day)}</h2>
          <ul>
            {shown.filter((j) => j.promised.startsWith(day)).map((job) => (
              <li key={job.id} id={job.id} className={`${s.row} ${isLate(job) ? s.late : ""} ${picked === job.id ? s.picked : ""}`}>
                <p className={s.time}>
                  {clock(job.promised.slice(11))}
                  {isLate(job) && <span>Late</span>}
                </p>
                <div className={s.car}>
                  <Link href={`/orders/${job.id}`}>{job.vehicle}</Link>
                  <span>{job.customer}, #{job.number}</span>
                </div>
                <div className={s.state}>
                  <label>
                    <span className="sr-only">Stage for order {job.number}</span>
                    <select value={job.stage} onChange={(e) => move(job.id, e.target.value as StageKey)} className={isStuck(job) ? s.stuckStage : job.stage === "ready" ? s.readyStage : undefined}>
                      {stages.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
                    </select>
                  </label>
                  <p>{noteFor(job)}</p>
                </div>
                <p className={s.tech}>
                  <span className={job.tech ? undefined : s.nobody}>{job.tech ?? "No technician"}</span>
                  <b>{job.total ? money(job.total) : "No estimate"}</b>
                </p>
                <div className={s.act}>
                  <button type="button" onClick={() => move(job.id, nextStep(job).to)}>{nextStep(job).label}</button>
                  <a href={telHref(job)} aria-label={`Call ${job.customer}`}>Call</a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
