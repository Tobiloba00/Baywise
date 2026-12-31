"use client";

import { ChevronDown, Ellipsis } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useSyncExternalStore, useTransition, type ReactNode } from "react";
import { BayMap } from "@/components/bays";
import { CarPhoto } from "@/components/car-photo";
import { Glide } from "@/components/motion/glide";
import { Badge, EmptyState, Plate } from "@/components/ui";
import { clock, dayName, due } from "@/lib/format";
import { phoneLink, tidyPhone } from "@/lib/phone";
import { isLate as pastDue } from "@/lib/schedule";
import type { Stage } from "@/lib/types";
import { moveOrder } from "../actions";
import { Timeline } from "./timeline";
import s from "./board.module.css";

type OpenStage = Exclude<Stage, "closed">;

export type Job = {
  id: string;
  number: number;
  stage: OpenStage;
  vehicle: string;
  car: { make: string; model: string; year: number };
  plate: string;
  customer: string | null; // hidden from technicians
  phone: string | null;
  contact: string | null;
  concern: string;
  tech: string | null;
  bay: number | null;
  promised: string; // YYYY-MM-DDTHH:mm, shop time
  note: string;
};

const stageLabel: Record<OpenStage, string> = { estimate: "Estimate", approval: "Needs approval", approved: "Approved", in_progress: "In progress", parts: "Needs parts", ready: "Ready" };

/** The one thing the desk would do next, and where that moves the job (null: off the board). */
const step: Record<OpenStage, { label: string; to: OpenStage | null }> = {
  estimate: { label: "Estimate sent", to: "approval" },
  approval: { label: "Mark approved", to: "approved" },
  approved: { label: "Start job", to: "in_progress" },
  in_progress: { label: "Mark ready", to: "ready" },
  parts: { label: "Parts arrived", to: "in_progress" },
  ready: { label: "Picked up", to: null },
};

/** Stages a technician may move an approved job between. */
const floorStages: OpenStage[] = ["in_progress", "parts", "ready"];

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

type LaneKey = "waiting" | "ours" | "ready";

const lanes: { key: LaneKey; title: string; hint: string; icon: ReactNode; has: OpenStage[] }[] = [
  {
    key: "waiting", title: "Waiting on others", hint: "Customer approval or a part", has: ["approval", "parts"],
    icon: <Sign><path d="M11 4h26v6h-3c0 7-4 11-7 14 3 3 7 7 7 14h3v6H11v-6h3c0-7 4-11 7-14-3-3-7-7-7-14h-3z" /></Sign>,
  },
  {
    key: "ours", title: "Ours to do", hint: "Write up, start or finish", has: ["estimate", "approved", "in_progress"],
    icon: <Sign><path d="M31 4a13 13 0 0 0-12 18L5 36a5.700 5.700 0 0 0 8 8l14-14A13 13 0 0 0 43 13l-8 8-7-2-2-7 8-8z" /></Sign>,
  },
  {
    key: "ready", title: "Ready to hand back", hint: "Call for pickup", has: ["ready"],
    icon: <Sign><path d="M4 25l8-8 9 9 16-17 8 8-24 25z" /></Sign>,
  },
];

type View = "columns" | "bays" | "list";
const VIEW_KEY = "baywise-board-view";
const subscribeView = (fn: () => void) => { window.addEventListener(VIEW_KEY, fn); window.addEventListener("storage", fn); return () => { window.removeEventListener(VIEW_KEY, fn); window.removeEventListener("storage", fn); }; };

const laneOf = (job: Job) => lanes.find((l) => l.has.includes(job.stage))!.key;

