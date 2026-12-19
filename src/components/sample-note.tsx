/** Marks the screens that still show sample data: hatched like an unused bay, so it reads as "not yet real". */
export const SampleNote = () => (
  <p className="no-print mb-5 rounded-lg border-[1.5px] border-dashed border-line-strong bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(21_23_26/0.05)_6px_7px)] px-4 py-2.5 text-sm text-ink-2">
    <b className="font-semibold text-ink">Sample figures.</b> This screen is a preview with made-up data. Nothing here is saved.
  </p>
);
