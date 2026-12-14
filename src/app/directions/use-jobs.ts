"use client";

import { useState } from "react";
import { due } from "@/lib/format";
import { jobs as sample, NOW, type Job } from "./jobs";

export type StageKey = Job["stage"];

export const stages: { key: StageKey; label: string }[] = [
  { key: "estimate", label: "Estimate" },
  { key: "approval", label: "Needs approval" },
  { key: "approved", label: "Approved" },
  { key: "in_progress", label: "In progress" },
  { key: "parts", label: "Needs parts" },
  { key: "ready", label: "Ready" },
];

export const stageLabel = (key: StageKey) => stages.find((s) => s.key === key)!.label;

/** The one thing the desk would do next, and where that moves the job. */
const step: Record<StageKey, { label: string; to: StageKey | null }> = {
  estimate: { label: "Send estimate", to: "approval" },
  approval: { label: "Mark approved", to: "approved" },
  approved: { label: "Start job", to: "in_progress" },
  in_progress: { label: "Mark ready", to: "ready" },
  parts: { label: "Parts arrived", to: "in_progress" },
  ready: { label: "Picked up", to: null },
};

const holding: Record<StageKey, string> = {
  estimate: "Estimate not written.",
  approval: "Waiting for the customer to answer.",
  approved: "Waiting for a technician to start.",
  in_progress: "Being worked on.",
  parts: "Waiting on a part.",
  ready: "Waiting for pickup.",
};

export const isLate = (job: Job) => job.stage !== "ready" && job.promised < NOW;
export const isStuck = (job: Job) => job.stage === "approval" || job.stage === "parts";
export const noteFor = (job: Job) => (job.stage === job.noteStage ? job.note : holding[job.stage]);
export const nextStep = (job: Job) => step[job.stage];
export const promiseLabel = (job: Job) => due(job.promised);
export const telHref = (job: Job) => `tel:${job.phone.replace(/\D/g, "")}`;

export function useJobs() {
  const [all, setAll] = useState<Job[]>(() => [...sample].sort((a, b) => a.promised.localeCompare(b.promised)));
  const [said, setSaid] = useState("");

  const move = (id: string, to: StageKey | null) => {
    const job = all.find((j) => j.id === id);
    if (!job || job.stage === to) return;
    setAll((list) => (to === null ? list.filter((j) => j.id !== id) : list.map((j) => (j.id === id ? { ...j, stage: to } : j))));
    setSaid(`Order ${job.number} ${to === null ? "picked up and taken off the board" : `moved to ${stageLabel(to)}`}.`);
  };

  return { jobs: all, move, said };
}
