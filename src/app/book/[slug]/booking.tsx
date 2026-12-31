"use client";

import { useState, useTransition } from "react";
import { CalendarClock, Check, MapPin, Phone } from "lucide-react";
import { Combo } from "@/components/combo";
import { carMakes, carYears, modelsFor } from "@/lib/suggest";
import { clock, dayName } from "@/lib/format";
import { money } from "@/lib/money";
import { formatPhone, phoneLink, tidyPhone } from "@/lib/phone";
import { askForTime, freeTimes, type Asked } from "./actions";

export type BookingPage = {
  name: string;
  phone: string | null;
  address: string | null;
  today: string;
  lastDay: string;
  openDays: number[];
  services: { index: number; name: string; minutes: number; priceCents?: number }[];
};

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const short = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const about = (m: number) => (m < 60 ? `About ${m} minutes` : m % 60 === 0 ? `About ${m / 60} hour${m === 60 ? "" : "s"}` : `About ${Math.floor(m / 60)} h ${m % 60} min`);

function Step({ n, title, done, children }: { n: number; title: string; done?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section aria-labelledby={`step-${n}`} className="border-t border-line pt-6 first:border-t-0 first:pt-0">
      <h2 id={`step-${n}`} className="flex items-baseline gap-3 text-[1.75rem] leading-none">
        <span aria-hidden="true" className="font-display text-base font-bold text-muted tabular-nums">{n}</span>{title}
      </h2>
      {done ? <div className="mt-3">{done}</div> : <div className="mt-4">{children}</div>}
    </section>
  );
}

