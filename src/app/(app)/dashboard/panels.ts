// What can sit on the Today screen. Each person chooses which to show and in what order.

export const panelList = [
  { key: "kpis", label: "Totals: open, waiting, ready, late", wide: true, desk: false },
  { key: "bays", label: "The bays", wide: true, desk: true },
  { key: "attention", label: "Needs your attention", wide: false, desk: false },
  { key: "promised", label: "Promised today", wide: false, desk: false },
  { key: "appointments", label: "Appointments today", wide: false, desk: true },
  { key: "stages", label: "Cars by stage", wide: false, desk: false },
  { key: "lowstock", label: "Parts running low", wide: false, desk: true },
] as const;

type Layout = { order?: string[]; hidden?: string[] };

/** The panels this person may see, in their chosen order, plus which ones they hid. */
export function todayPanels(desk: boolean, prefs: Record<string, unknown>) {
  const saved = (prefs.today ?? {}) as Layout;
  const allowed = panelList.filter((p) => desk || !p.desk);
  const order = [...(saved.order ?? []).filter((k) => allowed.some((p) => p.key === k)), ...allowed.map((p) => p.key).filter((k) => !(saved.order ?? []).includes(k))];
  // A lean Today by default: the bays live on the job board and the stage chart is one tap away in Customize.
  const hiddenKeys = (saved.hidden ?? ["bays", "stages"]).filter((k) => allowed.some((p) => p.key === k));
  const all = order.map((k) => allowed.find((p) => p.key === k)!);
  return { all, hiddenKeys, visible: all.filter((p) => !hiddenKeys.includes(p.key)) };
}