export function Board({ jobs: saved, now, desk }: { jobs: Job[]; now: string; desk: boolean }) {
  // The card moves at once; the server's answer replaces this a moment later.
  const [jobs, preview] = useOptimistic(
    [...saved].sort((a, b) => a.promised.localeCompare(b.promised)),
    (list, change: { id: string; to: OpenStage | null }) =>
      change.to === null ? list.filter((j) => j.id !== change.id) : list.map((j) => (j.id === change.id ? { ...j, stage: change.to!, note: "", bay: change.to === "ready" ? null : j.bay } : j)),
  );
  const [, startMove] = useTransition();
  const [said, setSaid] = useState("");
  const [more, setMore] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [moved, setMoved] = useState<string | null>(null); // the row that just changed stage settles into place
  // Only phones collapse stage groups; the stylesheet shows every group on wider screens.
  const [shown, setShown] = useState<Record<LaneKey, boolean>>({ waiting: true, ours: false, ready: false });
  const today = now.slice(0, 10);
  // How the board is laid out: columns by stage, the bays, or a list grouped by who we wait on. Remembered on this device.
  const savedView = useSyncExternalStore(subscribeView, () => localStorage.getItem(VIEW_KEY), () => null);
  const view: View = savedView === "bays" || savedView === "list" ? savedView : "columns";
  const choose = (v: View) => { localStorage.setItem(VIEW_KEY, v); window.dispatchEvent(new Event(VIEW_KEY)); };
  const [over, setOver] = useState<OpenStage | null>(null);
  const targets = (job: Job): OpenStage[] => (desk ? (Object.keys(stageLabel) as OpenStage[]) : ["approved", ...floorStages].includes(job.stage) ? floorStages : []);

  const isLate = (job: Job) => pastDue(job, now);
  const tone = (job: Job) => (isLate(job) ? s.toneLate : s[`tone_${laneOf(job)}`]);

  const move = (job: Job, to: OpenStage | null) => {
    if (job.stage === to) return;
    setMore(null);
    setMoved(job.id);
    startMove(async () => {
      preview({ id: job.id, to });
      const { error } = await moveOrder(job.id, to ?? "closed");
      setSaid(error ?? `Order ${job.number} ${to === null ? "picked up and taken off the board" : `moved to ${stageLabel[to]}`}.`);
    });
  };

  const pick = (job: Job) => {
    setShown((all) => ({ ...all, [laneOf(job)]: true }));
    setPicked(job.id);
    requestAnimationFrame(() => document.getElementById(job.id)?.scrollIntoView({ block: "center" }));
  };

  return (
    <div className={s.board}>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className={s.top}>
          <h1>Job board</h1>
          <p>{dayName(now)}, {clock(now.slice(11))}. {jobs.length} {jobs.length === 1 ? "car" : "cars"} open{jobs.some(isLate) ? `, ${jobs.filter(isLate).length} late` : ""}.</p>
        </div>
        {jobs.length > 0 && (
          <Glide role="radiogroup" label="Board layout" className="inline-flex rounded-full bg-sunken p-1 ring-1 ring-line ring-inset">
            {([["columns", "Columns"], ["bays", "Bays"], ["list", "List"]] as const).filter(([v]) => desk || v !== "bays").map(([v, label]) => (
              <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => choose(v)} className={`min-h-10 rounded-full px-4 text-sm font-semibold transition-colors ${view === v ? "text-ink" : "text-ink-2 hover:text-ink"} ${v === "columns" ? "hidden lg:inline-flex lg:items-center" : ""} ${v === "list" && view === "columns" ? "max-lg:bg-surface max-lg:text-ink max-lg:shadow-[0_1px_3px_rgb(28_27_25/0.15)]" : ""}`}>{label}</button>
            ))}
          </Glide>
        )}
      </header>

      {/* Columns: one per stage, drag a card to move it. Laptop only; phones get the list. */}
      {view === "columns" && jobs.length > 0 && (
        <div className="relative -mx-1 mb-6 hidden overflow-x-auto pb-3 lg:block">
          <div className="grid min-w-max auto-cols-[minmax(13.5rem,1fr)] grid-flow-col gap-3 px-1 xl:min-w-0">
            {(Object.keys(stageLabel) as OpenStage[]).map((stage) => {
              const list = jobs.filter((j) => j.stage === stage);
              const lane = lanes.find((l) => l.has.includes(stage))!.key;
              const dot = lane === "waiting" ? "bg-accent" : lane === "ready" ? "bg-ok" : "bg-chrome";
              return (
                <section
                  key={stage}
                  aria-label={`${stageLabel[stage]}, ${list.length} cars`}
                  onDragOver={(e) => { e.preventDefault(); setOver(stage); }}
                  onDragLeave={() => setOver((o) => (o === stage ? null : o))}
                  onDrop={(e) => { e.preventDefault(); setOver(null); const job = jobs.find((j) => j.id === e.dataTransfer.getData("text/plain")); if (job && targets(job).includes(stage)) move(job, stage); }}
                  className={`flex min-h-[28rem] flex-col rounded-3xl p-2 transition-colors ${over === stage ? "bg-brand-soft ring-2 ring-brand ring-inset" : "bg-sunken/70 ring-1 ring-line ring-inset"}`}
                >
                  <h2 className="flex items-center gap-2 px-2.5 pt-2 pb-3 font-sans text-sm font-semibold">
                    <span aria-hidden="true" className={`size-2.5 rounded-full ${dot}`} />
                    {stageLabel[stage]}
                    <span className="ml-auto rounded-full bg-surface px-2 text-xs font-semibold tabular-nums ring-1 ring-line ring-inset">{list.length}</span>
                  </h2>
                  <ul className="flex flex-1 flex-col gap-2">
                    {list.length === 0 && <li className="rounded-2xl border border-dashed border-line-strong px-3 py-6 text-center text-xs text-muted">Drop a car here</li>}
                    {list.map((job) => {
                      const late = isLate(job);
                      const action = desk || (targets(job).length > 0 && job.stage !== "ready") ? step[job.stage] : null;
                      const canDrag = targets(job).length > 0;
                      return (
                        <li
                          key={job.id}
                          id={job.id}
                          draggable={canDrag}
                          onDragStart={(e) => { e.dataTransfer.setData("text/plain", job.id); e.dataTransfer.effectAllowed = "move"; }}
                          className={[`rounded-2xl border bg-surface p-3.5 shadow-[0_1px_2px_rgb(28_27_25/0.06)] transition-[border-color,box-shadow] hover:shadow-[0_6px_20px_rgb(28_27_25/0.1)] ${late ? "border-bad/60" : "border-line"} ${canDrag ? "cursor-grab active:cursor-grabbing" : ""}`, moved === job.id ? s.settle : "", picked === job.id ? "ring-2 ring-brand" : ""].join(" ")}
                        >
                          <p className="flex items-center justify-between gap-2 text-xs">
                            <span className="ro">#{job.number}</span>
                            {late ? <Badge tone="bad">Late {clock(job.promised.slice(11))}</Badge> : <span className="font-medium text-ink-2">{due(job.promised, today).replace(/,? \d+:\d+ [AP]M$/, "")} {clock(job.promised.slice(11))}</span>}
                          </p>
                          <Link href={`/orders/${job.id}`} tabIndex={-1} aria-hidden="true" className="mt-2.5 block"><CarPhoto car={job.car} credit className="aspect-[16/9] w-full" rounded="rounded-xl" /></Link>
                          <Link href={`/orders/${job.id}`} title={job.vehicle} className="mt-2.5 block truncate font-display text-[1.375rem] leading-tight font-extrabold hover:underline hover:decoration-brand hover:decoration-2 hover:underline-offset-4">{job.vehicle}</Link>
                          <p className="mt-1.5 flex min-w-0 items-center gap-2 text-xs text-muted"><Plate>{job.plate}</Plate><span className="truncate">{job.customer ?? job.concern}</span></p>
                          <p className="mt-2 line-clamp-2 text-xs text-pretty text-ink-2">{job.note || holding[job.stage]}</p>
                          <p className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
                            <b className="font-semibold">{job.bay ? `Bay ${job.bay}` : "No bay"}</b>
                            <span className={`min-w-0 truncate ${job.tech ? "text-muted" : "font-semibold text-bad-strong"}`}>{job.tech ?? "No technician"}</span>
                          </p>
                          {action && <button type="button" onClick={() => move(job, action.to)} className={`btn mt-2.5 min-h-9 w-full text-sm lg:min-h-9 ${job.stage === "ready" ? "bg-ok text-surface hover:bg-ok-strong" : "btn-ink"}`}>{action.label}</button>}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* A technician only sees their own cars, so a floor plan would call full bays free. */}
      {desk && view === "bays" && jobs.length > 0 && (
        <BayMap
          outside={jobs.filter((j) => !j.bay && j.stage !== "ready").length}
          bays={[1, 2, 3, 4].map((bay) => {
            const job = jobs.find((j) => j.bay === bay && j.stage !== "ready");
            return {
              bay,
              car: job && {
                id: job.id, vehicle: job.vehicle, plate: job.plate, who: job.tech, stage: stageLabel[job.stage],
                tone: laneOf(job) === "waiting" ? "accent" : laneOf(job) === "ready" ? "ok" : "ours",
                when: `${due(job.promised, today).replace(/,? \d+:\d+ [AP]M$/, "")} ${clock(job.promised.slice(11))}`,
                late: isLate(job),
              },
            };
          })}
        />
      )}

      {jobs.length > 0 && <div className={view === "columns" ? "lg:hidden" : ""}><Timeline jobs={jobs} now={now} tone={tone} onPick={pick} /></div>}

      <p role="status" className={s.said}>{said}</p>

      {jobs.length === 0 && (
        <div className="panel">
          <EmptyState art title={desk ? "The lift is empty" : "Nothing is assigned to you"} action={desk && <Link href="/dashboard" className="btn btn-primary">Open a repair order</Link>}>
            {desk ? "Cars show up here the moment you open a repair order, grouped by who we are waiting on." : "Jobs show here when the front desk gives you one."}
          </EmptyState>
        </div>
      )}

      {jobs.length > 0 && lanes.map((lane) => {
        // The list is the phone view, and on a laptop it shows when chosen.
        const list = jobs.filter((j) => lane.has.includes(j.stage));
        const open = shown[lane.key];
        return (
          <section key={lane.key} className={`${s.lane} ${s[lane.key]} ${view === "columns" ? "lg:hidden" : ""}`} aria-label={lane.title}>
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
                const floor = !desk && ["approved", ...floorStages].includes(job.stage);
                const action = desk || (floor && job.stage !== "ready") ? step[job.stage] : null;
                const choices: OpenStage[] = desk ? (Object.keys(stageLabel) as OpenStage[]) : floor ? [...new Set([job.stage, ...floorStages])] : [];
                return (
                  <li key={job.id} id={job.id} className={[s.row, picked === job.id ? s.picked : "", moved === job.id ? s.settle : ""].join(" ").trim()}>
                    <p className={late ? `${s.when} ${s.late}` : s.when}>
                      <span className={s.day}>{due(job.promised, today).replace(/,? \d+:\d+ [AP]M$/, "")}</span>
                      <span className={s.hour}>{clock(job.promised.slice(11))}</span>
                      {late && <span className={s.flag}>Late</span>}
                    </p>
                    <div className={s.who}>
                      <span className="flex min-w-0 items-center gap-3">
                        <CarPhoto car={job.car} className="hidden h-12 w-20 shrink-0 sm:block" rounded="rounded-lg" />
                        <Link href={`/orders/${job.id}`} title={job.vehicle} className="min-w-0">{job.vehicle}</Link>
                      </span>
                      <span className={s.tags}>
                        <span className="ro">#{job.number}</span>
                        <Plate>{job.plate}</Plate>
                        <span>{job.customer ?? job.concern}</span>
                      </span>
                    </div>
                    <p className={s.note}>{job.note || holding[job.stage]}</p>
                    <p className={s.money}>
                      <b>{job.bay ? `Bay ${job.bay}` : "No bay"}</b>
                      <span className={job.tech ? undefined : s.nobody}>{job.tech ?? "No technician"}</span>
                    </p>
                    <div className={s.act}>
                      {action ? (
                        <button type="button" className={s.main} onClick={() => move(job, action.to)}>{action.label}</button>
                      ) : (
                        <Link href={`/orders/${job.id}`} className={s.main}>Open order</Link>
                      )}
                      <button type="button" className={s.moreButton} aria-expanded={expanded} aria-controls={`more-${job.id}`} aria-label={`More for order ${job.number}`} onClick={() => setMore(expanded ? null : job.id)}>
                        <Ellipsis aria-hidden="true" size={20} />
                      </button>
                    </div>
                    <div id={`more-${job.id}`} className={s.more} hidden={!expanded}>
                      {choices.length > 0 && (
                        <label>
                          Move to
                          <select value={job.stage} onChange={(e) => move(job, e.target.value === "closed" ? null : (e.target.value as OpenStage))}>
                            {choices.map((value) => <option key={value} value={value}>{stageLabel[value]}</option>)}
                            {desk && <option value="closed">Picked up</option>}
                          </select>
                        </label>
                      )}
                      {job.phone && <a href={`tel:${phoneLink(job.phone)}`}>Call {tidyPhone(job.phone)}</a>}
                      {job.phone && job.contact === "Text" && <a href={`sms:${phoneLink(job.phone)}`}>Text {tidyPhone(job.phone)}</a>}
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
