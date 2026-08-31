/**
 * Time-picker math: the 24-hour dual-ring dial, minute snapping, clamping and
 * text parsing. Every case here mirrors a defect the old picker had.
 */
import {
  angleToHour,
  dayPartLabelFa,
  formatTimeValue,
  getHourClockPoints,
  getMinuteClockPoints,
  minuteAngleToValue,
  nearestPoint,
  normalizeHour,
  normalizeMinute,
  padTime,
  parseHourText,
  parseMinuteText,
  polarFromTouch,
  sanitizeTimeText,
  stepTime,
  timeValueToMinutes,
  minutesToTimeValue,
} from "./timePicker";

describe("24-hour clamping", () => {
  it("clamps hours into 0..23 and never wraps a typo into another time", () => {
    expect(normalizeHour(0)).toBe(0);
    expect(normalizeHour(23)).toBe(23);
    expect(normalizeHour(24)).toBe(23);
    expect(normalizeHour(25)).toBe(23);
    expect(normalizeHour(-3)).toBe(0);
    expect(normalizeHour(Number.NaN)).toBe(0);
    // The old model clamped 0 → 12 because it was built around a 1..12 hour.
    expect(normalizeHour(0)).not.toBe(12);
  });

  it("clamps minutes into 0..59", () => {
    expect(normalizeMinute(0)).toBe(0);
    expect(normalizeMinute(59)).toBe(59);
    expect(normalizeMinute(60)).toBe(59);
    expect(normalizeMinute(-1)).toBe(0);
    expect(normalizeMinute(Number.NaN)).toBe(0);
  });

  it("pads to two digits for display", () => {
    expect(padTime(7)).toBe("07");
    expect(padTime(13)).toBe("13");
  });

  it("formats a canonical HH:mm (never 24:00 or NaN:NaN)", () => {
    expect(formatTimeValue({ hour: 0, minute: 0 })).toBe("00:00");
    expect(formatTimeValue({ hour: 24, minute: 0 })).toBe("23:00");
    expect(formatTimeValue({ hour: Number.NaN, minute: Number.NaN })).toBe("00:00");
    expect(formatTimeValue(null)).toBe("");
  });
});

describe("hour dial (0–11 outer, 12–23 inner)", () => {
  const points = getHourClockPoints();

  it("covers all 24 hours with both rings aligned to the same angle", () => {
    expect(points).toHaveLength(24);
    expect(points.filter((p) => p.ring === "outer")).toHaveLength(12);
    expect(points.filter((p) => p.ring === "inner")).toHaveLength(12);
    const zero = points.find((p) => p.value === 0)!;
    const noon = points.find((p) => p.value === 12)!;
    expect(zero.angle).toBe(0);
    expect(noon.angle).toBe(0);
    expect(points.find((p) => p.value === 18)!.angle).toBe(180);
  });

  it("labels with the 24-hour number, not a 12-hour one", () => {
    expect(points.find((p) => p.value === 13)!.label).toBe("13");
    expect(points.find((p) => p.value === 0)!.label).toBe("00");
  });

  it("picks the inner ring only when the touch is near the centre", () => {
    expect(angleToHour(0, 1.0)).toBe(0);
    expect(angleToHour(0, 0.3)).toBe(12);
    // 90° clockwise from 12 o'clock is the 3 o'clock position.
    expect(angleToHour(90, 0.9)).toBe(3);
    expect(angleToHour(90, 0.4)).toBe(15);
    expect(angleToHour(270, 0.95)).toBe(9);
    expect(angleToHour(30, 0.9)).toBe(1);
    expect(angleToHour(359, 0.9)).toBe(0);
    // 45° sits exactly between two hours: it must resolve to one of them.
    expect([1, 2]).toContain(angleToHour(45, 0.9));
  });

  it("keeps every hour selectable by angle alone", () => {
    for (let hour = 0; hour < 24; hour += 1) {
      const radius = hour < 12 ? 1 : 0.3;
      expect(angleToHour((hour % 12) * 30, radius)).toBe(hour);
    }
  });
});

