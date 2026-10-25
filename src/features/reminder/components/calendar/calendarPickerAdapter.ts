import type { DateType } from "react-native-ui-datepicker";

import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import {
  calendarDateToIsoDate,
  createJalaliDate,
  getJalaliMonthLength,
  getTodayJalaliDate,
  isoDateToCalendarDate,
  toJalaali,
} from "@/src/shared/calendar/jalaliDate";

/**
 * Boundary between the app's canonical calendar value and
 * `react-native-ui-datepicker`.
 *
 * The app's date contract stays exactly what it was before the migration:
 * callers own a `CalendarDateValue`, and the picker confirms a Jalali
 * `CalendarDateValue`. Conversion to the library's `Date` happens only here,
 * through the project's parity-tested `shared/calendar` converter — never by
 * handing the library a Jalali-looking string and hoping it parses it as the
 * right calendar.
 *
 * Timezone rule: a picker value is a calendar *day*, not an instant. The app
 * converts it to its Gregorian day key as pure calendar arithmetic, then
 * builds a **local noon** `Date` for that Gregorian day. Local noon cannot be
 * shifted into a neighbouring day by UTC conversion or DST, and the value
 * coming back is read with local `getFullYear/getMonth/getDate` only — never
 * `toISOString()` on a local midnight. No time-of-day crosses this boundary,
 * so the separate time picker value can never be overwritten here.
 */

const GREGORIAN_MONTH_LENGTHS = [
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
];

function isGregorianLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

function getGregorianMonthLength(year: number, month: number): number {
  if (month === 2) return isGregorianLeapYear(year) ? 29 : 28;
  return GREGORIAN_MONTH_LENGTHS[month - 1] ?? 0;
}

/**
 * A value is usable only when every field is an integer and the day exists in
 * its own calendar (e.g. 30 Esfand only in a leap year). Anything else —
 * NaN fields from a corrupt ISO string, month 13, day 32 — is rejected here
 * instead of being rolled over into a different real date by `Date`.
 */
export function isValidCalendarDateValue(
  value: CalendarDateValue | null | undefined,
): value is CalendarDateValue {
  if (!value) return false;

  const { year, month, day, calendarType } = value;
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1) return false;

  if (calendarType === "jalali") {
    return day <= getJalaliMonthLength(year, month);
  }
  if (calendarType === "gregorian") {
    return day <= getGregorianMonthLength(year, month);
  }
  return false;
}

/**
 * The draft a picker session starts from.
 *
 *  - no value → today (the previous picker's documented-in-code default; the
 *    date is only *highlighted*, nothing is emitted until «تأیید»)
 *  - a valid value → the same absolute day, normalized to the Jalali value
 *    `onConfirm` has always emitted (a Gregorian input therefore keeps its
 *    real calendar day instead of having its numbers read as Jalali)
 *  - a present but invalid value → `null`: the picker opens unselected on
 *    the current month and «تأیید» stays disabled until the user picks a
 *    real day. An invalid date is never silently replaced with today.
 */
export function getInitialCalendarPickerDraft(
  value: CalendarDateValue | null | undefined,
): CalendarDateValue | null {
  if (value == null) return getTodayJalaliDate();
  if (!isValidCalendarDateValue(value)) return null;
  return isoDateToCalendarDate(calendarDateToIsoDate(value));
}

/** Canonical app value → the local-noon `Date` the library displays. */
export function calendarDateValueToPickerDate(
  value: CalendarDateValue | null | undefined,
): Date | undefined {
  if (!isValidCalendarDateValue(value)) return undefined;

  const [gy, gm, gd] = calendarDateToIsoDate(value).split("-").map(Number);
  if (!Number.isInteger(gy) || !Number.isInteger(gm) || !Number.isInteger(gd)) {
    return undefined;
  }

  // `setFullYear` (not the `Date(year, …)` constructor) so years 0–99 are
  // taken literally instead of being mapped onto 1900–1999.
  const date = new Date(0);
  date.setFullYear(gy, gm - 1, gd);
  date.setHours(12, 0, 0, 0);

  if (
    date.getFullYear() !== gy ||
    date.getMonth() + 1 !== gm ||
    date.getDate() !== gd
  ) {
    return undefined;
  }
  return date;
}

function toJsDate(value: DateType): Date | null {
  if (value instanceof Date) return value;
  // The library's single-mode change payload is a JS `Date` (it converts its
  // internal Dayjs with `.toDate()`); accepting a Dayjs-like value here keeps
  // the boundary safe without importing the library's transitive `dayjs`.
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    const date: unknown = value.toDate();
    return date instanceof Date ? date : null;
  }
  return null;
}

/**
 * Library selection → canonical Jalali app value.
 *
 * Only the local calendar components of the returned instant are read, then
 * the project's own converter produces the Jalali day. Unusable payloads
 * return `null` so the caller keeps its previous draft instead of inventing
 * a date.
 */
export function pickerDateToCalendarDateValue(
  value: DateType,
): CalendarDateValue | null {
  const date = toJsDate(value);
  if (!date || Number.isNaN(date.getTime())) return null;

  const { jy, jm, jd } = toJalaali(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
  );
  return createJalaliDate(jy, jm, jd);
}
