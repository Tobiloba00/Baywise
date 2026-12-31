"use client";

import { useState } from "react";
import { Field } from "@/components/ui";
import { useSubmit } from "@/components/use-submit";
import { roleName } from "@/lib/data";
import { formatPhone } from "@/lib/phone";
import type { Role, Shop } from "@/lib/types";
import { changeRole, createStaff, inviteStaff, removeChecklist, removeStaff, resetStaffPassword, revokeInvite, saveBooking, saveChecklist, saveExplainer, saveIntervals, saveTemplate, setDeskAccess, updateShop, type Result } from "./actions";

const zones = [["America/New_York", "Eastern"], ["America/Chicago", "Central"], ["America/Denver", "Mountain"], ["America/Phoenix", "Arizona"], ["America/Los_Angeles", "Pacific"], ["America/Anchorage", "Alaska"], ["Pacific/Honolulu", "Hawaii"]];
const roleOptions = Object.entries(roleName).map(([value, label]) => <option key={value} value={value}>{label}</option>);

function Notice({ state }: { state: Result }) {
  if (state.error) return <p role="alert" className="text-sm text-bad">{state.error}</p>;
  if (state.message) return <p role="status" className="text-sm text-ok">{state.message}</p>;
  return null;
}

export function ShopForm({ shop }: { shop: Shop }) {
  const [state, onSubmit, pending] = useSubmit<Result>(updateShop, {});
  const [phone, setPhone] = useState(shop.phone);
  const [rate, setRate] = useState((shop.laborRateCents / 100).toFixed(2));
  const zeroRate = Number(rate.replace(/[^\d.]/g, "") || 0) === 0;
  return (
    <form className="p-4" onSubmit={onSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Shop name"><input className="input" name="name" defaultValue={shop.name} maxLength={120} required /></Field>
        <Field label="Phone"><input className="input" type="tel" inputMode="tel" name="phone" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} maxLength={40} placeholder="(555) 123-4567" /></Field>
        <Field label="Street"><input className="input" name="address" defaultValue={shop.address} maxLength={200} /></Field>
        <Field label="City, state, ZIP"><input className="input" name="city" defaultValue={shop.city} maxLength={200} /></Field>
        <Field label="Labor rate per hour"><input className="input" name="rate" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} required />{zeroRate && <span role="status" className="mt-1.5 block text-sm font-medium text-accent-strong">Labor rate is $0.00. Labor lines will price at zero until you set it.</span>}</Field>
        <Field label="Time zone">
          <select className="input" name="timezone" defaultValue={shop.timezone}>{zones.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        </Field>
        <Field label="Sales tax rate (%)"><input className="input" name="tax" inputMode="decimal" defaultValue={shop.taxRateBps / 100} /></Field>
        <fieldset className="text-sm">
          <legend className="mb-1 font-medium">Apply sales tax to</legend>
          <label className="mr-6 inline-flex min-h-11 items-center gap-2"><input type="checkbox" name="taxParts" defaultChecked={shop.taxParts} className="size-5 accent-ink" />Parts</label>
          <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" name="taxLabor" defaultChecked={shop.taxLabor} className="size-5 accent-ink" />Labor</label>
        </fieldset>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving" : "Save changes"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}

/** Shown once, right after a login is made or reset. The password is not stored anywhere the owner can read it again. */
function Credentials({ login, password, intro }: { login: string; password: string; intro: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Baywise sign in\nStaff ID: ${login}\nTemporary password: ${password}`;
  return (
    <div role="status" className="mt-3 rounded-md border border-line-strong bg-surface p-3 text-sm">
      <p className="mb-2 font-medium">{intro}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-muted">Staff ID</dt><dd className="font-mono break-all">{login}</dd>
        <dt className="text-muted">Temporary password</dt><dd className="font-mono">{password}</dd>
      </dl>
      <button type="button" className="btn btn-secondary mt-3" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>{copied ? "Copied" : "Copy both"}</button>
    </div>
  );
}

export function StaffRow({ userId, name, email, role, isMe, login, deskAccess }: { userId: string; name: string; email: string; role: Role; isMe: boolean; login: string | null; deskAccess: boolean }) {
  const [deskState, onDesk, savingDesk] = useSubmit<Result>(setDeskAccess, {});
  const [resetState, onReset, resetting] = useSubmit<Result>(resetStaffPassword, {});
  const [roleState, onRole, savingRole] = useSubmit<Result>(changeRole, {});
  const [removeState, onRemove, removing] = useSubmit<Result>(removeStaff, {});
  const [confirming, setConfirming] = useState(false);
  const autosave = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();
  return (
    <li className="px-5 py-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <span className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-chrome font-semibold text-surface">{name.trim().charAt(0).toUpperCase()}</span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{name}{isMe && <span className="font-normal text-muted"> (you)</span>}</span>
            <span className="block truncate text-sm text-muted">{login ? <>Staff ID <span className="font-mono text-ink">{login}</span></> : email}</span>
          </span>
        </span>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {/* Changing the role saves it straight away. */}
          <form onSubmit={onRole}>
            <input type="hidden" name="userId" value={userId} />
            <select key={role} name="role" defaultValue={role} disabled={savingRole} onChange={autosave} aria-label={`Role for ${name}`} className="input w-44">{roleOptions}</select>
          </form>
          {login && (
            <form onSubmit={onReset}>
              <input type="hidden" name="userId" value={userId} />
              <button type="submit" disabled={resetting} className="btn btn-quiet">{resetting ? "Resetting" : "Reset password"}</button>
            </form>
          )}
          {!isMe && (confirming ? (
            <form onSubmit={onRemove} className="pair">
              <input type="hidden" name="userId" value={userId} />
              <button type="submit" disabled={removing} className="btn btn-secondary text-bad-strong">Remove {name.split(" ")[0]}</button>
              <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>Keep</button>
            </form>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)}>Remove</button>
          ))}
        </div>
      </div>
      {role === "technician" && (
        <form onSubmit={onDesk} className="mt-3 sm:pl-13">
          <input type="hidden" name="userId" value={userId} />
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" role="switch" name="deskAccess" defaultChecked={deskAccess} disabled={savingDesk} onChange={autosave} className="peer sr-only" />
            <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-surface after:shadow after:transition-transform peer-checked:bg-chrome peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink" />
            Front desk tools: prices, parts and invoices
          </label>
        </form>
      )}
      {resetState.password && <Credentials login={resetState.login!} password={resetState.password} intro="New temporary password. They must choose their own at next sign in." />}
      <div className="sm:pl-13"><Notice state={deskState} /><Notice state={roleState} /><Notice state={removeState} /></div>
    </li>
  );
}

export function StaffLoginForm() {
  const [state, onSubmit, pending] = useSubmit<Result>(createStaff, {});
  return (
    <div className="p-5">
      <h3 className="text-[1.5rem]">Make a login now</h3>
      <p className="mt-1 mb-4 text-sm text-muted">No email needed. They sign in with a staff ID.</p>
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className="input" name="name" autoComplete="off" required /></Field>
        <Field label="Login name"><input className="input" name="username" autoComplete="off" autoCapitalize="none" placeholder="Optional" /></Field>
        <Field label="Role"><select className="input" name="role" defaultValue="technician">{roleOptions}</select></Field>
        <Field label="Temporary password"><input className="input" name="password" autoComplete="off" placeholder="Made for you if blank" /></Field>
        <div className="sm:col-span-2"><button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Creating" : "Create login"}</button></div>
      </form>
      <div className="mt-2"><Notice state={state} /></div>
      {state.password && <Credentials login={state.login!} password={state.password} intro="Give them these. They choose their own password the first time they sign in. This is shown only now." />}
    </div>
  );
}

export function InviteForm() {
  const [state, onSubmit, pending] = useSubmit<Result>(inviteStaff, {});
  const [copied, setCopied] = useState("");
  return (
    <div className="p-5">
      <h3 className="text-[1.5rem]">Invite by email</h3>
      <p className="mt-1 mb-4 text-sm text-muted">You get a link to send them. It works once, for 7 days.</p>
      <form onSubmit={onSubmit} className="grid gap-3">
        <Field label="Email"><input className="input" type="email" name="email" required /></Field>
        <Field label="Role"><select className="input" name="role" defaultValue="technician">{roleOptions}</select></Field>
        <div><button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Creating" : "Create invite link"}</button></div>
      </form>
      <div className="mt-2"><Notice state={state} /></div>
      {state.link && (
        <div role="status" className="mt-3 rounded-md border border-line-strong bg-surface p-3 text-sm">
          <p className="mb-2 font-medium">Send this link to them yourself. It works once, for 7 days, and is shown only now.</p>
          <div className="flex gap-2">
            <input readOnly value={state.link} aria-label="Invite link" onFocus={(e) => e.target.select()} className="input" />
            <button type="button" className="btn btn-secondary" onClick={() => navigator.clipboard.writeText(state.link!).then(() => setCopied(state.link!))}>
              {copied === state.link ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PendingInvite({ id, email, role, expires }: { id: string; email: string; role: Role; expires: string }) {
  const [state, onSubmit, pending] = useSubmit<Result>(revokeInvite, {});
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <span className="min-w-0">
        <span className="block truncate font-medium">{email}</span>
        <span className="block text-sm text-muted">{roleName[role]} · expires {expires}</span>
      </span>
      <form onSubmit={onSubmit}>
        <input type="hidden" name="id" value={id} />
        <button type="submit" disabled={pending} className="btn btn-quiet">Cancel invite</button>
      </form>
      <Notice state={state} />
    </li>
  );
}

/** One prefilled message the desk can open in its messages app. */
export function TemplateForm({ kind, name, body, standard }: { kind: string; name: string; body: string; standard: string }) {
  const [state, onSubmit, pending] = useSubmit<Result>(saveTemplate, {});
  const [text, setText] = useState(body);
  return (
    <form className="space-y-3 px-4 py-4" onSubmit={onSubmit}>
      <input type="hidden" name="kind" value={kind} />
      <label className="block">
        <span className="mb-1.5 flex items-baseline justify-between gap-3 text-sm font-medium">{name}<span className="text-xs font-normal text-muted tabular-nums">{text.length}/800</span></span>
        <textarea className="input min-h-28 leading-relaxed" name="body" value={text} onChange={(e) => setText(e.target.value)} maxLength={800} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={pending || text === body} className="btn btn-secondary">{pending ? "Saving" : "Save"}</button>
        {text !== standard && <button type="button" className="btn btn-quiet" onClick={() => setText(standard)}>Use the built-in wording</button>}
        <Notice state={state} />
      </div>
    </form>
  );
}

const asLines = (sections: { name: string; items: string[] }[]) => sections.map((s) => [s.name, ...s.items.map((i) => `- ${i}`)].join("\n")).join("\n");

/** One inspection checklist, edited as plain lines. */
export function ChecklistForm({ id, name, sections }: { id?: string; name?: string; sections?: { name: string; items: string[] }[] }) {
  const [state, onSubmit, pending] = useSubmit<Result>(saveChecklist, {});
  const [removed, onRemove, removing] = useSubmit<Result>(removeChecklist, {});
  const start = sections ? asLines(sections) : "Brakes\n- Front pads\n- Rear pads";
  return (
    <div className="px-4 py-4">
      <form className="space-y-3" onSubmit={onSubmit}>
        {id && <input type="hidden" name="id" value={id} />}
        <Field label="Checklist name"><input className="input" name="name" defaultValue={name ?? ""} maxLength={80} required placeholder="Multi-point inspection" /></Field>
        <Field label="Sections and items" hint="A section name on its own line, then each item on a line starting with a dash.">
          <textarea className="input min-h-56 font-mono text-[13px] leading-relaxed" name="lines" defaultValue={start} />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Saving" : id ? "Save checklist" : "Add checklist"}</button>
          <Notice state={state} />
        </div>
      </form>
      {id && (
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={onRemove}>
          <input type="hidden" name="id" value={id} />
          <button type="submit" disabled={removing} className="btn btn-quiet -ml-3">{removing ? "Removing" : "Remove this checklist"}</button>
          <Notice state={removed} />
        </form>
      )}
    </div>
  );
}

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type BookingForm = {
  enabled: boolean; slug: string; hours: Record<string, [number, number]>; services: { name: string; minutes: number; priceCents?: number }[];
  showPrices: boolean; showPhone: boolean; showAddress: boolean; noticeHours: number; daysAhead: number; capacity: number;
};

/** The owner's switch and settings for the public booking page. */
export function BookingSettingsForm({ settings, origin }: { settings: BookingForm; origin: string }) {
  const [state, onSubmit, pending] = useSubmit<Result>(saveBooking, {});
  const [slug, setSlug] = useState(settings.slug);
  const [rows, setRows] = useState(settings.services.map((s, i) => ({ key: i, ...s })));
  const [next, setNext] = useState(settings.services.length);
  const url = `${origin}/book/${slug}`;
  return (
    <form className="space-y-6 p-4" onSubmit={onSubmit}>
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" name="enabled" defaultChecked={settings.enabled} className="size-5 accent-ink" />
        Take booking requests online
      </label>

      <Field label="Web address" hint="Lowercase letters, numbers and dashes. Put this link on your website, Google listing or a sign at the counter.">
        <span className="flex min-w-0 items-center gap-2">
          <span className="hidden shrink-0 text-sm text-muted sm:inline">{origin}/book/</span>
          <input className="input" name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} maxLength={40} required />
        </span>
      </Field>
      {settings.enabled && <p className="-mt-3 text-sm"><a className="link break-all" href={`/book/${settings.slug}`} target="_blank" rel="noopener">{url}</a></p>}

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Opening hours for bookings</legend>
        <div className="divide-y divide-line rounded-2xl border border-line">
          {weekdays.map((name, d) => {
            const h = settings.hours[String(d)];
            return (
              <div key={name} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
                <label className="flex min-h-11 w-32 items-center gap-2 text-sm font-medium"><input type="checkbox" name={`open${d}`} defaultChecked={Boolean(h)} className="size-5 accent-ink" />{name}</label>
                <span className="flex items-center gap-2 text-sm">
                  <input type="time" step={1800} className="input w-32" name={`from${d}`} defaultValue={hhmm(h?.[0] ?? 480)} aria-label={`${name} opens`} />
                  <span className="text-muted">to</span>
                  <input type="time" step={1800} className="input w-32" name={`to${d}`} defaultValue={hhmm(h?.[1] ?? 1020)} aria-label={`${name} closes`} />
                </span>
              </div>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Services customers can pick</legend>
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_auto] items-center gap-2">
              <input className="input" name="serviceName" defaultValue={r.name} maxLength={80} aria-label="Service" placeholder="Oil change" />
              <input className="input" name="serviceMinutes" type="number" min={15} max={600} step={15} defaultValue={r.minutes} aria-label="Minutes" />
              <input className="input" name="servicePrice" inputMode="decimal" defaultValue={r.priceCents !== undefined ? (r.priceCents / 100).toFixed(2) : ""} aria-label="Price from (optional)" placeholder="Price" />
              <button type="button" className="btn btn-icon" aria-label={`Remove ${r.name || "service"}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>×</button>
            </div>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">Name, rough minutes, and a starting price if you want one shown.</p>
        <button type="button" className="btn btn-quiet mt-1 -ml-3" onClick={() => { setRows([...rows, { key: next, name: "", minutes: 60 }]); setNext(next + 1); }}>Add a service</button>
      </fieldset>

      <fieldset className="space-y-1 text-sm">
        <legend className="mb-1 font-semibold">Show on the page</legend>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="prices" defaultChecked={settings.showPrices} className="size-5 accent-ink" />Starting prices</label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="phone" defaultChecked={settings.showPhone} className="size-5 accent-ink" />Shop phone</label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="address" defaultChecked={settings.showAddress} className="size-5 accent-ink" />Shop address</label>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Soonest, hours ahead"><input className="input" name="notice" type="number" min={0} max={168} defaultValue={settings.noticeHours} required /></Field>
        <Field label="Furthest, days ahead"><input className="input" name="ahead" type="number" min={1} max={90} defaultValue={settings.daysAhead} required /></Field>
        <Field label="Cars at once"><input className="input" name="capacity" type="number" min={1} max={20} defaultValue={settings.capacity} required /></Field>
      </div>
      <p className="-mt-2 text-xs text-muted">A time is offered while fewer than that many appointments and open requests overlap it.</p>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-primary">{pending ? "Saving" : "Save booking settings"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}

type IntervalRow = { key: number; name: string; match: string; months: number | null; miles: number | null };

/** Service intervals: when each service comes due again after it was last done here. */
export function IntervalsForm({ intervals }: { intervals: { name: string; match: string; months: number | null; miles: number | null }[] }) {
  const [state, onSubmit, pending] = useSubmit<Result>(saveIntervals, {});
  const [rows, setRows] = useState<IntervalRow[]>(intervals.map((r, i) => ({ key: i, ...r })));
  const [next, setNext] = useState(intervals.length);
  return (
    <form className="space-y-3 p-4" onSubmit={onSubmit}>
      <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem_7rem_2.75rem] gap-2 px-1 text-xs font-semibold text-muted md:grid">
        <span>Service</span><span>Job titles that count</span><span>Months</span><span>Miles</span><span />
      </div>
      {rows.map((r) => (
        <div key={r.key} className="grid grid-cols-2 gap-2 rounded-2xl border border-line p-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_5.5rem_7rem_2.75rem] md:border-0 md:p-0">
          <input className="input col-span-2 md:col-span-1" name="iName" defaultValue={r.name} maxLength={60} aria-label="Service" placeholder="Oil change" />
          <input className="input col-span-2 md:col-span-1" name="iMatch" defaultValue={r.match} maxLength={200} aria-label="Job titles that count, comma separated" placeholder="oil, lube" />
          <input className="input" name="iMonths" inputMode="numeric" defaultValue={r.months ?? ""} aria-label="Months" placeholder="6" />
          <input className="input" name="iMiles" inputMode="numeric" defaultValue={r.miles ?? ""} aria-label="Miles" placeholder="5000" />
          <button type="button" className="btn btn-icon col-span-2 justify-self-end md:col-span-1" aria-label={`Remove ${r.name || "service"}`} onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>×</button>
        </div>
      ))}
      <button type="button" className="btn btn-quiet -ml-3" onClick={() => { setRows([...rows, { key: next, name: "", match: "", months: 12, miles: null }]); setNext(next + 1); }}>Add a service</button>
      <p className="text-xs text-muted">A past job counts when its title contains one of the words. A service is due after the months or the miles, whichever comes first; leave one empty to use only the other.</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Saving" : "Save intervals"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}

/** The owner's switch for "What does this mean?" on customer links. */
export function ExplainerForm({ on, configured }: { on: boolean; configured: boolean }) {
  const [state, onSubmit, pending] = useSubmit<Result>(saveExplainer, {});
  return (
    <form className="space-y-3 p-4" onSubmit={onSubmit}>
      <label className="flex min-h-11 items-center gap-3 font-semibold">
        <input type="checkbox" name="explainer" defaultChecked={on} className="size-5 accent-ink" />
        Show &ldquo;What does this mean?&rdquo; on customer links
      </label>
      <p className="text-sm text-muted">Each job on the estimate gets a button that explains it in two or three plain sentences and says whether it&rsquo;s urgent. It is written by AI from the job title and the technician&rsquo;s note only, never names, phone numbers, plates or prices, and labeled &ldquo;Written by AI, ask the shop if unsure&rdquo;. Answers are kept, and each link gets at most 10 new ones a day.</p>
      {!configured && <p className="rounded-2xl bg-sunken px-3 py-2 text-sm">Not set up on this server yet: it needs an Anthropic API key. Until then the button doesn&rsquo;t appear, whatever this switch says.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="btn btn-secondary">{pending ? "Saving" : "Save"}</button>
        <Notice state={state} />
      </div>
    </form>
  );
}
