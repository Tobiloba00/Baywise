"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { Combo } from "@/components/combo";
import { formatPhone } from "@/components/form-dialog";
import { carMakes, carYears, concerns, modelsFor } from "@/lib/suggest";
import { intakeCustomer } from "../actions";

type Step = "customer" | "ask" | "car";
const blank = { name: "", phone: "", email: "", contact: "Text", year: "", make: "", model: "", plate: "", mileage: "", concern: "", date: "", time: "17:00" };

/**
 * One calm path for the front desk: the customer, then a quick question (add their car now or later?),
 * then the car and what is wrong with it together. Everything is saved in one go at the end.
 */
export function IntakeDialog({ today, label = "New customer", variant = "primary" }: { today: string; label?: string; variant?: "primary" | "secondary" }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const router = useRouter();
  const [step, setStep] = useState<Step>("customer");
  const [v, setV] = useState({ ...blank, date: today });
  const [error, setError] = useState("");
  const [saving, start] = useTransition();
  const set = (key: keyof typeof blank) => (value: string) => setV((s) => ({ ...s, [key]: value }));

  function reset() {
    setStep("customer");
    setV({ ...blank, date: today });
    setError("");
  }

  function save(withCar: boolean) {
    const form = new FormData();
    for (const [k, val] of Object.entries(v)) form.set(k, withCar || ["name", "phone", "email", "contact"].includes(k) ? val : "");
    start(async () => {
      const result = await intakeCustomer(form);
      if (result.error) return setError(result.error);
      ref.current?.close();
      if (result.to) router.push(result.to);
    });
  }

  const first = v.name.trim().split(" ")[0] || "this customer";

  return (
    <>
      <button type="button" className={`btn btn-${variant}`} onClick={() => ref.current?.showModal()}>{label}</button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={reset}
        className="m-auto max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] rounded-[20px] bg-surface p-0 text-left text-ink shadow-float backdrop:bg-black/30"
      >
        {step === "customer" && (
          <form
            onSubmit={(e) => { e.preventDefault(); setError(""); setStep("ask"); }}
          >
            <h2 id={titleId} className="px-6 pt-6 pb-2 font-display text-2xl font-bold tracking-tight">New customer</h2>
            <div className="space-y-4 px-6 py-4">
              <label className="block"><span className="mb-1 block text-sm font-medium">Name</span>
                <input className="input" value={v.name} onChange={(e) => set("name")(e.target.value)} autoComplete="off" maxLength={120} required autoFocus />
              </label>
              <label className="block"><span className="mb-1 block text-sm font-medium">Phone</span>
                <input className="input" type="tel" inputMode="tel" value={v.phone} onChange={(e) => set("phone")(formatPhone(e.target.value))} placeholder="(555) 123-4567" required />
              </label>
              <label className="block"><span className="mb-1 block text-sm font-medium">Email <span className="font-normal text-muted">(optional)</span></span>
                <input className="input" type="email" value={v.email} onChange={(e) => set("email")(e.target.value)} />
              </label>
              <label className="block"><span className="mb-1 block text-sm font-medium">Preferred contact</span>
                <select className="input" value={v.contact} onChange={(e) => set("contact")(e.target.value)}>{["Text", "Call", "Email"].map((c) => <option key={c}>{c}</option>)}</select>
              </label>
            </div>
            <div className="flex justify-end gap-2 px-6 pt-2 pb-6">
              <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>Close</button>
              <button type="submit" className="btn btn-primary">Continue</button>
            </div>
          </form>
        )}

        {step === "ask" && (
          <div>
            <h2 id={titleId} className="px-6 pt-6 pb-1 font-display text-2xl font-bold tracking-tight">Add {first}&rsquo;s car now?</h2>
            <p className="px-6 pb-4 text-sm text-ink-2">If they brought a car in, add it with what is wrong and the order opens straight away. Otherwise save {first} and add the car whenever.</p>
            {error && <p role="alert" className="mx-6 mb-3 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 px-6 pb-6">
              <button type="button" className="btn btn-quiet" onClick={() => setStep("customer")}>Back</button>
              <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => save(false)}>{saving ? "Saving" : "Later"}</button>
              <button type="button" className="btn btn-primary" onClick={() => setStep("car")}>Add the car now</button>
            </div>
          </div>
        )}

        {step === "car" && (
          <form onSubmit={(e) => { e.preventDefault(); save(true); }}>
            <h2 id={titleId} className="px-6 pt-6 pb-2 font-display text-2xl font-bold tracking-tight">{first}&rsquo;s car</h2>
            <div className="max-h-[62dvh] space-y-4 overflow-y-auto px-6 py-4">
              <div className="grid grid-cols-[6rem_1fr] gap-3">
                <label className="block"><span className="mb-1 block text-sm font-medium">Year</span>
                  <Combo name="year" options={carYears} defaultValue={v.year} onText={set("year")} required placeholder="2019" />
                </label>
                <label className="block"><span className="mb-1 block text-sm font-medium">Make</span>
                  <Combo name="make" options={carMakes} defaultValue={v.make} onText={set("make")} required placeholder="Start typing, like Toy" />
                </label>
              </div>
              <label className="block"><span className="mb-1 block text-sm font-medium">Model</span>
                <Combo key={v.make.toLowerCase()} name="model" options={modelsFor(v.make)} defaultValue={v.model} onText={set("model")} required placeholder={v.make ? `${v.make} models` : "Pick the make first for a short list"} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="mb-1 block text-sm font-medium">Plate <span className="font-normal text-muted">(optional)</span></span>
                  <input className="input uppercase" value={v.plate} onChange={(e) => set("plate")(e.target.value.toUpperCase())} maxLength={20} />
                </label>
                <label className="block"><span className="mb-1 block text-sm font-medium">Mileage <span className="font-normal text-muted">(optional)</span></span>
                  <input className="input" inputMode="numeric" value={v.mileage} onChange={(e) => set("mileage")(e.target.value.replace(/\D/g, ""))} />
                </label>
              </div>
              <label className="block"><span className="mb-1 block text-sm font-medium">What is wrong? <span className="font-normal text-muted">(optional)</span></span>
                <textarea className="input py-2" rows={3} value={v.concern} onChange={(e) => set("concern")(e.target.value)} placeholder="What did the customer report?" />
              </label>
              <p className="-mt-2 flex flex-wrap gap-1.5" aria-label="Quick picks">
                {concerns.filter((c) => !v.concern.includes(c)).slice(0, 6).map((c) => (
                  <button key={c} type="button" className="rounded-full border border-line-strong px-3 py-1 text-xs font-medium hover:bg-sunken" onClick={() => set("concern")(v.concern ? `${v.concern.replace(/[.\s]+$/, "")}. ${c}` : c)}>{c}</button>
                ))}
              </p>
              {v.concern.trim() && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="mb-1 block text-sm font-medium">Promised date</span>
                    <input className="input" type="date" value={v.date} onChange={(e) => set("date")(e.target.value)} required />
                  </label>
                  <label className="block"><span className="mb-1 block text-sm font-medium">Promised time</span>
                    <input className="input" type="time" value={v.time} onChange={(e) => set("time")(e.target.value)} required />
                  </label>
                </div>
              )}
              {error && <p role="alert" className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">{error}</p>}
            </div>
            <div className="flex justify-end gap-2 px-6 pt-2 pb-6">
              <button type="button" className="btn btn-quiet" onClick={() => setStep("ask")}>Back</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving" : v.concern.trim() ? "Save and open the order" : "Save customer and car"}</button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
