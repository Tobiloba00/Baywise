"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, CircleCheck, Eye, OctagonAlert, X } from "lucide-react";
import { FormDialog } from "@/components/form-dialog";
import { browserClient } from "@/lib/supabase/browser";
import { toJpeg } from "@/lib/photo";
import type { InspectionItem, InspectionStatus } from "@/lib/records";
import { addJobFromInspection, setInspectionItem, setInspectionPhotos } from "../../../actions";

/** Each answer always carries its word and an icon, never colour alone. */
export const answers: { value: InspectionStatus; label: string; icon: typeof Eye; on: string }[] = [
  { value: "good", label: "Good", icon: CircleCheck, on: "bg-ok-soft text-ok-strong ring-ok" },
  { value: "watch", label: "Watch", icon: Eye, on: "bg-accent-soft text-accent-strong ring-accent" },
  { value: "needs_work", label: "Needs work", icon: OctagonAlert, on: "bg-bad-soft text-bad-strong ring-bad" },
];

const photoUrl = (path: string) => `/api/inspection-photo?p=${encodeURIComponent(path)}`;

function Item({ item, shopId, orderId, desk, closed }: { item: InspectionItem; shopId: string; orderId: string; desk: boolean; closed: boolean }) {
  const [status, setStatus] = useState(item.status);
  const [note, setNote] = useState(item.note);
  const [photos, setPhotos] = useState(item.photos);
  const [extra, setExtra] = useState(Boolean(item.note) || item.photos.length > 0);
  const [error, setError] = useState("");
  const [busy, run] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const saved = useRef(item.note);

  const answer = (next: InspectionStatus) => {
    if (closed) return;
    const value = status === next ? null : next; // tap again to clear
    const before = status;
    setStatus(value);
    if (value && value !== "good") setExtra(true);
    run(async () => {
      const result = await setInspectionItem(item.id, value, note);
      if (result.error) { setStatus(before); setError(result.error); } else setError("");
    });
  };

  const saveNote = () => {
    if (closed || note === saved.current) return;
    run(async () => {
      const result = await setInspectionItem(item.id, status, note);
      if (result.error) setError(result.error); else { saved.current = note; setError(""); }
    });
  };

  const addPhoto = (file: File) => run(async () => {
    setError("");
    try {
      const path = `${shopId}/${orderId}/${crypto.randomUUID()}.jpg`;
      const storage = browserClient().storage.from("inspection-photos");
      const put = await storage.upload(path, await toJpeg(file), { contentType: "image/jpeg" });
      if (put.error) throw put.error;
      const next = [...photos, path];
      const result = await setInspectionPhotos(item.id, next);
      if (result.error) { await storage.remove([path]); return setError(result.error); }
      setPhotos(next);
    } catch {
      setError("The photo could not be uploaded. Please try again.");
    } finally {
      if (input.current) input.current.value = "";
    }
  });

  const removePhoto = (path: string) => run(async () => {
    const next = photos.filter((p) => p !== path);
    const result = await setInspectionPhotos(item.id, next);
    if (result.error) return setError(result.error);
    setPhotos(next);
    await browserClient().storage.from("inspection-photos").remove([path]);
  });

  return (
    <li data-inspection-item className="px-4 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-semibold">{item.name}</p>
        {item.jobId && <span className="text-xs font-medium text-muted">On the estimate</span>}
      </div>
      <div role="radiogroup" aria-label={`${item.name}: condition`} className="mt-3 grid grid-cols-3 gap-2">
        {answers.map((a) => {
          const on = status === a.value;
          return (
            <button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={closed}
              onClick={() => answer(a.value)}
              className={`flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-2 text-sm font-semibold ring-1 ring-inset transition-colors disabled:cursor-default ${on ? a.on : "bg-surface text-ink-2 ring-line-strong hover:ring-chrome"}`}
            >
              <a.icon size={17} aria-hidden="true" className="shrink-0" />
              <span className="one-line">{a.label}</span>
            </button>
          );
        })}
      </div>

      {extra ? (
        <>
          {(!closed || note) && (
            <label className="mt-3 block">
              <span className="sr-only">Note for {item.name}</span>
              <textarea className="input min-h-20 text-sm" value={note} readOnly={closed} maxLength={500} placeholder="What you saw, in plain words. The customer reads this." onChange={(e) => setNote(e.target.value)} onBlur={saveNote} />
            </label>
          )}
          {(photos.length > 0 || !closed) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {photos.map((p, i) => (
                <span key={p} className="relative">
                  <a href={photoUrl(p)} target="_blank" rel="noopener" className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photoUrl(p)} alt={`${item.name}, photo ${i + 1}`} className="size-20 rounded-xl object-cover ring-1 ring-line" loading="lazy" />
                  </a>
                  {!closed && (
                    <button type="button" aria-label={`Remove photo ${i + 1}`} disabled={busy} onClick={() => removePhoto(p)} className="absolute -top-3 -right-3 grid size-10 place-items-center rounded-full bg-chrome text-surface shadow-[var(--shadow-card)]">
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </span>
              ))}
              {!closed && photos.length < 3 && (
                <>
                  <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => e.target.files?.[0] && addPhoto(e.target.files[0])} />
                  <button type="button" className="inline-flex h-20 items-center gap-2 rounded-xl border border-dashed border-line-strong px-4 text-sm font-medium whitespace-nowrap text-muted hover:border-chrome hover:text-ink" disabled={busy} onClick={() => input.current?.click()}>
                    <Camera size={18} aria-hidden="true" />{photos.length ? `Add photo (${photos.length} of 3)` : "Add photo"}
                  </button>
                </>
              )}
            </div>
          )}
        </>
      ) : !closed && (
        <button type="button" className="mt-2 -ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-muted hover:text-ink" onClick={() => setExtra(true)}>
          <Camera size={15} aria-hidden="true" />Note or photo
        </button>
      )}

      {desk && !closed && !item.jobId && (status === "needs_work" || status === "watch") && (
        <div className="mt-3">
          <FormDialog
            trigger="Add to estimate"
            title="Add to estimate"
            submit="Add job"
            action={addJobFromInspection.bind(null, orderId, item.id)}
            fields={[
              { name: "title", label: "Job", value: item.name },
              { name: "note", label: "Note", type: "textarea", value: note, optional: true },
            ]}
          />
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-bad-strong">{error}</p>}
    </li>
  );
}

export function InspectionForm({ sections, shopId, orderId, desk, closed }: { sections: [string, InspectionItem[]][]; shopId: string; orderId: string; desk: boolean; closed: boolean }) {
  return (
    <div className="space-y-6">
      {sections.map(([section, items]) => {
        const checked = items.filter((i) => i.status).length;
        return (
          <section key={section} aria-labelledby={`s-${section}`} className="overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow-card)]">
            <header className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
              <h2 id={`s-${section}`} className="text-[1.6rem] leading-none">{section}</h2>
              <span className="text-sm text-muted tabular-nums">{checked} of {items.length} checked</span>
            </header>
            <ul className="divide-y divide-line">
              {items.map((item) => <Item key={item.id} item={item} shopId={shopId} orderId={orderId} desk={desk} closed={closed} />)}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
