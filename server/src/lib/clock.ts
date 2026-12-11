/** One clock for the whole server so tests can travel in time. */
let offsetMs = 0;

export const clock = {
  now: () => new Date(Date.now() + offsetMs),
  /** Local calendar day as YYYY-MM-DD. */
  today: () => toDay(clock.now()),
  /** Test helper: shift time by whole days. */
  travelDays: (days: number) => { offsetMs += days * 86_400_000; },
  /** Test helper: shift time by milliseconds. */
  travelMs: (ms: number) => { offsetMs += ms; },
  reset: () => { offsetMs = 0; },
};

export function toDay(d: Date): string {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Shift a date by whole local calendar days without skipping/duplicating across DST transitions. */
export function shiftLocalDays(d: Date, days: number): Date {
  const out = new Date(d);
  out.setDate(out.getDate() + days);
  return out;
}
