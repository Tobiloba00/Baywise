"use client";

import { Download } from "lucide-react";

/** Opens the browser's print dialog, where "Save as PDF" downloads the history. The file is named after the car. */
export function PrintButton({ name }: { name: string }) {
  return (
    <button type="button" className="btn btn-secondary" onClick={() => { const before = document.title; document.title = name; window.print(); document.title = before; }}>
      <Download size={16} aria-hidden="true" />Download this car&rsquo;s history
    </button>
  );
}