export function Booking({ slug, page }: { slug: string; page: BookingPage }) {
  const [service, setService] = useState<number | null>(page.services.length === 1 ? 0 : null);
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [times, setTimes] = useState<string[] | null>(null);
  const [make, setMake] = useState("");
  const [phone, setPhone] = useState("");
  const [result, setResult] = useState<Asked>({});
  const [loading, load] = useTransition();
  const [sending, send] = useTransition();

  const days: string[] = [];
  for (let d = page.today; d <= page.lastDay && days.length < 21; d = addDays(d, 1)) if (page.openDays.includes(weekday(d))) days.push(d);
  const chosen = service === null ? null : page.services[service];

  const pickDay = (d: string, s = service) => {
    setDay(d);
    setTime("");
    setTimes(null);
    if (s !== null && d) load(async () => setTimes(await freeTimes(slug, s, d)));
  };

  const shopPhone = page.phone ? tidyPhone(page.phone) : "";

  if (result.done) {
    return (
      <div className="panel p-6 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-ok-soft text-ok-strong"><Check size={28} aria-hidden="true" /></span>
        <h1 className="mt-4 text-[2.25rem] leading-none">Request received</h1>
        <p className="mt-3 text-lg">{chosen?.name ?? result.done.service}, {dayName(result.done.day)} at {clock(result.done.time)}.</p>
        <p className="mx-auto mt-4 max-w-sm rounded-2xl bg-sunken px-4 py-3 font-medium">{page.name} will text or call you to confirm. Nothing is booked until then.</p>
        {shopPhone && <p className="mt-4 text-sm text-muted">Need to change it? Call <a className="link" href={`tel:${phoneLink(shopPhone)}`}>{shopPhone}</a>.</p>}
      </div>
    );
  }

  return (
    <form
      className="space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        send(async () => setResult(await askForTime(slug, form)));
      }}
    >
      <input type="hidden" name="service" value={service ?? ""} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="time" value={time} />
      {/* For robots only: people never see or fill this box. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <Step n={1} title="What does the car need?" done={chosen && page.services.length > 1 ? (
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sunken px-4 py-3"><span><strong>{chosen.name}</strong> <span className="text-sm text-muted">{about(chosen.minutes)}</span></span><button type="button" className="btn btn-quiet" onClick={() => { setService(null); setDay(""); setTime(""); setTimes(null); }}>Change</button></p>
      ) : undefined}>
        <ul className="space-y-2">
          {page.services.map((s) => (
            <li key={s.index}>
              <button type="button" onClick={() => setService(s.index)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-line-strong bg-surface px-4 py-3 text-left transition-[border-color,box-shadow] hover:border-chrome hover:shadow-[var(--shadow-card)]">
                <span><span className="block font-semibold">{s.name}</span><span className="text-sm text-muted">{about(s.minutes)}</span></span>
                {s.priceCents !== undefined && <span className="shrink-0 text-sm font-semibold tabular-nums">From {money(s.priceCents)}</span>}
              </button>
            </li>
          ))}
        </ul>
      </Step>

      {chosen && (
        <Step n={2} title="When suits you?">
          {days.length === 0 ? (
            <p className="text-muted">No days are open for booking right now. Please call the shop.</p>
          ) : (
            <>
              <div role="radiogroup" aria-label="Day" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
                {days.map((d) => (
                  <button key={d} type="button" role="radio" aria-checked={d === day} onClick={() => pickDay(d)} className={`w-[4.5rem] shrink-0 rounded-2xl border px-2 py-3 text-center transition-colors ${d === day ? "border-chrome bg-chrome text-surface" : "border-line-strong bg-surface hover:border-chrome"}`}>
                    <span className={`block text-xs font-semibold ${d === day ? "text-surface/75" : "text-muted"}`}>{d === page.today ? "Today" : short.format(new Date(`${d}T00:00:00Z`))}</span>
                    <span className="mt-0.5 block font-display text-[1.75rem] leading-none font-extrabold tabular-nums">{Number(d.slice(8))}</span>
                  </button>
                ))}
              </div>
              {day && (
                <div className="mt-4">
                  <p className="mb-2 text-sm font-medium">{dayName(day)}</p>
                  {loading || times === null ? (
                    <p className="text-sm text-muted" role="status">Finding free times…</p>
                  ) : times.length === 0 ? (
                    <p className="rounded-2xl bg-sunken px-4 py-3 text-sm">Nothing free that day. Try another day{shopPhone ? `, or call ${shopPhone}` : ""}.</p>
                  ) : (
                    <div role="radiogroup" aria-label="Time" className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {times.map((t) => (
                        <button key={t} type="button" role="radio" aria-checked={t === time} onClick={() => setTime(t)} className={`min-h-12 rounded-2xl border text-sm font-semibold tabular-nums transition-colors ${t === time ? "border-chrome bg-chrome text-surface" : "border-line-strong bg-surface hover:border-chrome"}`}>
                          {clock(t)}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </Step>
      )}

      {chosen && time && (
        <Step n={3} title="About you and the car">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Your name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Mobile number</span><input className="input" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(512) 555-0100" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Year</span><Combo name="year" options={carYears} required placeholder="2018" /></label>
            <label className="block"><span className="mb-1.5 block text-sm font-semibold">Make</span><Combo name="make" options={carMakes} required onText={setMake} placeholder="Toyota" /></label>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold">Model</span><Combo name="model" options={modelsFor(make)} required placeholder="Camry" /></label>
            <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-semibold">What&rsquo;s going on? <span className="font-normal text-muted">(optional)</span></span><textarea className="input min-h-24" name="problem" maxLength={500} placeholder="Grinding from the front when I brake, started last week." /></label>
          </div>
          <div className="mt-5 rounded-2xl bg-sunken px-4 py-3 text-sm">
            <p className="flex items-center gap-2 font-semibold"><CalendarClock size={16} aria-hidden="true" />{chosen.name}, {dayName(day)} at {clock(time)}</p>
            <p className="mt-1 text-muted">This asks {page.name} for that time. They will text or call you to confirm. Nothing is booked until then.</p>
          </div>
          {result.error && <p role="alert" className="mt-3 text-sm font-medium text-bad-strong">{result.error}</p>}
          <button type="submit" disabled={sending} className="btn btn-primary mt-4 min-h-12 w-full sm:w-auto">{sending ? "Sending your request…" : "Ask for this time"}</button>
        </Step>
      )}
    </form>
  );
}

export function ShopBand({ page }: { page: BookingPage }) {
  const phone = page.phone ? tidyPhone(page.phone) : "";
  return (
    <header className="bg-chrome px-5 pt-6 pb-5 text-surface sm:rounded-3xl">
      <p className="text-sm text-surface/70">Book a visit</p>
      <p className="mt-1 font-display text-[2.25rem] leading-none font-extrabold">{page.name}</p>
      {(page.address || phone) && (
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1 text-sm text-surface/80">
            {page.address && <p className="flex items-center gap-1.5"><MapPin size={14} aria-hidden="true" />{page.address}</p>}
            {phone && <p className="flex items-center gap-1.5"><Phone size={14} aria-hidden="true" />{phone}</p>}
          </div>
          {phone && <a href={`tel:${phoneLink(phone)}`} className="btn bg-surface text-ink hover:bg-sunken"><Phone size={16} aria-hidden="true" />Call instead</a>}
        </div>
      )}
    </header>
  );
}
