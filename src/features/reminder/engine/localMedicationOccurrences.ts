/**
 * Deterministic on-device occurrence engine for medication plans that have
 * been durably saved locally but have not necessarily reached the backend.
 *
 * This is intentionally the App's single local recurrence implementation.
 * Its input is the exact MedicationSchedulePreviewRequest sent to the
 * backend, and its semantics mirror the backend's canonical mapping:
 *
 *   - once/twice/multiple-times daily: every configured wall-clock time;
 *   - specific days: configured ISO weekdays (Monday=1 .. Sunday=7);
 *   - cyclic: independent ON/OFF phases anchored at start_date;
 *   - interval: one explicit anchor (start_date + the sole configured time),
 *     then hour/day/month steps. Monthly steps are always calculated from
 *     the original anchor, so Jan 31 -> Feb 28 -> Mar 31 (never Mar 28).
 *
 * Wall-clock times are interpreted in the supplied IANA timezone and
 * returned as UTC instants. Generation is always range-bounded.
 */
import type { MedicationSchedulePreviewRequest } from "./medicationPlanMapper";

export interface LocalOccurrenceOptions {
  /** Hard result cap; generation stops as soon as it is reached. */
  limit?: number;
}

export interface ZonedDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_MS = 5 * 366 * DAY_MS;
const MAX_ITERATIONS = 200_000;
const DEFAULT_LIMIT = 10_000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

/** Wall-clock fields of an instant in `timeZone` (also validates the zone). */
export function zonedDateTimeParts(
  instant: Date,
  timeZone: string,
): ZonedDateTimeParts {
  const values: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour % 24,
    minute: values.minute,
    second: values.second,
  };
}

function wallAsUtcMs(parts: ZonedDateTimeParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

function timezoneOffsetMs(instant: Date, timeZone: string): number {
  const floored = Math.floor(instant.getTime() / 1000) * 1000;
  return wallAsUtcMs(zonedDateTimeParts(new Date(floored), timeZone)) - floored;
}

/**
 * Convert a wall-clock time in `timeZone` to its UTC instant.
 *
 * DST policy mirrors Luxon (the backend engine): a nonexistent spring-forward
 * time shifts forward by the gap; an ambiguous fall-back time resolves to
 * its first (earlier-offset) instant.
 */
export function zonedWallTimeToUtc(
  parts: ZonedDateTimeParts,
  timeZone: string,
): Date {
  const target = wallAsUtcMs(parts);
  let candidate = target;
  for (let i = 0; i < 4; i += 1) {
    const next = target - timezoneOffsetMs(new Date(candidate), timeZone);
    if (next === candidate) break;
    candidate = next;
  }
  const actual = wallAsUtcMs(zonedDateTimeParts(new Date(candidate), timeZone));
  if (actual < target) {
    // The iteration oscillated around a spring-forward gap and landed
    // before it. Move forward by the missing wall-clock distance.
    candidate += target - actual;
  }
  return new Date(candidate);
}

function parseDate(value: string | undefined): CalendarDate {
  const match = typeof value === "string" ? DATE_PATTERN.exec(value) : null;
  if (!match) throw new RangeError("schedule start_date must be YYYY-MM-DD");
  const date = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
  const roundTrip = new Date(Date.UTC(date.year, date.month - 1, date.day));
  if (
    roundTrip.getUTCFullYear() !== date.year ||
    roundTrip.getUTCMonth() !== date.month - 1 ||
    roundTrip.getUTCDate() !== date.day
  ) {
    throw new RangeError("schedule start_date is not a real calendar date");
  }
  return date;
}

function parseTime(value: string): { hour: number; minute: number; second: number } {
  const match = TIME_PATTERN.exec(value);
  if (!match) throw new RangeError("schedule times must be strict HH:mm");
  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
    second: Number(match[3] ?? "0"),
  };
}

function sortedUniqueTimeList(
  values: string[] | null | undefined,
  label: string,
): string[] {
  const times = [...(values ?? [])].sort();
  for (const time of times) parseTime(time);
  if (new Set(times.map((t) => (t.length === 5 ? `${t}:00` : t))).size !== times.length) {
    throw new RangeError(`${label} must not contain duplicates`);
  }
  return times;
}

function sortedUniqueTimes(schedule: MedicationSchedulePreviewRequest): string[] {
  return sortedUniqueTimeList(schedule.time_of_day, "schedule times");
}

function dateToUtcMs(date: CalendarDate): number {
  return Date.UTC(date.year, date.month - 1, date.day);
}

function addDays(date: CalendarDate, days: number): CalendarDate {
  const next = new Date(dateToUtcMs(date) + days * DAY_MS);
  return {
    year: next.getUTCFullYear(),
    month: next.getUTCMonth() + 1,
    day: next.getUTCDate(),
  };
}

