// "Did you forget anything?" Rules over the shop's own history and this order's records. No AI, no prices.

export type JobType = "brakes" | "oil" | "tires" | "diagnosis" | "ac" | "battery" | "cooling" | "suspension" | "other";

const types: [JobType, RegExp][] = [
  ["diagnosis", /diagnos|check engine|warning light|misfire|noise|scan|no start|won.?t start|inspect/i],
  ["brakes", /brake|pad|rotor|caliper/i],
  ["oil", /oil|lube/i],
  ["tires", /tire|tyre|rotation|balanc|alignment|flat/i],
  ["ac", /\ba\/?c\b|air condition|refrigerant|recharge/i],
  ["battery", /battery|alternator|starter|charging/i],
  ["cooling", /coolant|radiator|water pump|thermostat|overheat/i],
  ["suspension", /strut|shock|suspension|ball joint|tie rod|control arm|cv /i],
];

export const typeName: Record<JobType, string> = {
  brakes: "brake", oil: "oil change", tires: "tire", diagnosis: "diagnosis", ac: "A/C", battery: "battery and charging", cooling: "cooling system", suspension: "suspension", other: "other",
};

export function jobType(title: string): JobType {
  return types.find(([, re]) => re.test(title))?.[0] ?? "other";
}

export type Line = { kind: "labor" | "part" | "fee"; description: string; qtyHundredths: number };
export type CurrentJob = { id: string; title: string; approval: "pending" | "approved" | "declined"; invoiced: boolean; lines: Line[] };
export type PastJob = { title: string; lines: Pick<Line, "kind" | "description">[] }; // newest first, on sent invoices
export type LoggedPart = { id: string; partName: string; qty: number; author: string };
export type OpenFinding = { id: string; name: string; note: string };
export type Dismissal = { jobType: string; rule: Rule; description: string; orderScoped: boolean; ref: string | null };

