import { toPersianDigits } from "@/src/utils/digits";

import {
  JALALI_MONTHS,
  JALALI_WEEKDAY_FULL_LABELS,
} from "./calendar.constants";
import { CalendarDateValue, CalendarDayCell } from "./calendar.types";
export type { CalendarDateValue, CalendarDayCell };

type GregorianDate = {
  gy: number;
  gm: number;
  gd: number;
};

type JalaliDate = {
  jy: number;
  jm: number;
  jd: number;
};

function div(a: number, b: number) {
  return Math.floor(a / b);
}

function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy: number;

  if (gy > 1600) {
    jy = 979;
    gy -= 1600;
  } else {
    jy = 0;
    gy -= 621;
  }

  const gy2 = gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    div(gy2 + 3, 4) -
    div(gy2 + 99, 100) +
    div(gy2 + 399, 400) -
    80 +
    gd +
    g_d_m[gm - 1];

  jy += 33 * div(days, 12053);
  days %= 12053;

  jy += 4 * div(days, 1461);
  days %= 1461;

  if (days > 365) {
    jy += div(days - 1, 365);
    days = (days - 1) % 365;
  }

  const jm = days < 186 ? 1 + div(days, 31) : 7 + div(days - 186, 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);

  return { jy, jm, jd };
}

function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDate {
  let gy: number;

  if (jy > 979) {
    gy = 1600;
    jy -= 979;
  } else {
    gy = 621;
  }

  let days =
    365 * jy +
    div(jy, 33) * 8 +
    div((jy % 33) + 3, 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);

  gy += 400 * div(days, 146097);
  days %= 146097;

  if (days > 36524) {
    gy += 100 * div(--days, 36524);
    days %= 36524;

    if (days >= 365) {
      days++;
    }
  }

  gy += 4 * div(days, 1461);
  days %= 1461;

  if (days > 365) {
    gy += div(days - 1, 365);
    days = (days - 1) % 365;
  }

  let gd = days + 1;

  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  let gm = 1;

  for (; gm <= 12 && gd > sal_a[gm]; gm++) {
    gd -= sal_a[gm];
  }

  return { gy, gm, gd };
}

/**
 * Public Gregorian→Jalali conversion — the canonical converter API
 * (Phase 2 consolidation of the former `src/utils/jalaali.ts`).
 */
export function toJalaali(gy: number, gm: number, gd: number): JalaliDate {
  return gregorianToJalali(gy, gm, gd);
}

/**
 * Public Jalali→Gregorian conversion — the canonical converter API
 * (Phase 2 consolidation of the former `src/utils/jalaali.ts`).
 */
export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return jalaliToGregorian(jy, jm, jd);
}

/**
 * Convert a calendar picker value (jalali or gregorian) to an ISO
 * YYYY-MM-DD string in GREGORIAN — the wire format used by the API.
 */
export function calendarDateToIsoDate(
  value: CalendarDateValue,
): string {
  if (value.calendarType === "gregorian") {
    return `${value.year}-${String(value.month).padStart(2, "0")}-${String(
      value.day,
    ).padStart(2, "0")}`;
  }
  const { gy, gm, gd } = jalaliToGregorian(value.year, value.month, value.day);
  return `${gy}-${String(gm).padStart(2, "0")}-${String(gd).padStart(2, "0")}`;
}

/**
 * Convert an ISO YYYY-MM-DD (gregorian) string to a calendar value the
 * Jalali picker can display.
 */
export function isoDateToCalendarDate(
  iso: string,
): CalendarDateValue {
  const [y, m, d] = iso.split("-").map(Number);
  const { jy, jm, jd } = gregorianToJalali(y, m, d);
  return { year: jy, month: jm, day: jd, calendarType: "jalali" };
}

export function getTodayJalaliDate(): CalendarDateValue {
  const today = new Date();
  const { jy, jm, jd } = gregorianToJalali(
    today.getFullYear(),
    today.getMonth() + 1,
    today.getDate(),
  );

  return {
    year: jy,
    month: jm,
    day: jd,
    calendarType: "jalali",
  };
}

export function isSameJalaliDate(
  a?: CalendarDateValue,
  b?: CalendarDateValue,
): boolean {
  if (!a || !b) return false;

  return (
    a.calendarType === "jalali" &&
    b.calendarType === "jalali" &&
    a.year === b.year &&
    a.month === b.month &&
    a.day === b.day
  );
}

export function getJalaliMonthLabel(month: number): string {
  return JALALI_MONTHS.find((item) => item.value === month)?.label ?? "";
}

export function getJalaliMonthLength(year: number, month: number): number {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return isJalaliLeapYear(year) ? 30 : 29;
}

