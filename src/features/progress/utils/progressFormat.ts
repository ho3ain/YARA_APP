/**
 * Pure display helpers for the Progress dashboard.
 *
 * The backend sends `day_key` / `month_key` (subject-local, gregorian) plus an
 * already-formatted local `HH:mm`. Everything Jalali here is therefore a
 * *presentation* conversion of a key the backend produced — no health data is
 * recomputed, and no `Date` is ever built from a bare date string (that would
 * shift the day on non-UTC devices).
 */

import {
  getJalaliMonthLabel,
  getJalaliWeekdayLabel,
  isoDateToCalendarDate,
} from "@/src/shared/calendar/jalaliDate";
import { padPersian, toPersianDigits } from "@/src/utils/digits";
import type {
  ProgressChart,
  ProgressFieldTone,
  ProgressMonthInfo,
  ProgressTimeRange,
} from "@/src/lib/api/endpoints/progress";

export type ToneKey = "success" | "error" | "warning" | "info" | "neutral";

export type DayHeading = {
  /** e.g. «شنبه» */
  weekday: string;
  /** e.g. «۱۲/۲/۱۳۹۹» — day/month/full Jalali year, Persian digits. */
  date: string;
  /** e.g. «شنبه ۱۲/۲/۱۳۹۹» — one-line day label for the history list. */
  fullLabel: string;
  /** Full Jalali date for accessibility labels: «شنبه ۸ مرداد ۱۴۰۵». */
  accessible: string;
  /** «امروز» / «دیروز» / «فردا», null for any other day. */
  relative: string | null;
  isToday: boolean;
};

function jalaliParts(dayKey: string) {
  const value = isoDateToCalendarDate(dayKey);
  return {
    year: value.year,
    month: value.month,
    day: value.day,
    weekday: getJalaliWeekdayLabel(value.year, value.month, value.day),
    monthName: getJalaliMonthLabel(value.month),
  };
}

function localDayKey(offsetDays = 0): string {
  const now = new Date();
  const date = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offsetDays,
  );
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/**
 * Header for one day group. `day_key` is the subject-local calendar date the
 * backend grouped by, so "today" is compared as a plain key, never as an
 * instant.
 */
export function buildDayHeading(dayKey: string): DayHeading {
  const parts = jalaliParts(dayKey);
  // Persian digits, like every other number the user reads (`formatMonthLabelFa`
  // and the PDF header do the same); the raw latin key stays available as
  // `day_key` for anything that needs to round-trip to the API.
  const date = `${toPersianDigits(parts.day)}/${toPersianDigits(parts.month)}/${toPersianDigits(
    parts.year,
  )}`;
  const accessible = `${parts.weekday} ${toPersianDigits(parts.day)} ${parts.monthName} ${toPersianDigits(
    parts.year,
  )}`;

  const today = localDayKey();
  let relative: string | null = null;
  if (dayKey === today) relative = "امروز";
  else if (dayKey === localDayKey(-1)) relative = "دیروز";
  else if (dayKey === localDayKey(1)) relative = "فردا";

  return {
    weekday: parts.weekday,
    date,
    fullLabel: `${parts.weekday} ${date}`,
    accessible,
    relative,
    isToday: dayKey === today,
  };
}

/**
 * Short Jalali day label — «۱۲ آذر» (day + month name, Persian digits).
 * Used above the single-record circle and as the records-list day header,
 * where the full weekday/year row read as clutter (owner feedback).
 */
export function buildShortDayLabelFa(dayKey: string): string {
  const parts = jalaliParts(dayKey);
  return `${toPersianDigits(parts.day)} ${parts.monthName}`;
}

/** «۰۸:۳۰» from the backend's local "HH:mm". Invalid input renders as-is. */
export function formatPersianClock(time: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  if (!match) return time ?? "";
  return `${padPersian(Number(match[1]))}:${padPersian(Number(match[2]))}`;
}

