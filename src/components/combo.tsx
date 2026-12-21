"use client";

import { useEffect, useId, useRef, useState } from "react";
import { rank } from "@/lib/suggest";

export type Choice = { value: string; label: string };

/**
 * A text box that suggests as you type. Free text is fine unless `strict`, where the person must pick
 * from the list and the picked value (for example an id) is what gets submitted.
 */
export function Combo({ name, options, defaultValue = "", placeholder, required, strict = false, onText, autoComplete = "off", transform }: {
  name: string;
  options: (string | Choice)[];
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  strict?: boolean;
  onText?: (text: string) => void;
  autoComplete?: string;
  transform?: "upper";
}) {
  const choices: Choice[] = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const startLabel = choices.find((c) => c.value === defaultValue)?.label ?? (strict ? "" : defaultValue);
  const [text, setText] = useState(startLabel);
  const [picked, setPicked] = useState(strict ? defaultValue : "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const shown = rank(choices, text);
  // Hide the list when what was typed is already the only match.
  const list = open && shown.length > 0 && !(shown.length === 1 && shown[0].label === text) ? shown : [];

  useEffect(() => {
    if (!strict || !input.current) return;
    const ok = !text || choices.some((c) => c.label.toLowerCase() === text.trim().toLowerCase());
    input.current.setCustomValidity(ok ? "" : "Choose one from the list.");
  });

  function choose(c: Choice) {
    setText(c.label);
    setPicked(c.value);
    onText?.(c.label);
    setOpen(false);
  }

  function settle() {
    // Tidy the case when what was typed is a known entry ("toyota" becomes "Toyota").
    const exact = choices.find((c) => c.label.toLowerCase() === text.trim().toLowerCase());
    if (exact) {
      setText(exact.label);
      setPicked(exact.value);
      onText?.(exact.label);
    } else if (strict) setPicked("");
    setOpen(false);
  }

  return (
    <div className="relative">
      <input
        ref={input}
        name={strict ? undefined : name}
        value={text}
        onChange={(e) => {
          const next = transform === "upper" ? e.target.value.toUpperCase() : e.target.value;
          setText(next);
          setActive(0);
          setOpen(true);
          if (strict) setPicked("");
          onText?.(next);
        }}
        onFocus={() => setOpen(true)}
        onBlur={settle}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, Math.max(list.length - 1, 0))); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter" && list.length) { e.preventDefault(); choose(list[active] ?? list[0]); }
          else if (e.key === "Escape" && open) { e.stopPropagation(); e.preventDefault(); setOpen(false); }
        }}
        role="combobox"
        aria-expanded={list.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={list.length ? `${id}-${active}` : undefined}
        autoComplete={autoComplete}
        placeholder={placeholder}
        required={required}
        className="input"
      />
      {strict && <input type="hidden" name={name} value={picked} />}
      {list.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-auto rounded-lg border border-line-strong bg-surface p-1 shadow-float">
          {list.map((c, i) => (
            <li
              key={c.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); choose(c); }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-md px-3 py-2 text-sm ${i === active ? "bg-sunken font-medium" : ""}`}
            >
              {c.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
