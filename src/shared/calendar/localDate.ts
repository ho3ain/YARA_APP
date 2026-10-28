/**
 * Device-local `YYYY-MM-DD` for a Date.
 *
 * Never derive a calendar day for the user-visible schedule from
 * `Date.prototype.toISOString()`: local midnight in a positive-offset
 * timezone (for example Asia/Tehran) is still the previous UTC day, so
 * `toISOString().split("T")[0]` asks the backend for the day before the
 * one on screen. Calendar-day boundaries must be read from the local
 * year/month/day components.
 */
export function formatLocalDateKey(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, "0"),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Today's device-local `YYYY-MM-DD`. */
export function localTodayKey(now: Date = new Date()): string {
  return formatLocalDateKey(now);
}