const PERSIAN_UNIT_WORDS: Record<string, string> = {
  tablet: "قرص",
  tablets: "قرص",
  capsule: "کپسول",
  capsules: "کپسول",
  sachet: "ساشه",
  drop: "قطره",
  drops: "قطره",
  ml: "میلی‌لیتر",
  cc: "میلی‌لیتر",
  mg: "میلی‌گرم",
  mcg: "میکروگرم",
  g: "گرم",
  iu: "واحد بین‌المللی",
  suppository: "شیاف",
  puff: "پاف",
  spray: "اسپری",
  ampoule: "آمپول",
  vial: "ویال",
  gel: "ژل",
  cream: "کرم",
  ointment: "پماد",
  patch: "پچ",
  unit: "واحد",
  units: "واحد",
};

/** Persian form word matching the treatment hub's unit vocabulary. */
export function persianDosageFormWord(form?: string | null): string | null {
  const raw = (form ?? "").trim();
  if (!raw) return null;
  const key = raw.toLowerCase();
  if (PERSIAN_UNIT_WORDS[key]) return PERSIAN_UNIT_WORDS[key];
  if (/[آ-ی]/.test(raw)) return raw;
  if (key.includes("inject") || key.includes("vial") || key.includes("ampoule")) {
    return "ویال";
  }
  if (key.includes("tablet")) return "قرص";
  if (key.includes("capsule")) return "کپسول";
  if (key.includes("drop")) return "قطره";
  if (key.includes("syrup") || key.includes("suspension")) return "میلی‌لیتر";
  return null;
}

/**
 * Dose / injection amount in the same Persian wording as the treatment hub:
 * Persian digits and Persian unit names. A bare amount with no known form
 * stays bare digits — a unit word is never invented. Never invents an
 * amount when the value is missing.
 */
export function formatPersianDoseFa(
  value?: string | null,
  dosageForm?: string | null,
): string | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const formWord = persianDosageFormWord(dosageForm);

  // Replace standalone Latin unit codes (`10 ml`, `20 IU`, `2 tablet`).
  const withPersianUnits = raw.replace(
    /\b(\d+(?:\.\d+)?)\s*(tablets?|capsules?|sachet|drops?|ml|cc|mg|mcg|g|iu|suppository|puff|spray|ampoule|vial|gel|cream|ointment|patch|units?)\b/gi,
    (_match, amount: string, unit: string) =>
      `${toPersianDigits(amount)} ${PERSIAN_UNIT_WORDS[unit.toLowerCase()] ?? unit}`,
  );

  const persian = toPersianDigits(withPersianUnits);
  if (/^[\d۰-۹]+(?:\.[\d۰-۹]+)?$/.test(persian)) {
    // Bare amount with no known form: digits only — never invent a unit
    // word («واحد») the backend never sent.
    return formWord ? `${persian} ${formWord}` : persian;
  }
  return persian;
}

/**
 * Persian/Jalali label for a gregorian `YYYY-MM` month key, using the same rule
 * as the backend PDF title (`formatMonthLabel`), so the export picker and the
 * emailed report never disagree about which month they name.
 */
export function formatMonthLabelFa(monthKey: string): string {
  const parts = jalaliParts(`${monthKey}-01`);
  return `${parts.monthName} ${toPersianDigits(parts.year)}`;
}

export type MonthOption = {
  month_key: string;
  /** Jalali month name, e.g. «مرداد ۱۴۰۵». */
  label: string;
  event_count: number;
  by_tab: Record<string, number>;
  /** «داروها: ۱۲ · اندازه‌گیری‌ها: ۳» for the picker row. */
  byTabLine: string;
  selectable: boolean;
  disabledReason?: string;
};

/**
 * Built from `available_months` only: a month the backend does not report is
 * never offered, and a reported-but-empty month is shown disabled (the server
 * rejects an empty month with 400 PROGRESS_MONTH_EMPTY).
 */
export function buildMonthOptions(months: ProgressMonthInfo[]): MonthOption[] {
  return months.map((month) => {
    const selectable = month.has_data && month.event_count > 0;
    return {
      month_key: month.month_key,
      label: formatMonthLabelFa(month.month_key),
      event_count: month.event_count,
      by_tab: month.by_tab ?? {},
      byTabLine: describeByTab(month.by_tab ?? {}),
      selectable,
      disabledReason: selectable ? undefined : "این ماه داده‌ای برای ارسال ندارد",
    };
  });
}

