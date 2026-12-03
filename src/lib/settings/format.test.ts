import {
  deviceIs24Hour,
  formatClockTime,
  formatHeight,
  formatWeight,
  selectRecordedAt,
} from "./format";

/**
 * Preferences that change what the app *shows*.
 *
 * The point of the clock-format and unit rows in Preferences is that a value the
 * account stores reaches the pixels. These are the two directions that usually go
 * wrong: `device` silently becoming 24-hour on every device, and a unit
 * preference applied at write time so the raw reading can never be shown again.
 */
describe("formatClockTime", () => {
  it("honours an explicit 12/24 choice", () => {
    expect(formatClockTime("2026-09-05T21:07:00", { clockFormat: "24h" })).toEqual({
      time: "21:07",
      period: null,
    });
    expect(formatClockTime("2026-09-05T21:07:00", { clockFormat: "12h" })).toEqual({
      time: "09:07",
      period: "ب.ظ",
    });
  });

  it("follows the device only when told what the device is", () => {
    expect(formatClockTime("2026-09-05T00:30:00", { clockFormat: "device", deviceIs24Hour: false }))
      .toEqual({ time: "12:30", period: "ق.ظ" });
    expect(formatClockTime("2026-09-05T00:30:00", { clockFormat: "device", deviceIs24Hour: true }))
      .toEqual({ time: "00:30", period: null });
  });

  it("renders an invalid instant as a dash rather than Invalid Date", () => {
    expect(formatClockTime("not-a-date", { clockFormat: "24h" })).toEqual({
      time: "—",
      period: null,
    });
  });
});

describe("unit preferences", () => {
  it("converts for display and keeps the stored number untouched", () => {
    // The words are Persian (the product language) and the digits stay Latin in
    // this contract: screens that want Persian digits wrap the result in
    // `toPersianDigits`, and export files keep the Latin form.
    expect(formatWeight(72.5, "kg")).toBe("72.5 کیلوگرم");
    expect(formatWeight(72.5, "lb")).toBe("159.8 پوند");
    expect(formatHeight(175, "cm")).toBe("175 سانتی‌متر");
    expect(formatHeight(175, "ft_in")).toBe("5'9\"");
  });

  it("keeps the stored-time policy decision in one place", () => {
    const record = { scheduled_at: "2026-09-05T06:30:00Z", taken_at: "2026-09-05T07:12:00Z" };

    expect(selectRecordedAt(record, "scheduled")).toBe("2026-09-05T06:30:00Z");
    expect(selectRecordedAt(record, "actual")).toBe("2026-09-05T07:12:00Z");
    expect(selectRecordedAt({ taken_at: "x" }, "scheduled")).toBe("x");
  });
});

describe("deviceIs24Hour", () => {
  it("reads the locale default instead of assuming it", () => {
    // The assertion is about the probe being a boolean derived from `Intl`, not
    // about which one this environment prefers: both are valid answers, and a
    // fixed `true` is exactly what this helper replaced.
    expect(typeof deviceIs24Hour()).toBe("boolean");
    const probe = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).formatToParts(
      new Date(2026, 0, 1, 21, 0),
    );
    expect(deviceIs24Hour()).toBe(!probe.some((part) => part.type === "dayPeriod"));
  });
});
