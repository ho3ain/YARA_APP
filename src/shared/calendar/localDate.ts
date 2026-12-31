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

const DEFAULT_SUBJECT_TIMEZONE = "Asia/Tehran";

/**
 * `YYYY-MM-DD` for an instant in an explicit IANA timezone (the patient's
 * profile timezone, which the backend uses for day buckets). Falls back to
 * the device-local day when `Intl` timeZone support is unavailable.
 */
export function formatDateKeyInZone(
  date: Date,
  timeZone?: string | null,
): string {
  const zone = timeZone || DEFAULT_SUBJECT_TIMEZONE;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date);
    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";
    const key = `${get("year")}-${get("month")}-${get("day")}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) return key;
  } catch {
    // Hermes builds without full ICU timeZone data fall back to device local.
  }
  return formatLocalDateKey(date);
}

/** Today's `YYYY-MM-DD` in the subject's IANA timezone. */
export function todayKeyInZone(
  timeZone?: string | null,
  now: Date = new Date(),
): string {
  return formatDateKeyInZone(now, timeZone);
}

/**
 * Device-local midnight Date for an ISO `YYYY-MM-DD` day key. Used when the
 * week strip must highlight a calendar day derived from the subject's
 * timezone rather than the device's current date.
 */
export function dateFromDayKey(dayKey: string): Date {
  const [year, month, day] = dayKey.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}
