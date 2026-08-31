import { toLatinDigits as digitsToLatin } from "@/src/utils/digits";
import type { TimeValue } from "@/src/features/treatment/types/timePicker";
import {
  formatTimeValue,
  normalizeHour,
  normalizeMinute,
} from "@/src/features/treatment/utils/timePicker";

/**
 * "HH:mm" (24-hour) ⇄ {@link TimeValue}.
 *
 * The wire format is what the backend stores, so this is the only conversion
 * point. Parsing is deliberately tolerant — Persian/Arabic digits, a full-width
 * colon, a missing minute part — but every result is a *valid* time: the old
 * parser produced `NaN` minutes and a `24:00` string, which then reached the
 * schedule payload and rendered as «NaN:NaN».
 */

/** Latin digits, keeping separators (Persian «۱۳:۳۰» → "13:30"). */
export function toLatinDigits(text: string): string {
  return digitsToLatin(String(text ?? "")).replace(/：/g, ":").trim();
}

/** `TimeValue` → canonical `"HH:mm"`. */
export function timeValueToString(value: TimeValue): string {
  return formatTimeValue(value);
}

/** Canonical `"HH:mm"` for a `TimeValue` already normalized/clamped. */
export function toCanonicalTimeString(value: TimeValue): string {
  return formatTimeValue(value);
}

/** `"HH:mm"` → `TimeValue`; `null` when the string holds no time at all. */
export function parseTimeOrNull(time?: string | null): TimeValue | null {
  if (!time) return null;
  const cleaned = toLatinDigits(time);
  if (!cleaned) return null;

  // "24:00" is a real-world way of writing midnight; fold it, don't clamp it.
  const folded = cleaned === "24:00" || cleaned === "24" ? "00:00" : cleaned;
  const [rawHour, rawMinute, ...rest] = folded.split(":");
  if (rest.length > 0) return null;
  if (rawHour === undefined || rawHour === "" || !/^\d{1,2}$/.test(rawHour)) return null;

  if (rawMinute === undefined) {
    // A bare "8" in a 24-hour field means 08:00.
    return { hour: normalizeHour(Number(rawHour)), minute: 0 };
  }
  if (!/^\d{1,2}$/.test(rawMinute)) return null;

  return {
    hour: normalizeHour(Number(rawHour)),
    minute: normalizeMinute(Number(rawMinute)),
  };
}

/** Always-safe variant for form defaults. */
export function stringToTimeValue(time?: string | null): TimeValue {
  return parseTimeOrNull(time) ?? { hour: 8, minute: 0 };
}

/** `true` only for a string that is already exactly the canonical form. */
export function isValidTimeString(time?: string | null): boolean {
  const cleaned = toLatinDigits(time ?? "");
  if (!/^\d{1,2}:\d{1,2}$/.test(cleaned)) return false;
  return formatTimeValue(parseTimeOrNull(cleaned) ?? { hour: 0, minute: 0 }) ===
    `${cleaned.split(":")[0].padStart(2, "0")}:${cleaned.split(":")[1].padStart(2, "0")}`;
}

/** Minutes since midnight for a `"HH:mm"` string (0 when unparseable). */
export function timeToMinutes(time?: string | null): number {
  const parsed = parseTimeOrNull(time);
  return parsed ? parsed.hour * 60 + parsed.minute : 0;
}

export function minutesToTime(totalMinutes: number): string {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return formatTimeValue({ hour: Math.floor(wrapped / 60), minute: wrapped % 60 });
}

/**
 * A sensible default for a newly added dose time: the device's current time
 * rounded up to the next quarter hour, or — when that slot is already taken —
 * the next free slot at three-hour spacing. Pressing "add" repeatedly used to
 * push a hardcoded `08:00` for every row, which produced duplicate times and an
 * out-of-order schedule.
 */
export function nextDefaultTime(existing: string[] = []): string {
  const now = new Date();
  const roundedUp = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15;
  let candidate = roundedUp % 1440;
  const taken = new Set(existing.map((entry) => timeToMinutes(entry)));
  for (let attempt = 0; attempt < 96 && taken.has(candidate); attempt += 1) {
    candidate = (candidate + 180) % 1440;
  }
  return minutesToTime(candidate);
}
