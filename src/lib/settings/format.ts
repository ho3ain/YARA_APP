import type { ClockFormat, HeightUnit, WeightUnit } from "./types";

/**
 * Formatting that settings actually change.
 *
 * These helpers exist so clock-format and unit preferences are not decoration:
 * every list, detail sheet and message that shows a time or a measurement goes
 * through here. `formatClockTime` is deliberately strict about the `device`
 * case — the caller passes the OS 24-hour setting it read at the boundary,
 * because a library cannot know it.
 */
export function formatClockTime(
  value: string | number | Date,
  options: { clockFormat: ClockFormat; deviceIs24Hour?: boolean },
): { time: string; period: string | null } {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return { time: "—", period: null };

  const use24 =
    options.clockFormat === "24h"
      ? true
      : options.clockFormat === "12h"
        ? false
        : options.deviceIs24Hour ?? true;

  const hour24 = date.getHours();
  const hour = use24 ? hour24 : hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const time = `${String(hour).padStart(2, "0")}:${minutes}`;

  return {
    time,
    period: use24 ? null : hour24 < 12 ? "ب.ظ" : "ظ.ظ",
  };
}

/**
 * What the device itself wants for a clock.
 *
 * Deliberately probed through `Intl` rather than assumed: RN gives no JS-readable
 * copy of Android's per-app "use 24-hour clock" switch, and hard-coding `true`
 * would quietly override the account setting on every 12-hour device. This reads
 * the locale default, which is the closest honest answer — and when the user
 * picks 12h/24h in Preferences explicitly, that choice wins and this is not
 * consulted at all.
 */
export function deviceIs24Hour(date: Date = new Date()): boolean {
  try {
    const parts = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).formatToParts(
      new Date(date.getFullYear(), date.getMonth(), date.getDate(), 21, 0),
    );
    return !parts.some((part) => part.type === "dayPeriod");
  } catch {
    return true;
  }
}

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

/**
 * Settings copy is Persian, and Persian copy with Latin digits is what makes a
 * screen look half-translated. Every number a settings row renders goes through
 * here (counts, quotas, timeouts) so the digits match the words around them.
 */
export function toPersianDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)]);
}

const KG_TO_LB = 2.2046226218;
const CM_TO_IN = 0.3937007874;

export function formatWeight(kg: number, unit: WeightUnit): string {
  if (!Number.isFinite(kg)) return "—";
  return unit === "lb"
    ? `${(kg * KG_TO_LB).toFixed(1)} lb`
    : `${kg.toFixed(1)} کیلوگرم`;
}

export function formatHeight(cm: number, unit: HeightUnit): string {
  if (!Number.isFinite(cm) || cm <= 0) return "—";
  if (unit === "cm") return `${Math.round(cm)} سانتی‌متر`;
  const totalInches = cm * CM_TO_IN;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches - feet * 12);
  return `${feet}'${inches}"`;
}

/** Which timestamp a record counts against — read from the account, not guessed. */
export function selectRecordedAt<T extends { scheduled_at?: string; created_at?: string; taken_at?: string }>(
  record: T,
  policy: "scheduled" | "actual",
): string | undefined {
  if (policy === "actual") return record.taken_at ?? record.created_at ?? record.scheduled_at;
  return record.scheduled_at ?? record.taken_at ?? record.created_at;
}
