"use client";

import { ChevronDown, Ellipsis } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { clock, dayName, due } from "@/lib/format";
import { money } from "@/lib/money";
import type { Stage } from "@/lib/types";
import { Timeline } from "./timeline";
import s from "./board.module.css";

type OpenStage = Exclude<Stage, "closed">;

export type Job = {
  id: string;
  number: number;
  stage: OpenStage;
  vehicle: string;
  customer: string;
  phone: string;
  tech: string | null;
  bay: number | null;
  promised: string; // YYYY-MM-DDTHH:mm, shop time
  total: number; // cents, 0 when there is no estimate yet
  note: string;
};

const stageLabel: Record<OpenStage, string> = { estimate: "Estimate", approval: "Needs approval", approved: "Approved", in_progress: "In progress", parts: "Needs parts", ready: "Ready" };

/** The one thing the desk would do next, and where that moves the job (null: off the board). */
const step: Record<OpenStage, { label: string; to: OpenStage | null }> = {
  estimate: { label: "Send estimate", to: "approval" },
  approval: { label: "Mark approved", to: "approved" },
  approved: { label: "Start job", to: "in_progress" },
  in_progress: { label: "Mark ready", to: "ready" },
  parts: { label: "Parts arrived", to: "in_progress" },
  ready: { label: "Picked up", to: null },
};

/** What holds a car once it has moved on from where the note was written. */
const holding: Record<OpenStage, string> = {
  estimate: "Estimate not written.",
  approval: "Waiting for the customer to answer.",
  approved: "Waiting for a technician to start.",
  in_progress: "Being worked on.",
  parts: "Waiting on a part.",
  ready: "Waiting for pickup.",
};

// Solid pictograms in the manner of safety signs: one shape, no outlines.
const Sign = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className={s.sign}>{children}</svg>
);

/** A car seen from above, parked in its bay. */
const TopCar = () => (
  <svg viewBox="0 0 40 72" aria-hidden="true" className={s.topCar}>
    <path d="M8 6Q20 0 32 6l3 14v42q0 6-6 8H11q-6-2-6-8V20z" />
    <path className={s.glass} d="M10 22q10-5 20 0l-2 10H12zM12 50h16l2 9q-10 4-20 0z" />
    <path d="M1 25h4v7H1zM35 25h4v7h-4z" />
  </svg>
);

type LaneKey = "waiting" | "ours" | "ready";

const lanes: { key: LaneKey; title: string; hint: string; icon: ReactNode; has: OpenStage[] }[] = [
  {
    key: "waiting", title: "Waiting on others", hint: "Customer approval or a part", has: ["approval", "parts"],
    icon: <Sign><path d="M11 4h26v6h-3c0 7-4 11-7 14 3 3 7 7 7 14h3v6H11v-6h3c0-7 4-11 7-14-3-3-7-7-7-14h-3z" /></Sign>,
  },
  {
    key: "ours", title: "Our move", hint: "Write up, start or finish", has: ["estimate", "approved", "in_progress"],
    icon: <Sign><path d="M31 4a13 13 0 0 0-12 18L5 36a5.700 5.700 0 0 0 8 8l14-14A13 13 0 0 0 43 13l-8 8-7-2-2-7 8-8z" /></Sign>,
  },
  {
    key: "ready", title: "Ready to hand back", hint: "Call for pickup", has: ["ready"],
    icon: <Sign><path d="M4 25l8-8 9 9 16-17 8 8-24 25z" /></Sign>,
  },
];

const laneOf = (job: Job) => lanes.find((l) => l.has.includes(job.stage))!.key;

