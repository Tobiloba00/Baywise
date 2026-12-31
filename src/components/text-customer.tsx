"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { MessageSquareText, Phone } from "lucide-react";
import { fillMessage, isIos, messageName, smsHref, type MessageKind, type MessageValues } from "@/lib/messages";
import { phoneLink, tidyPhone } from "@/lib/phone";
import { customerLink, logMessageOpened } from "@/app/(app)/actions";

type Choice = MessageKind | "blank";

/** Tap to call. Shown with the number as (512) 555-0100. */
export function CallButton({ phone, className = "btn btn-secondary", label = "Call" }: { phone: string; className?: string; label?: string }) {
  if (!phone) return null;
  return (
    <a href={`tel:${phoneLink(phone)}`} className={className} aria-label={`Call ${tidyPhone(phone)}`}>
      <Phone size={16} aria-hidden="true" />{label}
    </a>
  );
}

/**
 * "Text customer": pick a message, check the words, then open the phone's messages app with them filled in,
 * or copy them. Baywise cannot send texts and cannot tell whether one was sent; on an order it notes that the
 * messages app was opened.
 */
export function TextCustomer({ phone, name, kinds, templates, values, orderId, start, label = "Text customer", className = "btn btn-secondary", draft, autoOpen = false, onOpened }: {
  phone: string;
  name: string;
  kinds: Choice[];
  templates: Partial<Record<MessageKind, string>>;
  values: MessageValues;
  /** On a repair order: estimate and invoice messages can get a fresh customer link, and openings are noted in its history. */
  orderId?: string;
  start?: Choice;
  label?: string;
  className?: string;
  /** Words for "Write your own", for a one-off message such as offering another time. */
  draft?: string;
  /** Open as soon as it appears, for example right after confirming a booking. */
  autoOpen?: boolean;
  /** Called when the messages app was opened or the words copied, for example to mark a reminder. */
  onOpened?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<Choice>(start ?? kinds[0]);
  const first = start ?? kinds[0];
  const [link, setLink] = useState("");
  const [body, setBody] = useState(() => (autoOpen ? (first === "blank" ? draft ?? "" : fillMessage(templates[first] ?? "", values)) : ""));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [replace, setReplace] = useState(false);
  const [busy, run] = useTransition();

  const compose = (c: Choice, url = link) => (c === "blank" ? draft ?? `Hi ${values.firstName || ""}, ` : fillMessage(templates[c] ?? "", { ...values, link: url || undefined }));
  const needsLink = choice !== "blank" && (templates[choice] ?? "").includes("{link}") && !link;

  // Right after a booking is confirmed, the dialog opens by itself with the words ready.
  useEffect(() => {
    if (autoOpen && phone) ref.current?.showModal();
  }, [autoOpen, phone]);

  if (!phone) return null;

  const open = () => {
    setChoice(start ?? kinds[0]);
    setBody(compose(start ?? kinds[0]));
    setNote("");
    setError("");
    ref.current?.showModal();
  };
  const pick = (c: Choice) => { setChoice(c); setBody(compose(c)); setNote(""); };
  const record = (what: string) => { onOpened?.(); if (orderId) run(async () => { await logMessageOpened(orderId, what); }); };
  const title = choice === "blank" ? "Message" : messageName[choice];

  return (
    <>
      <button type="button" className={className} onClick={open}>
        <MessageSquareText size={16} aria-hidden="true" />{label}
      </button>
      <dialog ref={ref} aria-labelledby="text-title" className="m-auto w-[min(34rem,calc(100vw-1.5rem))] rounded-3xl bg-surface p-0 text-ink shadow-float backdrop:bg-black/30">
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 id="text-title" className="font-display text-2xl font-bold tracking-tight">Text {firstOf(name)}</h2>
            <p className="mt-1 text-sm text-muted">{tidyPhone(phone)}. Opens your messages app with the words filled in. You press send.</p>
          </div>
          {kinds.length > 1 && (
            <div role="radiogroup" aria-label="Which message" className="flex flex-wrap gap-2">
              {kinds.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={choice === k} onClick={() => pick(k)} className={`min-h-10 rounded-full px-4 text-sm font-medium ring-1 ring-inset transition-colors ${choice === k ? "bg-chrome text-surface ring-chrome" : "bg-surface text-ink-2 ring-line-strong hover:ring-chrome"}`}>
                  {k === "blank" ? "Write your own" : messageName[k]}
                </button>
              ))}
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">{title}</span>
            <textarea className="input min-h-36 leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} />
          </label>
          {needsLink && orderId && (
            <div className="rounded-2xl bg-sunken p-3 text-sm">
              {replace ? (
                <p>This order already has a live link that Baywise can&rsquo;t show again. A new link works the same, but <strong>the old one stops working</strong>.</p>
              ) : (
                <p>This message needs the customer link.</p>
              )}
              <button
                type="button"
                className="btn btn-secondary mt-2"
                disabled={busy}
                onClick={() => run(async () => {
                  const made = await customerLink(orderId, replace);
                  if (made.replaceable) return setReplace(true);
                  if (made.error || !made.path) return setError(made.error ?? "The link could not be made.");
                  const url = `${window.location.origin}${made.path}`;
                  setLink(url);
                  setReplace(false);
                  setBody((b) => b.replaceAll("{link}", url));
                })}
              >
                {busy ? "Getting link" : replace ? "New link" : "Add the customer link"}
              </button>
            </div>
          )}
          {<p className="hidden text-sm text-muted [@media(pointer:fine)]:block">On a computer the messages app may not open. Copy the message and send it from the shop phone.</p>}
          {note && <p role="status" className="text-sm text-ok-strong">{note}</p>}
          {error && <p role="alert" className="text-sm text-bad-strong">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => ref.current?.close()}>Close</button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!body.trim()}
              onClick={async () => {
                await navigator.clipboard.writeText(body);
                setNote("Copied. Paste it into your messages.");
                record(`${title} message copied`);
              }}
            >
              Copy message
            </button>
            <a
              href={smsHref(phone, body, false)}
              aria-disabled={!body.trim() || body.includes("{link}")}
              className={`btn btn-primary ${!body.trim() || body.includes("{link}") ? "pointer-events-none opacity-50" : ""}`}
              onClick={(e) => { e.currentTarget.href = smsHref(phone, body, isIos(navigator.userAgent, navigator.maxTouchPoints)); record(`${title} text opened in the messages app`); setNote("Messages app opened. Check it went, then close this."); }}
            >
              Open messages app
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}

const firstOf = (name: string) => name.trim().split(/\s+/)[0] || "the customer";
