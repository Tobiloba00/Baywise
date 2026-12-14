"use client";

import { useState, useTransition } from "react";
import { stageName } from "@/lib/format";
import type { Stage } from "@/lib/types";
import { moveOrder } from "../../actions";

export function StageSelect({ id, stage, choices }: { id: string; stage: Stage; choices: Stage[] }) {
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm font-bold">
        Stage
        <select
          key={stage}
          defaultValue={stage}
          disabled={saving}
          className="input w-auto font-normal"
          onChange={(e) => {
            const to = e.target.value as Stage;
            startSaving(async () => setError((await moveOrder(id, to)).error ?? ""));
          }}
        >
          {[...new Set([stage, ...choices])].map((s) => <option key={s} value={s}>{stageName[s]}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}