export function isJalaliLeapYear(jy: number): boolean {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];

  let bl = breaks.length;
  let jp = breaks[0];
  let jm = 0;
  let jump = 0;
  let leap = 0;
  let n = 0;

  if (jy < jp || jy >= breaks[bl - 1]) return false;

  for (let i = 1; i < bl; i++) {
    jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    jp = jm;
  }

  n = jy - jp;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }

  leap = (((n + 1) % 33) - 1) % 4;
  if (leap === -1) leap = 4;

  return leap === 0;
}

export function getJalaliWeekdayIndex(
  year: number,
  month: number,
  day: number,
): number {
  const { gy, gm, gd } = jalaliToGregorian(year, month, day);
  const jsDay = new Date(gy, gm - 1, gd).getDay();

  // Saturday = 0 ... Friday = 6
  return (jsDay + 1) % 7;
}

export function getJalaliWeekdayLabel(
  year: number,
  month: number,
  day: number,
): string {
  const index = getJalaliWeekdayIndex(year, month, day);
  return JALALI_WEEKDAY_FULL_LABELS[index];
}

export function formatJalaliHeader(date: CalendarDateValue): string {
  const weekday = getJalaliWeekdayLabel(date.year, date.month, date.day);
  const monthLabel = getJalaliMonthLabel(date.month);
  return `${weekday} ${date.day} ${monthLabel} | ${date.year}`;
}

export function formatJalaliDisplayDate(date?: CalendarDateValue): string {
  if (!date) return "";
  const monthLabel = getJalaliMonthLabel(date.month);
  return `${date.day} ${monthLabel} ${date.year}`;
}

/**
 * A wire date (`YYYY-MM-DD`, or an ISO instant that starts with one) rendered as
 * «۱۲ خرداد ۱۴۰۴» — Persian digits, because every number the user reads in this
 * app is Persian. Unusable input returns `null` instead of a guessed date.
 *
 * No `Date` is constructed from a bare date string (that shifts the day on
 * non-UTC devices); the key is converted as calendar arithmetic only.
 */
export function formatJalaliDayFa(isoDate: string | null | undefined): string | null {
  if (typeof isoDate !== "string") return null;

  const dayKey = isoDate.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) return null;

  const [year, month, day] = dayKey.split("-").map(Number);
  if (![year, month, day].every((value) => Number.isFinite(value))) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const jalali = isoDateToCalendarDate(dayKey);
  return `${toPersianDigits(jalali.day)} ${getJalaliMonthLabel(
    jalali.month,
  )} ${toPersianDigits(jalali.year)}`;
}

/*
✅ نسخه اصلاح شده
همیشه 42 سلول برای تقویم می‌سازد
*/
export function buildJalaliMonthGrid(
  visibleYear: number,
  visibleMonth: number,
  selectedDate?: CalendarDateValue,
): CalendarDayCell[] {
  const daysInMonth = getJalaliMonthLength(visibleYear, visibleMonth);
  const firstDayWeekIndex = getJalaliWeekdayIndex(visibleYear, visibleMonth, 1);

  const today = getTodayJalaliDate();
  const cells: CalendarDayCell[] = [];

  // leading empty cells
  for (let i = 0; i < firstDayWeekIndex; i++) {
    cells.push({
      key: `empty-${visibleYear}-${visibleMonth}-${i}`,
      day: 0,
      isCurrentMonth: false,
      isToday: false,
      isSelected: false,
    });
  }

  // days
  for (let day = 1; day <= daysInMonth; day++) {
    const currentDate: CalendarDateValue = {
      year: visibleYear,
      month: visibleMonth,
      day,
      calendarType: "jalali",
    };

    cells.push({
      key: `day-${visibleYear}-${visibleMonth}-${day}`,
      day,
      isCurrentMonth: true,
      isToday: isSameJalaliDate(currentDate, today),
      isSelected: isSameJalaliDate(currentDate, selectedDate),
    });
  }

  // fill to 42 cells
  while (cells.length < 42) {
    cells.push({
      key: `tail-${visibleYear}-${visibleMonth}-${cells.length}`,
      day: 0,
      isCurrentMonth: false,
      isToday: false,
      isSelected: false,
    });
  }

  return cells;
}

export function createJalaliDate(
  year: number,
  month: number,
  day: number,
): CalendarDateValue {
  return {
    year,
    month,
    day,
    calendarType: "jalali",
  };
}

export function clampJalaliDay(
  year: number,
  month: number,
  day: number,
): number {
  const maxDay = getJalaliMonthLength(year, month);
  return Math.min(day, maxDay);
}

export function getJalaliYearOptions(
  centerYear: number,
  rangeBefore = 10,
  rangeAfter = 10,
) {
  const start = centerYear - rangeBefore;
  const end = centerYear + rangeAfter;

  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
}
