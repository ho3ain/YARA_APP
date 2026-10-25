/**
 * Adapter between the app's `CalendarDateValue` and the library's `Date`.
 *
 * These tests pin the migration's safety contract: conversions go through
 * the project's canonical Jalali converter as calendar arithmetic, the
 * library receives a local-noon Gregorian `Date`, and nothing is ever read
 * back through UTC (`toISOString`) where a local midnight could shift day.
 */
import type { DateType } from "react-native-ui-datepicker";

import type { CalendarDateValue } from "@/src/shared/calendar/calendar.types";
import {
  calendarDateValueToPickerDate,
  getInitialCalendarPickerDraft,
  isValidCalendarDateValue,
  pickerDateToCalendarDateValue,
} from "./calendarPickerAdapter";

const jalali = (year: number, month: number, day: number): CalendarDateValue => ({
  year,
  month,
  day,
  calendarType: "jalali",
});

const gregorian = (year: number, month: number, day: number): CalendarDateValue => ({
  year,
  month,
  day,
  calendarType: "gregorian",
});

describe("isValidCalendarDateValue", () => {
  it("accepts real Jalali days, including leap-year 30 Esfand", () => {
    expect(isValidCalendarDateValue(jalali(1405, 1, 1))).toBe(true);
    expect(isValidCalendarDateValue(jalali(1403, 12, 30))).toBe(true); // leap
    expect(isValidCalendarDateValue(jalali(1404, 12, 29))).toBe(true);
  });

  it("rejects Jalali days that do not exist", () => {
    expect(isValidCalendarDateValue(jalali(1404, 12, 30))).toBe(false); // not leap
    expect(isValidCalendarDateValue(jalali(1405, 7, 31))).toBe(false); // مهر has 30
    expect(isValidCalendarDateValue(jalali(1405, 13, 1))).toBe(false);
    expect(isValidCalendarDateValue(jalali(1405, 0, 1))).toBe(false);
    expect(isValidCalendarDateValue(jalali(1405, 1, 0))).toBe(false);
  });

  it("validates Gregorian values in their own calendar", () => {
    expect(isValidCalendarDateValue(gregorian(2024, 2, 29))).toBe(true);
    expect(isValidCalendarDateValue(gregorian(2025, 2, 29))).toBe(false);
    expect(isValidCalendarDateValue(gregorian(2026, 4, 31))).toBe(false);
  });

  it("rejects absent and non-integer fields instead of rolling them over", () => {
    expect(isValidCalendarDateValue(undefined)).toBe(false);
    expect(isValidCalendarDateValue(null)).toBe(false);
    expect(
      isValidCalendarDateValue({ year: NaN, month: NaN, day: NaN, calendarType: "jalali" }),
    ).toBe(false);
    expect(isValidCalendarDateValue(jalali(1405, 8, 3.5))).toBe(false);
  });
});

describe("getInitialCalendarPickerDraft", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("seeds an absent value with today (the legacy picker's default)", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 25, 9, 30)); // ۲۵ اکتبر ۲۰۲۶
    expect(getInitialCalendarPickerDraft(undefined)).toEqual(jalali(1405, 8, 3));
    expect(getInitialCalendarPickerDraft(null)).toEqual(jalali(1405, 8, 3));
  });

  it("keeps a valid Jalali value as the same calendar day", () => {
    expect(getInitialCalendarPickerDraft(jalali(1373, 5, 12))).toEqual(
      jalali(1373, 5, 12),
    );
  });

  it("normalizes a Gregorian value to its real Jalali day, not its numbers", () => {
    expect(getInitialCalendarPickerDraft(gregorian(2026, 10, 25))).toEqual(
      jalali(1405, 8, 3),
    );
    expect(getInitialCalendarPickerDraft(gregorian(2024, 2, 29))).toEqual(
      jalali(1402, 12, 10),
    );
  });

  it("returns null for a present-but-invalid value — never a silent today", () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 25, 9, 30));
    expect(getInitialCalendarPickerDraft(jalali(1404, 12, 30))).toBeNull();
    expect(
      getInitialCalendarPickerDraft({ year: NaN, month: 1, day: 1, calendarType: "jalali" }),
    ).toBeNull();
  });
});

describe("calendarDateValueToPickerDate", () => {
  it("builds a local-noon Date on the equivalent Gregorian day", () => {
    const date = calendarDateValueToPickerDate(jalali(1373, 5, 12));
    expect(date).toBeInstanceOf(Date);
    expect([
      date!.getFullYear(),
      date!.getMonth() + 1,
      date!.getDate(),
      date!.getHours(),
      date!.getMinutes(),
    ]).toEqual([1994, 8, 3, 12, 0]);
  });

  it("maps Jalali year boundaries to the right Gregorian days", () => {
    const esfand30 = calendarDateValueToPickerDate(jalali(1403, 12, 30))!;
    expect([esfand30.getFullYear(), esfand30.getMonth() + 1, esfand30.getDate()]).toEqual([
      2025, 3, 20,
    ]);
    const farvardin1 = calendarDateValueToPickerDate(jalali(1404, 1, 1))!;
    expect([
      farvardin1.getFullYear(),
      farvardin1.getMonth() + 1,
      farvardin1.getDate(),
    ]).toEqual([2025, 3, 21]);
  });

  it("returns undefined for absent or invalid values", () => {
    expect(calendarDateValueToPickerDate(undefined)).toBeUndefined();
    expect(calendarDateValueToPickerDate(null)).toBeUndefined();
    expect(calendarDateValueToPickerDate(jalali(1404, 12, 30))).toBeUndefined();
  });
});

describe("pickerDateToCalendarDateValue", () => {
  it("reads only local calendar components — start and end of day agree", () => {
    expect(pickerDateToCalendarDateValue(new Date(1994, 7, 3, 0, 0, 0))).toEqual(
      jalali(1373, 5, 12),
    );
    expect(pickerDateToCalendarDateValue(new Date(1994, 7, 3, 23, 59, 59))).toEqual(
      jalali(1373, 5, 12),
    );
  });

  it("accepts a Dayjs-like payload through its toDate()", () => {
    const dayjsLike = { toDate: () => new Date(2026, 9, 25, 0, 0, 0) };
    expect(
      pickerDateToCalendarDateValue(dayjsLike as unknown as DateType),
    ).toEqual(jalali(1405, 8, 3));
  });

  it("returns null for unusable payloads instead of inventing a date", () => {
    expect(pickerDateToCalendarDateValue(undefined)).toBeNull();
    expect(pickerDateToCalendarDateValue(null)).toBeNull();
    expect(pickerDateToCalendarDateValue(new Date("not-a-date"))).toBeNull();
    // Strings are never parsed here: a bare string has no defined calendar
    // in this contract, and guessing one is how Jalali/Gregorian mix-ups
    // happen.
    expect(pickerDateToCalendarDateValue("2026-10-25")).toBeNull();
    expect(pickerDateToCalendarDateValue("1405-08-03")).toBeNull();
  });

  it("round-trips Jalali values through the picker boundary", () => {
    for (const value of [
      jalali(1300, 1, 1),
      jalali(1373, 5, 12),
      jalali(1403, 12, 30),
      jalali(1404, 12, 29),
      jalali(1405, 8, 3),
      jalali(1410, 6, 31),
    ]) {
      expect(
        pickerDateToCalendarDateValue(calendarDateValueToPickerDate(value)),
      ).toEqual(value);
    }
  });
});
