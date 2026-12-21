"use client";

import { useEffect } from "react";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const label = (el: Control) => {
  const text = el.closest("label")?.firstChild?.textContent?.trim() || el.getAttribute("aria-label") || "this";
  return text.replace(/\s*\(.*\)$/, "");
};

/** The words for a failed check, in plain language instead of the browser's own bubble. */
function messageFor(el: Control): string {
  const v = el.validity;
  const name = label(el).toLowerCase();
  if (v.customError) return el.validationMessage;
  if (v.valueMissing) return el instanceof HTMLSelectElement ? `Choose ${name}.` : `Enter ${name}.`;
  if (v.typeMismatch) return el.type === "email" ? "Enter an email like name@example.com." : "Enter a valid value.";
  if (v.patternMismatch) return el.title || "Check the format.";
  if (v.tooShort) return `Use at least ${el.getAttribute("minlength")} characters.`;
  if (v.tooLong) return `Use at most ${el.getAttribute("maxlength")} characters.`;
  if (v.rangeUnderflow) return `Enter ${el.getAttribute("min")} or more.`;
  if (v.rangeOverflow) return `Enter ${el.getAttribute("max")} or less.`;
  if (v.stepMismatch || v.badInput) return "Enter a whole number.";
  return el.validationMessage || "Check this field.";
}

const slot = (el: Control) => el.closest("label")?.querySelector<HTMLElement>(":scope > .field-error") ?? el.parentElement?.querySelector<HTMLElement>(":scope > .field-error") ?? null;

function clear(el: Control) {
  slot(el)?.remove();
  el.removeAttribute("aria-invalid");
  el.removeAttribute("aria-describedby");
}

/**
 * Replaces the browser's validation bubbles with a message under each field.
 * It listens once for the whole app; the first field with a problem gets focus.
 */
export function FieldErrors() {
  useEffect(() => {
    let count = 0;
    const onInvalid = (event: Event) => {
      const el = event.target as Control;
      if (!(el instanceof HTMLElement) || !("validity" in el)) return;
      event.preventDefault(); // no browser bubble
      clear(el);
      const id = `err-${++count}`;
      const note = document.createElement("span");
      note.id = id;
      note.className = "field-error";
      note.setAttribute("role", "alert");
      note.textContent = messageFor(el);
      (el.closest("label") ?? el.parentElement ?? el).appendChild(note);
      note.dataset.for = el.id || "";
      el.setAttribute("aria-invalid", "true");
      el.setAttribute("aria-describedby", id);
      // Invalid events arrive in document order, so the first one gets the focus.
      const form = el.form;
      if (form && !form.dataset.focused) {
        form.dataset.focused = "1";
        el.focus({ preventScroll: false });
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        setTimeout(() => delete form.dataset.focused, 0);
      }
    };
    const onInput = (event: Event) => {
      const el = event.target as Control;
      if (el instanceof HTMLElement && el.getAttribute("aria-invalid")) {
        if (el.validity?.valid) clear(el);
      }
    };
    document.addEventListener("invalid", onInvalid, true);
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    return () => {
      document.removeEventListener("invalid", onInvalid, true);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
    };
  }, []);
  return null;
}
