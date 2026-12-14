"use client";

import Link from "next/link";
import { useState } from "react";
import { money } from "@/lib/money";
import type { Job } from "../jobs";
import { isLate, isStuck, nextStep, noteFor, promiseLabel, stageLabel, stages, telHref, useJobs, type StageKey } from "../use-jobs";
import s from "./rack.module.css";

const tone = (job: Job) => (isStuck(job) ? s.stuck : job.stage === "ready" ? s.done : "");

export function RackBoard() {
  const { jobs, move, said } = useJobs();
  // undefined: nothing picked yet, so a wide screen shows the most urgent tag.
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [tab, setTab] = useState<StageKey | "stuck">("stuck");
  const held = jobs.find((j) => j.id === (open === undefined ? "ro-1040" : open)) ?? null;
  const stuck = jobs.filter(isStuck).length;
  const late = jobs.filter(isLate).length;

  return (
    <main className={held ? `${s.page} ${s.holding}` : s.page}>
      <header className={s.top}>
        <h1>Key rack</h1>
        <p>
          <b>{stuck} stuck</b>, {late} late, {jobs.length} cars in. Monday 1:40 PM. Sample data.
        </p>
        <ul className={s.key} aria-label="Tag colours">
          <li className={s.stuck}>Stuck</li>
          <li>Ours to do</li>
          <li className={s.done}>Ready</li>
        </ul>
      </header>
      <p role="status" className="sr-only">{said}</p>

      <div className={s.tabs} role="group" aria-label="Stage">
        <button type="button" aria-pressed={tab === "stuck"} onClick={() => setTab("stuck")}>
          Stuck <span>{stuck}</span>
        </button>
        {stages.map((st) => (
          <button key={st.key} type="button" aria-pressed={tab === st.key} onClick={() => setTab(st.key)}>
            {st.label} <span>{jobs.filter((j) => j.stage === st.key).length}</span>
          </button>
        ))}
      </div>

      <div className={s.rack}>
        {stages.map((st) => {
          const list = jobs.filter((j) => j.stage === st.key);
          return (
            <section
              key={st.key}
              aria-label={st.label}
              className={tab === st.key || (tab === "stuck" && (st.key === "approval" || st.key === "parts")) ? `${s.rail} ${s.current}` : s.rail}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => move(e.dataTransfer.getData("text/plain"), st.key)}
            >
              <h2>
                {st.label} <span>{list.length}</span>
              </h2>
              <ul>
                {list.length === 0 && <li className={s.hook}>Empty hook</li>}
                {list.map((job) => (
                  <li key={job.id} className={held?.id === job.id ? s.lifted : undefined}>
                    <button
                      type="button"
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", job.id)}
                      onClick={() => setOpen(job.id)}
                      aria-pressed={held?.id === job.id}
                      className={`${s.tag} ${tone(job)}`}
                    >
                      <span className={s.hole} aria-hidden="true" />
                      <span className={s.no}>{job.number}</span>
                      <span className={s.car}>{job.vehicle.replace(/^\d{4} /, "")}</span>
                      <span className={s.name}>{job.customer}</span>
                      {isStuck(job) && <span className={s.reason}>{noteFor(job)}</span>}
                      <span className={s.due}>{promiseLabel(job)}</span>
                      {isLate(job) && <span className={s.stamp}>Late</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {held && (
        <aside data-auto={open === undefined} className={s.hand} aria-label={`Order ${held.number}`}>
          <button type="button" className={s.close} onClick={() => setOpen(null)}>Hang it back</button>
          <p className={`${s.chip} ${tone(held)}`}>{stageLabel(held.stage)}</p>
          <h2><Link href={`/orders/${held.id}`}>{held.vehicle}</Link></h2>
          <p className={s.sub}>{held.customer}, order {held.number}, plate {held.plate}</p>
          <p className={s.why}>{noteFor(held)}</p>
          <dl>
            <div><dt>Came in for</dt><dd>{held.concern}</dd></div>
            <div><dt>Promised</dt><dd className={isLate(held) ? s.late : undefined}>{promiseLabel(held)}</dd></div>
            <div><dt>Technician</dt><dd>{held.tech ?? "No one yet"}</dd></div>
            <div><dt>Estimate</dt><dd>{held.total ? money(held.total) : "Not written"}</dd></div>
          </dl>
          <button type="button" className={s.primary} onClick={() => move(held.id, nextStep(held).to)}>{nextStep(held).label}</button>
          <a href={telHref(held)} className={s.secondary}>Call {held.phone}</a>
          <label className={s.stageField}>
            Move to
            <select value={held.stage} onChange={(e) => move(held.id, e.target.value as StageKey)}>
              {stages.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
            </select>
          </label>
        </aside>
      )}
    </main>
  );
}