export type Rule = "usual_line" | "diagnostic" | "stock_part" | "hours" | "inspection";
export type Suggestion = {
  key: string;
  rule: Rule;
  jobType: JobType;
  jobId: string | null; // the job it belongs with, if it is still waiting for an answer
  kind: Line["kind"];
  description: string;
  qtyHundredths: number;
  ref: string | null;
  why: string;
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const isDiag = (l: Pick<Line, "description">) => /diag/i.test(l.description);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const hoursText = (h: number) => `${(h / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })} h`;

/** How many of the last `window` jobs of a type must have carried a line before it is suggested. */
export const USUAL = { window: 10, minJobs: 5, share: 0.6 };

export function missedCharges(input: {
  jobs: CurrentJob[];
  history: PastJob[];
  loggedParts: LoggedPart[];
  loggedHours: number; // hundredths, on this order
  findings: OpenFinding[];
  dismissed: Dismissal[];
}): Suggestion[] {
  const out: Suggestion[] = [];
  const gone = (rule: Rule, type: string, description: string, ref: string | null) =>
    input.dismissed.some((d) => d.rule === rule && (d.orderScoped ? d.ref === ref && (ref !== null || norm(d.description) === norm(description)) : d.jobType === type && norm(d.description) === norm(description)));
  const open = input.jobs.filter((j) => !j.invoiced && j.approval !== "declined");
  const onOrder = new Set(open.flatMap((j) => j.lines.map((l) => norm(l.description))));

  // Lines the shop nearly always bills on this kind of job: shop supplies, disposal, brake cleaner and so on.
  const seenTypes = new Set<JobType>();
  for (const job of open) {
    const type = jobType(job.title);
    if (type === "other" || seenTypes.has(type)) continue;
    seenTypes.add(type);
    const past = input.history.filter((p) => jobType(p.title) === type).slice(0, USUAL.window);
    if (past.length < USUAL.minJobs) continue;
    const counts = new Map<string, { n: number; kind: Line["kind"]; text: string }>();
    for (const p of past) {
      for (const key of new Set(p.lines.filter((l) => l.kind !== "labor" && !isDiag(l)).map((l) => norm(l.description)))) {
        const line = p.lines.find((l) => norm(l.description) === key)!;
        const c = counts.get(key) ?? { n: 0, kind: line.kind, text: line.description.trim() };
        counts.set(key, { ...c, n: c.n + 1 });
      }
    }
    for (const [key, c] of counts) {
      if (c.n / past.length < USUAL.share || onOrder.has(key) || gone("usual_line", type, c.text, null)) continue;
      out.push({
        key: `usual:${type}:${key}`, rule: "usual_line", jobType: type, jobId: job.approval === "pending" ? job.id : null,
        kind: c.kind, description: c.text, qtyHundredths: 100, ref: null,
        why: `You billed ${c.text.toLowerCase()} on ${c.n} of your last ${plural(past.length, `${typeName[type]} job`)}.`,
      });
    }
  }

  // A diagnosis with no diagnostic fee, when the shop usually charges one.
  for (const job of open.filter((j) => jobType(j.title) === "diagnosis")) {
    if (open.some((j) => j.lines.some(isDiag))) break;
    const past = input.history.filter((p) => jobType(p.title) === "diagnosis").slice(0, USUAL.window);
    const charged = past.filter((p) => p.lines.some(isDiag));
    if (past.length < USUAL.minJobs || charged.length / past.length < 0.5) break;
    const usual = charged[0].lines.find(isDiag)!;
    if (gone("diagnostic", "diagnosis", usual.description, null)) break;
    out.push({
      key: "diagnostic", rule: "diagnostic", jobType: "diagnosis", jobId: job.approval === "pending" ? job.id : null,
      kind: usual.kind, description: usual.description.trim(), qtyHundredths: 100, ref: null,
      why: `You charged a diagnostic fee on ${charged.length} of your last ${plural(past.length, "diagnosis job")}.`,
    });
    break;
  }

  const home = open.find((j) => j.approval === "pending") ?? null;
  const homeType = jobType(open[0]?.title ?? "");

  // Parts a technician took from stock for this order that are not on any line yet.
  for (const p of input.loggedParts) {
    if (gone("stock_part", homeType, p.partName, p.id)) continue;
    out.push({
      key: `stock:${p.id}`, rule: "stock_part", jobType: homeType, jobId: home?.id ?? null, kind: "part", description: p.partName,
      qtyHundredths: p.qty * 100, ref: p.id, why: `${p.author || "A technician"} took ${p.qty} × ${p.partName} from stock for this order, and it isn't billed.`,
    });
  }

  // More time logged than labor billed.
  const billedHours = input.jobs.filter((j) => j.approval !== "declined").flatMap((j) => j.lines).filter((l) => l.kind === "labor").reduce((s, l) => s + l.qtyHundredths, 0);
  const extra = input.loggedHours - billedHours;
  if (extra >= 25 && !gone("hours", homeType, "Labor", null)) {
    out.push({
      key: "hours", rule: "hours", jobType: homeType, jobId: home?.id ?? null, kind: "labor", description: "Labor", qtyHundredths: extra, ref: null,
      why: `Technicians logged ${hoursText(input.loggedHours)} on this order; ${hoursText(billedHours)} of labor is on the estimate.`,
    });
  }

  // Inspection items marked Needs work that are on no estimate.
  for (const f of input.findings) {
    if (gone("inspection", homeType, f.name, f.id)) continue;
    out.push({
      key: `inspection:${f.id}`, rule: "inspection", jobType: homeType, jobId: null, kind: "labor", description: f.name, qtyHundredths: 100, ref: f.id,
      why: `The inspection marked ${f.name.toLowerCase()} Needs work${f.note ? ` ("${f.note}")` : ""}, and it's on no estimate.`,
    });
  }
  return out;
}
