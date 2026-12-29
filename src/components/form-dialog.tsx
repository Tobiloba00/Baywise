"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition, useEffect } from "react";
import { formatPhone } from "@/lib/phone";
import { feeLines, laborLines, modelsFor, partLines } from "@/lib/suggest";
import { Combo } from "./combo";

/** Suggestion lists that depend on another field. Fields name one of these; the lists themselves stay on the client. */
const listFor = {
  models: modelsFor,
  lines: (kind: string) => (kind === "Part" ? partLines : kind === "Fee" ? feeLines : laborLines),
};

export type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "number" | "date" | "time" | "textarea";
  options?: (string | { value: string; label: string })[];
  placeholder?: string;
  value?: string;
  optional?: boolean;
  /** Offer these while typing (free text still allowed). */
  suggest?: string[];
  /** Offer a list chosen by what was typed in another field, for example models for the make. */
  suggestBy?: { field: string; lists: "models" | "lines" }; // a name, so server pages can pass fields to this client component
  /** A long list of { value, label }: type to find one and pick it. */
  pick?: boolean;
  /** Quick phrases under a text area; tapping one adds it. */
  chips?: string[];
  transform?: "upper" | "phone";
};

export { formatPhone };

/**
 * A button that opens a form. Without `action` or `onSave` it is a sample screen:
 * it says plainly that nothing is stored.
 */
export function FormDialog({ trigger, title, submit = "Save", fields, onSave, action, variant = "secondary", notice, startOpen = false }: {
  trigger: React.ReactNode;
  title: string;
  submit?: string;
  fields: FieldSpec[];
  onSave?: (values: Record<string, string>) => string | void; // return a message to show an error
  action?: (form: FormData) => Promise<{ error?: string; to?: string }>;
  variant?: "primary" | "secondary" | "quiet";
  /** A warning to show while the form is filled in, from what has been typed so far. It does not block saving. */
  notice?: (values: Record<string, string>) => string | null;
  /** Open as soon as the page loads, for example from the top bar's New menu. */
  startOpen?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<Record<string, string>>({});

  const [saving, startSaving] = useTransition();
  const router = useRouter();

  useEffect(() => { if (startOpen) ref.current?.showModal(); }, [startOpen]);

  function close() {
    ref.current?.close();
  }

  return (
    <>
      <button type="button" className={`btn btn-${variant}`} onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => { setMessage(null); setTyped({}); setAdded({}); }}
        className="m-auto max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] rounded-3xl bg-surface p-0 text-left text-ink shadow-float backdrop:bg-black/30"
      >
        <form
          // Fresh values after a save.
          key={fields.map((f) => f.value).join("|")}
          onChange={(e) => { const el = e.target as unknown as HTMLInputElement; if (el.name && el.type !== "tel") setTyped((v) => ({ ...v, [el.name]: el.value })); }}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            if (action) {
              // What was typed stays in place if saving fails.
              startSaving(async () => {
                setMessage(null);
                const result = await action(data);
                if (result.error) return setMessage({ text: result.error, error: true });
                form.reset();
                close();
                if (result.to) router.push(result.to);
              });
              return;
            }
            const values = Object.fromEntries(data) as Record<string, string>;
            if (!onSave) {
              setMessage({ text: "This is sample data, so nothing was saved.", error: false });
              return;
            }
            const error = onSave(values);
            if (error) setMessage({ text: error, error: true });
            else {
              form.reset();
              close();
            }
          }}
        >
          <h2 id={titleId} className="px-6 pt-6 pb-2 font-display text-2xl font-bold tracking-tight">{title}</h2>
          <div className="space-y-4 px-6 py-4">
            {fields.map((f) => {
              const choices = f.options?.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
              const dynamic = f.suggestBy ? listFor[f.suggestBy.lists](typed[f.suggestBy.field] ?? fields.find((x) => x.name === f.suggestBy!.field)?.value ?? "") : f.suggest;
              return (
                <div key={f.name}>
                  <label className="block">
                    <span className="mb-1 block text-sm font-medium">
                      {f.label}
                      {f.optional && <span className="font-normal text-muted"> (optional)</span>}
                    </span>
                    {f.options && f.pick ? (
                      <Combo name={f.name} options={choices!} defaultValue={f.value} strict required={!f.optional} placeholder="Start typing a name or plate" onText={(v) => setTyped((s) => ({ ...s, [f.name]: v }))} />
                    ) : f.options ? (
                      <select name={f.name} defaultValue={f.value} className="input">
                        {f.options.map((o) => (typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
                      </select>
                    ) : dynamic ? (
                      <Combo key={f.suggestBy ? "by" : "plain"} name={f.name} options={dynamic} defaultValue={f.value} required={!f.optional} placeholder={f.placeholder} transform={f.transform === "upper" ? "upper" : undefined} onText={(v) => setTyped((s) => ({ ...s, [f.name]: v }))} />
                    ) : f.type === "textarea" ? (
                      <textarea name={f.name} rows={3} value={added[f.name] ?? f.value ?? ""} onChange={(e) => setAdded((s) => ({ ...s, [f.name]: e.target.value }))} placeholder={f.placeholder} required={!f.optional} className="input py-2" />
                    ) : f.transform === "phone" ? (
                      <input name={f.name} type="tel" inputMode="tel" autoComplete="tel" value={typed[f.name] ?? f.value ?? ""} onChange={(e) => setTyped((s) => ({ ...s, [f.name]: formatPhone(e.target.value) }))} placeholder="(555) 123-4567" required={!f.optional} className="input" />
                    ) : (
                      <input name={f.name} type={f.type ?? "text"} defaultValue={f.value} placeholder={f.placeholder} required={!f.optional} className="input" style={f.transform === "upper" ? { textTransform: "uppercase" } : undefined} />
                    )}
                  </label>
                  {f.chips && f.type === "textarea" && (
                    <p className="mt-2 flex flex-wrap gap-1.5" aria-label="Quick picks">
                      {f.chips.filter((c) => !(added[f.name] ?? "").includes(c)).slice(0, 6).map((c) => (
                        <button key={c} type="button" className="rounded-full border border-line-strong px-3 py-1 text-xs font-medium hover:bg-sunken" onClick={() => setAdded((s) => ({ ...s, [f.name]: s[f.name] ? `${s[f.name].replace(/[.\s]+$/, "")}. ${c}` : c }))}>
                          {c}
                        </button>
                      ))}
                    </p>
                  )}
                </div>
              );
            })}
            {notice && (() => { const text = notice({ ...Object.fromEntries(fields.map((f) => [f.name, f.value ?? ""])), ...typed }); return text ? <p role="status" className="rounded-lg bg-bad-soft px-3 py-2 text-sm font-medium text-bad-strong">{text}</p> : null; })()}
            {message && (
              <p role="status" className={`rounded-lg px-3 py-2 text-sm ${message.error ? "bg-bad-soft text-bad" : "bg-sunken text-ink-2"}`}>
                {message.text}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 px-6 pt-2 pb-6">
            <button type="button" className="btn btn-quiet" onClick={close}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : submit}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
