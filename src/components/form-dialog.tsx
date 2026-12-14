"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";

export type FieldSpec = {
  name: string;
  label: string;
  type?: "text" | "email" | "tel" | "number" | "date" | "time" | "textarea";
  options?: (string | { value: string; label: string })[];
  placeholder?: string;
  value?: string;
  optional?: boolean;
};

/**
 * A button that opens a form. Without `action` or `onSave` it is a sample screen:
 * it says plainly that nothing is stored.
 */
export function FormDialog({ trigger, title, submit = "Save", fields, onSave, action, variant = "secondary" }: {
  trigger: React.ReactNode;
  title: string;
  submit?: string;
  fields: FieldSpec[];
  onSave?: (values: Record<string, string>) => string | void; // return a message to show an error
  action?: (form: FormData) => Promise<{ error?: string; to?: string }>;
  variant?: "primary" | "secondary" | "quiet";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const [saving, startSaving] = useTransition();
  const router = useRouter();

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
        onClose={() => setMessage(null)}
        className="m-auto max-h-[90dvh] w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-line-strong bg-surface p-0 text-left text-ink shadow-xl backdrop:bg-ink/40"
      >
        <form
          // Fresh values after a save.
          key={fields.map((f) => f.value).join("|")}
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
          <h2 id={titleId} className="border-b border-line px-5 py-4 text-lg font-semibold">{title}</h2>
          <div className="space-y-4 px-5 py-4">
            {fields.map((f) => (
              <label key={f.name} className="block">
                <span className="mb-1 block text-sm font-medium">
                  {f.label}
                  {f.optional && <span className="font-normal text-muted"> (optional)</span>}
                </span>
                {f.options ? (
                  <select name={f.name} defaultValue={f.value} className="input">
                    {f.options.map((o) => (typeof o === "string" ? <option key={o}>{o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
                  </select>
                ) : f.type === "textarea" ? (
                  <textarea name={f.name} rows={3} defaultValue={f.value} placeholder={f.placeholder} required={!f.optional} className="input py-2" />
                ) : (
                  <input name={f.name} type={f.type ?? "text"} defaultValue={f.value} placeholder={f.placeholder} required={!f.optional} className="input" />
                )}
              </label>
            ))}
            {message && (
              <p role="status" className={`rounded-md px-3 py-2 text-sm ${message.error ? "bg-bad-soft text-bad" : "bg-sunken text-ink-2"}`}>
                {message.text}
              </p>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
            <button type="button" className="btn btn-quiet" onClick={close}>Close</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? "Saving…" : submit}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
