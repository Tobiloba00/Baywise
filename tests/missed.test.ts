import { test } from "node:test";
import assert from "node:assert/strict";
import { jobType, missedCharges, type PastJob } from "../src/lib/missed.ts";

const brakeJob = (withCleaner: boolean): PastJob => ({ title: "Front brake pads", lines: [{ kind: "labor", description: "Brake labor" }, { kind: "part", description: "Pad set" }, ...(withCleaner ? [{ kind: "part" as const, description: "Brake cleaner" }] : [])] });
const base = { loggedParts: [], loggedHours: 0, findings: [], dismissed: [] };
const current = [{ id: "j1", title: "Brakes squeal, pads and rotors", approval: "pending" as const, invoiced: false, lines: [{ kind: "labor" as const, description: "Brake labor", qtyHundredths: 150 }] }];

test("names job types from the title", () => {
  assert.equal(jobType("Front brake pads"), "brakes");
  assert.equal(jobType("Check engine light"), "diagnosis");
  assert.equal(jobType("Oil and filter change"), "oil");
  assert.equal(jobType("Wiper blades"), "other");
});

test("suggests a line billed on most past jobs of the same kind, saying why", () => {
  const history = [...Array(8)].map(() => brakeJob(true)).concat([brakeJob(false), brakeJob(false)]);
  const s = missedCharges({ ...base, jobs: current, history });
  const cleaner = s.find((x) => x.description === "Brake cleaner");
  assert.ok(cleaner);
  assert.equal(cleaner.why, "You billed brake cleaner on 8 of your last 10 brake jobs.");
  assert.equal(cleaner.jobId, "j1");
  assert.ok(!s.some((x) => x.description === "Brake labor"), "labor already on the job is not suggested");
});

test("needs enough history and a clear habit", () => {
  assert.equal(missedCharges({ ...base, jobs: current, history: [brakeJob(true), brakeJob(true), brakeJob(true)] }).length, 0);
  const half = [...Array(5)].map(() => brakeJob(true)).concat([...Array(5)].map(() => brakeJob(false)));
  assert.ok(!missedCharges({ ...base, jobs: current, history: half }).some((x) => x.description === "Brake cleaner"));
});

test("a dismissal for this kind of job sticks", () => {
  const history = [...Array(10)].map(() => brakeJob(true));
  const s = missedCharges({ ...base, jobs: current, history, dismissed: [{ jobType: "brakes", rule: "usual_line", description: "brake cleaner", orderScoped: false, ref: null }] });
  assert.ok(!s.some((x) => x.description === "Brake cleaner"));
});

test("unbilled stock parts, extra hours and open findings", () => {
  const s = missedCharges({
    ...base, jobs: current, history: [],
    loggedParts: [{ id: "w1", partName: "Oil filter", qty: 1, author: "Marcus Reed" }],
    loggedHours: 300,
    findings: [{ id: "f1", name: "Wiper blades", note: "Streaking" }],
  });
  assert.equal(s.find((x) => x.rule === "stock_part")?.why, "Marcus Reed took 1 × Oil filter from stock for this order, and it isn't billed.");
  const hours = s.find((x) => x.rule === "hours");
  assert.equal(hours?.qtyHundredths, 150);
  assert.equal(hours?.why, "Technicians logged 3 h on this order; 1.5 h of labor is on the estimate.");
  assert.match(s.find((x) => x.rule === "inspection")?.why ?? "", /wiper blades Needs work \("Streaking"\)/);
});

test("a diagnostic fee only when the shop usually charges one", () => {
  const diag = (fee: boolean): PastJob => ({ title: "Check engine light", lines: [{ kind: "labor", description: "Scan and test" }, ...(fee ? [{ kind: "fee" as const, description: "Diagnostic fee" }] : [])] });
  const jobs = [{ id: "d1", title: "Check engine light on", approval: "pending" as const, invoiced: false, lines: [] }];
  const yes = missedCharges({ ...base, jobs, history: [...Array(6)].map(() => diag(true)) });
  assert.equal(yes.find((x) => x.rule === "diagnostic")?.why, "You charged a diagnostic fee on 6 of your last 6 diagnosis jobs.");
  const no = missedCharges({ ...base, jobs, history: [...Array(6)].map(() => diag(false)) });
  assert.ok(!no.some((x) => x.rule === "diagnostic"));
});