/** Tab-by-tab breakdown, ordered like the dashboard tabs, in Persian digits. */
function describeByTab(byTab: Record<string, number>): string {
  const order = ["medications", "measurements", "activities", "symptoms"] as const;
  const labels: Record<string, string> = {
    medications: "داروها",
    measurements: "اندازه‌گیری‌ها",
    activities: "فعالیت‌ها",
    symptoms: "علائم و حال",
  };
  const keys = [
    ...order.filter((tab) => typeof byTab[tab] === "number"),
    ...Object.keys(byTab).filter((tab) => !(order as readonly string[]).includes(tab)),
  ];
  return keys
    .map((tab) => `${labels[tab] ?? tab}: ${toPersianDigits(byTab[tab])}`)
    .join(" · ");
}

export const PROGRESS_RANGE_LABELS: Record<ProgressTimeRange, string> = {
  last_7_days: "۷ روز اخیر",
  last_30_days: "۳۰ روز اخیر",
  last_3_months: "۳ ماه اخیر",
  last_6_months: "۶ ماه اخیر",
  last_12_months: "۱۲ ماه اخیر",
  month: "یک ماه مشخص",
  custom: "بازه دلخواه",
};

export function progressRangeLabel(range: ProgressTimeRange | string): string {
  return (
    PROGRESS_RANGE_LABELS[range as ProgressTimeRange] ?? String(range ?? "—")
  );
}

/** Footer of a chart card: the window the points actually cover. */
export function buildWindowLabel(chart: ProgressChart): string {
  const keys = (chart.series ?? [])
    .flatMap((series) => series.points)
    .map((point) => point.day_key)
    .filter(Boolean)
    .sort();
  if (!keys.length) return "";
  if (keys.length === 1 || keys[0] === keys[keys.length - 1]) {
    return buildDayHeading(keys[0]).accessible;
  }
  return `${buildDayHeading(keys[0]).date} تا ${buildDayHeading(keys[keys.length - 1]).date}`;
}

export function toneToStatusKey(tone: ProgressFieldTone | undefined): ToneKey {
  switch (tone) {
    case "positive":
      return "success";
    case "danger":
      return "error";
    case "warning":
      return "warning";
    case "info":
      return "info";
    default:
      return "neutral";
  }
}

/**
 * A chart is drawn only when it has a drawable series; otherwise the card
 * renders its summary text instead (an unsupported visual is never faked).
 */
export function chartIsDrawable(chart: ProgressChart): boolean {
  if (chart.empty) return false;
  if (chart.type === "distribution") return (chart.values?.length ?? 0) > 0;
  if (chart.type === "progress") {
    return typeof chart.summary?.value === "number" && Number.isFinite(chart.summary.value);
  }
  return (chart.series ?? []).some((series) =>
    series.points.some(
      (point) => typeof point.value === "number" && Number.isFinite(point.value),
    ),
  );
}

export function formatSummaryValue(
  value: number | null | undefined,
  unit?: string | null,
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const rounded = Math.abs(value % 1) < 0.005 ? value : Number(value.toFixed(2));
  const digits = Number.isInteger(rounded)
    ? toPersianDigits(rounded)
    : toPersianDigits(rounded.toFixed(2));
  return unit ? `${digits} ${unit}` : digits;
}

/** Countdown copy for a share code ("code valid for …"). */
export function formatCountdownFa(
  expiresAtIso: string,
  nowMs = Date.now(),
): string {
  const expires = Date.parse(expiresAtIso);
  if (Number.isNaN(expires)) return "نامشخص";
  const totalSeconds = Math.floor((expires - nowMs) / 1000);
  if (totalSeconds <= 0) return "منقضی شده";
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    return `${toPersianDigits(hours)} ساعت و ${toPersianDigits(minutes % 60)} دقیقه`;
  }
  return `${padPersian(minutes)}:${padPersian(seconds)}`;
}