describe("minute dial", () => {
  it("labels the twelve positions in fives", () => {
    const points = getMinuteClockPoints();
    expect(points.map((p) => p.value)).toEqual([
      0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
    ]);
    expect(points[6].angle).toBe(180);
  });

  it("snaps a drag to the nearest single minute, so :37 is reachable", () => {
    expect(minuteAngleToValue((37 / 60) * 360)).toBe(37);
    expect(minuteAngleToValue((37.4 / 60) * 360)).toBe(37);
    expect(minuteAngleToValue((37.6 / 60) * 360)).toBe(38);
    expect(minuteAngleToValue(0)).toBe(0);
    expect(minuteAngleToValue(359)).toBe(0); // 359° is nearer to :00 than to :59
    expect(minuteAngleToValue(355)).toBe(59);
    expect(minuteAngleToValue(-6)).toBe(59);
    expect(minuteAngleToValue(720)).toBe(0);
  });

  it("finds the nearest labelled point across the wrap", () => {
    const points = getMinuteClockPoints();
    expect(nearestPoint(points, 355).value).toBe(0);
    expect(nearestPoint(points, 20).value).toBe(5);
    expect(nearestPoint(points, 8).value).toBe(0);
  });
});

describe("touch → polar conversion", () => {
  it("measures the angle from the face centre, clockwise from 12 o'clock", () => {
    const face = { centerX: 100, centerY: 100, radius: 100 };
    expect(polarFromTouch({ ...face, x: 100, y: 20 }).angle).toBeCloseTo(0, 6);
    expect(polarFromTouch({ ...face, x: 200, y: 100 }).angle).toBeCloseTo(90, 6);
    expect(polarFromTouch({ ...face, x: 100, y: 200 }).angle).toBeCloseTo(180, 6);
    expect(polarFromTouch({ ...face, x: 0, y: 100 }).angle).toBeCloseTo(270, 6);
    expect(polarFromTouch({ ...face, x: 200, y: 200 }).angle).toBeCloseTo(135, 6);
  });

  it("normalises the radius so the ring decision is size-independent", () => {
    const face = { centerX: 0, centerY: 0, radius: 50 };
    expect(polarFromTouch({ ...face, x: 0, y: -50 }).radiusRatio).toBeCloseTo(1, 6);
    expect(polarFromTouch({ ...face, x: 0, y: -20 }).radiusRatio).toBeCloseTo(0.4, 6);
    // A touch slightly outside the face must not be treated as the inner ring.
    expect(polarFromTouch({ ...face, x: 0, y: -80 }).radiusRatio).toBeCloseTo(1.4, 6);
  });

  it("survives a zero radius (face not measured yet)", () => {
    const result = polarFromTouch({ centerX: 0, centerY: 0, radius: 0, x: 0, y: 0 });
    expect(Number.isFinite(result.angle)).toBe(true);
    expect(Number.isFinite(result.radiusRatio)).toBe(true);
  });
});

describe("stepping across midnight", () => {
  it("adds and subtracts minutes, wrapping within the day", () => {
    expect(stepTime({ hour: 23, minute: 55 }, 10)).toEqual({ hour: 0, minute: 5 });
    expect(stepTime({ hour: 0, minute: 4 }, -5)).toEqual({ hour: 23, minute: 59 });
    expect(stepTime({ hour: 13, minute: 30 }, 60)).toEqual({ hour: 14, minute: 30 });
    expect(stepTime({ hour: 13, minute: 30 }, -60 * 14)).toEqual({ hour: 23, minute: 30 });
  });

  it("converts to/from minutes since midnight consistently", () => {
    expect(timeValueToMinutes({ hour: 13, minute: 30 })).toBe(810);
    expect(minutesToTimeValue(810)).toEqual({ hour: 13, minute: 30 });
    expect(minutesToTimeValue(1440 + 60)).toEqual({ hour: 1, minute: 0 });
    expect(minutesToTimeValue(-60)).toEqual({ hour: 23, minute: 0 });
  });
});

describe("keyboard entry", () => {
  it("strips everything but digits and keeps two of them", () => {
    expect(sanitizeTimeText("1۳:۳")).toBe("13");
    expect(sanitizeTimeText("۱۳")).toBe("13");
    expect(sanitizeTimeText("123")).toBe("12");
    expect(sanitizeTimeText("abc")).toBe("");
  });

  it("accepts Persian digits and clamps while typing", () => {
    expect(parseHourText("۱۳")).toBe(13);
    expect(parseHourText("9")).toBe(9);
    expect(parseHourText("25")).toBe(23);
    expect(parseMinuteText("۷۵")).toBe(59);
    expect(parseHourText("")).toBe(0);
  });
});

describe("day-part hint", () => {
  it("describes a 24-hour value without offering an AM/PM control", () => {
    expect(dayPartLabelFa(6)).toBe("صبح");
    expect(dayPartLabelFa(13)).toBe("بعدازظهر");
    expect(dayPartLabelFa(19)).toBe("عصر");
    expect(dayPartLabelFa(23)).toBe("شب");
    expect(dayPartLabelFa(0)).toBe("شب");
  });
});
