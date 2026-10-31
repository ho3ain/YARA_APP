/**
 * Local occurrence engine contract tests. Expected instants mirror the
 * backend canonical engine fixtures (same schedules, same UTC results),
 * proving the on-device generator is a faithful local projection — not a
 * second, divergent interpretation of the schedule.
 */
import {
  generateLocalMedicationOccurrences,
  nextLocalMedicationOccurrences,
} from "./localMedicationOccurrences";
import type { MedicationSchedulePreviewRequest } from "./medicationPlanMapper";

const TEHRAN = "Asia/Tehran";
const NY = "America/New_York";

function gen(
  schedule: MedicationSchedulePreviewRequest,
  fromIso: string,
  toIso: string,
  tz = TEHRAN,
): string[] {
  return generateLocalMedicationOccurrences(
    schedule,
    tz,
    new Date(fromIso),
    new Date(toIso),
  ).map((date) => date.toISOString());
}

test("half-hour intervals generate true thirty-minute local occurrences", () => {
  const results = nextLocalMedicationOccurrences({ plan_type: "interval", start_date: "2026-09-01", time_of_day: ["08:00"], frequency_count: 30, frequency_unit: "minute" }, "Asia/Tehran", new Date("2026-09-01T04:30:00Z"), 3);
  expect(results.map(d => d.toISOString())).toEqual(["2026-09-01T04:30:00.000Z", "2026-09-01T05:00:00.000Z", "2026-09-01T05:30:00.000Z"]);
});

