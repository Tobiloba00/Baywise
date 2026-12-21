"use client";

import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Combo, type Choice } from "@/components/combo";
import { clock, shortDate } from "@/lib/format";
import { clashWith, nextFree, type Slot } from "@/lib/schedule";
import { bookAppointment } from "../actions";

const lengths = [30, 60, 90, 120];
const toMin = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + (m || 0); };
const toTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Book a visit: pick the length with one tap, and the form warns about a clash and offers the next free time. */
export function BookDialog({ cars, staff, reasons, today, booked }: { cars: Choice[]; staff: { id: string; name: string }[]; reasons: string[]; today: string; booked: Slot[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("09:00");
  const [minutes, setMinutes] = useState(60);
  const [custom, setCustom] = useState(false);
  const [tech, setTech] = useState("");
  const [error, setError] = useState("");
  const [saving, start] = useTransition();

  const techName = staff.find((s) => s.id === tech)?.name ?? null;
  const want: Slot | null = date && time && minutes >= 15 ? { date, start: toMin(time), minutes, tech: techName } : null;
  const clash = want ? clashWith(booked, want) : null;
  const free = want && clash ? nextFree(booked, want) : null;

  const reset = () => { setDate(today); setTime("09:00"); setMinutes(60); setCustom(false); setTech(""); setError(""); };

  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => ref.current?.showModal()}>Book appointment</button>
      <dialog ref={ref} aria-labelledby={titleId} onClose={reset} className="m-auto max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] rounded-[20px] bg-surface p-0 text-left text-ink shadow-float backdrop:bg-black/30">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            start(async () => {
              const result = await bookAppointment(data);
              if (result.error) return setError(result.error);
              ref.current?.close();
              router.refresh();
            });
          }}
        >
          <h2 id={titleId} className="px-6 pt-6 pb-2 font-display text-2xl font-bold tracking-tight">Book appointment</h2>
          <div className="space-y-4 px-6 py-4">
            <label className="block"><span className="mb-1 block text-sm font-medium">Customer and vehicle</span>
              <Combo name="vehicle" options={cars} strict required placeholder="Start typing a name or plate" />
            </label>
            <label className="block"><span className="mb-1 block text-sm font-medium">Reason</span>
              <Combo name="reason" options={reasons} required />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="mb-1 block text-sm font-medium">Date</span>
                <input name="date" type="date" required className="input" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="block"><span className="mb-1 block text-sm font-medium">Time</span>
                <input name="time" type="time" required step={900} className="input" value={time} onChange={(e) => setTime(e.target.value)} />
              </label>
            </div>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">How long</legend>
              <input type="hidden" name="minutes" value={minutes} />
              <div className="flex flex-wrap gap-2">
                {lengths.map((m) => (
                  <button key={m} type="button" aria-pressed={!custom && minutes === m} onClick={() => { setCustom(false); setMinutes(m); }} className="btn btn-secondary min-w-16 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper">{m} min</button>
                ))}
                <button type="button" aria-pressed={custom} onClick={() => setCustom(true)} className="btn btn-secondary aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper">Custom</button>
              </div>
              {custom && (
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input type="number" min={15} max={600} step={15} inputMode="numeric" aria-label="Minutes" className="input w-28" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) || 0)} />
                  minutes
                </label>
              )}
            </fieldset>
            <label className="block"><span className="mb-1 block text-sm font-medium">Technician <span className="font-normal text-muted">(optional)</span></span>
              <select name="tech" className="input" value={tech} onChange={(e) => setTech(e.target.value)}>
                <option value="">Unassigned</option>
                {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            {clash && (
              <div role="status" className="space-y-2 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad-strong">
                <p className="font-medium">{techName ?? "An unassigned visit"} is already booked {clock(toTime(clash.start))} to {clock(toTime(clash.start + clash.minutes))} that day.</p>
                {free ? (
                  <p className="flex flex-wrap items-center gap-2">
                    Next free: {shortDate(free.date)} at {clock(toTime(free.start))}.
                    <button type="button" className="btn btn-secondary" onClick={() => { setDate(free.date); setTime(toTime(free.start)); }}>Use this time</button>
                  </p>
                ) : <p>No free time in the next two weeks.</p>}
                <p className="text-xs">You can still book it.</p>
              </div>
            )}
            {error && <p role="status" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
          </div>
          <div className="flex justify-end gap-2 px-6 pt-2 pb-6">
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={saving || minutes < 15}>{saving ? "Booking…" : "Book"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
