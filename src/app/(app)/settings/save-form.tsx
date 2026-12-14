"use client";

import { useState } from "react";

export function SaveForm({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState(false);
  return (
    <form className="p-4" onSubmit={(e) => { e.preventDefault(); setSaved(true); }} onChange={() => setSaved(false)}>
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary">Save changes</button>
        {saved && <p role="status" className="text-sm text-muted">This is sample data, so nothing was saved.</p>}
      </div>
    </form>
  );
}