function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((dateToUtcMs(to) - dateToUtcMs(from)) / DAY_MS);
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addMonthsClamped(date: CalendarDate, months: number): CalendarDate {
  const zeroBased = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(zeroBased / 12);
  const month = (zeroBased % 12) + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

function isoWeekday(date: CalendarDate): number {
  const jsDay = new Date(dateToUtcMs(date)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function localDateOf(instant: Date, timeZone: string): CalendarDate {
  const parts = zonedDateTimeParts(instant, timeZone);
  return { year: parts.year, month: parts.month, day: parts.day };
}

function atTime(date: CalendarDate, time: string, timeZone: string): Date {
  return zonedWallTimeToUtc({ ...date, ...parseTime(time) }, timeZone);
}

function assertRange(from: Date, to: Date): void {
  if (
    Number.isNaN(from.getTime()) ||
    Number.isNaN(to.getTime()) ||
    to.getTime() < from.getTime()
  ) {
    throw new RangeError("occurrence range must be a valid from <= to range");
  }
  if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
    throw new RangeError("occurrence range exceeds the five-year safety bound");
  }
}

function generateInterval(
  schedule: MedicationSchedulePreviewRequest,
  timeZone: string,
  from: Date,
  to: Date,
  limit: number,
): Date[] {
  const times = sortedUniqueTimes(schedule);
  if (times.length !== 1) {
    throw new RangeError("interval schedule requires exactly one anchor time");
  }
  const count = schedule.frequency_count;
  const unit = schedule.frequency_unit;
  if (!count || !Number.isInteger(count) || count < 1 || !unit) {
    throw new RangeError("interval schedule requires a positive count and unit");
  }
  const startDate = parseDate(schedule.start_date);
  const anchorTime = parseTime(times[0]);
  const anchorWall: ZonedDateTimeParts = { ...startDate, ...anchorTime };
  const anchor = zonedWallTimeToUtc(anchorWall, timeZone);
  const effectiveFrom = from.getTime() > anchor.getTime() ? from : anchor;
  if (effectiveFrom.getTime() > to.getTime()) return [];

  let step = 0;
  if (unit === "hour" || unit === "minute") {
    const intervalMs = count * (unit === "minute" ? 60 * 1000 : 60 * 60 * 1000);
    step = Math.max(
      0,
      Math.floor((effectiveFrom.getTime() - anchor.getTime()) / intervalMs),
    );
  } else if (unit === "day") {
    const elapsedDays = daysBetween(startDate, localDateOf(effectiveFrom, timeZone));
    step = Math.max(0, Math.floor(elapsedDays / count) - 1);
  } else {
    const localFrom = localDateOf(effectiveFrom, timeZone);
    const elapsedMonths =
      (localFrom.year - startDate.year) * 12 + (localFrom.month - startDate.month);
    step = Math.max(0, Math.floor(elapsedMonths / count) - 1);
  }

  const results: Date[] = [];
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration += 1) {
    const amount = count * step;
    let candidate: Date;
    if (unit === "hour" || unit === "minute") {
      candidate = new Date(anchor.getTime() + amount * (unit === "minute" ? 60 * 1000 : 60 * 60 * 1000));
    } else if (unit === "day") {
      candidate = zonedWallTimeToUtc(
        { ...addDays(startDate, amount), ...anchorTime },
        timeZone,
      );
    } else {
      candidate = zonedWallTimeToUtc(
        { ...addMonthsClamped(startDate, amount), ...anchorTime },
        timeZone,
      );
    }
    if (candidate.getTime() > to.getTime()) break;
    if (candidate.getTime() >= effectiveFrom.getTime()) {
      results.push(candidate);
      if (results.length >= limit) break;
    }
    step += 1;
  }
  return results;
}

function generateDailyPattern(
  schedule: MedicationSchedulePreviewRequest,
  timeZone: string,
  from: Date,
  to: Date,
  limit: number,
): Date[] {
  const times = sortedUniqueTimes(schedule);
  if (times.length < 1 || times.length > 10) {
    throw new RangeError("daily schedules require between 1 and 10 times");
  }
  const weekendTimes = sortedUniqueTimeList(
    schedule.weekend_time_of_day,
    "weekend schedule times",
  );
  const weekendWeekdays = new Set<number>();
  for (const raw of schedule.weekend_days ?? []) {
    const day = Number(raw);
    if (!Number.isInteger(day) || day < 1 || day > 7) {
      throw new RangeError("weekend_days must be ISO weekdays 1..7");
    }
    weekendWeekdays.add(day);
  }
  if ((weekendTimes.length > 0) !== (weekendWeekdays.size > 0)) {
    throw new RangeError(
      "weekend_days and weekend_time_of_day must be provided together",
    );
  }
  if (weekendTimes.length > 10) {
    throw new RangeError("weekend schedules require between 1 and 10 times");
  }
  const startDate = parseDate(schedule.start_date);

  const allowedWeekdays = new Set<number>();
  if (schedule.plan_type === "specific_days") {
    for (const raw of schedule.specific_days ?? []) {
      const day = Number(raw);
      if (!Number.isInteger(day) || day < 1 || day > 7) {
        throw new RangeError("specific_days must be ISO weekdays 1..7");
      }
      allowedWeekdays.add(day);
    }
    if (allowedWeekdays.size === 0) {
      throw new RangeError("specific_days requires at least one weekday");
    }
  }

  let cycleOn = 0;
  let cycleLength = 0;
  if (schedule.plan_type === "cyclic") {
    cycleOn = schedule.cycle_on_days ?? 0;
    const cycleOff = schedule.cycle_off_days ?? 0;
    if (
      !Number.isInteger(cycleOn) ||
      !Number.isInteger(cycleOff) ||
      cycleOn < 1 ||
      cycleOff < 1
    ) {
      throw new RangeError("cyclic schedule requires positive ON and OFF phases");
    }
    cycleLength = cycleOn + cycleOff;
  }

  // Backend anchor: daily patterns start at their first configured time on
  // start_date; weekday/cyclic patterns start at start_date midnight.
  const anchor =
    schedule.plan_type === "specific_days" ||
    schedule.plan_type === "cyclic" ||
    weekendTimes.length > 0
      ? zonedWallTimeToUtc(
          { ...startDate, hour: 0, minute: 0, second: 0 },
          timeZone,
        )
      : atTime(startDate, times[0], timeZone);
  const effectiveFrom = from.getTime() > anchor.getTime() ? from : anchor;
  if (effectiveFrom.getTime() > to.getTime()) return [];

  let day = localDateOf(effectiveFrom, timeZone);
  if (daysBetween(startDate, day) < 0) day = startDate;
  const lastDay = localDateOf(to, timeZone);

  const results: Date[] = [];
  for (
    let iteration = 0;
    iteration < MAX_ITERATIONS && daysBetween(day, lastDay) >= 0;
    iteration += 1
  ) {
    let active = true;
    if (schedule.plan_type === "specific_days") {
      active = allowedWeekdays.has(isoWeekday(day));
    } else if (schedule.plan_type === "cyclic") {
      const elapsed = daysBetween(startDate, day);
      active = ((elapsed % cycleLength) + cycleLength) % cycleLength < cycleOn;
    }
    if (active) {
      const dayTimes = weekendWeekdays.has(isoWeekday(day))
        ? weekendTimes
        : times;
      for (const time of dayTimes) {
        const occurrence = atTime(day, time, timeZone);
        if (
          occurrence.getTime() >= effectiveFrom.getTime() &&
          occurrence.getTime() <= to.getTime()
        ) {
          results.push(occurrence);
          if (results.length >= limit) return dedupeSorted(results);
        }
      }
    }
    day = addDays(day, 1);
  }
  return dedupeSorted(results);
}

function dedupeSorted(dates: Date[]): Date[] {
  const seen = new Set<number>();
  return dates
    .filter((date) => {
      if (seen.has(date.getTime())) return false;
      seen.add(date.getTime());
      return true;
    })
    .sort((a, b) => a.getTime() - b.getTime());
}

/**
 * Every occurrence of `schedule` in [from, to], in the given IANA timezone.
 * This is the one local generator used by Today, notifications and the
 * offline review preview — there is no second recurrence algorithm.
 */
export function generateLocalMedicationOccurrences(
  schedule: MedicationSchedulePreviewRequest,
  timeZone: string,
  from: Date,
  to: Date,
  options: LocalOccurrenceOptions = {},
): Date[] {
  assertRange(from, to);
  // Validate the zone even for PRN so a corrupt record fails explicitly.
  zonedDateTimeParts(from, timeZone);
  if (schedule.plan_type === "as_needed") return [];

  // A bounded plan's end_date is an inclusive local calendar date, exactly
  // like the backend's MedicationPlan -> reminder mapping. Cap the caller's
  // range at that day's final local second before either generator runs.
  let effectiveTo = to;
  if (schedule.end_date) {
    const startDate = parseDate(schedule.start_date);
    const endDate = parseDate(schedule.end_date);
    if (daysBetween(startDate, endDate) < 0) {
      throw new RangeError("schedule end_date must not be before start_date");
    }
    const endInstant = zonedWallTimeToUtc(
      { ...endDate, hour: 23, minute: 59, second: 59 },
      timeZone,
    );
    if (endInstant.getTime() < effectiveTo.getTime()) effectiveTo = endInstant;
    if (from.getTime() > effectiveTo.getTime()) return [];
  }

  const limit = Math.max(1, Math.min(options.limit ?? DEFAULT_LIMIT, DEFAULT_LIMIT));
  if (schedule.plan_type === "interval") {
    if (schedule.weekend_days?.length || schedule.weekend_time_of_day?.length) {
      throw new RangeError("weekend times are not supported for interval schedules");
    }
    return generateInterval(schedule, timeZone, from, effectiveTo, limit);
  }
  return generateDailyPattern(schedule, timeZone, from, effectiveTo, limit);
}

/** The next `count` occurrences at or after `from` (bounded five-year scan). */
export function nextLocalMedicationOccurrences(
  schedule: MedicationSchedulePreviewRequest,
  timeZone: string,
  from: Date,
  count: number,
): Date[] {
  const to = new Date(from.getTime() + MAX_RANGE_MS - 1);
  return generateLocalMedicationOccurrences(schedule, timeZone, from, to, {
    limit: count,
  });
}