export function Board({ initial, now }: { initial: Job[]; now: string }) {
  const [jobs, setJobs] = useState(() => [...initial].sort((a, b) => a.promised.localeCompare(b.promised)));
  const [said, setSaid] = useState("");
  const [more, setMore] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  // Only phones collapse stage groups; the stylesheet shows every group on wider screens.
  const [shown, setShown] = useState<Record<LaneKey, boolean>>({ waiting: true, ours: false, ready: false });
  const notedAt = new Map(initial.map((j) => [j.id, j.stage]));

  const isLate = (job: Job) => job.stage !== "ready" && job.promised < now;
  const tone = (job: Job) => (isLate(job) ? s.toneLate : s[`tone_${laneOf(job)}`]);

  const move = (job: Job, to: OpenStage | null) => {
    if (job.stage === to) return;
    setJobs((list) => (to === null ? list.filter((j) => j.id !== job.id) : list.map((j) => (j.id === job.id ? { ...j, stage: to } : j))));
    setSaid(`Order ${job.number} ${to === null ? "picked up and taken off the board" : `moved to ${stageLabel[to]}`}.`);
    setMore(null);
  };

  const pick = (job: Job) => {
    setShown((all) => ({ ...all, [laneOf(job)]: true }));
    setPicked(job.id);
    requestAnimationFrame(() => document.getElementById(job.id)?.scrollIntoView({ block: "center" }));
  };

  return (
    <div className={s.board}>
      <header className={s.top}>
        <div>
          <h1>Job board</h1>
          <p>{dayName(now)}, {clock(now.slice(11))}. {jobs.length} cars open.</p>
        </div>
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
      </header>

      <Timeline jobs={jobs} now={now} tone={tone} onPick={pick} />

      <p role="status" className={s.said}>{said}</p>

      {lanes.map((lane) => {
        const list = jobs.filter((j) => lane.has.includes(j.stage));
        const open = shown[lane.key];
        return (
          <section key={lane.key} className={`${s.lane} ${s[lane.key]}`} aria-label={lane.title}>
            <div className={s.head}>
              {lane.icon}
              <h2>{lane.title}</h2>
              <p>{lane.hint}</p>
              <span className={s.count}>{list.length}</span>
              <ChevronDown aria-hidden="true" className={open ? `${s.chevron} ${s.flipped}` : s.chevron} />
              <button
                type="button"
                className={s.toggle}
                aria-expanded={open}
                aria-controls={`lane-${lane.key}`}
                aria-label={`${lane.title}, ${list.length} cars`}
                onClick={() => setShown((all) => ({ ...all, [lane.key]: !open }))}
              />
            </div>
            <ul id={`lane-${lane.key}`} className={open ? s.rows : `${s.rows} ${s.folded}`}>
              {list.length === 0 && <li className={s.empty}>Nothing here right now.</li>}
              {list.map((job) => {
                const late = isLate(job);
                const expanded = more === job.id;
                const writeUp = job.stage === "estimate" && !job.total;
                return (
                  <li key={job.id} id={job.id} className={picked === job.id ? `${s.row} ${s.picked}` : s.row}>
                    <p className={late ? `${s.when} ${s.late}` : s.when}>
                      <span className={s.day}>{due(job.promised).replace(/,? \d+:\d+ [AP]M$/, "")}</span>
                      <span className={s.hour}>{clock(job.promised.slice(11))}</span>
                      {late && <span className={s.flag}>Late</span>}
                    </p>
                    <div className={s.who}>
                      <Link href={`/orders/${job.id}`}>{job.vehicle}</Link>
                      <span>{job.customer}, #{job.number}</span>
                    </div>
                    <p className={s.note}>{job.stage === notedAt.get(job.id) && job.note ? job.note : holding[job.stage]}</p>
                    <p className={s.money}>
                      <b>{job.total ? money(job.total) : "No estimate"}</b>
                      <span className={job.tech ? undefined : s.nobody}>{job.tech ?? "No technician"}</span>
                    </p>
                    <div className={s.act}>
                      {writeUp ? (
                        <Link href={`/orders/${job.id}`} className={s.main}>Write estimate</Link>
                      ) : (
                        <button type="button" className={s.main} onClick={() => move(job, step[job.stage].to)}>{step[job.stage].label}</button>
                      )}
                      <button type="button" className={s.moreButton} aria-expanded={expanded} aria-controls={`more-${job.id}`} aria-label={`More for order ${job.number}`} onClick={() => setMore(expanded ? null : job.id)}>
                        <Ellipsis aria-hidden="true" size={20} />
                      </button>
                    </div>
                    <div id={`more-${job.id}`} className={s.more} hidden={!expanded}>
                      <label>
                        Move to
                        <select value={job.stage} onChange={(e) => move(job, e.target.value as OpenStage)}>
                          {Object.entries(stageLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      </label>
                      <a href={`tel:${job.phone.replace(/\D/g, "")}`}>Call {job.phone}</a>
                      <Link href={`/orders/${job.id}`}>Open order</Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
