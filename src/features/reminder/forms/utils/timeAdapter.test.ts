/**
 * The `"HH:mm"` ⇄ `TimeValue` boundary used by every reminder/wizard form.
 */
import {
  isValidTimeString,
  minutesToTime,
  nextDefaultTime,
  parseTimeOrNull,
  stringToTimeValue,
  timeToMinutes,
  timeValueToString,
  toLatinDigits,
} from "./timeAdapter";

describe("timeValueToString", () => {
  it("produces the canonical wire format", () => {
    expect(timeValueToString({ hour: 8, minute: 5 })).toBe("08:05");
    expect(timeValueToString({ hour: 0, minute: 0 })).toBe("00:00");
    expect(timeValueToString({ hour: 23, minute: 59 })).toBe("23:59");
  });

  it("never emits 24:00 or NaN", () => {
    expect(timeValueToString({ hour: 24, minute: 0 })).toBe("23:00");
    expect(timeValueToString({ hour: Number.NaN, minute: Number.NaN })).toBe("00:00");
  });
});

describe("parseTimeOrNull", () => {
  it("reads the values the app stores", () => {
    expect(parseTimeOrNull("08:30")).toEqual({ hour: 8, minute: 30 });
    expect(parseTimeOrNull("8:30")).toEqual({ hour: 8, minute: 30 });
    expect(parseTimeOrNull("۱۳:۳۰")).toEqual({ hour: 13, minute: 30 });
    expect(parseTimeOrNull("13：30")).toEqual({ hour: 13, minute: 30 });
    expect(parseTimeOrNull("00:00")).toEqual({ hour: 0, minute: 0 });
  });

  it("returns null instead of NaN for anything that is not a time", () => {
    expect(parseTimeOrNull("")).toBeNull();
    expect(parseTimeOrNull(null)).toBeNull();
    expect(parseTimeOrNull(undefined)).toBeNull();
    expect(parseTimeOrNull("abc")).toBeNull();
    expect(parseTimeOrNull("08:30:15")).toBeNull();
    expect(parseTimeOrNull("8a")).toBeNull();
    expect(parseTimeOrNull(":30")).toBeNull();
  });

  it("folds midnight written as 24:00", () => {
    expect(parseTimeOrNull("24:00")).toEqual({ hour: 0, minute: 0 });
  });

  it("clamps out-of-range parts into the valid range", () => {
    expect(parseTimeOrNull("25:00")).toEqual({ hour: 23, minute: 0 });
    expect(parseTimeOrNull("08:75")).toEqual({ hour: 8, minute: 59 });
  });

  it("always yields a usable value through stringToTimeValue", () => {
    expect(stringToTimeValue("08:30")).toEqual({ hour: 8, minute: 30 });
    expect(stringToTimeValue("nonsense")).toEqual({ hour: 8, minute: 0 });
    expect(stringToTimeValue(undefined)).toEqual({ hour: 8, minute: 0 });
    expect(timeValueToString(stringToTimeValue("junk"))).toBe("08:00");
  });
});

describe("isValidTimeString", () => {
  it("accepts canonical and short forms, rejects junk", () => {
    expect(isValidTimeString("08:30")).toBe(true);
    expect(isValidTimeString("8:30")).toBe(true);
    expect(isValidTimeString("۰۸:۳۰")).toBe(true);
    expect(isValidTimeString("25:00")).toBe(false);
    expect(isValidTimeString("08:75")).toBe(false);
    expect(isValidTimeString("0830")).toBe(false);
    expect(isValidTimeString("08:30:00")).toBe(false);
    expect(isValidTimeString(undefined)).toBe(false);
    expect(isValidTimeString("")).toBe(false);
  });
});

describe("minute arithmetic helpers", () => {
  it("round-trips through minutes since midnight", () => {
    expect(timeToMinutes("13:30")).toBe(810);
    expect(timeToMinutes("junk")).toBe(0);
    expect(minutesToTime(810)).toBe("13:30");
    expect(minutesToTime(1440)).toBe("00:00");
    expect(minutesToTime(-5)).toBe("23:55");
  });
});

describe("nextDefaultTime", () => {
  it("lands on a quarter-hour slot", () => {
    const value = nextDefaultTime();
    expect(value).toMatch(/^\d{2}:\d{2}$/);
    expect(timeToMinutes(value) % 15).toBe(0);
  });

  it("avoids duplicating a time that is already in the list", () => {
    const taken = nextDefaultTime();
    const second = nextDefaultTime([taken]);
    expect(second).not.toBe(taken);
    expect(isValidTimeString(second)).toBe(true);
  });
});

describe("toLatinDigits", () => {
  it("converts Persian and Arabic-Indic digits", () => {
    expect(toLatinDigits("۰۱۲۳۴۵۶۷۸۹")).toBe("0123456789");
    expect(toLatinDigits("١٢:٣٤")).toBe("12:34");
    expect(toLatinDigits("08:30")).toBe("08:30");
  });
});
