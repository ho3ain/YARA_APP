/**
 * Repair for the datepicker polyfill's same-day "24:00:00" midnight bug.
 *
 * The string-level helpers are pinned here; the end-to-end proof that the
 * real library now returns the tapped day lives in
 * `CalendarPickerModal.library.test.tsx`, which fails by exactly one day
 * in non-UTC zones (e.g. `TZ=Asia/Tehran`) when the repair is removed.
 */
import {
  ensureDatepickerMidnightRepair,
  isSameDayMidnight24,
  repairMidnight24Timestamp,
} from "./datepickerPolyfillRepair";

type LocaleStringFormatter = (
  locales?: string | string[],
  options?: Intl.DateTimeFormatOptions,
) => string;

const pad2 = (value: number): string => String(value).padStart(2, "0");

describe("repairMidnight24Timestamp", () => {
  it("rewrites the corrupt same-day 24: hour to 00:", () => {
    expect(repairMidnight24Timestamp("2026-10-26 24:00:00")).toBe(
      "2026-10-26 00:00:00",
    );
  });

  it("leaves every other shape untouched", () => {
    expect(repairMidnight24Timestamp("2026-10-26 00:00:00")).toBe(
      "2026-10-26 00:00:00",
    );
    expect(repairMidnight24Timestamp("2026-10-26 23:59:59")).toBe(
      "2026-10-26 23:59:59",
    );
    expect(repairMidnight24Timestamp("10/26/2026, 12:00:00 AM")).toBe(
      "10/26/2026, 12:00:00 AM",
    );
    // Anchored: a 24: anywhere else is not the polyfill's output shape.
    expect(repairMidnight24Timestamp("x2026-10-26 24:00:00")).toBe(
      "x2026-10-26 24:00:00",
    );
  });
});

describe("isSameDayMidnight24", () => {
  const probeDate = new Date(2026, 5, 15, 0, 0, 0, 0);

  it("detects the corrupt same-day 24: rendering", () => {
    expect(isSameDayMidnight24("2026-06-15 24:00:00", probeDate)).toBe(true);
  });

  it("rejects healthy or differently-calendared renderings", () => {
    // h23 engines: midnight is 00:, nothing to repair.
    expect(isSameDayMidnight24("2026-06-15 00:00:00", probeDate)).toBe(false);
    // Previous-day 24: engines: Dayjs' hour-24 rollover lands correctly.
    expect(isSameDayMidnight24("2026-06-14 24:00:00", probeDate)).toBe(false);
    // No polyfill installed: the native US string parses back correctly.
    expect(isSameDayMidnight24("6/15/2026, 12:00:00 AM", probeDate)).toBe(
      false,
    );
  });
});

describe("ensureDatepickerMidnightRepair", () => {
  const realToLocaleString = Date.prototype.toLocaleString;

  afterEach(() => {
    // eslint-disable-next-line no-extend-native -- stubbing/restoring the patched method under test
    Date.prototype.toLocaleString = realToLocaleString;
  });

  it("wraps the library-patched method only when the bug is demonstrably active", () => {
    // A stand-in for the library polyfill on an h24 engine: the intercepted
    // signature renders local midnight as same-day 24:, everything else is
    // passed through to a marker string.
    const fakeLibraryPolyfill: LocaleStringFormatter = function (
      this: Date,
      locales?: string | string[],
      options?: Intl.DateTimeFormatOptions,
    ): string {
      if (
        locales === "en-US" &&
        options != null &&
        Object.keys(options).length === 1 &&
        "timeZone" in options
      ) {
        const hour = this.getHours() === 0 ? 24 : this.getHours();
        return `${this.getFullYear()}-${pad2(this.getMonth() + 1)}-${pad2(this.getDate())} ${pad2(hour)}:${pad2(this.getMinutes())}:${pad2(this.getSeconds())}`;
      }
      return "passthrough";
    };
    // eslint-disable-next-line no-extend-native -- stubbing/restoring the patched method under test
    Date.prototype.toLocaleString =
      fakeLibraryPolyfill as Date["toLocaleString"];

    ensureDatepickerMidnightRepair();

    const midnight = new Date(2026, 9, 26, 0, 0, 0, 0);
    const probeOptions = {
      timeZone: undefined,
    } as Intl.DateTimeFormatOptions;
    expect(midnight.toLocaleString("en-US", probeOptions)).toBe(
      "2026-10-26 00:00:00",
    );
    // Non-library signatures are not rewritten.
    expect(midnight.toLocaleString("fa-IR", probeOptions)).toBe(
      "passthrough",
    );

    // Idempotent: a second call changes nothing further.
    ensureDatepickerMidnightRepair();
    expect(midnight.toLocaleString("en-US", probeOptions)).toBe(
      "2026-10-26 00:00:00",
    );
  });

  it("leaves the method untouched when the runtime has no midnight-24 bug", () => {
    const healthy = jest.fn(function (this: Date): string {
      return `${this.getFullYear()}-${pad2(this.getMonth() + 1)}-${pad2(this.getDate())} 00:00:00`;
    });
    // eslint-disable-next-line no-extend-native -- stubbing/restoring the patched method under test
    Date.prototype.toLocaleString = healthy as Date["toLocaleString"];

    jest.isolateModules(() => {
      const fresh =
        jest.requireActual<typeof import("./datepickerPolyfillRepair")>(
          "./datepickerPolyfillRepair",
        );
      fresh.ensureDatepickerMidnightRepair();
    });

    expect(Date.prototype.toLocaleString).toBe(healthy);
  });
});
