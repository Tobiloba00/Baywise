/** An instant as the shop's wall clock reads it: "YYYY-MM-DDTHH:mm". */
export function wallClock(at: Date | string, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date(at))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** The UTC instant at which a calendar day starts on the shop's wall clock. */
export function wallClockToUtc(day: string, timeZone: string) {
  const guess = new Date(`${day}T00:00:00Z`);
  const shown = wallClock(guess, timeZone);
  const offset = new Date(`${shown}:00Z`).getTime() - guess.getTime();
  return new Date(guess.getTime() - offset);
}