describe("generateLocalMedicationOccurrences", () => {
  it("once daily keeps the exact Tehran wall time", () => {
    expect(
      gen(
        { plan_type: "once_daily", start_date: "2026-09-01", time_of_day: ["08:30"] },
        "2026-09-01T00:00:00Z",
        "2026-09-03T00:00:00Z",
      ),
    ).toEqual([
      "2026-09-01T05:00:00.000Z",
      "2026-09-02T05:00:00.000Z",
    ]);
  });

  it("multiple times daily emits every explicit time, sorted", () => {
    expect(
      gen(
        {
          plan_type: "multiple_times_daily",
          start_date: "2026-09-01",
          time_of_day: ["21:00", "09:00", "14:00"],
        },
        "2026-09-01T00:00:00Z",
        "2026-09-02T00:00:00Z",
      ),
    ).toEqual([
      "2026-09-01T05:30:00.000Z",
      "2026-09-01T10:30:00.000Z",
      "2026-09-01T17:30:00.000Z",
    ]);
  });

  it("specific days only fires on selected ISO weekdays", () => {
    // 2026-09-01 is a Tuesday; Mon=1 Wed=3 Fri=5.
    expect(
      gen(
        {
          plan_type: "specific_days",
          start_date: "2026-09-01",
          specific_days: ["1", "3", "5"],
          time_of_day: ["09:15"],
        },
        "2026-09-01T00:00:00Z",
        "2026-09-08T00:00:00Z",
      ),
    ).toEqual([
      "2026-09-02T05:45:00.000Z",
      "2026-09-04T05:45:00.000Z",
      "2026-09-07T05:45:00.000Z",
    ]);
  });

  it("cyclic 21 ON / 7 OFF has independent phases and a 28-day cycle", () => {
    const result = gen(
      {
        plan_type: "cyclic",
        start_date: "2026-09-01",
        cycle_on_days: 21,
        cycle_off_days: 7,
        time_of_day: ["09:00"],
      },
      "2026-09-20T00:00:00Z",
      "2026-09-30T23:59:59Z",
    );
    expect(result).toContain("2026-09-21T05:30:00.000Z"); // last ON day
    expect(result).not.toContain("2026-09-22T05:30:00.000Z"); // first OFF day
    expect(result).not.toContain("2026-09-28T05:30:00.000Z"); // last OFF day
    expect(result).toContain("2026-09-29T05:30:00.000Z"); // next cycle ON
  });

  it("hourly interval repeats from the explicit anchor", () => {
    expect(
      gen(
        {
          plan_type: "interval",
          start_date: "2026-09-01",
          time_of_day: ["06:00"],
          frequency_count: 8,
          frequency_unit: "hour",
        },
        "2026-09-01T00:00:00Z",
        "2026-09-02T00:00:00Z",
      ),
    ).toEqual([
      "2026-09-01T02:30:00.000Z",
      "2026-09-01T10:30:00.000Z",
      "2026-09-01T18:30:00.000Z",
    ]);
  });

  it("daily interval steps calendar days from the anchor", () => {
    expect(
      gen(
        {
          plan_type: "interval",
          start_date: "2026-09-01",
          time_of_day: ["09:00"],
          frequency_count: 2,
          frequency_unit: "day",
        },
        "2026-09-01T00:00:00Z",
        "2026-09-08T00:00:00Z",
      ),
    ).toEqual([
      "2026-09-01T05:30:00.000Z",
      "2026-09-03T05:30:00.000Z",
      "2026-09-05T05:30:00.000Z",
      "2026-09-07T05:30:00.000Z",
    ]);
  });

  it("monthly interval is anchor-based at month end (Jan 31 -> Feb 28 -> Mar 31)", () => {
    expect(
      gen(
        {
          plan_type: "interval",
          start_date: "2026-01-31",
          time_of_day: ["08:00"],
          frequency_count: 1,
          frequency_unit: "month",
        },
        "2026-01-01T00:00:00Z",
        "2026-06-30T23:59:59Z",
      ),
    ).toEqual([
      "2026-01-31T04:30:00.000Z",
      "2026-02-28T04:30:00.000Z",
      "2026-03-31T04:30:00.000Z",
      "2026-04-30T04:30:00.000Z",
      "2026-05-31T04:30:00.000Z",
      "2026-06-30T04:30:00.000Z",
    ]);
  });

  it("leap day participates in daily schedules", () => {
    expect(
      gen(
        { plan_type: "once_daily", start_date: "2028-02-28", time_of_day: ["08:00"] },
        "2028-02-28T00:00:00Z",
        "2028-03-01T23:59:59Z",
      ),
    ).toEqual([
      "2028-02-28T04:30:00.000Z",
      "2028-02-29T04:30:00.000Z",
      "2028-03-01T04:30:00.000Z",
    ]);
  });

  it("DST fall-back keeps the local wall time stable", () => {
    const result = gen(
      { plan_type: "once_daily", start_date: "2026-10-25", time_of_day: ["08:30"] },
      "2026-10-25T00:00:00Z",
      "2026-11-03T00:00:00Z",
      NY,
    );
    expect(result).toContain("2026-10-25T12:30:00.000Z"); // EDT
    expect(result).toContain("2026-11-02T13:30:00.000Z"); // EST
  });

  it("DST spring-forward shifts a nonexistent wall time forward like Luxon", () => {
    expect(
      gen(
        { plan_type: "once_daily", start_date: "2026-03-08", time_of_day: ["02:30"] },
        "2026-03-08T00:00:00Z",
        "2026-03-09T00:00:00Z",
        NY,
      ),
    ).toEqual(["2026-03-08T07:30:00.000Z"]); // 03:30 EDT
  });

  it("repeated generation is deterministic and duplicate-free", () => {
    const schedule: MedicationSchedulePreviewRequest = {
      plan_type: "cyclic",
      start_date: "2026-09-01",
      cycle_on_days: 3,
      cycle_off_days: 2,
      time_of_day: ["09:00", "21:00"],
    };
    const a = gen(schedule, "2026-09-01T00:00:00Z", "2026-10-01T00:00:00Z");
    const b = gen(schedule, "2026-09-01T00:00:00Z", "2026-10-01T00:00:00Z");
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });

  it("next occurrences are bounded and PRN yields none", () => {
    expect(
      nextLocalMedicationOccurrences(
        { plan_type: "as_needed" },
        TEHRAN,
        new Date("2026-09-01T00:00:00Z"),
        5,
      ),
    ).toEqual([]);
    expect(() =>
      generateLocalMedicationOccurrences(
        { plan_type: "once_daily", start_date: "2026-01-01", time_of_day: ["08:00"] },
        TEHRAN,
        new Date("2026-01-01T00:00:00Z"),
        new Date("2032-01-01T00:00:00Z"),
      ),
    ).toThrow(RangeError);
  });

  it("returns no occurrences from a range entirely before start_date", () => {
    for (const schedule of [
      {
        plan_type: "once_daily" as const,
        start_date: "2026-09-10",
        time_of_day: ["08:00"],
      },
      {
        plan_type: "interval" as const,
        start_date: "2026-09-10",
        time_of_day: ["08:00"],
        frequency_count: 1,
        frequency_unit: "day" as const,
      },
      {
        plan_type: "cyclic" as const,
        start_date: "2026-09-10",
        cycle_on_days: 2,
        cycle_off_days: 1,
        time_of_day: ["08:00"],
      },
    ]) {
      expect(
        gen(schedule, "2026-09-01T00:00:00Z", "2026-09-09T23:59:59Z"),
      ).toEqual([]);
    }
  });

  it("honors an inclusive end_date across the whole final local day", () => {
    expect(
      gen(
        {
          plan_type: "twice_daily",
          start_date: "2026-01-01",
          end_date: "2026-01-02",
          time_of_day: ["08:00", "23:30"],
        },
        "2026-01-01T00:00:00Z",
        "2026-01-10T00:00:00Z",
        "UTC",
      ),
    ).toEqual([
      "2026-01-01T08:00:00.000Z",
      "2026-01-01T23:30:00.000Z",
      "2026-01-02T08:00:00.000Z",
      "2026-01-02T23:30:00.000Z",
    ]);
    expect(() =>
      gen(
        {
          plan_type: "once_daily",
          start_date: "2026-01-02",
          end_date: "2026-01-01",
          time_of_day: ["08:00"],
        },
        "2026-01-01T00:00:00Z",
        "2026-01-10T00:00:00Z",
        "UTC",
      ),
    ).toThrow(RangeError);
  });

  it("rejects malformed schedules instead of guessing", () => {
    expect(() =>
      gen(
        { plan_type: "once_daily", start_date: "2026-02-30", time_of_day: ["08:00"] },
        "2026-01-01T00:00:00Z",
        "2026-02-01T00:00:00Z",
      ),
    ).toThrow(RangeError);
    expect(() =>
      gen(
        {
          plan_type: "interval",
          start_date: "2026-01-01",
          time_of_day: ["08:00", "09:00"],
          frequency_count: 1,
          frequency_unit: "day",
        },
        "2026-01-01T00:00:00Z",
        "2026-02-01T00:00:00Z",
      ),
    ).toThrow(RangeError);
  });
});
