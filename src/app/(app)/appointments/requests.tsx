"use client";

import { useState, useTransition } from "react";
import { CalendarClock, Inbox } from "lucide-react";
import { Badge } from "@/components/ui";
import { CallButton, TextCustomer } from "@/components/text-customer";
import { clock, dayName } from "@/lib/format";
import { firstName, type MessageKind } from "@/lib/messages";
import type { BookingRequest } from "@/lib/records";
import { confirmBooking, declineBooking, suggestBookingTime } from "../actions";

type Kit = { templates: Record<MessageKind, string>; shop: string; shopPhone: string };
type After = { request: BookingRequest; what: "confirmed" | "suggested" | "declined"; date?: string; time?: string };

const when = (wall: string) => `${dayName(wall.slice(0, 10))} at ${clock(wall.slice(11, 16))}`;

/** What to say next, and the button that opens the messages app with it. */
function FollowUp({ after, kit, onDone }: { after: After; kit: Kit; onDone: () => void }) {
  const r = after.request;
  const values = { firstName: firstName(r.name), shop: kit.shop, shopPhone: kit.shopPhone, car: r.car };
  const offered = after.date && after.time ? `${dayName(after.date)} at ${clock(after.time)}` : "";
  const draft =
    after.what === "suggested" ? `Hi ${values.firstName}, it's ${kit.shop}. We can't fit your ${r.car} in ${when(r.suggestedAt ?? r.startsAt)}. Could you do ${offered} instead? Reply or call ${kit.shopPhone}.`
    : after.what === "declined" ? `Hi ${values.firstName}, it's ${kit.shop}. Sorry, we can't take your ${r.car} ${when(r.startsAt)}. Call us at ${kit.shopPhone} and we'll find another time.`
    : undefined;
  const at = after.what === "confirmed" ? r.suggestedAt ?? r.startsAt : "";
  return (
    <li className="rounded-3xl border border-chrome bg-surface p-4 shadow-[var(--shadow-card)]">
      <p className="font-semibold">{after.what === "confirmed" ? `Booked in: ${r.name}, ${when(at)}.` : after.what === "suggested" ? `Another time offered to ${r.name}: ${offered}.` : `Declined: ${r.name}.`}</p>
      <p className="mt-1 text-sm text-muted">Let {firstName(r.name)} know. Baywise opens your messages app with the words filled in; you press send.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <TextCustomer
          phone={r.phone}
          name={r.name}
          kinds={after.what === "confirmed" ? ["booking", "blank"] : ["blank"]}
          templates={kit.templates}
          values={after.what === "confirmed" ? { ...values, date: dayName(at.slice(0, 10)), time: clock(at.slice(11, 16)) } : values}
          draft={draft}
          autoOpen
          className="btn btn-ink"
          label={`Text ${firstName(r.name)}`}
        />
        <CallButton phone={r.phone} />
        <button type="button" className="btn btn-quiet" onClick={onDone}>Done</button>
      </div>
    </li>
  );
}

function Request({ r, onAnswered }: { r: BookingRequest; onAnswered: (a: After) => void }) {
  const [suggesting, setSuggesting] = useState(false);
  const [date, setDate] = useState(r.startsAt.slice(0, 10));
  const [time, setTime] = useState(r.startsAt.slice(11, 16));
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const act = (what: After["what"], call: () => Promise<{ error?: string }>) => run(async () => {
    const result = await call();
    if (result.error) return setError(result.error);
    onAnswered({ request: r, what, date, time });
  });
  return (
    <li data-booking-request className="rounded-3xl border border-line bg-surface p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{r.name}</p>
          <p className="text-sm text-muted">{r.phone}, {r.car}</p>
        </div>
        {r.status === "suggested" ? <Badge tone="accent">Other time offered</Badge> : <Badge tone="ours">New request</Badge>}
      </div>
      <p className="mt-3 flex items-center gap-2 font-display text-xl font-extrabold"><CalendarClock size={18} aria-hidden="true" />{when(r.suggestedAt ?? r.startsAt)}</p>
      <p className="text-sm text-muted">{r.service}, {r.minutes} min{r.suggestedAt ? `. They asked for ${when(r.startsAt)}.` : ""}</p>
      {r.concern && <p className="mt-2 rounded-2xl bg-sunken px-3 py-2 text-sm">{r.concern}</p>}
      {suggesting ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block"><span className="mb-1 block text-xs font-semibold">Day</span><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="block"><span className="mb-1 block text-xs font-semibold">Time</span><input type="time" step={900} className="input" value={time} onChange={(e) => setTime(e.target.value)} /></label>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => act("suggested", () => suggestBookingTime(r.id, date, time))}>Offer this time</button>
          <button type="button" className="btn btn-quiet" onClick={() => setSuggesting(false)}>Back</button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-ink" disabled={busy} onClick={() => act("confirmed", () => confirmBooking(r.id, null))}>{busy ? "Working…" : "Confirm"}</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setSuggesting(true)}>Suggest another time</button>
          <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => act("declined", () => declineBooking(r.id))}>Decline</button>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-bad-strong">{error}</p>}
    </li>
  );
}

/** Booking requests from the public page, at the top of Appointments. Nothing is booked until the desk confirms. */
export function BookingRequests({ requests, kit, pageOn }: { requests: BookingRequest[]; kit: Kit; pageOn: boolean }) {
  const [after, setAfter] = useState<After[]>([]);
  const answered = new Set(after.map((a) => a.request.id));
  const open = requests.filter((r) => !answered.has(r.id));
  if (!pageOn && requests.length === 0 && after.length === 0) return null;
  return (
    <section aria-labelledby="requests" className="mb-8">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="requests" className="flex items-center gap-2 text-[1.75rem]"><Inbox size={20} aria-hidden="true" />Booking requests</h2>
        <p className="text-sm text-muted">From your online booking page. Confirm one to put it on the calendar.</p>
      </div>
      {open.length === 0 && after.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line-strong px-6 py-6 text-center text-sm text-muted">No requests waiting.</p>
      ) : (
        <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {after.map((a) => <FollowUp key={`${a.request.id}-${a.what}`} after={a} kit={kit} onDone={() => setAfter((list) => list.filter((x) => x !== a))} />)}
          {open.map((r) => <Request key={r.id} r={r} onAnswered={(a) => setAfter((list) => [a, ...list])} />)}
        </ol>
      )}
    </section>
  );
}
