/**
 * PD-03 mapping tests — draft⇄form pattern conversion.
 *
 * These lock the contract that was missing since Phase 1: the draft store
 * holds `{ pattern: name, schedule }` while the pattern forms edit a
 * structured `ReminderPattern`. Nothing may be invented here: round-trips
 * must preserve exact user-entered values, and unsupported patterns must map
 * to `null` (the honest unavailable state) instead of guessing.
 */
import {
  SEED_EVENING_TIME,
  SEED_MORNING_TIME,
  draftToFormPattern,
  formPatternToDraftPatch,
  timeOfDayToTimeString,
  timeStringToTimeOfDay,
} from "./draftPatternMapping";

describe("timeOfDayToTimeString", () => {
  it("formats zero-padded 24h times", () => {
    expect(timeOfDayToTimeString({ hour: 8, minute: 5 })).toBe("08:05");
    expect(timeOfDayToTimeString({ hour: 23, minute: 59 })).toBe("23:59");
    expect(timeOfDayToTimeString({ hour: 0, minute: 0 })).toBe("00:00");
  });

  it("rejects out-of-range and missing values", () => {
    expect(timeOfDayToTimeString({ hour: 24, minute: 0 })).toBeNull();
    expect(timeOfDayToTimeString({ hour: 8, minute: 60 })).toBeNull();
    expect(timeOfDayToTimeString({ hour: -1, minute: 0 })).toBeNull();
    expect(timeOfDayToTimeString(undefined)).toBeNull();
  });
});

describe("timeStringToTimeOfDay", () => {
  it("parses canonical times", () => {
    expect(timeStringToTimeOfDay("08:05")).toEqual({ hour: 8, minute: 5 });
  });

  it("rejects garbage", () => {
    expect(timeStringToTimeOfDay("garbage")).toBeNull();
    expect(timeStringToTimeOfDay(undefined)).toBeNull();
  });
});

describe("draftToFormPattern", () => {
  it("maps onceDaily with an existing time verbatim", () => {
    expect(
      draftToFormPattern({
        pattern: "onceDaily",
        schedule: { times: [{ hour: 21, minute: 30 }] },
      }),
    ).toEqual({ type: "onceDaily", time: "21:30" });
  });

  it("seeds onceDaily without a stored time with the visible seed time", () => {
    expect(draftToFormPattern({ pattern: "onceDaily" })).toEqual({
      type: "onceDaily",
      time: SEED_MORNING_TIME,
    });
  });

  it("maps twiceDaily and seeds the second slot", () => {
    expect(
      draftToFormPattern({
        pattern: "twiceDaily",
        schedule: { times: [{ hour: 9, minute: 0 }] },
      }),
    ).toEqual({ type: "twiceDaily", times: ["09:00", SEED_EVENING_TIME] });
  });

  it("maps weekly (draft) to weekdays (form) keeping the days", () => {
    expect(
      draftToFormPattern({
        pattern: "weekly",
        schedule: {
          times: [{ hour: 7, minute: 15 }],
          daysOfWeek: [6, 1],
        },
      }),
    ).toEqual({ type: "weekdays", weekdays: [6, 1], time: "07:15" });
  });

  it("returns null for patterns with no truthful form mapping", () => {
    expect(draftToFormPattern({ pattern: "interval" })).toBeNull();
    expect(draftToFormPattern({ pattern: "cyclic" })).toBeNull();
    expect(draftToFormPattern({ pattern: "none" })).toBeNull();
    expect(draftToFormPattern({})).toBeNull();
  });
});

describe("formPatternToDraftPatch", () => {
  it("maps onceDaily to a single-time schedule", () => {
    expect(formPatternToDraftPatch({ type: "onceDaily", time: "22:45" })).toEqual({
      pattern: "onceDaily",
      schedule: { times: [{ hour: 22, minute: 45 }] },
    });
  });

  it("maps twiceDaily preserving the entry order", () => {
    expect(
      formPatternToDraftPatch({
        type: "twiceDaily",
        times: ["08:00", "20:30"],
      }),
    ).toEqual({
      pattern: "twiceDaily",
      schedule: {
        times: [
          { hour: 8, minute: 0 },
          { hour: 20, minute: 30 },
        ],
      },
    });
  });

  it("maps weekdays to weekly with daysOfWeek", () => {
    expect(
      formPatternToDraftPatch({
        type: "weekdays",
        weekdays: [6, 0, 4],
        time: "08:00",
      }),
    ).toEqual({
      pattern: "weekly",
      schedule: {
        times: [{ hour: 8, minute: 0 }],
        daysOfWeek: [6, 0, 4],
      },
    });
  });

  it("keeps the time but stays gated when no weekday is chosen yet", () => {
    const patch = formPatternToDraftPatch({
      type: "weekdays",
      weekdays: [],
      time: "08:00",
    });
    expect(patch).toEqual({
      pattern: "weekly",
      schedule: { times: [{ hour: 8, minute: 0 }] },
    });
    expect(patch?.schedule.daysOfWeek).toBeUndefined();
  });

  it("rejects missing times instead of guessing", () => {
    expect(formPatternToDraftPatch({ type: "onceDaily", time: "" })).toBeNull();
    expect(
      formPatternToDraftPatch({ type: "twiceDaily", times: ["08:00", ""] }),
    ).toBeNull();
    // Out-of-range TimeOfDay values are refused on the write side — only
    // picker-produced values may enter the draft.
    expect(timeOfDayToTimeString({ hour: 99, minute: 0 })).toBeNull();
  });
});

describe("round-trip", () => {
  it("preserves user values through draft→form→draft", () => {
    const draft = {
      pattern: "weekly" as const,
      schedule: {
        times: [{ hour: 6, minute: 45 }],
        daysOfWeek: [2, 3],
      },
    };
    const form = draftToFormPattern(draft);
    expect(form).not.toBeNull();
    const patch = formPatternToDraftPatch(form!);
    expect(patch).toEqual({
      pattern: "weekly",
      schedule: { times: [{ hour: 6, minute: 45 }], daysOfWeek: [2, 3] },
    });
  });
});
