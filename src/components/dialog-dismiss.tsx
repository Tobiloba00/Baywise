"use client";

import { useEffect } from "react";

/** Every dialog in the app closes when you tap the dimmed space around it, as well as with Escape or Close. */
export function DialogDismiss() {
  useEffect(() => {
    let downOutside = false;
    const outside = (e: PointerEvent | MouseEvent, d: HTMLDialogElement) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    // Only a press that starts and ends outside counts, so dragging out of a text field does not close it.
    const down = (e: PointerEvent) => { const d = e.target; downOutside = d instanceof HTMLDialogElement && d.open && outside(e, d); };
    const click = (e: MouseEvent) => {
      const d = e.target;
      if (d instanceof HTMLDialogElement && d.open && downOutside && outside(e, d)) d.close();
      downOutside = false;
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("click", click, true);
    return () => { document.removeEventListener("pointerdown", down, true); document.removeEventListener("click", click, true); };
  }, []);
  return null;
}
